/**
 * GET /api/family — the whole tree, from Turso.
 *
 * If no database is configured this answers 503 and the page falls back to the
 * committed data/family.json, so a fresh clone still runs.
 */
import { loadFamily, hasDatabase, databaseHost, driverAvailable } from "../lib/turso.mjs";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("allow", "GET");
    return res.status(405).json({ error: "method not allowed" });
  }
  if (!hasDatabase()) {
    res.setHeader("x-data-source", "none");
    return res.status(503).json({
      error: "no database configured",
      hint: "Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN, then run: node tools/db-push.mjs --write",
    });
  }
  if (!(await driverAvailable())) {
    res.setHeader("x-data-source", "none");
    return res.status(503).json({
      error: "the libSQL driver is missing from this deployment",
      hint: "The site is running from data/family.json. Add TURSO_DATABASE_URL and TURSO_AUTH_TOKEN, then redeploy so npm install picks up @libsql/client.",
    });
  }
  try {
    const data = await loadFamily();
    res.setHeader("x-data-source", "turso");
    res.setHeader("x-database-host", databaseHost());
    res.setHeader("cache-control", "no-store");
    return res.status(200).json(data);
  } catch (error) {
    res.setHeader("x-data-source", "error");
    return res.status(500).json({
      error: "could not read the database",
      detail: String(error?.message || error),
    });
  }
}
