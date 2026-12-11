import { browser } from "wxt/browser";
import { storage } from "wxt/utils/storage";
import { t } from "@/utils/i18n";
import { sendMessage } from "@/utils/messaging";
import { truncate } from "@/utils/text";

interface RecentTooltip {
  source: string;
  target: string;
}

// in storage: Chrome stops the service worker after 30 idle seconds, and the menu outlives it
const recentTooltip = storage.defineItem<RecentTooltip>("session:recentTooltip", {
  fallback: { source: "", target: "" },
});

let menuUpdate = Promise.resolve();

async function showCopyMenu(target: string) {
  await browser.contextMenus.removeAll();
  browser.contextMenus.create({
    id: "copy",
    title: `${t("Copy")}: ${truncate(target, 20)}`,
    contexts: ["all"],
  });
}

// serialized: two tooltips in a row would both clear the menu, then both create "copy"
export function rememberTooltip(sourceText: string, targetText: string) {
  menuUpdate = menuUpdate
    .then(() => recentTooltip.setValue({ source: sourceText, target: targetText }))
    .then(() => showCopyMenu(targetText))
    .catch((error) => console.log(error));
  return menuUpdate;
}

async function copyOnActiveTab(part: keyof RecentTooltip) {
  const text = (await recentTooltip.getValue())[part];
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab?.id == null || !text) return;
  await sendMessage("copyText", text, tab.id).catch((error) => console.log(error));
}

const clearMenu = () => void browser.contextMenus.removeAll();

export function registerCopyListeners() {
  browser.contextMenus.onClicked.addListener((info) => {
    if (info.menuItemId === "copy") void copyOnActiveTab("target");
  });
  browser.commands.onCommand.addListener((command) => {
    if (command === "copy-translated-text") void copyOnActiveTab("target");
    // hotkey only
    if (command === "copy-source-text") void copyOnActiveTab("source");
  });
  // the menu shows the last tooltip of the tab that was active
  browser.tabs.onActivated.addListener(clearMenu);
  browser.tabs.onRemoved.addListener(clearMenu);
  // the menu survives a browser restart, the session storage doesn't
  browser.runtime.onStartup.addListener(clearMenu);
}
