import { closeExtension, openOrCloseExtension } from '@/scripts/content'

export const AppMessagesListener = (
  message: Record<string, unknown>,
  _sender: chrome.runtime.MessageSender, // currently unused. rename to `sender` to use
  response: (response?: unknown) => void,
): boolean => {
  // Return true to indicate we will send a response (keeps channel open)
  const sendResponse = () => {
    try {
      response({ success: true })
    } catch {
      // Response already sent or channel closed - ignore
    }
  }

  if (message?.type === 'CLOSE_MODAL') {
    closeExtension()
    sendResponse()
    return true
  }

  if (message.action === 'open-or-close-extension' || message.type === 'browser-action') {
    openOrCloseExtension()
    sendResponse()
    return true
  }

  // If no handler matched, still respond to prevent errors
  sendResponse()
  return true
}
