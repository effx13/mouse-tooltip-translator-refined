import { sendApiRequest, type ApiRequest } from "../apiRequest";
import { getFieldValue } from "../catalog";
import { defineEngine, type EngineResponse } from "../engine";
import { required } from "../parse";

const papagoLangCode: Record<string, string> = {
  ar: "ar",
  en: "en",
  fa: "fa",
  fr: "fr",
  de: "de",
  hi: "hi",
  id: "id",
  it: "it",
  ja: "ja",
  ko: "ko",
  my: "mm",
  pt: "pt",
  ru: "ru",
  es: "es",
  th: "th",
  vi: "vi",
  "zh-CN": "zh-CN",
  "zh-TW": "zh-TW",
  auto: "auto",
};

// https://api.ncloud-docs.com/docs/ai-naver-papagonmt-translation
export const papagoApiUrl = "https://papago.apigw.ntruss.com/nmt/v1/translation";

export function buildPapagoApiRequest(
  text: string,
  sourceLang: string,
  targetLang: string,
  clientId: string,
  clientSecret: string,
): ApiRequest {
  return {
    method: "post",
    url: papagoApiUrl,
    headers: { "X-NCP-APIGW-API-KEY-ID": clientId, "X-NCP-APIGW-API-KEY": clientSecret },
    json: { source: sourceLang, target: targetLang, text },
  };
}

interface PapagoApiResponse {
  message?: { result?: { srcLangType?: string; translatedText?: string } };
}

export function parsePapagoApiResponse(res: PapagoApiResponse): EngineResponse {
  const result = required(res.message?.result, "papago result");
  return {
    targetText: required(result.translatedText, "papago translatedText"),
    detectedLang: result.srcLangType,
    transliteration: "",
  };
}

export default defineEngine(async (text, sourceLang, targetLang, { engineConfig }) => {
  const request = buildPapagoApiRequest(
    text,
    sourceLang,
    targetLang,
    getFieldValue(engineConfig, "papago", "clientId"),
    getFieldValue(engineConfig, "papago", "clientSecret"),
  );
  return parsePapagoApiResponse(await sendApiRequest<PapagoApiResponse>(request));
}, papagoLangCode);
