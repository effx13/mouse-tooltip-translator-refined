import { browser } from "wxt/browser";
import { pdfViewerUrl } from "@/utils/pdfViewer";
import { currentSettings } from "./settings";

const isLocalPdf = (url: string) => /^file:\/\/.*\.pdf(#.*)?$/i.test(url);

// local pdfs opened from disk / dropped into a tab
async function openLocalPdf(
  tabId: number,
  { status, url }: { status?: string; url?: string },
): Promise<void> {
  if (status !== "loading" || !url || !isLocalPdf(url)) return;
  if (!(await currentSettings()).detectPDF) return;
  // off by default; the viewer could not read the file
  if (!(await browser.extension.isAllowedFileSchemeAccess())) return;
  await browser.tabs.update(tabId, { url: pdfViewerUrl(url) });
}

interface PdfResponse {
  url: string;
  method: string;
  statusCode: number;
  responseHeaders?: { name: string; value?: string }[];
}

// a response the browser would show in its own pdf viewer
function isPdfResponse({ url, method, statusCode, responseHeaders }: PdfResponse): boolean {
  if (method !== "GET" || statusCode !== 200) return false;
  const header = (name: string) =>
    responseHeaders?.find((entry) => entry.name.toLowerCase() === name)?.value?.toLowerCase() ?? "";
  if (header("content-disposition").startsWith("attachment")) return false;
  const type = header("content-type").split(";")[0]?.trim();
  if (type === "application/octet-stream") return /\.pdf$/i.test(URL.parse(url)?.pathname ?? "");
  return type === "application/pdf";
}

export function registerPdfRedirects() {
  if (!import.meta.env.FIREFOX) {
    browser.tabs.onUpdated.addListener(openLocalPdf);
    return;
  }
  // Firefox extensions can't read file:// urls, so its own viewer keeps local pdfs. That viewer is
  // a privileged page we can't inject into (bugzilla 1454760), so swap web pdfs before it loads.
  // Chrome keeps the content-script takeover instead.
  browser.webRequest.onHeadersReceived.addListener(
    (async (details: PdfResponse) =>
      isPdfResponse(details) && (await currentSettings()).detectPDF
        ? { redirectUrl: pdfViewerUrl(details.url) }
        : // Firefox accepts a promise from a blocking listener; the Chrome typings don't
          {}) as never,
    { urls: ["http://*/*", "https://*/*"], types: ["main_frame"] },
    ["blocking", "responseHeaders"],
  );
}
