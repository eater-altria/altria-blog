import { Buffer } from "node:buffer";

function imageType(data: Buffer) {
  if (data.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "image/png";
  if (data.subarray(0, 3).toString("hex") === "ffd8ff") return "image/jpeg";
  if (/^GIF8[79]a$/.test(data.toString("latin1", 0, 6))) return "image/gif";
  if (data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export function decodeUpload(base64: string, maxBytes: number): File | null {
  if (!base64 || base64.length % 4 || base64.length > 4 * Math.ceil(maxBytes / 3)) return null;
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length > maxBytes || bytes.toString("base64") !== base64) return null;
  const type = imageType(bytes);
  return type ? new File([bytes], "upload", { type }) : null;
}

export function validCover(value: string) {
  if (/[\s\\]/.test(value)) return false;
  if (/^\/(?!\/)/.test(value)) return value.length > 1;
  if (!/^https?:\/\/[^/]/i.test(value)) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
}
