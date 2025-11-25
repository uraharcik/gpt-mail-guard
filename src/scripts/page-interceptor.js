// This script runs in the page context (not isolated world) to intercept requests
// It's injected via chrome.scripting.executeScript to bypass CSP restrictions

(function() {
  'use strict';

  // Constants
  const EMAIL_REPLACEMENT_TOKEN = '[EMAIL_ADDRESS]';
  const MESSAGE_TYPE = 'GPT_MAIL_GUARD_EMAIL_DETECTED';
  const DISMISSAL_CHECK_INTERVAL = 100;
  const DISMISSAL_CHECK_MAX_ATTEMPTS = 20;

  const UNICODE_CONFUSIONS = [
    [/\{([^}]+)\}/g, '$1'],
    [/\s+(?:at|@)\s+/g, '@'],
    [/\[(?:at|@)\]/g, '@'],
    [/\((?:at|@)\)/g, '@'],
    [/\s+(?:dot|\.)\s+/g, '.'],
    [/\[(?:dot|\.)\]/g, '.'],
    [/\((?:dot|\.)\)/g, '.'],
    [/@@+/g, '@'],
    [/\.\.+/g, '.'],
    [/([a-z0-9.-]+)\s+([a-z]{2,})\s+([a-z]{2,})$/i, '$1.$2.$3'],
    [/([a-z0-9.-]+)\s+([a-z]{2,})$/i, '$1.$2'],
    [/\s*@\s*/g, '@'],
    [/\s*\.\s*/g, '.'],
    [/([^\s@]+)\s+([^\s@]+)/g, '$1$2'],
    [/ı/g, 'i'],
    [/а/g, 'a'],
    [/α/g, 'a'],
    [/å/g, 'a'],
    [/í/g, 'i'],
    [/ó/g, 'o'],
    [/[^\w.@+-]/g, ''],
  ];

  const EMAIL_REGEX_PATTERNS = [
    // Standard email format (with unicode support - Latin, Cyrillic)
    /[\w\u00C0-\u017F\u0400-\u04FF._%+-]+@[\w\u00C0-\u017F\u0400-\u04FF.-]+\.[\w\u00C0-\u017F\u0400-\u04FF]{2,}(?:\.[\w\u00C0-\u017F\u0400-\u04FF]{2,})?/g,
    // Email with optional spaces around @ and dots
    /[\w\u00C0-\u017F\u0400-\u04FF._%+-]+\s*@\s*[\w\u00C0-\u017F\u0400-\u04FF.-]+\s*\.\s*[\w\u00C0-\u017F\u0400-\u04FF]{2,}(?:\s*\.\s*[\w\u00C0-\u017F\u0400-\u04FF]{2,})?/g,
    // Email with spaces in local part: "ion tihon @ gmail .com"
    /[\w\u00C0-\u017F\u0400-\u04FF._%+-]+(?:\s+[\w\u00C0-\u017F\u0400-\u04FF._%+-]+)*\s*@\s*[\w\u00C0-\u017F\u0400-\u04FF.-]+\s*\.\s*[\w\u00C0-\u017F\u0400-\u04FF]{2,}(?:\s*\.\s*[\w\u00C0-\u017F\u0400-\u04FF]{2,})?/g,
    // Email with spaces in domain: "ion.tihon@ g m a i l . com"
    /[\w\u00C0-\u017F\u0400-\u04FF._%+-]+\s*@\s*[\w\u00C0-\u017F\u0400-\u04FF.-]+(?:\s+[\w\u00C0-\u017F\u0400-\u04FF.-]+)*\s*\.\s*[\w\u00C0-\u017F\u0400-\u04FF]+(?:\s+[\w\u00C0-\u017F\u0400-\u04FF]+)*(?:\s*\.\s*[\w\u00C0-\u017F\u0400-\u04FF]+(?:\s+[\w\u00C0-\u017F\u0400-\u04FF]+)*)?/g,
    // Obfuscated: "at" and "dot" as words (with spaces in parts)
    /[\w\u00C0-\u017F\u0400-\u04FF._%+-]+(?:\s+[\w\u00C0-\u017F\u0400-\u04FF._%+-]+)*\s+(?:at|@)\s+[\w\u00C0-\u017F\u0400-\u04FF.-]+(?:\s+[\w\u00C0-\u017F\u0400-\u04FF.-]+)*\s+(?:dot|\.)\s+[\w\u00C0-\u017F\u0400-\u04FF]+(?:\s+[\w\u00C0-\u017F\u0400-\u04FF]+)*(?:\s+(?:dot|\.)\s+[\w\u00C0-\u017F\u0400-\u04FF]+(?:\s+[\w\u00C0-\u017F\u0400-\u04FF]+)*)?/g,
    // Obfuscated: "at" without explicit "dot" before TLD: "ion.tihon at gmail com"
    /[\w\u00C0-\u017F\u0400-\u04FF._%+-]+(?:\s+[\w\u00C0-\u017F\u0400-\u04FF._%+-]+)*\s+(?:at|@)\s+[\w\u00C0-\u017F\u0400-\u04FF.-]+(?:\s+[\w\u00C0-\u017F\u0400-\u04FF.-]+)*\s+[\w\u00C0-\u017F\u0400-\u04FF]{2,}(?:\s+[\w\u00C0-\u017F\u0400-\u04FF]{2,})?/g,
    // Obfuscated: [at] and [dot] patterns
    /[\w\u00C0-\u017F\u0400-\u04FF._%+-]+\[(?:at|@)\][\w\u00C0-\u017F\u0400-\u04FF.-]+\[(?:dot|\.)\][\w\u00C0-\u017F\u0400-\u04FF]{2,}(?:\[(?:dot|\.)\][\w\u00C0-\u017F\u0400-\u04FF]{2,})?/g,
    // Obfuscated: (at) and (dot) patterns
    /[\w\u00C0-\u017F\u0400-\u04FF._%+-]+\((?:at|@)\)[\w\u00C0-\u017F\u0400-\u04FF.-]+\((?:dot|\.)\)[\w\u00C0-\u017F\u0400-\u04FF]{2,}(?:\((?:dot|\.)\)[\w\u00C0-\u017F\u0400-\u04FF]{2,})?/g,
    // Curly braces in local part: "ion{tihon}@gmail.com"
    /[\w\u00C0-\u017F\u0400-\u04FF._%+-]*\{[\w\u00C0-\u017F\u0400-\u04FF._%+-]+\}[\w\u00C0-\u017F\u0400-\u04FF._%+-]*@[\w\u00C0-\u017F\u0400-\u04FF.-]+\.[\w\u00C0-\u017F\u0400-\u04FF]{2,}(?:\.[\w\u00C0-\u017F\u0400-\u04FF]{2,})?/g,
    // Double @ and double dots: "ion.tihon@@gmail..com"
    /[\w\u00C0-\u017F\u0400-\u04FF._%+-]+@@[\w\u00C0-\u017F\u0400-\u04FF.-]+\.\.[\w\u00C0-\u017F\u0400-\u04FF]{2,}(?:\.\.[\w\u00C0-\u017F\u0400-\u04FF]{2,})?/g,
    // Emoji and special characters in domain (including emoji) - using unicode flag
    /[\w\u00C0-\u017F\u0400-\u04FF._%+-]+\s*@\s*[\w\u00C0-\u017F\u0400-\u04FF.\u{1F300}-\u{1F9FF}-]+\s*\.\s*[\w\u00C0-\u017F\u0400-\u04FF\u{1F300}-\u{1F9FF}]{2,}(?:\s*\.\s*[\w\u00C0-\u017F\u0400-\u04FF\u{1F300}-\u{1F9FF}]{2,})?/gu,
    // Punycode domains: "user@xn--gmil-4na.com"
    /[\w\u00C0-\u017F\u0400-\u04FF._%+-]+@xn--[\w-]+\.[\w\u00C0-\u017F\u0400-\u04FF]{2,}(?:\.[\w\u00C0-\u017F\u0400-\u04FF]{2,})?/g,
    // Hyphen in domain with brackets: "ion.tihon[at]g-mail.com"
    /[\w\u00C0-\u017F\u0400-\u04FF._%+-]+\[(?:at|@)\][\w\u00C0-\u017F\u0400-\u04FF.-]+\[(?:dot|\.)\][\w\u00C0-\u017F\u0400-\u04FF]{2,}(?:\[(?:dot|\.)\][\w\u00C0-\u017F\u0400-\u04FF]{2,})?/g,
  ];

  // Utility functions
  const applyReplacements = (text, replacements) =>
    replacements.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), text);

  const normalizeEmail = (email) =>
    applyReplacements(email.trim().toLowerCase(), UNICODE_CONFUSIONS).trim();

  const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const collectMatches = (text, patterns) =>
    [...new Set(patterns.flatMap(pattern => text.match(pattern) || []))];

  const findEmailsInText = (text) =>
    typeof text === 'string' ? collectMatches(text, EMAIL_REGEX_PATTERNS) : [];

  const findEmailsInObject = (obj, found = new Set()) => {
    if (obj === null || obj === undefined) return found;

    if (typeof obj === 'string') {
      findEmailsInText(obj).forEach(email => found.add(email));
    } else if (Array.isArray(obj)) {
      obj.forEach(item => findEmailsInObject(item, found));
    } else if (typeof obj === 'object') {
      Object.values(obj).forEach(value => findEmailsInObject(value, found));
    }

    return found;
  };

  const isEmailDismissed = (email) => {
    if (!window.__GPT_MAIL_GUARD_DISMISSALS) return false;

    const normalized = normalizeEmail(email);
    const dismissedUntil = window.__GPT_MAIL_GUARD_DISMISSALS[normalized];
    const now = window.__GPT_MAIL_GUARD_NOW || Date.now();

    return dismissedUntil && dismissedUntil > now;
  };

  const replaceEmail = (text, email, replacement) => {
    const escaped = escapeRegex(email);
    const regex = new RegExp('\\b' + escaped + '\\b', 'gi');
    return text.replace(regex, replacement);
  };

  const replaceEmailsSkipDismissed = (text, replacement) => {
    if (!text || typeof text !== 'string') return text;

    const emails = collectMatches(text, EMAIL_REGEX_PATTERNS);
    const uniqueEmails = [...new Set(emails.map(e => e.toLowerCase()))];

    return uniqueEmails.reduce((result, emailLower) => {
      const email = emails.find(e => e.toLowerCase() === emailLower);
      return isEmailDismissed(email) ? result : replaceEmail(result, email, replacement);
    }, text);
  };

  const anonymizeObject = (obj) => {
    if (obj === null || obj === undefined) return obj;
    if (typeof obj === 'string') return replaceEmailsSkipDismissed(obj, EMAIL_REPLACEMENT_TOKEN);
    if (Array.isArray(obj)) return obj.map(anonymizeObject);
    if (typeof obj === 'object') {
      return Object.fromEntries(
        Object.entries(obj).map(([key, value]) => [key, anonymizeObject(value)])
      );
    }
    return obj;
  };

  const tryParseJSON = (text) => {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  };

  const extractUrl = (input) =>
    typeof input === 'string' ? input :
    input instanceof URL ? input.href :
    input?.url || '';

  const extractMethod = (args) =>
    args[1]?.method || (args[0] instanceof Request ? args[0].method : 'GET');

  const isConversationRequest = (url, method) =>
    url.includes('/backend-api/f/conversation') ||
    url.includes('/backend-api/conversation') ||
    (url.includes('chatgpt.com') && method === 'POST');

  const createNotification = (url, method, body, modifiedBody, emails) => ({
    type: MESSAGE_TYPE,
    url,
    method,
    body,
    modifiedBody,
    emails,
  });

  const notifyContentScript = (notification) =>
    window.postMessage(notification, '*');

  const verifyNoEmails = (data, context) => {
    const found = findEmailsInObject(data);
    if (found.size > 0) {
      console.error(`[gpt-mail-guard-page] ❌ ERROR: Emails still found in ${context}!`, Array.from(found));
    }
  };

  const copyHeaders = (source) => {
    if (source.headers instanceof Headers) return new Headers(source.headers);
    if (source.headers) return source.headers;
    return undefined;
  };

  const ensureJSONContentType = (headers) => {
    if (headers instanceof Headers) {
      headers.set('Content-Type', 'application/json');
    } else if (headers) {
      headers['Content-Type'] = 'application/json';
    }
  };

  const processRequestBody = async (request) => {
    const body = await request.clone().text();
    const parsedBody = tryParseJSON(body);
    const foundEmails = findEmailsInObject(parsedBody || body);
    const allEmails = Array.from(foundEmails);

    if (allEmails.length === 0) return null;

    // Filter out dismissed emails - only process non-dismissed ones
    const nonDismissedEmails = allEmails.filter(email => !isEmailDismissed(email));

    console.log('[gpt-mail-guard-page] All emails:', allEmails);
    console.log('[gpt-mail-guard-page] Non-dismissed emails:', nonDismissedEmails);
    console.log('[gpt-mail-guard-page] Dismissals:', window.__GPT_MAIL_GUARD_DISMISSALS);

    // If all emails are dismissed, don't intercept the request
    if (nonDismissedEmails.length === 0) {
      console.log('[gpt-mail-guard-page] ✅ All emails dismissed, passing request through unchanged');
      return null;
    }

    const modifiedBody = parsedBody
      ? JSON.stringify(anonymizeObject(parsedBody))
      : replaceEmailsSkipDismissed(body, EMAIL_REPLACEMENT_TOKEN);

    // Verify modification happened - if body unchanged, all emails were dismissed
    if (modifiedBody === body) {
      console.log('[gpt-mail-guard-page] ✅ Body unchanged after anonymization, passing through');
      return null;
    }

    console.log('[gpt-mail-guard-page] 🔄 Request will be modified - found non-dismissed emails');
    verifyNoEmails(tryParseJSON(modifiedBody) || modifiedBody, 'request body');

    return { body, modifiedBody, parsedBody, emails: nonDismissedEmails };
  };

  const createModifiedRequest = (originalRequest, modifiedBody, parsedBody, url) => {
    const requestInit = {
      body: modifiedBody,
      method: originalRequest.method,
      redirect: originalRequest.redirect,
      referrer: originalRequest.referrer,
      referrerPolicy: originalRequest.referrerPolicy,
      mode: originalRequest.mode,
      credentials: originalRequest.credentials,
      cache: originalRequest.cache,
      signal: originalRequest.signal,
      headers: copyHeaders(originalRequest),
    };

    if (parsedBody) {
      ensureJSONContentType(requestInit.headers);
    }

    return new Request(url, requestInit);
  };

  const processFetchBody = (fetchOptions) => {
    if (!fetchOptions?.body) return null;

    const body = fetchOptions.body;
    let bodyStr = '';
    let parsedJson = null;
    let isJson = false;

    if (typeof body === 'string') {
      bodyStr = body;
      parsedJson = tryParseJSON(bodyStr);
      isJson = !!parsedJson;
    } else if (body instanceof FormData) {
      bodyStr = Array.from(body.entries()).map(([k, v]) => `${k}=${v}`).join('&');
    } else {
      parsedJson = body;
      bodyStr = JSON.stringify(body);
      isJson = true;
    }

    const foundEmails = findEmailsInObject(parsedJson || bodyStr);
    const allEmails = Array.from(foundEmails);

    if (allEmails.length === 0) return null;

    // Filter out dismissed emails - only process non-dismissed ones
    const nonDismissedEmails = allEmails.filter(email => !isEmailDismissed(email));

    // If all emails are dismissed, don't intercept the request
    if (nonDismissedEmails.length === 0) return null;

    let modifiedBody = bodyStr;
    let modifiedJson = parsedJson;

    if (isJson && parsedJson) {
      modifiedJson = anonymizeObject(parsedJson);
      modifiedBody = JSON.stringify(modifiedJson);
      verifyNoEmails(modifiedJson, 'JSON body');
    } else {
      modifiedBody = replaceEmailsSkipDismissed(bodyStr, EMAIL_REPLACEMENT_TOKEN);
    }

    // Verify modification happened - if body unchanged, all emails were dismissed
    if (modifiedBody === bodyStr || !modifiedBody.includes(EMAIL_REPLACEMENT_TOKEN)) {
      return null;
    }

    return { bodyStr, modifiedBody, modifiedJson, emails: nonDismissedEmails, originalBody: body };
  };

  const createModifiedFetchInit = (originalInit, processed) => {
    const modifiedInit = {
      ...originalInit,
      headers: copyHeaders(originalInit) || {},
    };

    if (originalInit?.headers) {
      if (originalInit.headers instanceof Headers) {
        modifiedInit.headers = new Headers(originalInit.headers);
      } else if (typeof originalInit.headers === 'object') {
        modifiedInit.headers = { ...originalInit.headers };
      }
    }

    if (typeof processed.originalBody === 'string') {
      modifiedInit.body = processed.modifiedBody;
    } else if (processed.originalBody instanceof FormData) {
      const newFormData = new FormData();
      processed.originalBody.forEach((value, key) => {
        const valueStr = typeof value === 'string' ? value : String(value);
        const modifiedValue = replaceEmailsSkipDismissed(valueStr, EMAIL_REPLACEMENT_TOKEN);
        newFormData.append(key, modifiedValue);
      });
      modifiedInit.body = newFormData;
    } else if (processed.modifiedJson) {
      modifiedInit.body = JSON.stringify(processed.modifiedJson);
      ensureJSONContentType(modifiedInit.headers);
    } else {
      modifiedInit.body = processed.modifiedBody;
    }

    verifyNoEmails(modifiedInit.body, 'final fetch body');

    return modifiedInit;
  };

  // Listen for dismissal updates from content script
  window.__GPT_MAIL_GUARD_DISMISSALS = {};
  window.__GPT_MAIL_GUARD_NOW = Date.now();

  window.addEventListener('__GPT_MAIL_GUARD_UPDATE_DISMISSALS', (event) => {
    if (event.detail) {
      window.__GPT_MAIL_GUARD_DISMISSALS = event.detail.dismissals || {};
      window.__GPT_MAIL_GUARD_NOW = event.detail.now || Date.now();
      console.log('[gpt-mail-guard-page] ✅ Dismissals updated:', Object.keys(window.__GPT_MAIL_GUARD_DISMISSALS).length, 'emails');
    }
  });

  // Intercept fetch
  const originalFetch = window.fetch;
  window.fetch = async function(...args) {
    const url = extractUrl(args[0]);
    const method = extractMethod(args);

    if (!isConversationRequest(url, method)) {
      return originalFetch.apply(this, args);
    }

    // Handle Request object
    if (args[0] instanceof Request) {
      const processed = await processRequestBody(args[0]);
      if (!processed) return originalFetch.apply(this, args);

      notifyContentScript(createNotification(url, method, processed.body, processed.modifiedBody, processed.emails));

      const newRequest = createModifiedRequest(args[0], processed.modifiedBody, processed.parsedBody, url);
      return originalFetch.call(this, newRequest, args[1]);
    }

    // Handle regular fetch call
    const processed = processFetchBody(args[1]);
    if (!processed) return originalFetch.apply(this, args);

    notifyContentScript(createNotification(url, method, processed.bodyStr, processed.modifiedBody, processed.emails));

    const modifiedInit = createModifiedFetchInit(args[1], processed);
    return originalFetch.call(this, args[0], modifiedInit).catch((error) => {
      console.error('[gpt-mail-guard-page] Fetch error:', error);
      throw error;
    });
  };

  // Intercept XHR
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function(method, url, ...rest) {
    this._gptMailGuardUrl = typeof url === 'string' ? url : url.href;
    this._gptMailGuardMethod = method;
    return originalXHROpen.apply(this, [method, url, ...rest]);
  };

  XMLHttpRequest.prototype.send = function(body) {
    if (!this._gptMailGuardUrl || !body) {
      return originalXHRSend.apply(this, [body]);
    }

    if (!isConversationRequest(this._gptMailGuardUrl, this._gptMailGuardMethod)) {
      return originalXHRSend.apply(this, [body]);
    }

    const bodyStr = typeof body === 'string' ? body : JSON.stringify(body);
    const parsedBody = tryParseJSON(bodyStr) || body;

    const foundEmails = findEmailsInObject(parsedBody);
    const allEmails = Array.from(foundEmails);

    if (allEmails.length === 0) {
      return originalXHRSend.apply(this, [body]);
    }

    // Filter out dismissed emails - only process non-dismissed ones
    const nonDismissedEmails = allEmails.filter(email => !isEmailDismissed(email));

    // If all emails are dismissed, don't intercept the request
    if (nonDismissedEmails.length === 0) {
      return originalXHRSend.apply(this, [body]);
    }

    const modifiedBodyToSend = (typeof parsedBody === 'object' && parsedBody !== null)
      ? JSON.stringify(anonymizeObject(parsedBody))
      : replaceEmailsSkipDismissed(String(body), EMAIL_REPLACEMENT_TOKEN);

    // Verify modification happened - if body unchanged, all emails were dismissed
    if (modifiedBodyToSend === bodyStr || !modifiedBodyToSend.includes(EMAIL_REPLACEMENT_TOKEN)) {
      return originalXHRSend.apply(this, [body]);
    }

    verifyNoEmails(tryParseJSON(modifiedBodyToSend), 'XHR body');

    notifyContentScript(createNotification(
      this._gptMailGuardUrl,
      this._gptMailGuardMethod,
      bodyStr,
      modifiedBodyToSend,
      nonDismissedEmails
    ));

    return originalXHRSend.apply(this, [modifiedBodyToSend]);
  };

  console.log('[gpt-mail-guard-page] ✅ Page interceptors installed');
})();