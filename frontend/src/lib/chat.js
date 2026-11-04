import { formatDate } from "@/lib/utils";

export const MAX_UPLOAD_MB = 10;
export const MAX_FILES_PER_MESSAGE = 5;
export const ALLOWED_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "zip", "mp3", "wav", "m4a"];
export const FILE_ACCEPT = ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(",");
const IMAGE_EXT = ["jpg", "jpeg", "png", "gif", "webp"];

export const extensionOf = (name = "") => name.split(".").pop()?.toLowerCase() || "";
export const isImageName = (name) => IMAGE_EXT.includes(extensionOf(name));

// Returns an error string, or null when the file may be uploaded.
export function validateFile(file) {
  if (!ALLOWED_EXTENSIONS.includes(extensionOf(file.name))) return "This file type is not allowed";
  if (file.size === 0) return "The file is empty";
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `Larger than ${MAX_UPLOAD_MB} MB`;
  return null;
}

export function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit" });
export const formatTime = (value) => (value ? timeFmt.format(new Date(value)) : "");

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const dayDiff = (value) => Math.round((startOfDay(new Date()) - startOfDay(new Date(value))) / 86_400_000);

export function dayLabel(value) {
  const diff = dayDiff(value);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return formatDate(value);
}

// "12:40" today, "Yesterday", else a short date — used in the conversation list.
export function listTime(value) {
  if (!value) return "";
  const diff = dayDiff(value);
  if (diff === 0) return formatTime(value);
  if (diff === 1) return "Yesterday";
  return formatDate(value, { year: undefined });
}

export function lastSeenText(value) {
  if (!value) return "Offline";
  const diff = dayDiff(value);
  if (diff === 0) return `Last seen today at ${formatTime(value)}`;
  if (diff === 1) return `Last seen yesterday at ${formatTime(value)}`;
  return `Last seen ${formatDate(value)}`;
}