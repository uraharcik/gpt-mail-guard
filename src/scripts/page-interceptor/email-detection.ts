import { EMAIL_REGEX_PATTERNS } from './email-patterns'
import {
  normalizeEmail,
  CONTROL_CHARS_REGEX,
} from '../../shared/email-constants'

export const escapeRegex = (str: string): string =>
  str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const hasInvalidCharacters = (email: string): boolean =>
  CONTROL_CHARS_REGEX.test(email)

const isValidStructure = (normalized: string): boolean => {
  if (!normalized.includes('@') || !normalized.includes('.')) return false
  const parts = normalized.split('@')
  if (parts.length !== 2) return false

  const local = parts[0]
  const domain = parts[1]
  if (!local || !domain) return false
  if (!domain.includes('.')) return false
  if (normalized.length < 5) return false

  const domainParts = domain.split('.')
  const tld = domainParts[domainParts.length - 1]
  return tld !== undefined && tld.length >= 1
}

const isValidEmailStrict = (email: string): boolean => {
  if (hasInvalidCharacters(email)) return false
  const normalized = normalizeEmail(email)
  return isValidStructure(normalized)
}

export const collectMatches = (
  text: string,
  patterns: readonly RegExp[],
): string[] => [
  ...new Set(patterns.flatMap((pattern) => text.match(pattern) || [])),
]

const deduplicateAndValidateEmails = (emails: string[]): string[] => {
  const seen = new Set<string>()
  return emails.filter((email) => {
    if (!isValidEmailStrict(email)) return false

    const normalized = normalizeEmail(email)
    if (seen.has(normalized)) return false

    seen.add(normalized)
    return true
  })
}

export const findEmailsInObject = (
  obj: unknown,
  found: Set<string> = new Set(),
): Set<string> => {
  if (obj === null || obj === undefined) return found

  if (typeof obj === 'string') {
    const matches = collectMatches(obj, EMAIL_REGEX_PATTERNS)
    const validEmails = deduplicateAndValidateEmails(matches)
    validEmails.forEach((email) => found.add(email))
  } else if (Array.isArray(obj)) {
    obj.forEach((item) => findEmailsInObject(item, found))
  } else if (typeof obj === 'object') {
    Object.values(obj).forEach((value) => findEmailsInObject(value, found))
  }

  return found
}
