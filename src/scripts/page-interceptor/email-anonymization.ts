import { normalizeEmail } from '@/shared/email-constants'
import { EMAIL_REPLACEMENT_TOKEN, EMAIL_REGEX_PATTERNS } from './email-patterns'
import { escapeRegex, collectMatches } from './email-detection'
import './types'

export const isEmailDismissed = (email: string): boolean => {
  if (!window.__GPT_MAIL_GUARD_DISMISSALS) return false

  const normalized = normalizeEmail(email)
  const dismissedUntil = window.__GPT_MAIL_GUARD_DISMISSALS[normalized]
  const now = window.__GPT_MAIL_GUARD_NOW || Date.now()

  return dismissedUntil !== undefined && dismissedUntil > now
}

export const replaceEmail = (
  text: string,
  email: string,
  replacement: string,
): string => {
  const escaped = escapeRegex(email)
  const regex = new RegExp('\\b' + escaped + '\\b', 'gi')
  return text.replace(regex, replacement)
}

export const replaceEmailsSkipDismissed = (
  text: string,
  replacement: string,
): string => {
  const emails = collectMatches(text, EMAIL_REGEX_PATTERNS)
  const uniqueEmails = [...new Set(emails.map((e) => e.toLowerCase()))]

  return uniqueEmails.reduce((result, emailLower) => {
    const email = emails.find((e) => e.toLowerCase() === emailLower)
    if (!email) return result
    return isEmailDismissed(email)
      ? result
      : replaceEmail(result, email, replacement)
  }, text)
}

export const anonymizeObject = (obj: unknown): unknown => {
  if (obj === null || obj === undefined) return obj
  if (typeof obj === 'string')
    return replaceEmailsSkipDismissed(obj, EMAIL_REPLACEMENT_TOKEN)
  if (Array.isArray(obj)) return obj.map(anonymizeObject)
  if (typeof obj === 'object') {
    return Object.fromEntries(
      Object.entries(obj).map(([key, value]) => [key, anonymizeObject(value)]),
    )
  }
  return obj
}
