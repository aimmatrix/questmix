// QuestMix — file upload handling (multer) for quest proof images/videos.
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import { nanoid } from "nanoid";

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.resolve(process.cwd(), "uploads"));
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = (path.extname(file.originalname) || "").toLowerCase().replace(/[^.a-z0-9]/g, "") || ".jpg";
    cb(null, `proof_${nanoid(10)}${ext}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (_req, file, cb) => {
    if (/^(image|video)\//.test(file.mimetype)) cb(null, true);
    else cb(new Error("Only image or video uploads are allowed"));
  },
});

/** Public URL the client uses to load a stored upload (served at /uploads). */
export function publicUploadUrl(filename: string): string {
  return `/uploads/${path.basename(filename)}`;
}

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".heic": "image/heic",
};

/** Read a stored image file and return a base64 data: URL for vision models. */
export function fileToDataUrl(absPath: string): string {
  const ext = path.extname(absPath).toLowerCase();
  const mime = MIME_BY_EXT[ext] || "image/jpeg";
  const b64 = fs.readFileSync(absPath).toString("base64");
  return `data:${mime};base64,${b64}`;
}
