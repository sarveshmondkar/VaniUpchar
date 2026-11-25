import fs from "fs/promises";
import path from "path";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../config/env.js";

// Uploaded files live in an S3-compatible bucket (AWS S3, Cloudflare R2, MinIO) when S3_BUCKET is set,
// otherwise on local disk. Callers check access first; this module only stores and serves bytes.
const LINK_SECONDS = 300;

let client;
const s3 = () =>
  (client ??= new S3Client({
    region: env.storage.s3.region,
    endpoint: env.storage.s3.endpoint,
    forcePathStyle: env.storage.s3.forcePathStyle,
    ...(env.storage.s3.accessKeyId
      ? { credentials: { accessKeyId: env.storage.s3.accessKeyId, secretAccessKey: env.storage.s3.secretAccessKey } }
      : {}), // else the SDK's default chain (AWS_* env vars, instance role)
  }));

export const usesBucket = () => !!env.storage.s3.bucket;
const diskPath = (key) => path.join(path.resolve(process.cwd(), env.chat.uploadDir), path.basename(key));

export async function putObject(key, buffer, contentType) {
  if (usesBucket()) {
    await s3().send(new PutObjectCommand({ Bucket: env.storage.s3.bucket, Key: key, Body: buffer, ContentType: contentType }));
    return;
  }
  await fs.mkdir(path.dirname(diskPath(key)), { recursive: true });
  await fs.writeFile(diskPath(key), buffer, { flag: "wx" });
}

// Sends the file: from disk directly, or as a redirect to a 5-minute signed bucket link with the same headers.
export async function sendObject(res, key, { contentType, disposition }) {
  if (usesBucket()) {
    const url = await getSignedUrl(
      s3(),
      new GetObjectCommand({ Bucket: env.storage.s3.bucket, Key: key, ResponseContentType: contentType, ResponseContentDisposition: disposition }),
      { expiresIn: LINK_SECONDS },
    );
    res.setHeader("Cache-Control", "no-store"); // the link expires; always ask the API again
    return res.redirect(302, url);
  }
  res.setHeader("Content-Type", contentType);
  res.setHeader("Content-Disposition", disposition);
  res.setHeader("Cache-Control", "private, max-age=3600");
  res.sendFile(diskPath(key), (err) => {
    if (err && !res.headersSent) res.status(404).json({ success: false, message: "File not found" });
  });
}
