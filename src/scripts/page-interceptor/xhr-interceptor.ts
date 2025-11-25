// XMLHttpRequest interception
// This module handles intercepting and modifying XHR requests

import { EMAIL_REPLACEMENT_TOKEN } from './email-patterns'
import { findEmailsInObject } from './email-detection'
import {
  anonymizeObject,
  isEmailDismissed,
  replaceEmailsSkipDismissed,
} from './email-anonymization'
import {
  tryParseJSON,
  isConversationRequest,
  createNotification,
  notifyContentScript,
  verifyNoEmails,
} from './request-utils'

interface ExtendedXHR extends XMLHttpRequest {
  _gptMailGuardUrl?: string
  _gptMailGuardMethod?: string
}

export const installXHRInterceptor = (): void => {
  const originalXHROpen = XMLHttpRequest.prototype.open
  const originalXHRSend = XMLHttpRequest.prototype.send

  XMLHttpRequest.prototype.open = function (
    method: string,
    url: string | URL,
    async?: boolean,
    username?: string | null,
    password?: string | null,
  ) {
    const xhr = this as ExtendedXHR
    xhr._gptMailGuardUrl = typeof url === 'string' ? url : url.href
    xhr._gptMailGuardMethod = method
    return originalXHROpen.apply(this, [method, url, async, username, password] as Parameters<typeof originalXHROpen>)
  }

  XMLHttpRequest.prototype.send = function (
    body?: Document | XMLHttpRequestBodyInit | null,
  ) {
    const xhr = this as ExtendedXHR

    if (!xhr._gptMailGuardUrl || !body) {
      return originalXHRSend.apply(this, [body])
    }

    if (
      !isConversationRequest(xhr._gptMailGuardUrl, xhr._gptMailGuardMethod || '')
    ) {
      return originalXHRSend.apply(this, [body])
    }

    const bodyStr = typeof body === 'string' ? body : JSON.stringify(body)
    const parsedBody = tryParseJSON(bodyStr) || body

    const foundEmails = findEmailsInObject(parsedBody)
    const allEmails = Array.from(foundEmails)

    if (allEmails.length === 0) {
      return originalXHRSend.apply(this, [body])
    }

    const nonDismissedEmails = allEmails.filter(
      (email) => !isEmailDismissed(email),
    )

    if (nonDismissedEmails.length === 0) {
      return originalXHRSend.apply(this, [body])
    }

    const modifiedBodyToSend =
      typeof parsedBody === 'object' && parsedBody !== null
        ? JSON.stringify(anonymizeObject(parsedBody))
        : replaceEmailsSkipDismissed(String(body), EMAIL_REPLACEMENT_TOKEN)

    if (
      modifiedBodyToSend === bodyStr ||
      !modifiedBodyToSend.includes(EMAIL_REPLACEMENT_TOKEN)
    ) {
      return originalXHRSend.apply(this, [body])
    }

    verifyNoEmails(tryParseJSON(modifiedBodyToSend), 'XHR body')

    notifyContentScript(
      createNotification(
        xhr._gptMailGuardUrl,
        xhr._gptMailGuardMethod || 'POST',
        bodyStr,
        modifiedBodyToSend,
        nonDismissedEmails,
      ),
    )

    return originalXHRSend.apply(this, [modifiedBodyToSend])
  }
}