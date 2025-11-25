import { AppMessagesListener } from '@/messages/AppMessagesListener'
import {
  MESSAGE_SOURCE,
  STORAGE_KEYS,
  IFRAME_READY_TIMEOUT_MS,
  IFRAME_RETRY_DELAY_MS,
  MESSAGE_SEND_INTERVAL_MS,
  DISMISSAL_REFRESH_INTERVAL_MS,
} from '@/shared/constants'
import {
  anonymizePrompt,
  buildEmailIssues,
  createId,
  createPromptPreview,
  extractEmails,
  normalizeEmail,
} from '@/shared/email'
import { appendHistoryEntry, refreshDismissals } from '@/shared/storage'
import type { DetectionLogEntry, DismissalMap } from '@/shared/types'
import { type FrameConfig, mountFrame, unmountIframe } from './iframe.config'

export const frameConfig: FrameConfig = {
  iframe: {
    id: `__${chrome.runtime
      .getManifest()
      .name.replace(/[^A-Z0-9]/gi, '_')}__frame__`,
    src: chrome.runtime.getURL('pages/main.html'),
  },
  iframeBg: {
    id: `__${chrome.runtime
      .getManifest()
      .name.replace(/[^A-Z0-9]/gi, '_')}__overlay__`,
  },
}

const FRAME_ID = (frameConfig.iframe as { id: string }).id

let dismissalCache: DismissalMap = {}
let frameReadyPromise: Promise<Window | null> | null = null
let pendingDetection: DetectionLogEntry | null = null
let dismissalUpdateInterval: ReturnType<typeof setInterval> | null = null

initialize()

async function initialize() {
  await hydrateDismissals()
  setupMessageBridges()
  setupRequestInterceptors()
  injectPageInterceptor()
}

function injectPageInterceptor() {
  if (typeof chrome !== 'undefined' && chrome.runtime) {
    chrome.runtime.sendMessage({ type: 'INJECT_PAGE_INTERCEPTOR' }).catch(() => {})
  }

  window.addEventListener('message', (event) => {
    if (event.data?.type === 'GPT_MAIL_GUARD_EMAIL_DETECTED') {
      void handleEmailDetectionFromPage(event.data)
    }
  })
}

async function handleEmailDetectionFromPage(data: {
  url: string
  method: string
  body: string
  modifiedBody?: string
  emails: string[]
}): Promise<void> {
  const originalBody = data.body
  const emails = data.emails

  if (emails.length === 0) return

  const { buildEmailIssues, anonymizePrompt, createId, createPromptPreview } =
    await import('@/shared/email')
  const { appendHistoryEntry, refreshDismissals } = await import('@/shared/storage')

  let prompt = originalBody
  try {
    const json = JSON.parse(originalBody)
    if (json.messages && Array.isArray(json.messages) && json.messages.length > 0) {
      const lastMessage = json.messages[json.messages.length - 1]
      if (lastMessage.content?.parts && Array.isArray(lastMessage.content.parts)) {
        prompt = lastMessage.content.parts.join(' ')
      } else if (lastMessage.content) {
        prompt =
          typeof lastMessage.content === 'string'
            ? lastMessage.content
            : JSON.stringify(lastMessage.content)
      }
    }
  } catch {
    // Not JSON, use body as-is
  }

  const currentDismissals = await refreshDismissals()
  const issues = buildEmailIssues(emails, prompt, currentDismissals)
  const now = Date.now()

  const activeIssues = issues.filter(
    (issue) => !issue.dismissedUntil || issue.dismissedUntil <= now,
  )

  if (activeIssues.length === 0) return

  const sanitizedPrompt = anonymizePrompt(prompt, activeIssues, now)

  const entry = {
    id: createId(),
    timestamp: now,
    originalPrompt: prompt,
    sanitizedPrompt,
    promptPreview: createPromptPreview(sanitizedPrompt),
    emails: activeIssues,
  }

  await appendHistoryEntry(entry)
  pendingDetection = entry
  await sendDetectionToIframe(entry)
}

async function sendDetectionToIframe(entry: DetectionLogEntry): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, IFRAME_READY_TIMEOUT_MS))

  let retries = 5
  let iframeWindow: Window | null = null

  while (retries > 0 && !iframeWindow) {
    iframeWindow = await ensureFrameWindow()
    if (!iframeWindow) {
      await new Promise((resolve) => setTimeout(resolve, IFRAME_RETRY_DELAY_MS))
      retries--
    }
  }

  if (iframeWindow) {
    for (let i = 0; i < 3; i++) {
      iframeWindow.postMessage(
        { source: MESSAGE_SOURCE, type: 'DETECTION_RESULT', payload: entry },
        '*',
      )
      await new Promise((resolve) => setTimeout(resolve, MESSAGE_SEND_INTERVAL_MS))
    }
  }
}

function setupMessageBridges() {
  if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener(AppMessagesListener)
  }

  window.addEventListener('message', (event) => {
    if (event.data?.action === 'open-or-close-extension') {
      openOrCloseExtension()
      return
    }

    if (event.data?.source === MESSAGE_SOURCE && event.data?.type === 'CLOSE_MODAL') {
      closeExtension()
    }

    if (event.data?.source === MESSAGE_SOURCE && event.data?.type === 'IFRAME_READY') {
      if (pendingDetection) {
        void sendDetectionToIframe(pendingDetection)
        pendingDetection = null
      }
    }

    if (event.data?.type === 'GPT_MAIL_GUARD_CHECK_DISMISSALS') {
      void handleDismissalCheck(event.data.emails, event.data.requestId)
    }
  })

  void injectDismissalInfo()

  if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return

      if (STORAGE_KEYS.DISMISSALS in changes) {
        dismissalCache = (changes[STORAGE_KEYS.DISMISSALS]?.newValue as DismissalMap) ?? {}
        void injectDismissalInfo()
      }
    })
  }
}

async function handleDismissalCheck(emails: string[], requestId: string): Promise<void> {
  const dismissals = await refreshDismissals()
  const now = Date.now()

  const dismissedEmails = new Set<string>()
  emails.forEach((email) => {
    const normalized = normalizeEmail(email)
    const dismissedUntil = dismissals[normalized]
    if (dismissedUntil && dismissedUntil > now) {
      dismissedEmails.add(normalized)
    }
  })

  window.postMessage(
    { type: 'GPT_MAIL_GUARD_DISMISSAL_RESPONSE', requestId, dismissedEmails: Array.from(dismissedEmails) },
    '*',
  )
}

async function injectDismissalInfo(): Promise<void> {
  const dismissals = await refreshDismissals()
  const now = Date.now()

  window.dispatchEvent(
    new CustomEvent('__GPT_MAIL_GUARD_UPDATE_DISMISSALS', { detail: { dismissals, now } }),
  )

  if (dismissalUpdateInterval) {
    clearInterval(dismissalUpdateInterval)
  }

  dismissalUpdateInterval = setInterval(async () => {
    const updatedDismissals = await refreshDismissals()
    window.dispatchEvent(
      new CustomEvent('__GPT_MAIL_GUARD_UPDATE_DISMISSALS', {
        detail: { dismissals: updatedDismissals, now: Date.now() },
      }),
    )
  }, DISMISSAL_REFRESH_INTERVAL_MS)
}

function setupRequestInterceptors() {
  const originalFetch = window.fetch
  window.fetch = async function (input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url

    if (isChatGPTAPIRequest(url)) {
      let requestInit: RequestInit | undefined = init
      if (input instanceof Request) {
        const clonedRequest = input.clone()
        const body = await clonedRequest.text()
        requestInit = {
          method: input.method,
          headers: Object.fromEntries(input.headers.entries()),
          body: body,
          ...init,
        }
      }

      const modifiedInit = await processRequestPayload(requestInit)
      if (modifiedInit) {
        if (input instanceof Request) {
          return originalFetch.call(this, url, modifiedInit)
        }
        return originalFetch.call(this, input, modifiedInit)
      }

      if (input instanceof Request) {
        return originalFetch.call(this, input, init)
      }
      return originalFetch.call(this, input, init)
    }

    return originalFetch.call(this, input, init)
  }

  const originalXHROpen = XMLHttpRequest.prototype.open
  const originalXHRSend = XMLHttpRequest.prototype.send

  XMLHttpRequest.prototype.open = function (
    method: string,
    url: string | URL,
    async?: boolean,
    username?: string | null,
    password?: string | null,
  ) {
    ;(this as XMLHttpRequest & { _url?: string; _method?: string })._url =
      typeof url === 'string' ? url : url.href
    ;(this as XMLHttpRequest & { _url?: string; _method?: string })._method = method
    return originalXHROpen.apply(this, [method, url, async ?? true, username, password])
  }

  XMLHttpRequest.prototype.send = function (body?: Document | XMLHttpRequestBodyInit | null) {
    const xhr = this as XMLHttpRequest & { _url?: string; _method?: string }

    if (xhr._url && isChatGPTAPIRequest(xhr._url)) {
      processXHRBody(xhr, body, originalXHRSend).catch(() => {
        originalXHRSend.apply(xhr, [body])
      })
      return
    }

    return originalXHRSend.apply(this, [body])
  }
}

function isChatGPTAPIRequest(url: string): boolean {
  const normalizedUrl = url.toLowerCase()
  return (
    normalizedUrl.includes('chatgpt.com') ||
    normalizedUrl.includes('openai.com') ||
    normalizedUrl.includes('/api/conversation') ||
    normalizedUrl.includes('/backend-api/conversation') ||
    normalizedUrl.includes('/backend-api/f/conversation') ||
    normalizedUrl.includes('/v1/chat/completions') ||
    normalizedUrl.includes('/v1/completions') ||
    normalizedUrl.includes('oai.azure.com') ||
    normalizedUrl.includes('api.openai.com')
  )
}

async function processRequestPayload(init?: RequestInit): Promise<RequestInit | null> {
  if (!init?.body) return null

  let bodyText: string
  let isJson = false

  if (typeof init.body === 'string') {
    bodyText = init.body
    isJson = !!(
      init.headers &&
      new Headers(init.headers).get('content-type')?.includes('application/json')
    )
  } else if (init.body instanceof FormData) {
    const promptValue = init.body.get('prompt') || init.body.get('message')
    if (typeof promptValue === 'string') {
      bodyText = promptValue
    } else {
      return null
    }
  } else {
    return null
  }

  const processed = await processAndAnonymize(bodyText, isJson)
  if (!processed) return null

  const modifiedInit = { ...init }
  if (typeof init.body === 'string') {
    modifiedInit.body = processed.body
  } else if (init.body instanceof FormData) {
    const newFormData = new FormData()
    init.body.forEach((value, key) => {
      if (key === 'prompt' || key === 'message') {
        newFormData.append(key, processed.body)
      } else {
        newFormData.append(key, value)
      }
    })
    modifiedInit.body = newFormData
  }

  return modifiedInit
}

async function processXHRBody(
  xhr: XMLHttpRequest & { _url?: string; _method?: string },
  body: Document | XMLHttpRequestBodyInit | null | undefined,
  originalXHRSend: typeof XMLHttpRequest.prototype.send,
): Promise<void> {
  if (!body) {
    originalXHRSend.apply(xhr, [body])
    return
  }

  if (typeof body === 'string') {
    const processed = await processAndAnonymize(body, true)
    originalXHRSend.apply(xhr, [processed ? processed.body : body])
    return
  }

  if (body instanceof FormData) {
    const promptValue = body.get('prompt') || body.get('message')
    if (typeof promptValue === 'string') {
      const processed = await processAndAnonymize(promptValue, false)
      if (processed) {
        const newFormData = new FormData()
        body.forEach((value, key) => {
          if (key === 'prompt' || key === 'message') {
            newFormData.append(key, processed.body)
          } else {
            newFormData.append(key, value)
          }
        })
        originalXHRSend.apply(xhr, [newFormData])
        return
      }
    }
    originalXHRSend.apply(xhr, [body])
    return
  }

  originalXHRSend.apply(xhr, [body])
}

async function processAndAnonymize(
  bodyText: string,
  isJson: boolean,
): Promise<{ body: string } | null> {
  let prompt: string

  if (isJson) {
    try {
      const json = JSON.parse(bodyText)
      prompt =
        json.messages?.[json.messages.length - 1]?.content ||
        json.prompt ||
        json.message ||
        bodyText

      if (!prompt) return null
    } catch {
      prompt = bodyText
    }
  } else {
    prompt = bodyText
  }

  const emails = extractEmails(prompt)
  if (emails.length === 0) return null

  dismissalCache = await hydrateDismissals()
  const issues = buildEmailIssues(emails, prompt, dismissalCache)
  const now = Date.now()

  const activeIssues = issues.filter(
    (issue) => !issue.dismissedUntil || issue.dismissedUntil <= now,
  )

  if (activeIssues.length === 0) return null

  const sanitizedPrompt = anonymizePrompt(prompt, activeIssues, now)
  if (sanitizedPrompt === prompt) return null

  const entry: DetectionLogEntry = {
    id: createId(),
    timestamp: now,
    originalPrompt: prompt,
    sanitizedPrompt,
    promptPreview: createPromptPreview(sanitizedPrompt),
    emails: activeIssues,
  }

  await appendHistoryEntry(entry)

  const iframeWindow = await ensureFrameWindow()
  iframeWindow?.postMessage(
    { source: MESSAGE_SOURCE, type: 'DETECTION_RESULT', payload: entry },
    '*',
  )

  let modifiedBody: string

  if (isJson) {
    try {
      const json = JSON.parse(bodyText)
      if (json.messages && Array.isArray(json.messages)) {
        json.messages[json.messages.length - 1].content = sanitizedPrompt
      } else if (json.prompt) {
        json.prompt = sanitizedPrompt
      } else if (json.message) {
        json.message = sanitizedPrompt
      }
      modifiedBody = JSON.stringify(json)
    } catch {
      modifiedBody = sanitizedPrompt
    }
  } else {
    modifiedBody = sanitizedPrompt
  }

  return { body: modifiedBody }
}

async function hydrateDismissals(): Promise<DismissalMap> {
  dismissalCache = await refreshDismissals()
  return dismissalCache
}

async function ensureFrameWindow(): Promise<Window | null> {
  let iframe = document.getElementById(FRAME_ID) as HTMLIFrameElement | null
  if (!iframe) {
    mountFrame()
    iframe = document.getElementById(FRAME_ID) as HTMLIFrameElement | null
  }

  if (!iframe) return null

  if (iframe.contentWindow && iframe.dataset.ready === 'true') {
    return iframe.contentWindow
  }

  if (!frameReadyPromise) {
    frameReadyPromise = new Promise((resolve) => {
      iframe?.addEventListener(
        'load',
        () => {
          if (iframe) {
            iframe.dataset.ready = 'true'
            resolve(iframe.contentWindow)
          } else {
            resolve(null)
          }
        },
        { once: true },
      )
    })
  }

  return frameReadyPromise
}

export function mountOrUnmountIframe(): void {
  if (document.getElementById(FRAME_ID) === null) {
    mountFrame()
  } else {
    closeExtension()
  }
}

export function openOrCloseExtension(): void {
  mountOrUnmountIframe()
}

export function closeExtension(): void {
  if (document.getElementById(FRAME_ID) !== null) {
    unmountIframe()
    frameReadyPromise = null
  }
}