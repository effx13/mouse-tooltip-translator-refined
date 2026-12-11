import type { TranslateResult } from "@/utils/messaging";
import type { Settings } from "@/utils/settings";

export interface EngineResponse {
  targetText?: string;
  detectedLang?: string;
  transliteration?: string;
  dict?: string;
}

export type EngineResult = TranslateResult;

export type EngineRequest = (
  text: string,
  sourceLang: string,
  targetLang: string,
  settings: Settings,
) => Promise<EngineResponse | undefined>;

export interface Engine {
  // throws or resolves undefined when it failed; the caller moves on to the next engine
  translate(
    text: string,
    sourceLang: string,
    targetLang: string,
    settings: Settings,
  ): Promise<EngineResult | undefined>;
}

// app code <-> engine code; when several app codes share one engine code it decodes to itself if it is one of them
export function defineEngine(
  request: EngineRequest,
  langCodes: Record<string, string> = {},
): Engine {
  const encodeMap = new Map(Object.entries(langCodes));
  const decodeMap = new Map(
    Object.entries(langCodes).map(([app, code]) => [code, langCodes[code] === code ? code : app]),
  );
  const encode = (lang: string) => encodeMap.get(lang) ?? lang;
  const decode = (lang: string | undefined) => (lang ? (decodeMap.get(lang) ?? lang) : "");

  return {
    async translate(text, sourceLang, targetLang, settings) {
      const res = await request(text, encode(sourceLang), encode(targetLang), settings);
      if (!res) return undefined;
      return {
        targetText: res.targetText ?? "",
        transliteration: res.transliteration,
        dict: res.dict,
        sourceLang: decode(res.detectedLang),
        targetLang,
      };
    },
  };
}

// the official API once its key is configured, the free web endpoint otherwise
export function preferApi(
  web: Engine,
  api: Engine,
  useApi: (settings: Settings) => boolean,
): Engine {
  return {
    translate: (text, sourceLang, targetLang, settings) =>
      (useApi(settings) ? api : web).translate(text, sourceLang, targetLang, settings),
  };
}
