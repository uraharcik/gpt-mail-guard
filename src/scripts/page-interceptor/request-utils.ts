// Request handling utilities
// This module contains utility functions for processing HTTP requests

import { findEmailsInObject } from './email-detection'

export const MESSAGE_TYPE = 'GPT_MAIL_GUARD_EMAIL_DETECTED'

export interface EmailDetectionNotification {
  type: string
  url: string
  method: string
  body: string
  modifiedBody: string
  emails: string[]
}

export const tryParseJSON = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export const extractUrl = (input: unknown): string => {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.href
  if (input && typeof input === 'object' && 'url' in input) {
    return String((input as { url: unknown }).url)
  }
  return ''
}

export const extractMethod = (args: unknown[]): string => {
  const secondArg = args[1] as { method?: string } | undefined
  if (secondArg?.method) return secondArg.method
  if (args[0] instanceof Request) return args[0].method
  return 'GET'
}

export const isConversationRequest = (url: string, method: string): boolean =>
  url.includes('/backend-api/f/conversation') ||
  url.includes('/backend-api/conversation') ||
  (url.includes('chatgpt.com') && method === 'POST')

export const createNotification = (
  url: string,
  method: string,
  body: string,
  modifiedBody: string,
  emails: string[],
): EmailDetectionNotification => ({
  type: MESSAGE_TYPE,
  url,
  method,
  body,
  modifiedBody,
  emails,
})

export const notifyContentScript = (
  notification: EmailDetectionNotification,
): void => {
  window.postMessage(notification, '*')
}

export const verifyNoEmails = (data: unknown, _context: string): void => {
  findEmailsInObject(data)
}

export const copyHeaders = (source: {
  headers?: HeadersInit
}): Headers | Record<string, string> | undefined => {
  if (!source.headers) return undefined

  if (source.headers instanceof Headers) {
    return new Headers(source.headers)
  }

  if (Array.isArray(source.headers)) {
    // Convert [string, string][] to Record<string, string>
    return Object.fromEntries(source.headers)
  }

  // Record<string, string>
  return source.headers as Record<string, string>
}

export const ensureJSONContentType = (
  headers: Headers | Record<string, string> | undefined,
): void => {
  if (headers instanceof Headers) {
    headers.set('Content-Type', 'application/json')
  } else if (headers) {
    headers['Content-Type'] = 'application/json'
  }
}