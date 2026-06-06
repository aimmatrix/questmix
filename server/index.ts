// QuestMix — Express server entrypoint.
// `import "./env"` MUST be line 1 so .env is loaded BEFORE db.ts/upload.ts read
// process.env at import time. In dev, Vite serves the client; in production we
// serve the built client from ./public with a non-/api, non-/uploads catch-all.
// First run seeds the database. Every AI feature degrades to a mock, so the
// server boots and works with no API key and no network.
import "./env";

import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createApiRouter } from "./routes";
import { UPLOAD_DIR } from "./upload";
import { isSeeded } from "./db";
import { providerInfo } from "./ai/provider";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main(): Promise<void> {
  // First-run seed: populate demo data once. Never crash the server on failure.
  try {
    if (!isSeeded()) {
      const mod = await import("./seed");
      mod.seed();
      console.log("[questmix] seeded demo data");
    }
  } catch (err) {
    console.error("[questmix] seed failed (continuing):", err);
  }

  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "10mb" }));

  // Serve uploaded proof images/videos.
  app.use("/uploads", express.static(UPLOAD_DIR));

  // All REST endpoints live under /api.
  app.use("/api", createApiRouter());

  // Production: serve the built client and add an SPA catch-all that ignores
  // /api and /uploads. In dev, Vite owns the client — do NOT add a catch-all.
  if (process.env.NODE_ENV === "production") {
    const clientDist = path.resolve(__dirname, "public");
    app.use(express.static(clientDist));
    app.get(/^\/(?!(?:api|uploads)(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(clientDist, "index.html"));
    });
  }

  const port = Number(process.env.PORT) || 3001;
  app.listen(port, () => {
    const mode = providerInfo().configured ? "live" : "mock";
    console.log(`[questmix] server on http://localhost:${port}  (AI: ${mode})`);
  });
}

main().catch((err) => {
  console.error("[questmix] fatal startup error:", err);
  process.exit(1);
});
