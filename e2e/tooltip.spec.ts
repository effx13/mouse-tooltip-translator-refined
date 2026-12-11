import type { Page } from "@playwright/test";
import { fakeTranslate, PULL_QUOTE } from "./support/content.ts";
import { expect, test } from "./fixtures.ts";

const FIRST_SENTENCE = "Across Europe, overnight trains are making a quiet comeback.";

const tooltip = (page: Page) => page.locator("#mttContainer .mtt-root");

test.beforeEach(async ({ page, server, useOfflineSettings }) => {
  await useOfflineSettings();
  await page.goto(`${server.origin}/article.html`);
  await page.bringToFront();
});

test("hovering a sentence shows its translation in the tooltip", async ({ page, server }) => {
  const paragraph = page.locator("article p").first();
  const box = await paragraph.boundingBox();
  if (!box) throw new Error("paragraph is not rendered");
  await page.mouse.move(box.x + 40, box.y + 12, { steps: 5 });
  await page.mouse.move(box.x + 90, box.y + 14, { steps: 5 });

  await expect(tooltip(page)).toHaveAttribute("data-state", "visible");
  await expect(tooltip(page)).toHaveText(fakeTranslate(FIRST_SENTENCE));
  expect(server.translated).toContain(FIRST_SENTENCE);

  // a left click dismisses it until the mouse moves again
  await page.mouse.down();
  await page.mouse.up();
  await expect(tooltip(page)).toHaveAttribute("data-state", "hidden");
});

test("selecting text shows the translation of the selection", async ({ page, server }) => {
  const quote = page.locator("#quote");
  await quote.click({ clickCount: 3 });

  await expect(tooltip(page)).toHaveAttribute("data-state", "visible");
  await expect(tooltip(page)).toHaveText(fakeTranslate(PULL_QUOTE));
  expect(server.translated).toContain(PULL_QUOTE);

  // it sits next to the cursor on the quote, not at a stale spot from before the click
  const quoteBox = await quote.boundingBox();
  const tipBox = await tooltip(page).locator(".mtt-box").boundingBox();
  if (!quoteBox || !tipBox) throw new Error("quote or tooltip is not rendered");
  expect(Math.abs(tipBox.y + tipBox.height - quoteBox.y - quoteBox.height / 2)).toBeLessThan(80);
});

test("the writing key replaces the typed text with its translation", async ({ page }) => {
  const box = page.locator("#writing");
  await box.click();
  await box.pressSequentially(FIRST_SENTENCE);
  await page.keyboard.press("AltRight");
  await expect(box).toHaveValue(fakeTranslate(FIRST_SENTENCE));
});

async function hoverFirst(page: Page, selector: string) {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`${selector} is not rendered`);
  await page.mouse.move(box.x + 40, box.y + 12, { steps: 5 });
  await page.mouse.move(box.x + 90, box.y + 14, { steps: 5 });
}

test("a click drops the translation still on its way, and moving again brings it back", async ({
  page,
  server,
}) => {
  server.delayMs = 800;
  await hoverFirst(page, "article p");
  await expect.poll(() => server.translated.length).toBe(1);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(1200);
  await expect(page.locator("#mttContainer .mtt-root[data-state='visible']")).toHaveCount(0);

  await page.mouse.move(400, 400, { steps: 3 });
  await hoverFirst(page, "article p");
  await expect(tooltip(page)).toHaveAttribute("data-state", "visible");
});

test("selecting a whole long page sends nothing", async ({ page, server }) => {
  server.html = `<p>${"The quick brown fox jumps over the lazy dog. ".repeat(100)}</p>`;
  await page.goto(`${server.origin}/page.html`);
  await page.keyboard.press("Control+A");
  // the selection settles after 700ms
  await page.waitForTimeout(1500);
  expect(server.translated).toHaveLength(0);
});

test("a page that turns spellcheck off is not taken for a text field", async ({ page, server }) => {
  server.html = `<body spellcheck="false"><p>${FIRST_SENTENCE}</p></body>`;
  await page.goto(`${server.origin}/page.html`);
  await page.keyboard.press("AltRight");
  await page.waitForTimeout(500);
  expect(server.translated).toHaveLength(0);
  await hoverFirst(page, "p");
  await expect(tooltip(page)).toHaveText(fakeTranslate(FIRST_SENTENCE));
});

test("page translation keeps the spaces around inline elements", async ({
  page,
  server,
  useOfflineSettings,
}) => {
  await useOfflineSettings({ keyDownTranslatePage: "AltLeft" });
  server.html = "<p>Click <a href='#'>here</a> to go</p>";
  await page.goto(`${server.origin}/page.html`);
  await page.keyboard.press("AltLeft");
  await expect(page.locator("p")).toHaveText("[ko] Click [ko] here [ko] to go");
  // a press while the run winds down would only cancel it
  await page.waitForTimeout(500);
  await page.keyboard.press("AltLeft");
  await expect(page.locator("p")).toHaveText("Click here to go");
});

test("an excluded site gets no tooltip", async ({ page, server, useOfflineSettings }) => {
  await useOfflineSettings({ websiteExcludeList: ["127.0.0.1"] });
  await page.reload();
  const box = await page.locator("article p").first().boundingBox();
  if (!box) throw new Error("paragraph is not rendered");
  await page.mouse.move(box.x + 40, box.y + 12, { steps: 5 });
  await page.mouse.move(box.x + 90, box.y + 14, { steps: 5 });
  await page.locator("#quote").click({ clickCount: 3 });
  // give a translation round-trip time to (not) happen
  await page.waitForTimeout(1000);
  expect(server.translated).toHaveLength(0);
  await expect(page.locator("#mttContainer")).toHaveCount(0);
});
