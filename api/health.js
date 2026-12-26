/**
 * GET /api/health — is this deployment wired up? Nothing secret is returned.
 */
import { hasDatabase, databaseHost, counts } from "../lib/turso.mjs";

export default async function handler(req, res) {
  const report = {
    ok: true,
    build: "kapchesaniak-lineage",
    database: { configured: hasDatabase(), host: databaseHost() || null },
    editToken: {
      configured: Boolean(process.env.EDIT_TOKEN),
      /* a short passphrase is fine behind Deployment Protection, risky without it */
      weak: Boolean(process.env.EDIT_TOKEN) && String(process.env.EDIT_TOKEN).length < 8,
    },
    people: null,
  };

  if (hasDatabase()) {
    try {
      report.people = await counts();
    } catch (error) {
      report.ok = false;
      report.database.error = String(error?.message || error);
    }
  }

  return res.status(report.ok ? 200 : 503).json(report);
}
