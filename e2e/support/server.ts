import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { articleHtml, buildEpub, buildPdf, fakeTranslate } from "./content.ts";

export interface FixtureServer {
  origin: string;
  llmEndpoint: string;
  // source texts the fake LLM was asked to translate, in order
  translated: string[];
  // how long the fake LLM takes to answer
  delayMs: number;
  // body of /page.html
  html: string;
  // files served as /sample.pdf and /sample.epub
  pdf: Buffer;
  epub: Buffer;
  // what the fake LLM answers: the source language, a tab, the translation
  reply: (text: string) => string;
  close: () => Promise<void>;
}

interface ChatRequest {
  messages?: { role: string; content: string }[];
}

async function readJson(req: IncomingMessage): Promise<ChatRequest> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function send(res: ServerResponse, status: number, type: string, body: string | Buffer) {
  res.writeHead(status, {
    "Content-Type": type,
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

// the localLlm engine wraps the source as "<instruction>\n<text>\n...\n</text>"
const sourceText = (body: ChatRequest) =>
  /<text>\n([\s\S]*)\n<\/text>/.exec(body.messages?.at(-1)?.content ?? "")?.[1] ?? "";

export async function startFixtureServer(): Promise<FixtureServer> {
  const translated: string[] = [];

  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "OPTIONS") return send(res, 204, "text/plain", "");
    if (req.method === "GET" && pathname === "/v1/models") {
      return send(res, 200, "application/json", JSON.stringify({ data: [{ id: "test" }] }));
    }
    if (req.method === "POST" && pathname === "/v1/chat/completions") {
      const text = sourceText(await readJson(req));
      translated.push(text);
      await sleep(fixture.delayMs);
      const content = fixture.reply(text);
      return send(
        res,
        200,
        "application/json",
        JSON.stringify({ choices: [{ message: { role: "assistant", content } }] }),
      );
    }
    if (pathname === "/" || pathname === "/article.html") {
      return send(res, 200, "text/html; charset=utf-8", articleHtml());
    }
    if (pathname === "/page.html") return send(res, 200, "text/html; charset=utf-8", fixture.html);
    if (pathname === "/sample.pdf") return send(res, 200, "application/pdf", fixture.pdf);
    if (pathname === "/sample.epub") return send(res, 200, "application/epub+zip", fixture.epub);
    return send(res, 404, "text/plain", "not found");
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("fixture server has no port");
  const { port } = address;
  const origin = `http://127.0.0.1:${port}`;
  const fixture: FixtureServer = {
    origin,
    llmEndpoint: `${origin}/v1`,
    translated,
    delayMs: 0,
    html: "",
    pdf: buildPdf(),
    epub: buildEpub(),
    reply: (text) => `en\t${fakeTranslate(text)}`,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
  return fixture;
}

// settings that route every translation to the fake server
export const offlineSettings = (server: FixtureServer, patch: Record<string, unknown> = {}) => ({
  translatorEngines: [{ id: "localLlm", enabled: true }],
  engineConfig: {
    localLlm: { provider: "custom", endpoint: server.llmEndpoint, model: "test" },
  },
  translateSource: "auto",
  translateTarget: "ko",
  tooltipWordDictionary: false,
  detectPDF: false,
  ...patch,
});
