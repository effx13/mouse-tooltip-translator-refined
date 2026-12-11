const writingField =
  'input[type="text"], input[type="search"], input:not([type]), textarea, [role=textbox]';

export const isPdfViewer = () =>
  location.protocol.endsWith("-extension:") && location.pathname === "/pdf.html";

export const isEbookReader = () =>
  location.protocol.endsWith("-extension:") && location.pathname === "/reader.html";

export const isBookFusion = () => location.hostname === "reader.bookfusion.com";

export const isGoogleDoc = () =>
  location.href.startsWith("https://docs.google.com/document") ||
  location.href.startsWith("https://docs.google.com/presentation");

// Chromium has Range.expand(); Firefox needs the Intl.Segmenter path
export const hasRangeExpand = () => "expand" in Range.prototype;

export const isPdfDocument = () => document.contentType === "application/pdf";

function isInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

// frames are filtered by the page that embeds them; Firefox has no ancestorOrigins, and a
// referrer can be withheld
export function getCurrentUrl(): string {
  if (!isInIframe()) return location.href;
  const origins: DOMStringList | undefined = location.ancestorOrigins;
  const top = origins?.item(origins.length - 1);
  return top && top !== "null" ? top : document.referrer;
}

export function getActiveElement(root: Document | ShadowRoot = document): Element | null {
  const active = root.activeElement;
  if (active?.shadowRoot) return getActiveElement(active.shadowRoot);
  return active;
}

export function getFocusedWritingBox(): Element | null {
  const active = getActiveElement();
  if (!active) return null;
  const editable = active instanceof HTMLElement && active.isContentEditable;
  return editable || active.matches(writingField) ? active : null;
}

export function getAllShadows(root: ParentNode | null = document.body): ShadowRoot[] {
  if (!root) return [];
  const shadows: ShadowRoot[] = [];
  for (const el of root.querySelectorAll("*")) {
    if (el.shadowRoot) shadows.push(el.shadowRoot, ...getAllShadows(el.shadowRoot));
  }
  return shadows;
}

export const isCharKey = (code: string) => /Key|Digit|Numpad|Space/.test(code);

export const onDomReady = () =>
  new Promise<void>((resolve) => {
    if (document.readyState !== "loading") resolve();
    else document.addEventListener("DOMContentLoaded", () => resolve(), { once: true });
  });
