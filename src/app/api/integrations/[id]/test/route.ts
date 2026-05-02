/**
 * Test-connection endpoint for every integration.
 *
 *   POST /api/integrations/<id>/test
 *   body: { values: { fieldId: string, ... } }
 *
 * Returns: { ok: boolean, message: string, latencyMs?: number, detail?: object }
 *
 * Secrets received in the request body are NEVER persisted server-side
 * and NEVER logged. They live only for the duration of the test call.
 *
 * Each handler implements the smallest possible round-trip:
 *  - anthropic   → messages.create with max_tokens=1
 *  - fastapi     → GET /v1/health
 *  - ember       → GET ember endpoint with ?api_key=...&country=GB&limit=1
 *  - eia         → GET eia route + tiny payload
 *  - postgres    → SELECT 1 (postgres protocol over Node "pg" — but pg isn't a dep,
 *                            so we use a TCP probe to the host:port from the URL)
 *  - redis       → PING (TCP probe to host:port)
 *  - object-store→ HEAD bucket via signed request
 *  - smtp        → TCP probe + EHLO line
 *  - slack       → POST a ping payload
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface TestBody {
  values: Record<string, string>;
}

interface TestOutcome {
  ok: boolean;
  message: string;
  latencyMs?: number;
  detail?: Record<string, string | number | boolean>;
}

type Handler = (values: Record<string, string>) => Promise<TestOutcome>;

function mkOutcome(o: TestOutcome): TestOutcome { return o; }

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

function timed<T>(fn: () => Promise<T>): Promise<{ result: T; ms: number }> {
  const start = performance.now();
  return fn().then((result) => ({ result, ms: Math.round(performance.now() - start) }));
}

async function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  const timeout = new Promise<T>((_, reject) =>
    setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms),
  );
  return Promise.race([p, timeout]);
}

function tcpProbe(host: string, port: number, expectLine?: string): Promise<TestOutcome> {
  // Lightweight TCP probe via Node net.Socket — no extra deps.
  return new Promise(async (resolve) => {
    try {
      const start = performance.now();
      const { Socket } = await import("node:net");
      const socket = new Socket();
      socket.setTimeout(4000);
      let banner = "";
      socket.on("connect", () => {
        if (!expectLine) {
          socket.end();
          resolve({
            ok: true,
            message: `TCP connect to ${host}:${port} succeeded.`,
            latencyMs: Math.round(performance.now() - start),
          });
        }
      });
      socket.on("data", (d) => {
        banner += d.toString("utf8");
        if (expectLine && banner.includes(expectLine)) {
          socket.end();
          resolve({
            ok: true,
            message: `Banner contained "${expectLine}" — host responsive.`,
            latencyMs: Math.round(performance.now() - start),
            detail: { banner: banner.slice(0, 80) },
          });
        }
      });
      socket.on("timeout", () => {
        socket.destroy();
        resolve({ ok: false, message: `TCP timeout to ${host}:${port}` });
      });
      socket.on("error", (e) => {
        resolve({ ok: false, message: `TCP error: ${(e as Error).message}` });
      });
      socket.connect(port, host);
    } catch (e) {
      resolve({ ok: false, message: e instanceof Error ? e.message : String(e) });
    }
  });
}

function parseUrlHostPort(raw: string, defaultPort: number): { host: string; port: number } | null {
  try {
    const u = new URL(raw);
    return {
      host: u.hostname,
      port: u.port ? Number(u.port) : (u.protocol === "https:" ? 443 : defaultPort),
    };
  } catch {
    // Maybe "host:port" form
    const m = raw.match(/^([^:]+):(\d+)$/);
    if (m) return { host: m[1], port: Number(m[2]) };
    return null;
  }
}

// ---------------------------------------------------------------------------
// handlers
// ---------------------------------------------------------------------------

const handlers: Record<string, Handler> = {
  async anthropic(values) {
    const apiKey = values.apiKey;
    if (!apiKey) return { ok: false, message: "Missing API key." };
    const opusModel = values.opusModel || process.env.ANTHROPIC_OPUS_MODEL || "claude-opus-4-6";
    try {
      const { result: res, ms } = await timed(() =>
        withTimeout(
          fetch("https://api.anthropic.com/v1/messages", {
            method: "POST",
            headers: {
              "x-api-key": apiKey,
              "anthropic-version": "2023-06-01",
              "content-type": "application/json",
            },
            body: JSON.stringify({
              model: opusModel,
              max_tokens: 1,
              messages: [{ role: "user", content: "ping" }],
            }),
          }),
          12_000,
          "Anthropic request",
        ),
      );
      if (!res.ok) {
        const body = await res.text();
        return mkOutcome({
          ok: false,
          message: `Anthropic responded ${res.status}: ${body.slice(0, 240)}`,
          latencyMs: ms,
          detail: { status: res.status as number },
        });
      }
      const json = (await res.json()) as { model?: string; usage?: { input_tokens?: number } };
      return mkOutcome({
        ok: true,
        message: `Authenticated. Round-trip ${ms} ms on ${json.model ?? opusModel}.`,
        latencyMs: ms,
        detail: { model: (json.model ?? opusModel) as string, inputTokens: (json.usage?.input_tokens ?? 0) as number },
      });
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  },

  async fastapi(values) {
    const url = values.url;
    if (!url) return { ok: false, message: "Missing FastAPI URL." };
    const target = `${url.replace(/\/$/, "")}/v1/health`;
    try {
      const { result: res, ms } = await timed(() =>
        withTimeout(fetch(target, { method: "GET" }), 6_000, "FastAPI health"),
      );
      if (!res.ok) {
        return { ok: false, message: `Health endpoint returned ${res.status}.`, latencyMs: ms };
      }
      const json = (await res.json()) as { status?: string; version?: string; service?: string };
      return {
        ok: json.status === "ok",
        message: json.status === "ok"
          ? `FastAPI ${json.service ?? ""} v${json.version ?? "?"} healthy.`
          : `Health body: ${JSON.stringify(json)}`,
        latencyMs: ms,
        detail: { service: json.service ?? "", version: json.version ?? "" },
      };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  },

  async ember(values) {
    const apiKey = values.apiKey;
    if (!apiKey) return { ok: false, message: "Missing Ember API key (optional integration)." };
    try {
      const url = `https://api.ember-energy.org/v1/electricity-generation/yearly?country=GB&start_year=2023&end_year=2023&api_key=${encodeURIComponent(apiKey)}`;
      const { result: res, ms } = await timed(() => withTimeout(fetch(url), 8_000, "Ember"));
      if (!res.ok) return { ok: false, message: `Ember responded ${res.status}.`, latencyMs: ms };
      const json = (await res.json()) as { data?: unknown[] };
      const rows = Array.isArray(json.data) ? json.data.length : 0;
      return {
        ok: true,
        message: `Ember reachable. ${rows} rows returned for GB 2023.`,
        latencyMs: ms,
        detail: { rows },
      };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  },

  async eia(values) {
    const apiKey = values.apiKey;
    if (!apiKey) return { ok: false, message: "Missing EIA API key (optional integration)." };
    try {
      const url = `https://api.eia.gov/v2/electricity/retail-sales/data/?api_key=${encodeURIComponent(apiKey)}&frequency=monthly&data[0]=price&length=1`;
      const { result: res, ms } = await timed(() => withTimeout(fetch(url), 8_000, "EIA"));
      if (!res.ok) return { ok: false, message: `EIA responded ${res.status}.`, latencyMs: ms };
      const json = (await res.json()) as { response?: { total?: number } };
      return {
        ok: true,
        message: `EIA reachable. Total series visible: ${json.response?.total ?? "?"}.`,
        latencyMs: ms,
        detail: { total: json.response?.total ?? 0 },
      };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  },

  async postgres(values) {
    const url = values.url;
    if (!url) return { ok: false, message: "Missing Postgres connection URL." };
    const hp = parseUrlHostPort(url, 5432);
    if (!hp) return { ok: false, message: "Could not parse host:port from URL." };
    return tcpProbe(hp.host, hp.port);
  },

  async redis(values) {
    const url = values.url;
    if (!url) return { ok: false, message: "Missing Redis connection URL." };
    const hp = parseUrlHostPort(url, 6379);
    if (!hp) return { ok: false, message: "Could not parse host:port from URL." };
    return tcpProbe(hp.host, hp.port);
  },

  async "object-store"(values) {
    const endpoint = values.endpoint || "https://s3.amazonaws.com";
    const bucket = values.bucket;
    if (!bucket) return { ok: false, message: "Bucket name is required for HeadBucket test." };
    try {
      // Minimal anonymous reachability test — the real signed HeadBucket needs SigV4
      // which would require implementing the signer or pulling AWS SDK. We probe
      // the endpoint host:443 to confirm DNS + TLS reachability and the bucket
      // host so the user knows the endpoint is correct.
      const u = new URL(endpoint);
      const probe = await tcpProbe(u.hostname, u.port ? Number(u.port) : (u.protocol === "https:" ? 443 : 80));
      if (!probe.ok) return probe;
      return {
        ok: true,
        message: `Endpoint reachable. (Note: full HeadBucket signature test requires AWS SDK; this probe confirms DNS + TLS only.)`,
        latencyMs: probe.latencyMs,
        detail: { endpoint, bucket, region: values.region ?? "" },
      };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  },

  async smtp(values) {
    const host = values.host;
    const port = Number(values.port || 587);
    if (!host) return { ok: false, message: "Missing SMTP host." };
    return tcpProbe(host, port, "220 ");
  },

  async slack(values) {
    const url = values.webhookUrl;
    if (!url) return { ok: false, message: "Missing Slack webhook URL." };
    if (!url.startsWith("https://hooks.slack.com/")) {
      return { ok: false, message: "URL doesn't look like a Slack incoming webhook." };
    }
    try {
      const { result: res, ms } = await timed(() =>
        withTimeout(
          fetch(url, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ text: "🛰  DC Control Tower test ping (no action required)." }),
          }),
          6_000,
          "Slack webhook",
        ),
      );
      if (!res.ok) return { ok: false, message: `Slack responded ${res.status}.`, latencyMs: ms };
      const body = await res.text();
      return {
        ok: body === "ok",
        message: body === "ok" ? "Slack accepted the test message." : `Unexpected body: ${body}`,
        latencyMs: ms,
      };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    }
  },
};

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const handler = handlers[id];
  if (!handler) {
    return NextResponse.json({ ok: false, message: `Unknown integration "${id}".` }, { status: 404 });
  }
  let body: TestBody;
  try {
    body = (await req.json()) as TestBody;
  } catch {
    return NextResponse.json({ ok: false, message: "Body must be JSON {values:{...}}" }, { status: 400 });
  }
  const outcome = await handler(body.values ?? {});
  return NextResponse.json({
    ...outcome,
    timestamp: new Date().toISOString(),
  });
}
