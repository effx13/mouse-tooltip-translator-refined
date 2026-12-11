import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Frame, Page } from "playwright";
import { buildEpub } from "../e2e/support/content.ts";
import {
  launchExtension,
  setStoredSettings,
  type ExtensionSession,
} from "../e2e/support/extension.ts";
import { offlineSettings, startFixtureServer } from "../e2e/support/server.ts";
import { chatTranslations, storeLocales, type StoreLocale } from "./storeContent.ts";

const OUT_DIR = path.resolve(import.meta.dirname, "../docs/store");
const SLIDE = { width: 1280, height: 800 };
const WINDOW = { width: 1080, height: 600 };
const CHAT = { width: 480, height: 460 };
const POPUP = { width: 420, height: 600 };
// narrow enough for a single column of text; shown enlarged to the window size
const READER = { width: 720, height: 400 };
// the tooltip fades in over 300ms
const SETTLE_MS = 700;

interface Point {
  x: number;
  y: number;
}

const server = await startFixtureServer();
const icon = await readFile(path.resolve(import.meta.dirname, "../src/assets/icon.svg"), "utf8");

server.reply = (text) => {
  const key = text.replace(/\s+/g, " ").trim();
  for (const locale of storeLocales) {
    const hit = Object.values(locale.hovered).find(([source]) => source === key);
    if (hit) return `${locale.source}\t${hit[1]}`;
    if (key === locale.chat.typed) return `${locale.chat.typedIn}\t${chatTranslations[key]}`;
  }
  throw new Error(`no translation for: ${key}`);
};

const dataUrl = (png: Buffer) => `data:image/png;base64,${png.toString("base64")}`;

const cursor = `<svg viewBox="0 0 24 32" width="26"><path d="M2 2v22l5.5-5 4 9.5 4.2-1.8-4-9.2H19z" fill="#111" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>`;

const slideHtml = (locale: StoreLocale, [title, sub]: readonly [string, string], body: string) =>
  `<!doctype html><html lang="${locale.id}"><head><meta charset="utf-8"><style>
    body { margin: 0; width: ${SLIDE.width}px; height: ${SLIDE.height}px; overflow: hidden; position: relative;
      background: linear-gradient(160deg, #2196f3, #0d47a1); color: #fff;
      font-family: Pretendard, "Segoe UI", "Malgun Gothic", sans-serif; }
    h1 { margin: 0; padding-top: 46px; text-align: center; font-size: 54px; line-height: 1.15; font-weight: 700; letter-spacing: -.02em; }
    .sub { margin: 14px 0 0; text-align: center; font-size: 25px; line-height: 1.3; font-weight: 500; color: #dcecfd; }
    .shot { position: absolute; display: block; box-shadow: 0 24px 60px rgba(3, 22, 58, .45); background: #fff; }
    .window { left: 100px; top: 200px; width: ${WINDOW.width}px; height: ${WINDOW.height}px; border-radius: 14px 14px 0 0; }
    .cursor { position: absolute; }
    .key { position: absolute; left: 50%; top: 440px; transform: translate(-50%, -50%); padding: 16px 20px 18px; border-radius: 14px;
      background: #fff; color: #0d47a1; font-size: 24px; font-weight: 700; white-space: nowrap;
      border-bottom: 6px solid #b9d6f5; box-shadow: 0 12px 30px rgba(3, 22, 58, .45); }
  </style></head><body><h1>${title}</h1><p class="sub">${sub}</p>${body}</body></html>`;

async function render(session: ExtensionSession, html: string, file: string, size = SLIDE) {
  const page = await session.context.newPage();
  // the captures are taken at 2x; the store wants exact pixels
  const cdp = await session.context.newCDPSession(page);
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    ...size,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await page.setContent(html);
  await page.evaluate(() =>
    Promise.all([document.fonts.ready, ...Array.from(document.images, (img) => img.decode())]),
  );
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "png",
    clip: { x: 0, y: 0, ...size, scale: 1 },
  });
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, Buffer.from(data, "base64"));
  await page.close();
}

async function withLocale<T>(
  locale: StoreLocale,
  viewport: { width: number; height: number },
  settings: Record<string, unknown>,
  run: (session: ExtensionSession, page: Page) => Promise<T>,
): Promise<T> {
  const session = await launchExtension({
    viewport,
    locale: locale.locale,
    deviceScaleFactor: 2,
  });
  try {
    await setStoredSettings(session.serviceWorker, settings);
    const page = await session.context.newPage();
    await page.bringToFront();
    return await run(session, page);
  } finally {
    await session.close();
  }
}

// where a sentence starts, in the coordinates of its own frame
const findSentence = (frame: Frame, sentence: string) =>
  frame.evaluate(
    (needle) => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        const start = node.data.replace(/\s/g, " ").indexOf(needle);
        if (start === -1) continue;
        const range = document.createRange();
        range.setStart(node, start);
        range.setEnd(node, start + needle.length);
        const { x, y, width, height } = range.getClientRects()[0] ?? new DOMRect();
        return { x, y, width, height };
      }
      return null;
    },
    sentence.slice(0, 18),
  );

async function hoverSentence(page: Page, sentence: string): Promise<Point> {
  for (const frame of page.frames()) {
    const rect = await findSentence(frame, sentence);
    if (!rect) continue;
    const element = frame.parentFrame() ? await frame.frameElement() : null;
    const origin = (await element?.boundingBox()) ?? { x: 0, y: 0 };
    const x = Math.round(origin.x + rect.x + rect.width + 90);
    const y = Math.round(origin.y + rect.y + rect.height / 2);
    await page.mouse.move(x - 40, y, { steps: 6 });
    await page.mouse.move(x, y, { steps: 6 });
    await page
      .locator("#mttContainer .mtt-root[data-state='visible']")
      .waitFor({ state: "attached" });
    await page.waitForTimeout(SETTLE_MS);
    return { x, y };
  }
  throw new Error(`not on the page: ${sentence}`);
}

const windowBody = (png: Buffer, at: Point, scale = 1) =>
  `<img class="shot window" src="${dataUrl(png)}"><div class="cursor" style="left:${100 + at.x * scale}px;top:${200 + at.y * scale}px">${cursor}</div>`;

const chatCard = (png: Buffer, left: number) =>
  `<img class="shot" src="${dataUrl(png)}" style="left:${left}px;top:224px;width:${CHAT.width}px;height:${CHAT.height}px;border-radius:14px">`;

const popupCard = (png: Buffer, left: number) =>
  `<img class="shot" src="${dataUrl(png)}" style="left:${left}px;top:200px;width:${POPUP.width}px;height:${POPUP.height}px;border-radius:14px 14px 0 0">`;

const tooltipSettings = (locale: StoreLocale, tooltipFontSize = 20) =>
  offlineSettings(server, {
    uiLanguage: locale.uiLanguage,
    translateTarget: locale.target,
    tooltipWidth: tooltipFontSize * 28,
    tooltipFontSize,
    mouseoverHighlightText: true,
  });

const articlePage = ({ article, source }: StoreLocale) =>
  `<!doctype html><html lang="${source}"><head><meta charset="utf-8"><style>
    body { margin: 0; background: #fff; color: #1f2328; font: 21px/1.7 Georgia, serif; }
    header { border-bottom: 1px solid #e5e5e5; font: 700 17px/56px "Segoe UI", sans-serif; text-align: center; }
    article { width: 800px; margin: 0 auto; padding-top: 34px; }
    .kicker { font: 600 16px/1 "Segoe UI", sans-serif; color: #a0522d; }
    h1 { font-size: 42px; line-height: 1.15; margin: 14px 0 12px; }
    .byline { font: 15px/1.4 "Segoe UI", sans-serif; color: #6e6a62; margin-bottom: 40px; }
    p { margin: 0 0 22px; }
  </style></head><body><header>${article.site}</header><article><div class="kicker">${article.kicker}</div>
  <h1>${article.title}</h1><div class="byline">${article.byline}</div>${article.paragraphs.map((p) => `<p>${p}</p>`).join("")}</article></body></html>`;

const chatPage = ({ chat, source }: StoreLocale) =>
  `<!doctype html><html lang="${source}"><head><meta charset="utf-8"><style>
    body { margin: 0; height: 100vh; display: flex; flex-direction: column; background: #f3f5f8; color: #1f2328; font: 21px/1.45 Pretendard, "Segoe UI", sans-serif; }
    header { background: #fff; border-bottom: 1px solid #e1e5eb; padding: 16px 24px; font-weight: 700; }
    main { flex: 1; padding: 22px 24px; display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }
    .m { background: #fff; border-radius: 18px; padding: 10px 18px; max-width: 340px; }
    footer { background: #fff; border-top: 1px solid #e1e5eb; padding: 18px 24px; }
    textarea { width: 100%; height: 96px; box-sizing: border-box; resize: none; border: 2px solid #1976d2; border-radius: 14px; padding: 13px 16px; font: inherit; outline: none; }
  </style></head><body><header>${chat.name}</header><main>${chat.messages.map((m) => `<div class="m">${m}</div>`).join("")}</main><footer><textarea spellcheck="false"></textarea></footer></body></html>`;

const paperPage = ({ paper, source }: StoreLocale) =>
  `<!doctype html><html lang="${source}"><head><meta charset="utf-8"><title>${paper.title}</title><style>
    body { margin: 0; font: 16px/1.6 "Times New Roman", serif; color: #111; }
    h1 { font-size: 26px; line-height: 1.25; margin: 0 0 8px; } .authors { color: #444; margin-bottom: 30px; }
    h2 { font-size: 18px; margin: 0 0 10px; } p { margin: 0 0 14px; }
  </style></head><body><h1>${paper.title}</h1><div class="authors">${paper.authors}</div><h2>${paper.heading}</h2>${paper.paragraphs.map((p) => `<p>${p}</p>`).join("")}</body></html>`;

async function shootLocale(locale: StoreLocale) {
  const out = (name: string) => path.join(OUT_DIR, locale.id, name);
  const { captions, hovered } = locale;

  await withLocale(locale, WINDOW, tooltipSettings(locale), async (session, page) => {
    server.html = articlePage(locale);
    await page.goto(`${server.origin}/page.html`);
    let at = await hoverSentence(page, hovered.article[0]);
    let body = windowBody(await page.screenshot(), at);
    await render(session, slideHtml(locale, captions.hover, body), out("1-hover.png"));

    await page.setContent(paperPage(locale));
    server.pdf = await page.pdf({
      // a tagged PDF carries its language
      tagged: true,
      width: "760px",
      height: "980px",
      margin: { top: "48px", bottom: "48px", left: "70px", right: "70px" },
    });
    const pdf = encodeURIComponent(`${server.origin}/sample.pdf`);
    await page.goto(session.extensionUrl(`pdf.html?file=${pdf}`));
    await page.locator(".textLayer span").first().waitFor();
    await page.waitForTimeout(SETTLE_MS);
    at = await hoverSentence(page, hovered.paper[0]);
    body = windowBody(await page.screenshot(), at);
    await render(session, slideHtml(locale, captions.pdf, body), out("3-pdf.png"));

    server.epub = buildEpub(locale.book);
    const epub = encodeURIComponent(`${server.origin}/sample.epub`);
    await setStoredSettings(session.serviceWorker, tooltipSettings(locale, 14));
    await page.setViewportSize(READER);
    await page.goto(session.extensionUrl(`reader.html?url=${epub}`));
    await page.waitForTimeout(2500);
    at = await hoverSentence(page, hovered.book[0]);
    body = windowBody(await page.screenshot(), at, WINDOW.width / READER.width);
    await render(session, slideHtml(locale, captions.ebook, body), out("4-ebook.png"));
  });

  const writing = { ...tooltipSettings(locale), writingLanguage: locale.chat.writeIn };
  await withLocale(locale, CHAT, writing, async (session, page) => {
    server.html = chatPage(locale);
    await page.goto(`${server.origin}/page.html`);
    const input = page.locator("textarea");
    await input.click();
    await input.pressSequentially(locale.chat.typed);
    const before = await page.screenshot({ caret: "initial" });
    await page.keyboard.press("AltRight");
    await page.waitForFunction(
      (text) => document.querySelector("textarea")?.value === text,
      chatTranslations[locale.chat.typed],
    );
    const after = await page.screenshot({ caret: "initial" });
    const body = `${chatCard(before, 70)}${chatCard(after, 730)}<div class="key">Right Alt</div>`;
    await render(session, slideHtml(locale, captions.writing, body), out("2-writing.png"));
  });

  const clean = { uiLanguage: locale.uiLanguage, translateTarget: locale.target };
  await withLocale(locale, POPUP, clean, async (session, page) => {
    await page.goto(session.extensionUrl("popup.html"));
    await page.getByRole("tab").first().waitFor();
    await page.waitForTimeout(SETTLE_MS);
    const main = await page.screenshot();
    await page.getByRole("tab").nth(1).click();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(SETTLE_MS);
    const engines = await page.screenshot();
    const body = `${popupCard(engines, 190)}${popupCard(main, 670)}`;
    await render(session, slideHtml(locale, captions.engines, body), out("5-engines.png"));
  });
}

const promoHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin: 0; width: 440px; height: 280px; overflow: hidden; position: relative; color: #fff;
    background: linear-gradient(160deg, #2196f3, #0d47a1); font-family: Pretendard, "Segoe UI", sans-serif; }
  .bubble { position: absolute; left: 112px; top: 38px; padding: 12px 24px 14px; border-radius: 14px; background: #fff; color: #0d47a1; font-size: 34px; font-weight: 700; letter-spacing: -.01em; }
  .bubble::after { content: ""; position: absolute; left: 96px; top: 100%; border: 12px solid transparent; border-top-color: #fff; border-bottom: 0; }
  .text { position: absolute; left: 112px; top: 122px; font: 400 40px/1.2 Georgia, serif; }
  .text mark { background: rgba(255, 255, 255, .25); color: inherit; border-radius: 4px; padding: 0 6px; margin: 0 -6px; }
  .cursor { position: absolute; left: 218px; top: 146px; }
  .name { position: absolute; left: 0; right: 0; bottom: 24px; display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 19px; font-weight: 600; }
  .name svg { width: 30px; height: 30px; border-radius: 7px; box-shadow: 0 0 0 1.5px rgba(255, 255, 255, .55); }
</style></head><body><div class="bubble">Hello, world</div><div class="text"><mark>Hola, mundo</mark></div>
<div class="cursor">${cursor}</div><div class="name">${icon}<span>Mouse Tooltip Translator Refined</span></div></body></html>`;

try {
  for (const locale of storeLocales) await shootLocale(locale);
  const session = await launchExtension();
  try {
    await render(session, promoHtml, path.join(OUT_DIR, "promo-440x280.png"), {
      width: 440,
      height: 280,
    });
    const logo = `<!doctype html><style>body{margin:0}svg{display:block;width:300px;height:300px}</style>${icon}`;
    const page = await session.context.newPage();
    await page.setContent(logo);
    await page
      .locator("svg")
      .screenshot({ path: path.join(OUT_DIR, "logo-300x300.png"), omitBackground: true });
  } finally {
    await session.close();
  }
  console.log(`store images written to ${path.relative(process.cwd(), OUT_DIR)}`);
} finally {
  await server.close();
}
