chrome.runtime.onInstalled.addListener((): void => {})

function injectPageInterceptor(tabId: number) {
  return chrome.scripting
    .executeScript({
      target: { tabId, allFrames: true },
      files: ['scripts/page-interceptor/index.js'],
      world: 'MAIN',
    })
    .then(() => ({ success: true }))
    .catch((error: Error) => ({ success: false, error: error.message }))
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'INJECT_PAGE_INTERCEPTOR' && sender.tab?.id) {
    injectPageInterceptor(sender.tab.id).then((result) => {
      sendResponse(result)
    })
    return true
  }
})

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (
    changeInfo.status === 'complete' &&
    tab.url &&
    (tab.url.includes('chatgpt.com') || tab.url.includes('openai.com'))
  ) {
    injectPageInterceptor(tabId).catch(() => {})
  }
})

chrome.webRequest.onBeforeRequest.addListener(
  () => ({}),
  {
    urls: [
      'https://*.chatgpt.com/*',
      'https://*.openai.com/*',
      'https://chatgpt.com/*',
      'https://openai.com/*',
    ],
  },
  ['requestBody'],
)

chrome.action.onClicked.addListener((tab: chrome.tabs.Tab): void => {
  if (!tab.id) return

  chrome.tabs.sendMessage(
    tab.id,
    { type: 'browser-action', action: 'open-or-close-extension' },
    () => {
      if (chrome.runtime.lastError) return
    },
  )
})