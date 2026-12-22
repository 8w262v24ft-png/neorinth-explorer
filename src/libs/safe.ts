import DOMPurify from 'dompurify';
import { marked } from 'marked';

// Texts from the chain (proposals, validators, transactions) can be written by anyone. Remove everything that could run code or imitate the page.
export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'iframe', 'dialog'],
    FORBID_ATTR: ['style', 'id', 'name'],
  });
}

/** Markdown text from the chain as clean HTML. */
export function renderMarkdown(text: string): string {
  return sanitizeHtml(marked.parse(text, { async: false, gfm: true, breaks: true }));
}

// Link to a website given on the chain: only http(s), everything else (javascript:, data: …) is no link.
export function safeUrl(url?: string): string | undefined {
  const v = String(url || '').trim();
  if (!v) return undefined;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined;
  } catch {
    return undefined;
  }
}
