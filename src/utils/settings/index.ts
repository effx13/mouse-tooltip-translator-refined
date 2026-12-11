import { isEqual } from "es-toolkit";
import { storage } from "wxt/utils/storage";
import { engineInfos, normalizeEngineConfig, normalizeEngineList } from "@/translators/catalog";
import { langList } from "@/utils/lang";
import { migrateSettingsV2 } from "./migrate";
import { defaultSettings, type Settings } from "./schema";

export * from "./schema";

type StoredSettings = Partial<Settings>;

// created on first use: defining an item touches storage, which throws in a context
// without extension APIs (orphaned content scripts after an update, sandboxed frames)
const createItems = () => ({
  local: storage.defineItem<StoredSettings>("local:settings", {
    fallback: {},
    version: 2,
    migrations: { 2: migrateSettingsV2 },
  }),
  synced: storage.defineItem<StoredSettings>("sync:settings", { fallback: {} }),
});
let cachedItems: ReturnType<typeof createItems> | undefined;
const items = () => (cachedItems ??= createItems());

// API keys never leave the device; engineConfig is excluded whole because merge() overlays shallowly
const SYNC_EXCLUDE = [
  "syncSetting",
  "lastSettingTab",
  "engineConfig",
  "llmProviderSettings",
] as const;

const targetLangs: ReadonlySet<string> = new Set(Object.values(langList));

// browser locale -> a code of langList, which holds google's names for some languages
function parseLocaleLang(localeLang: string): string {
  let locale: Intl.Locale;
  try {
    locale = new Intl.Locale(localeLang).maximize();
  } catch {
    return "en";
  }
  const { language, script } = locale;
  if (language === "zh") return script === "Hant" ? "zh-TW" : "zh-CN";
  const convert: Record<string, string> = { he: "iw", jv: "jw", tl: "fil", nb: "no", nn: "no" };
  const lang = convert[language] ?? language;
  return targetLangs.has(lang) ? lang : "en";
}

export function getDefaults(): Settings {
  const defaults = defaultSettings();
  defaults.translateTarget = parseLocaleLang(navigator.language);
  return defaults;
}

function withoutDeviceKeys(settings: StoredSettings): StoredSettings {
  const copy = { ...settings };
  for (const key of SYNC_EXCLUDE) delete copy[key];
  return copy;
}

// the values other devices synced, which win over this device's
function remoteValues(local: StoredSettings, synced: StoredSettings): StoredSettings {
  // a device still on v1 writes llm* keys and a single translatorVendor: its migrated
  // engineConfig must not replace this device's keys, nor its guessed list our order
  const fromV1 = "translatorVendor" in synced;
  const remote = withoutDeviceKeys(migrateSettingsV2(synced));
  if (fromV1 && local.translatorEngines) delete remote.translatorEngines;
  return remote;
}

function merge(local: StoredSettings, synced: StoredSettings): Settings {
  const settings = { ...getDefaults(), ...local };
  if (settings.syncSetting) Object.assign(settings, remoteValues(local, synced));
  settings.translatorEngines = normalizeEngineList(settings.translatorEngines);
  settings.engineConfig = normalizeEngineConfig(settings.engineConfig);
  return settings;
}

export async function getSettings(): Promise<Settings> {
  const [local, synced] = await Promise.all([items().local.getValue(), items().synced.getValue()]);
  return merge(local, synced);
}

// apply a partial change and persist it
export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const before = await items().local.getValue();
  // start from what the other devices changed, or this write would undo it
  const remote =
    before.syncSetting || patch.syncSetting
      ? remoteValues(before, await items().synced.getValue())
      : {};
  const local = { ...before, ...remote, ...patch };
  await items().local.setValue(local);
  if (local.syncSetting) {
    const toSync = withoutDeviceKeys(local);
    // the browser limits how often sync is written
    if (isEqual(toSync, remote)) return getSettings();
    await items()
      .synced.setValue(toSync)
      .catch((error) => console.log(error)); // quota/unavailable
  }
  return getSettings();
}

// call `cb` with the fresh settings whenever either copy changes; returns unwatch
export function watchSettings(cb: (settings: Settings) => void): () => void {
  const refresh = async () => {
    try {
      cb(await getSettings());
    } catch (error) {
      // the extension was reloaded or updated under this page; nothing left to refresh
      console.log(error);
    }
  };
  const unwatchLocal = items().local.watch(refresh);
  const unwatchSync = items().synced.watch(refresh);
  return () => {
    unwatchLocal();
    unwatchSync();
  };
}

export async function resetSettings() {
  await items().local.removeValue();
  await items()
    .synced.removeValue()
    .catch(() => {});
}

const secretFields = new Map(
  engineInfos.map((info) => [
    info.id,
    info.fields.filter((field) => field.type === "password").map((field) => field.key),
  ]),
);

// the export file gets shared (bug reports), so API keys are left out
export async function exportSettings(): Promise<Settings> {
  const settings = await getSettings();
  const engineConfig = Object.fromEntries(
    Object.entries(settings.engineConfig).map(([id, config]) => {
      const secrets = secretFields.get(id) ?? [];
      return [
        id,
        Object.fromEntries(Object.entries(config ?? {}).filter(([key]) => !secrets.includes(key))),
      ];
    }),
  );
  const llmProviderSettings = Object.fromEntries(
    Object.entries(settings.llmProviderSettings).map(([provider, entry]) => [
      provider,
      Object.fromEntries(Object.entries(entry).filter(([key]) => key !== "apiKey")),
    ]),
  );
  return { ...settings, engineConfig, llmProviderSettings };
}

// exported files carry no API keys, so the stored ones are kept, unless the file would send
// them to another server
function keepStoredSecrets(imported: Settings, current: Settings) {
  for (const { id, fields } of engineInfos) {
    const next = imported.engineConfig[id];
    const stored = current.engineConfig[id];
    if (!next || !stored) continue;
    const urls = fields.filter((field) => field.type === "url").map((field) => field.key);
    if (urls.some((key) => next[key] !== stored[key])) continue;
    for (const key of secretFields.get(id) ?? []) {
      if (next[key] === undefined && stored[key] !== undefined) next[key] = stored[key];
    }
  }
  for (const [provider, next] of Object.entries(imported.llmProviderSettings)) {
    const stored = current.llmProviderSettings[provider];
    if (stored?.apiKey && next.apiKey === undefined && next.apiEndpoint === stored.apiEndpoint) {
      next.apiKey = stored.apiKey;
    }
  }
}

const sameType = (a: unknown, b: unknown) =>
  typeof a === typeof b && Array.isArray(a) === Array.isArray(b);

export async function importSettings(data: unknown) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("invalid settings file");
  }
  const known: Readonly<Record<string, unknown>> = getDefaults();
  const patch: Record<string, unknown> = {};
  // files exported before v2 still name a single translatorVendor
  for (const [key, value] of Object.entries(migrateSettingsV2(data))) {
    if (key in known && sameType(value, known[key])) patch[key] = value;
  }
  const current = await getSettings();
  const settings = patch as Partial<Settings>;
  if (settings.engineConfig) settings.engineConfig = normalizeEngineConfig(settings.engineConfig);
  keepStoredSecrets({ ...current, ...settings }, current);
  await updateSettings(settings);
}
