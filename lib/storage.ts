/**
 * จัดการไฟล์อัปโหลด (รูปหลักฐาน / โลโก้ / ฟอนต์) — เก็บนอก public/ เพื่อให้ใช้ได้ทั้ง dev และ production
 * เสิร์ฟผ่าน /api/files/<relative-path>
 */
import { mkdir, writeFile, unlink, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

export function storageRoot() {
  return path.resolve(process.cwd(), process.env.STORAGE_DIR || './storage');
}

export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_MB || 20) * 1024 * 1024;

export const IMAGE_MIME: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
};
export const FONT_MIME: Record<string, string> = {
  'font/ttf': '.ttf',
  'font/otf': '.otf',
  'font/woff': '.woff',
  'font/woff2': '.woff2',
  'application/x-font-ttf': '.ttf',
  'application/octet-stream': '',
};

export const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.json': 'application/json', '.zip': 'application/zip',
};

/** ป้องกัน path traversal: คืน path จริงเฉพาะเมื่ออยู่ใน storageRoot */
export function resolveStoragePath(rel: string) {
  const root = storageRoot();
  const full = path.resolve(root, rel.replace(/^\/+/, ''));
  if (!full.startsWith(root + path.sep)) throw new Error('invalid path');
  return full;
}

export { fileUrl } from '@/lib/storage-url';

export async function saveBuffer(dir: string, buf: Buffer, ext: string) {
  const name = `${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const rel = path.posix.join(dir, name);
  const full = resolveStoragePath(rel);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, buf);
  return rel;
}

export async function writeRelative(rel: string, buf: Buffer) {
  const full = resolveStoragePath(rel);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, buf);
}

export async function readRelative(rel: string) {
  return readFile(resolveStoragePath(rel));
}

export async function existsRelative(rel: string) {
  try {
    await stat(resolveStoragePath(rel));
    return true;
  } catch {
    return false;
  }
}

export async function removeRelative(rel: string | null | undefined) {
  if (!rel) return;
  try {
    await unlink(resolveStoragePath(rel));
  } catch {
    /* ไฟล์อาจถูกลบไปแล้ว */
  }
}

/** ตรวจ signature ของไฟล์รูปจริง (ไม่เชื่อ mime จาก browser อย่างเดียว) */
export function sniffImage(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  if (buf.subarray(0, 3).toString() === 'GIF') return 'image/gif';
  const head = buf.subarray(0, 512).toString('utf8').trimStart();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return 'image/svg+xml';
  return null;
}

export function sniffFont(buf: Buffer): string | null {
  const sig = buf.subarray(0, 4).toString('latin1');
  if (sig === 'wOF2') return '.woff2';
  if (sig === 'wOFF') return '.woff';
  if (sig === 'OTTO') return '.otf';
  if (buf.readUInt32BE(0) === 0x00010000 || sig === 'true') return '.ttf';
  return null;
}

/** SVG ที่ผู้ใช้อัปโหลดอาจมี script — ตัด script/event handler ออก */
export function sanitizeSvg(buf: Buffer) {
  const s = buf
    .toString('utf8')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .replace(/(href|xlink:href)\s*=\s*("javascript:[^"]*"|'javascript:[^']*')/gi, '');
  return Buffer.from(s, 'utf8');
}
