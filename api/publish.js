/**
 * POST /api/publish — write the whole tree into Turso.
 *
 * Body: { data: <the family JSON> }
 * Auth: header `x-edit-token` must equal EDIT_TOKEN.
 *
 * The rewrite is one transaction, so the site never serves a half-written tree.
 */
import { replaceFamily, hasDatabase } from "../lib/turso.mjs";
import { validateFamily } from "../lib/mapping.mjs";

const body = (req) =>
  new Promise((resolve, reject) => {
    if (req.body && typeof req.body === "object") return resolve(req.body);
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 8_000_000) reject(new Error("payload too large"));
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("body is not valid JSON"));
      }
    });
    req.on("error", reject);
  });

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("allow", "POST");
    return res.status(405).json({ error: "method not allowed" });
  }

  const expected = process.env.EDIT_TOKEN || "";
  if (!expected) {
    return res.status(503).json({
      error: "publishing is not enabled",
      hint: "Set EDIT_TOKEN in Vercel to a long passphrase, then try again.",
    });
  }
  if (!hasDatabase()) {
    return res.status(503).json({
      error: "no database configured",
      hint: "Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN, then run: node tools/db-push.mjs --write",
    });
  }

  const given = String(req.headers["x-edit-token"] || "");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return res.status(401).json({ error: "that family passphrase does not match" });
  }

  let payload;
  try {
    payload = await body(req);
  } catch (error) {
    return res.status(400).json({ error: String(error.message || error) });
  }

  const data = payload?.data || payload;
  const check = validateFamily(data);
  if (!check.ok) {
    return res.status(400).json({ error: "that tree would not load", problems: check.errors.slice(0, 12) });
  }

  try {
    const written = await replaceFamily(data);
    return res.status(200).json({ ok: true, ...written, warnings: check.warnings.slice(0, 12) });
  } catch (error) {
    return res.status(500).json({ error: "could not write the database", detail: String(error?.message || error) });
  }
}

/** constant-time compare, without pulling in node:crypto at the edge */
function timingSafeEqual(a, b) {
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
