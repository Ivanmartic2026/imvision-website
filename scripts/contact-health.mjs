#!/usr/bin/env node
/**
 * Contact form health check.
 *
 * Why this exists: src/app/api/contact/route.ts documents that Flow's nginx
 * proxy has twice been rewritten to the wrong port, which silently 404s every
 * ticket and pushes customers onto the mailto fallback. Nothing alerted anyone.
 *
 * Run weekly (see scripts/README or the automation that calls it):
 *   node scripts/contact-health.mjs
 *
 * Exit codes: 0 healthy, 1 degraded (one path down), 2 critical (both down).
 *
 * It is deliberately read-only: it probes the two Flow endpoints with a HEAD/GET
 * and checks the shape of the response. It does NOT create fake tickets, because
 * that pollutes the CRM that Ivan works in every day.
 */

const BASE = process.env.FLOW_API_BASE || "https://flow.imvision.se/api";
const TIMEOUT_MS = 12_000;

/** Probe one endpoint. Returns { ok, status, detail }. */
async function probe(path) {
  const url = `${BASE}/${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    // A GET without a body should answer 405/400/422 for a POST-only endpoint.
    // Anything that returns HTML means the request fell through to the SPA,
    // which is exactly the nginx misroute we are watching for.
    const res = await fetch(url, { method: "GET", signal: controller.signal, redirect: "manual" });
    const type = res.headers.get("content-type") || "";
    const isHtml = type.includes("text/html");
    const body = isHtml ? (await res.text()).slice(0, 200) : "";

    if (isHtml) {
      return { ok: false, status: res.status, detail: `returned HTML (SPA fallthrough) — nginx /api/ is probably proxied to the wrong port` };
    }
    // 405 Method Not Allowed / 400 Bad Request / 422 are healthy signs for a
    // POST-only endpoint that is actually wired to the backend.
    if ([400, 405, 415, 422].includes(res.status)) {
      return { ok: true, status: res.status, detail: "endpoint reachable and rejecting a bodyless GET (expected)" };
    }
    if (res.status === 404) {
      return { ok: false, status: 404, detail: "not found — route missing or proxy misrouted" };
    }
    if (res.status >= 500) {
      return { ok: false, status: res.status, detail: "server error" };
    }
    return { ok: true, status: res.status, detail: "reachable" };
  } catch (err) {
    return { ok: false, status: null, detail: `unreachable: ${err.message}` };
  } finally {
    clearTimeout(timer);
  }
}

const checks = [
  { name: "support (service / felanmälan)", path: "support" },
  { name: "sales-enquiry (buy / rental)", path: "sales-enquiry" },
];

const results = await Promise.all(checks.map(async (c) => ({ ...c, ...(await probe(c.path)) })));

const healthy = results.filter((r) => r.ok).length;
const lines = results.map((r) => `  ${r.ok ? "OK  " : "FAIL"}  ${r.name} — ${r.status ?? "n/a"} — ${r.detail}`);

const stamp = new Date().toISOString();
if (healthy === results.length) {
  console.log(`[${stamp}] contact form health: ${healthy}/${results.length} OK`);
  lines.forEach((l) => console.log(l));
  process.exit(0);
}

console.error(`[${stamp}] contact form health: ${healthy}/${results.length} OK — ACTION NEEDED`);
lines.forEach((l) => console.error(l));
console.error("\nNext step: check that flow.imvision.se nginx 'location /api/' proxies to :8005 (not :8080).");
process.exit(healthy === 0 ? 2 : 1);
