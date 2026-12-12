# mouse-tooltip-translator-refined

## 1.1.1

### Patch Changes

- [`b56af15`](https://github.com/effx13/mouse-tooltip-translator-refined/commit/b56af15467e9ee1d17bfdc7f4e597573fd073d25) Thanks [@effx13](https://github.com/effx13)! - PDF viewer: highlights and tooltips line up with the text when the extension is set to Korean, Japanese or Chinese.

## 1.1.0

### Minor Changes

- [`23f8e71`](https://github.com/effx13/mouse-tooltip-translator-refined/commit/23f8e7117b9697174b1e4799254b50676a8190b4) Thanks [@effx13](https://github.com/effx13)! - **Engines**
  
  - Removed engines whose service no longer answers: Kakao, Baidu, Google Web, Google Web Image and the browser's built-in translator. The next engine in your list takes over; if a removed one was the only engine you had on, turn on another in the Engines tab.
  - DeepL and Papago now need your own API key. Their free web access stopped working reliably.
  - LLM engine: slow models get up to 28 seconds, models that reject `temperature` work, and the Anthropic API can be used directly. The retired GitHub Models preset is gone.
  - Bing: Kurdish works, and a rejected session recovers by itself.
  
  **Tooltip and typing**
  
  - A slow translation no longer shows up over text you have already moved away from, and clicking the same text again shows its tooltip again.
  - On keyboards where Right Alt is AltGr, it only types characters by default and no longer translates the text field. To translate with it, turn off *Ignore AltGr Modifier* under Settings → Keyboard, or pick another key there.
  - Translating a text field works in Firefox, and buttons and other non-text inputs are left alone.
  - Page translation keeps the spaces between words and links.
  - Right-to-left text is now detected correctly for every language.
  - Very long selections are cut to 3000 characters before they are sent.
  
  **PDF**
  
  - Firefox: web PDFs open in the viewer even when the address doesn't end in `.pdf`.
  - Chrome: a local PDF opens in the viewer only when the extension may read local files.
  - Links to a page inside a PDF (`#page=3`) open at that page.
  
  **Settings and privacy**
  
  - Translations made in private windows are never cached.
  - Sync no longer lets one device overwrite newer settings from another.
  - Importing settings keeps the API keys you already have.
  - The first-run language is right for more browser languages, such as Hong Kong Chinese, Filipino and Norwegian.
  - The copy menu and keyboard shortcut names follow your language, and copying works after the browser puts the extension to sleep.
  
  **Firefox** now requires version 140 or later.
