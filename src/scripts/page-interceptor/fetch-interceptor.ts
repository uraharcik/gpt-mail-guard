// Fetch request interception
// This module handles intercepting and modifying fetch requests

import { EMAIL_REPLACEMENT_TOKEN } from './email-patterns'
import { findEmailsInObject } from './email-detection'
import {
  anonymizeObject,
  isEmailDismissed,
  replaceEmailsSkipDismissed,
} from './email-anonymization'
import {
  tryParseJSON,
  extractUrl,
  extractMethod,
  isConversationRequest,
  createNotification,
  notifyContentScript,
  verifyNoEmails,
  copyHeaders,
  ensureJSONContentType,
} from './request-utils'

interface ProcessedRequestBody {
  body: string
  modifiedBody: string
  parsedBody: unknown
  emails: string[]
}

interface ProcessedFetchBody {
  bodyStr: string
  modifiedBody: string
  modifiedJson: unknown
  emails: string[]
  originalBody: unknown
}

export const processRequestBody = async (
  request: Request,
): Promise<ProcessedRequestBody | null> => {
  const body = await request.clone().text()
  const parsedBody = tryParseJSON(body)
  const foundEmails = findEmailsInObject(parsedBody || body)
  const allEmails = Array.from(foundEmails)

  if (allEmails.length === 0) return null

  const nonDismissedEmails = allEmails.filter(
    (email) => !isEmailDismissed(email),
  )

  if (nonDismissedEmails.length === 0) {
    return null
  }

  const modifiedBody = parsedBody
    ? JSON.stringify(anonymizeObject(parsedBody))
    : replaceEmailsSkipDismissed(body, EMAIL_REPLACEMENT_TOKEN)

  if (modifiedBody === body) {
    return null
  }

  verifyNoEmails(tryParseJSON(modifiedBody) || modifiedBody, 'request body')

  return { body, modifiedBody, parsedBody, emails: nonDismissedEmails }
}

export const createModifiedRequest = (
  originalRequest: Request,
  modifiedBody: string,
  parsedBody: unknown,
  url: string,
): Request => {
  const copiedHeaders = copyHeaders(originalRequest)
  const requestInit: RequestInit = {
    body: modifiedBody,
    method: originalRequest.method,
    redirect: originalRequest.redirect,
    referrer: originalRequest.referrer,
    referrerPolicy: originalRequest.referrerPolicy,
    mode: originalRequest.mode,
    credentials: originalRequest.credentials,
    cache: originalRequest.cache,
    signal: originalRequest.signal,
    headers: copiedHeaders,
  }

  if (parsedBody) {
    ensureJSONContentType(copiedHeaders)
  }

  return new Request(url, requestInit)
}

export const processFetchBody = (
  fetchOptions?: RequestInit,
): ProcessedFetchBody | null => {
  if (!fetchOptions?.body) return null

  const body = fetchOptions.body
  let bodyStr = ''
  let parsedJson: unknown = null
  let isJson = false

  if (typeof body === 'string') {
    bodyStr = body
    parsedJson = tryParseJSON(bodyStr)
    isJson = !!parsedJson
  } else if (body instanceof FormData) {
    bodyStr = Array.from(body.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('&')
  } else {
    parsedJson = body
    bodyStr = JSON.stringify(body)
    isJson = true
  }

  const foundEmails = findEmailsInObject(parsedJson || bodyStr)
  const allEmails = Array.from(foundEmails)

  if (allEmails.length === 0) return null

  const nonDismissedEmails = allEmails.filter(
    (email) => !isEmailDismissed(email),
  )

  if (nonDismissedEmails.length === 0) return null

  let modifiedBody = bodyStr
  let modifiedJson: unknown = parsedJson

  if (isJson && parsedJson) {
    modifiedJson = anonymizeObject(parsedJson)
    modifiedBody = JSON.stringify(modifiedJson)
    verifyNoEmails(modifiedJson, 'JSON body')
  } else {
    modifiedBody = replaceEmailsSkipDismissed(bodyStr, EMAIL_REPLACEMENT_TOKEN)
  }

  if (
    modifiedBody === bodyStr ||
    !modifiedBody.includes(EMAIL_REPLACEMENT_TOKEN)
  ) {
    return null
  }

  return {
    bodyStr,
    modifiedBody,
    modifiedJson,
    emails: nonDismissedEmails,
    originalBody: body,
  }
}

export const createModifiedFetchInit = (
  originalInit: RequestInit | undefined,
  processed: ProcessedFetchBody,
): RequestInit => {
  const copiedHeaders = copyHeaders(originalInit || {})
  const modifiedInit: RequestInit = {
    ...originalInit,
    headers: copiedHeaders || {},
  }

  if (originalInit?.headers) {
    if (originalInit.headers instanceof Headers) {
      modifiedInit.headers = new Headers(originalInit.headers)
    } else if (typeof originalInit.headers === 'object') {
      modifiedInit.headers = { ...originalInit.headers }
    }
  }

  if (typeof processed.originalBody === 'string') {
    modifiedInit.body = processed.modifiedBody
  } else if (processed.originalBody instanceof FormData) {
    const newFormData = new FormData()
    processed.originalBody.forEach((value, key) => {
      const valueStr = typeof value === 'string' ? value : String(value)
      const modifiedValue = replaceEmailsSkipDismissed(
        valueStr,
        EMAIL_REPLACEMENT_TOKEN,
      )
      newFormData.append(key, modifiedValue)
    })
    modifiedInit.body = newFormData
  } else if (processed.modifiedJson) {
    modifiedInit.body = JSON.stringify(processed.modifiedJson)
    ensureJSONContentType(copiedHeaders || {})
  } else {
    modifiedInit.body = processed.modifiedBody
  }

  verifyNoEmails(modifiedInit.body, 'final fetch body')

  return modifiedInit
}

export const installFetchInterceptor = (): void => {
  const originalFetch = window.fetch

  window.fetch = async function (...args: Parameters<typeof fetch>) {
    const url = extractUrl(args[0])
    const method = extractMethod(args)

    if (!isConversationRequest(url, method)) {
      return originalFetch.apply(this, args)
    }

    if (args[0] instanceof Request) {
      const processed = await processRequestBody(args[0])
      if (!processed) return originalFetch.apply(this, args)

      notifyContentScript(
        createNotification(
          url,
          method,
          processed.body,
          processed.modifiedBody,
          processed.emails,
        ),
      )

      const newRequest = createModifiedRequest(
        args[0],
        processed.modifiedBody,
        processed.parsedBody,
        url,
      )
      return originalFetch.call(this, newRequest, args[1])
    }

    const processed = processFetchBody(args[1])
    if (!processed) return originalFetch.apply(this, args)

    notifyContentScript(
      createNotification(
        url,
        method,
        processed.bodyStr,
        processed.modifiedBody,
        processed.emails,
      ),
    )

    const modifiedInit = createModifiedFetchInit(args[1], processed)
    return originalFetch.call(this, args[0], modifiedInit)
  }
}
