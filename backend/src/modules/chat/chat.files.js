import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/ApiError.js";

// Allow-list of uploadable types. The extension picks the stored MIME type
// (the client-supplied one is never trusted) and the first bytes are checked
// against it, so a renamed .exe cannot pass as a PDF. SVG / HTML are
// deliberately absent — they can carry script.
const startsWith = (bytes) => (buf) => bytes.every((b, i) => buf[i] === b);
const PK = startsWith([0x50, 0x4b]);
const OLE = startsWith([0xd0, 0xcf, 0x11, 0xe0]);

export const FILE_TYPES = {
  jpg: { mime: "image/jpeg", kind: "IMAGE", check: startsWith([0xff, 0xd8, 0xff]) },
  jpeg: { mime: "image/jpeg", kind: "IMAGE", check: startsWith([0xff, 0xd8, 0xff]) },
  png: { mime: "image/png", kind: "IMAGE", check: startsWith([0x89, 0x50, 0x4e, 0x47]) },
  gif: { mime: "image/gif", kind: "IMAGE", check: startsWith([0x47, 0x49, 0x46, 0x38]) },
  webp: { mime: "image/webp", kind: "IMAGE", check: (b) => b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP" },
  pdf: { mime: "application/pdf", kind: "FILE", check: startsWith([0x25, 0x50, 0x44, 0x46]) },
  doc: { mime: "application/msword", kind: "FILE", check: OLE },
  xls: { mime: "application/vnd.ms-excel", kind: "FILE", check: OLE },
  ppt: { mime: "application/vnd.ms-powerpoint", kind: "FILE", check: OLE },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", kind: "FILE", check: PK },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", kind: "FILE", check: PK },
  pptx: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", kind: "FILE", check: PK },
  zip: { mime: "application/zip", kind: "FILE", check: PK },
  txt: { mime: "text/plain; charset=utf-8", kind: "FILE", check: null },
  csv: { mime: "text/csv; charset=utf-8", kind: "FILE", check: null },
  // Speech-therapy recordings.
  mp3: { mime: "audio/mpeg", kind: "FILE", check: (b) => b.slice(0, 3).toString() === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) },
  wav: { mime: "audio/wav", kind: "FILE", check: (b) => b.slice(0, 4).toString() === "RIFF" },
  m4a: { mime: "audio/mp4", kind: "FILE", check: (b) => b.slice(4, 8).toString() === "ftyp" },
};

export const ALLOWED_EXTENSIONS = Object.keys(FILE_TYPES);
export const maxUploadBytes = () => env.chat.maxUploadMb * 1024 * 1024;

// Strip any path, control characters and quotes; keep it short.
export function sanitizeFileName(name) {
  const base = path.basename(String(name).replace(/\\/g, "/"));
  // eslint-disable-next-line no-control-regex
  const clean = base.replace(/[\u0000-\u001f\u007f"<>|?*:]/g, "").trim();
  return clean.slice(-150) || "file";
}

const uploadRoot = () => path.resolve(process.cwd(), env.chat.uploadDir);
export const filePathFor = (storageKey) => path.join(uploadRoot(), path.basename(storageKey));

// Validates a raw upload and writes it to disk. Returns metadata for the DB row.
export async function saveUpload(buffer, rawName) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw ApiError.badRequest("The file is empty");
  if (buffer.length > maxUploadBytes()) throw new ApiError(413, `File is larger than ${env.chat.maxUploadMb} MB`);

  const fileName = sanitizeFileName(rawName);
  const ext = path.extname(fileName).slice(1).toLowerCase();
  const type = FILE_TYPES[ext];
  if (!type) throw ApiError.badRequest(`.${ext || "?"} files are not allowed. Allowed: ${ALLOWED_EXTENSIONS.join(", ")}`);
  if (type.check && !type.check(buffer)) throw ApiError.badRequest("The file content does not match its extension");

  const storageKey = `${crypto.randomUUID()}.${ext}`;
  await fs.mkdir(uploadRoot(), { recursive: true });
  await fs.writeFile(filePathFor(storageKey), buffer, { flag: "wx" });

  return { fileName, mimeType: type.mime, kind: type.kind, size: buffer.length, storageKey };
}