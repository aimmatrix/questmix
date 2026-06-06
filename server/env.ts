// QuestMix — load .env BEFORE any module that reads process.env at import time
// (db.ts computes DATABASE_URL, upload.ts computes UPLOAD_DIR on load).
// Import this FIRST in entrypoints:  import "./env";
import fs from "node:fs";
import path from "node:path";

const envPath = path.resolve(process.cwd(), ".env");
try {
  const loadEnvFile = (process as unknown as { loadEnvFile?: (p: string) => void }).loadEnvFile;
  if (typeof loadEnvFile === "function" && fs.existsSync(envPath)) {
    loadEnvFile(envPath);
  }
} catch {
  // Non-fatal: fall back to whatever is already in the environment.
}
