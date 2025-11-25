// Shared email detection constants and patterns
// This module is used by both the extension context and page-interceptor (MAIN world)

export const UNICODE_LETTERS =
  '\\w\\u00C0-\\u017F\\u0180-\\u024F\\u0250-\\u02AF\\u0370-\\u03FF\\u0400-\\u04FF'

export const CONTROL_CHARS_REGEX =
  /[\u0000-\u001F\u007F-\u009F\u200B\u200C\u200D\u034F\uFEFF]/

export const UNICODE_CONFUSIONS: ReadonlyArray<readonly [RegExp, string]> = [
  [/ı/g, 'i'], // Turkish
  [/а/g, 'a'], // Cyrillic
  [/α/g, 'a'], // Greek
  [/å/g, 'a'], // Nordic
  [/í/g, 'i'], // Accented
  [/ó/g, 'o'], // Accented
]

export const OBFUSCATION_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\{([^}]+)\}/g, '$1'], // Remove curly braces
  [/\s+(?:at|@)\s+/g, '@'], // "at" with spaces
  [/\[(?:at|@)\]/g, '@'], // [at] or [@]
  [/\((?:at|@)\)/g, '@'], // (at) or (@)
  [/\s+(?:dot|\.)\s+/g, '.'], // "dot" with spaces
  [/\[(?:dot|\.)\]/g, '.'], // [dot] or [.]
  [/\((?:dot|\.)\)/g, '.'], // (dot) or (.)
  [/@@+/g, '@'], // Multiple @
  [/\.\.+/g, '.'], // Multiple dots
]

export const SPACE_NORMALIZATION_PATTERNS: ReadonlyArray<
  readonly [RegExp, string]
> = [
  [/([a-z0-9.-]+)\s+([a-z]{2,})\s+([a-z]{2,})$/i, '$1.$2.$3'], // "gmail com uk"
  [/([a-z0-9.-]+)\s+([a-z]{2,})$/i, '$1.$2'], // "gmail com"
  [/\s*@\s*/g, '@'], // Spaces around @
  [/\s*\.\s*/g, '.'], // Spaces around dots
  [/([^\s@]+)\s+([^\s@]+)/g, '$1$2'], // Internal spaces
]

// Unified fuzzy pattern using Unicode property escapes
export const UNIFIED_FUZZY_EMAIL_PATTERN = new RegExp(
  [
    '\\b',
    '([\\p{L}\\p{N}._%+\\-\\s]*\\{[\\p{L}\\p{N}._%+\\-]+\\}[\\p{L}\\p{N}._%+\\-\\s]*|[\\p{L}\\p{N}._%+\\-\\s]+)',
    '(?:@|\\s*@\\s*|\\(?at\\)?|\\[?at\\]?|\\s+at\\s+)',
    '([\\p{L}\\p{N}\\-.\\s]+)',
    '(?:\\.|\\s*\\.\\s*|\\(?dot\\)?|\\[?dot\\]?|\\s+dot\\s+|\\s+)',
    '([\\p{L}\\p{N}\\-]{2,})',
    '(?:(?:\\.|\\s*\\.\\s*|\\(?dot\\)?|\\[?dot\\]?|\\s+dot\\s+|\\s+)([\\p{L}\\p{N}\\-]{2,}))?',
    '\\b',
  ].join(''),
  'giu',
)

export const UNIFIED_FUZZY_EMAIL_NO_DOT_PATTERN = new RegExp(
  [
    '\\b',
    '([\\p{L}\\p{N}._%+\\-\\s]+)',
    '(?:\\s+at\\s+|\\s*@\\s*)',
    '([\\p{L}\\p{N}\\-.\\s]+)',
    '\\s+',
    '([\\p{L}\\p{N}\\-]{2,})',
    '(?:\\s+([\\p{L}\\p{N}\\-]{2,}))?',
    '\\b',
  ].join(''),
  'giu',
)

const createUnicodePattern = (template: string): RegExp =>
  new RegExp(template.replace(/\{UL\}/g, UNICODE_LETTERS), 'gi')

const createObfuscationPattern = (
  localPattern: string,
  separator: string,
  domainPattern: string,
  dotPattern: string,
  tldPattern: string,
): RegExp =>
  new RegExp(
    `\\b[${UNICODE_LETTERS}${localPattern}]${separator}[${UNICODE_LETTERS}${domainPattern}]${dotPattern}[${UNICODE_LETTERS}]${tldPattern}\\b`,
    'gi',
  )

export const EMAIL_REGEX_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}(?:\.[A-Z]{2,})?\b/gi,
  UNIFIED_FUZZY_EMAIL_PATTERN,
  UNIFIED_FUZZY_EMAIL_NO_DOT_PATTERN,
  createUnicodePattern('\\b[{UL}._%+-]+@[{UL}.-]+\\.[{UL}]{2,}(?:\\.[{UL}]{2,})?\\b'),
  createUnicodePattern(
    '\\b[{UL}._%+-]+\\s*@\\s*[{UL}.-]+\\s*\\.\\s*[{UL}]{2,}(?:\\s*\\.\\s*[{UL}]{2,})?\\b',
  ),
  createUnicodePattern(
    '\\b[{UL}._%+-]+(?:\\s+[{UL}._%+-]+)*\\s*@\\s*[{UL}.-]+\\s*\\.\\s*[{UL}]{2,}(?:\\s*\\.\\s*[{UL}]{2,})?\\b',
  ),
  createUnicodePattern(
    '\\b[{UL}._%+-]+\\s*@\\s*[{UL}.-]+(?:\\s+[{UL}.-]+)*\\s*\\.\\s*[{UL}]+(?:\\s+[{UL}]+)*(?:\\s*\\.\\s*[{UL}]+(?:\\s+[{UL}]+)*)?\\b',
  ),
  createUnicodePattern(
    '\\b[{UL}._%+-]+(?:\\s+[{UL}._%+-]+)*\\s+(?:at|@)\\s+[{UL}.-]+(?:\\s+[{UL}.-]+)*\\s+(?:dot|\\.)\\s+[{UL}]+(?:\\s+[{UL}]+)*(?:\\s+(?:dot|\\.)\\s+[{UL}]+(?:\\s+[{UL}]+)*)?\\b',
  ),
  createUnicodePattern(
    '\\b[{UL}._%+-]+(?:\\s+[{UL}._%+-]+)*\\s+(?:at|@)\\s+[{UL}.-]+(?:\\s+[{UL}.-]+)*\\s+[{UL}]{2,}(?:\\s+[{UL}]{2,})?\\b',
  ),
  createObfuscationPattern(
    '._%+-',
    '\\[(?:at|@)\\]',
    '.-',
    '\\[(?:dot|\\.)\\]',
    '{2,}(?:\\[(?:dot|\\.)\\][{UL}]{2,})?',
  ).source.replace(/\{UL\}/g, UNICODE_LETTERS) as unknown as RegExp,
  createObfuscationPattern(
    '._%+-',
    '\\((?:at|@)\\)',
    '.-',
    '\\((?:dot|\\.)\\)',
    '{2,}(?:\\((?:dot|\\.)\\)[{UL}]{2,})?',
  ).source.replace(/\{UL\}/g, UNICODE_LETTERS) as unknown as RegExp,
  createUnicodePattern(
    '\\b[{UL}._%+-]*\\((?:dot|\\.)\\)[{UL}._%+-]+\\((?:at|@)\\)[{UL}.-]+\\((?:dot|\\.)\\)[{UL}]{2,}(?:\\((?:dot|\\.)\\)[{UL}]{2,})?\\b',
  ),
  createUnicodePattern(
    '\\b[{UL}._%+-]*\\[(?:dot|\\.)\\][{UL}._%+-]+\\[(?:at|@)\\][{UL}.-]+\\[(?:dot|\\.)\\][{UL}]{2,}(?:\\[(?:dot|\\.)\\][{UL}]{2,})?\\b',
  ),
  createUnicodePattern(
    '\\b[{UL}._%+-]*\\{[{UL}._%+-]+\\}[{UL}._%+-]*@[{UL}.-]+\\.[{UL}]{2,}(?:\\.[{UL}]{2,})?\\b',
  ),
  createUnicodePattern('\\b[{UL}._%+-]+@@[{UL}.-]+\\.\\.[ {UL}]{2,}(?:\\.\\.[{UL}]{2,})?\\b'),
  new RegExp(
    `\\b[${UNICODE_LETTERS}._%+-]+\\s*@\\s*[${UNICODE_LETTERS}.\\u{1F300}-\\u{1F9FF}-]+\\s*\\.\\s*[${UNICODE_LETTERS}\\u{1F300}-\\u{1F9FF}]{2,}(?:\\s*\\.\\s*[${UNICODE_LETTERS}\\u{1F300}-\\u{1F9FF}]{2,})?\\b`,
    'giu',
  ),
  createUnicodePattern('\\b[{UL}._%+-]+@xn--[\\w-]+\\.[{UL}]{2,}(?:\\.[{UL}]{2,})?\\b'),
  createUnicodePattern(
    '\\b[{UL}._%+-]+\\[(?:at|@)\\][{UL}.-]+\\[(?:dot|\\.)\\][{UL}]{2,}(?:\\[(?:dot|\\.)\\][{UL}]{2,})?\\b',
  ),
  createUnicodePattern('\\b[{UL}._%+-]+\\[(?:at|@)\\][{UL}.-]+\\.[{UL}]{2,}(?:\\.[{UL}]{2,})?\\b'),
]

// Helper functions for email normalization
export const applyReplacements = (
  input: string,
  patterns: ReadonlyArray<readonly [RegExp, string]>,
): string =>
  patterns.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    input,
  )

export const normalizeEmail = (email: string): string => {
  const trimmed = email.trim().toLowerCase()
  const deobfuscated = applyReplacements(trimmed, OBFUSCATION_PATTERNS)
  const spaceNormalized = applyReplacements(
    deobfuscated,
    SPACE_NORMALIZATION_PATTERNS,
  )
  const unicodeNormalized = applyReplacements(spaceNormalized, UNICODE_CONFUSIONS)
  const asciiOnly = unicodeNormalized.replace(/[^\w.@+-]/g, '')
  return asciiOnly.trim()
}
