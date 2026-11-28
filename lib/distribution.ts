/**
 * สร้างไฟล์ระบบ (.zip) สำหรับติดตั้งที่โรงพยาบาลอื่น
 * ใช้ "whitelist" — รวมเฉพาะซอร์สโค้ดและคู่มือ ไม่รวม .env, storage/ (ข้อมูล/รูป), node_modules, .next
 */
import JSZip from 'jszip';
import path from 'node:path';
import { readdir, readFile } from 'node:fs/promises';
import { createBackup } from '@/lib/backup';

const ROOT = process.cwd();
const INCLUDE_DIRS = ['app', 'components', 'lib', 'db', 'scripts', 'docs', 'deploy', 'public'];
const INCLUDE_FILES = [
  'LICENSE', 'package.json', 'package-lock.json', 'next.config.mjs', 'postcss.config.mjs', 'tailwind.config.ts', 'tsconfig.json',
  '.env.example', '.gitignore', 'README.md',
];
const SKIP = /(^|\/)(node_modules|\.next|\.git|storage)(\/|$)|\.env$|db-config\.json$|\.tsbuildinfo$/;

async function walk(dir: string, out: string[]) {
  let entries;
  try {
    entries = await readdir(path.join(ROOT, dir), { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const rel = path.posix.join(dir, e.name);
    if (SKIP.test(rel)) continue;
    if (e.isDirectory()) await walk(rel, out);
    else if (e.isFile()) out.push(rel);
  }
}

export async function getVersion() {
  const pkg = JSON.parse(await readFile(path.join(ROOT, 'package.json'), 'utf8'));
  return String(pkg.version ?? '1.0.0');
}

export async function buildDistribution(opts: { includeTemplate: boolean }) {
  const files: string[] = [];
  for (const d of INCLUDE_DIRS) await walk(d, files);
  for (const f of INCLUDE_FILES) files.push(f);
  const zip = new JSZip();
  for (const rel of files) {
    try {
      zip.file(rel, await readFile(path.join(ROOT, rel)));
    } catch {
      /* ไฟล์ไม่มี — ข้าม */
    }
  }
  zip.file('storage/.gitkeep', '');
  // คู่มือไว้ที่ root ให้เห็นทันทีเมื่อแตกไฟล์
  zip.file('คู่มือติดตั้ง-INSTALL-TH.md', await readFile(path.join(ROOT, 'docs/INSTALL-TH.md')));
  if (opts.includeTemplate) {
    const { buffer } = await createBackup({ kind: 'template', includeFiles: true });
    zip.file('templates/smart-hospital-template.zip', buffer);
  }
  const version = await getVersion();
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  return { buffer, version, count: files.length };
}
