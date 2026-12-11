import { fakeBrowser } from "wxt/testing/fake-browser";
import {
  defaultSettings,
  exportSettings,
  getSettings,
  importSettings,
  resetSettings,
  updateSettings,
  watchSettings,
  type Settings,
} from ".";

beforeEach(() => {
  fakeBrowser.reset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("settings storage", () => {
  test("an empty store reads as the defaults", async () => {
    const settings = await getSettings();
    const { translateTarget: _, ...rest } = settings;
    const { translateTarget: __, ...defaults } = defaultSettings();
    expect(rest).toEqual(defaults);
  });

  test.each([
    ["en-US", "en"],
    ["pt-BR", "pt"],
    ["zh-CN", "zh-CN"],
    ["zh-HK", "zh-TW"],
    ["zh-TW", "zh-TW"],
    ["he", "iw"],
    ["fil-PH", "fil"],
    ["nn-NO", "no"],
    ["tlh", "en"],
  ])("browser locale %s defaults the target to %s", async (locale, target) => {
    vi.spyOn(navigator, "language", "get").mockReturnValue(locale);
    expect((await getSettings()).translateTarget).toBe(target);
  });

  test("only the changed values are stored, merged over the defaults on read", async () => {
    const result = await updateSettings({ tooltipFontSize: 24, translateWhen: "select" });
    expect(result.tooltipFontSize).toBe(24);
    expect(result.tooltipWidth).toBe(defaultSettings().tooltipWidth);

    const { settings: stored } = await fakeBrowser.storage.local.get("settings");
    expect(stored).toEqual({ tooltipFontSize: 24, translateWhen: "select" });

    await updateSettings({ tooltipFontSize: 30 });
    expect((await getSettings()).translateWhen).toBe("select");
    expect((await getSettings()).tooltipFontSize).toBe(30);
  });

  test("nothing is mirrored to sync while sync is off", async () => {
    await updateSettings({ tooltipFontSize: 24 });
    expect(await fakeBrowser.storage.sync.get("settings")).toEqual({});
  });

  test("sync mirrors everything except device-only keys", async () => {
    await updateSettings({
      syncSetting: true,
      tooltipFontSize: 22,
      engineConfig: { deepl: { apiKey: "secret" }, localLlm: { apiKey: "secret" } },
      llmProviderSettings: { openai: { apiKey: "secret" } },
      lastSettingTab: "graphic",
    });
    const { settings: synced } = await fakeBrowser.storage.sync.get("settings");
    expect(synced).toEqual({ tooltipFontSize: 22 });
  });

  test("synced values apply on read only while sync is enabled locally", async () => {
    await fakeBrowser.storage.sync.set({ settings: { tooltipFontSize: 40, syncSetting: false } });
    expect((await getSettings()).tooltipFontSize).toBe(defaultSettings().tooltipFontSize);

    await updateSettings({ syncSetting: true, tooltipFontSize: 20 });
    await fakeBrowser.storage.sync.set({ settings: { tooltipFontSize: 40, syncSetting: false } });
    const settings = await getSettings();
    expect(settings.tooltipFontSize).toBe(40);
    // a synced copy can never turn sync off on this device
    expect(settings.syncSetting).toBe(true);
  });

  test("a write keeps what another device synced", async () => {
    await updateSettings({ syncSetting: true, tooltipFontSize: 20 });
    await fakeBrowser.storage.sync.set({ settings: { tooltipFontSize: 20, tooltipWidth: 500 } });
    await updateSettings({ translateWhen: "select" });
    const { settings: synced } = await fakeBrowser.storage.sync.get("settings");
    expect(synced).toEqual({ tooltipFontSize: 20, tooltipWidth: 500, translateWhen: "select" });
  });

  test("turning sync on adopts the synced values, turning it off keeps them", async () => {
    await fakeBrowser.storage.sync.set({ settings: { tooltipWidth: 500 } });
    await updateSettings({ tooltipWidth: 300, tooltipFontSize: 20 });
    expect(await updateSettings({ syncSetting: true })).toMatchObject({
      tooltipWidth: 500,
      tooltipFontSize: 20,
    });
    expect((await updateSettings({ syncSetting: false })).tooltipWidth).toBe(500);
  });

  test("watchSettings reports the merged settings after a change", async () => {
    const seen = vi.fn<(settings: Settings) => void>();
    const unwatch = watchSettings(seen);
    await updateSettings({ tooltipFontSize: 26 });
    await vi.waitFor(() =>
      expect(seen).toHaveBeenCalledWith(expect.objectContaining({ tooltipFontSize: 26 })),
    );
    unwatch();
  });

  test("reset clears both copies", async () => {
    await updateSettings({ syncSetting: true, tooltipFontSize: 22 });
    await resetSettings();
    expect(await fakeBrowser.storage.local.get("settings")).toEqual({});
    expect(await fakeBrowser.storage.sync.get("settings")).toEqual({});
    expect((await getSettings()).tooltipFontSize).toBe(defaultSettings().tooltipFontSize);
  });
});

describe("sync with an older device", () => {
  test("a v1 synced copy keeps this device's API keys and engine order", async () => {
    await updateSettings({
      syncSetting: true,
      engineConfig: { deepl: { apiKey: "local-key" } },
      translatorEngines: [{ id: "deepl", enabled: true }],
    });
    await fakeBrowser.storage.sync.set({
      settings: { translatorVendor: "bing", llmModel: "remote-model", tooltipFontSize: 30 },
    });
    const settings = await getSettings();
    expect(settings.engineConfig.deepl?.apiKey).toBe("local-key");
    expect(settings.translatorEngines[0]).toEqual({ id: "deepl", enabled: true });
    expect(settings.tooltipFontSize).toBe(30);
  });
});

describe("exportSettings", () => {
  test("leaves API keys out of the file", async () => {
    await updateSettings({
      engineConfig: { deepl: { apiKey: "secret" }, libreTranslate: { url: "https://lt.example" } },
      llmProviderSettings: { openai: { apiKey: "sk-secret", model: "gpt" } },
    });
    const exported = await exportSettings();
    expect(exported.engineConfig.deepl).toEqual({});
    expect(exported.engineConfig.libreTranslate).toEqual({ url: "https://lt.example" });
    expect(exported.llmProviderSettings.openai).toEqual({ model: "gpt" });
    expect(JSON.stringify(exported)).not.toContain("secret");
  });
});

describe("importSettings", () => {
  test("keeps known keys whose value type matches the default", async () => {
    await importSettings({
      tooltipFontSize: 30,
      mouseoverHighlightText: true,
      websiteExcludeList: ["a.com"],
      engineConfig: { deepl: { apiKey: "key" } },
    });
    const settings = await getSettings();
    expect(settings.tooltipFontSize).toBe(30);
    expect(settings.mouseoverHighlightText).toBe(true);
    expect(settings.websiteExcludeList).toEqual(["a.com"]);
    expect(settings.engineConfig).toEqual({ deepl: { apiKey: "key" } });
  });

  test("importing an exported file keeps the stored API keys", async () => {
    const before = await updateSettings({
      engineConfig: {
        deepl: { apiKey: "key" },
        localLlm: { endpoint: "http://a/v1", model: "m", apiKey: "sk" },
      },
      llmProviderSettings: { openai: { apiEndpoint: "http://a/v1", apiKey: "sk" } },
    });
    await importSettings(JSON.parse(JSON.stringify(await exportSettings())));
    const after = await getSettings();
    expect(after.engineConfig).toEqual(before.engineConfig);
    expect(after.llmProviderSettings).toEqual(before.llmProviderSettings);
  });

  test("a file pointing at another server doesn't get the stored API key", async () => {
    await updateSettings({ engineConfig: { localLlm: { endpoint: "http://a/v1", apiKey: "sk" } } });
    await importSettings({ engineConfig: { localLlm: { endpoint: "http://evil/v1" } } });
    expect((await getSettings()).engineConfig.localLlm).toEqual({ endpoint: "http://evil/v1" });
  });

  test("a v1 export file keeps its engine choice and LLM setup", async () => {
    await importSettings({
      translatorVendor: "localLlm",
      fallbackTranslatorEngine: true,
      llmApiEndpoint: "http://localhost:1234/v1",
      llmModel: "qwen",
    });
    const settings = await getSettings();
    expect(settings.translatorEngines.filter((e) => e.enabled).map((e) => e.id)).toEqual([
      "localLlm",
    ]);
    expect(settings.engineConfig.localLlm).toEqual({
      endpoint: "http://localhost:1234/v1",
      model: "qwen",
    });
  });

  test("drops unknown keys and mismatched types", async () => {
    await importSettings({
      notASetting: 1,
      tooltipFontSize: "30",
      mouseoverHighlightText: "yes",
      translatorEngines: "google",
      websiteExcludeList: {},
      importSetting: "button",
    });
    const { settings: stored } = await fakeBrowser.storage.local.get("settings");
    expect(stored).toEqual({});
  });

  test("rejects anything that is not a plain object", async () => {
    await expect(importSettings(null)).rejects.toThrow("invalid settings file");
    await expect(importSettings([{ tooltipFontSize: 30 }])).rejects.toThrow(
      "invalid settings file",
    );
    await expect(importSettings("{}")).rejects.toThrow("invalid settings file");
  });
});
