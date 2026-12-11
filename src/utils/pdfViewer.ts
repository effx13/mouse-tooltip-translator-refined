import { browser } from "wxt/browser";

// the fragment (#page=3) goes on the viewer's own url
export function pdfViewerUrl(file: string) {
  const hashAt = file.indexOf("#");
  const url = hashAt < 0 ? file : file.slice(0, hashAt);
  const hash = hashAt < 0 ? "" : file.slice(hashAt);
  return `${browser.runtime.getURL("/pdf.html")}?file=${encodeURIComponent(url)}${hash}`;
}
