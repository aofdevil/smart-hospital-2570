/**
 * Portable Backup & Restore (.zip)
 *
 *  smart-hospital-backup.zip
 *   ├─ manifest.json   (format, version, โรงพยาบาลต้นทาง, จำนวนข้อมูล, SHA-256 ของ data.json)
 *   ├─ data.json       (settings + เกณฑ์ + ผลประเมิน + รายการหลักฐาน — อ้างอิงด้วย "รหัสข้อ" ไม่ใช่ id)
 *   └─ files/...       (รูปหลักฐาน, โลโก้, ฟอนต์)
 *
 * เพราะอ้างอิงด้วยรหัสข้อ (code) จึงนำไป Restore ในฐานข้อมูลของโรงพยาบาลอื่นได้โดยไม่ชนกัน
 */
import JSZip from 'jszip';
import crypto from 'node:crypto';
import path from 'node:path';
import { readdir, stat, readFile, rm, mkdir, writeFile } from 'node:fs/promises';
import { ensureColumn, LANDSCAPE_COLUMN, query, transaction } from '@/lib/db';
import { getCriteriaFull, getGroups, getPillars, recomputeAllScores, logActivity } from '@/lib/repo';
import { getSettings, saveSetting, SETTING_KEYS, type AppSettings, type HospitalSettings } from '@/lib/settings';
import { importBundle } from '@/lib/installer';
import { readRelative, resolveStoragePath, storageRoot, writeRelative } from '@/lib/storage';
import { ensureCtam, getCtamItems } from '@/lib/ctam';
import { ensureHs4, getHs4Items } from '@/lib/hs4';
import type { AssessmentStatus, CriteriaBundle } from '@/lib/types';

export const BACKUP_FORMAT = 'smart-hospital-backup';
export const BACKUP_VERSION = 1;
const FILE_DIRS = ['evidence', 'branding', 'fonts'];

export interface BackupManifest {
  format: typeof BACKUP_FORMAT;
  version: number;
  app: string;
  createdAt: string;
  kind: 'full' | 'template';
  hospital: { nameTh: string; code: string; province: string };
  counts: { criteria: number; assessments: number; evidence: number; files: number; bytes: number };
  sha256: string;
}

export interface BackupData {
  settings: Partial<AppSettings>;
  criteria: CriteriaBundle;
  customCodes: string[];
  inactiveCodes: string[];
  assessments: Array<{
    code: string; status: AssessmentStatus; selectedChoices: string[]; score: number; essentialEarned: number; resultNote: string; suggestion: string;
    responsible: string; priority: string; targetQuarter: string; updatedBy: string; updatedAt: string | null;
  }>;
  evidence: Array<{
    code: string; filePath: string; originalName: string; mimeType: string; fileSize: number; title: string; caption: string; sortOrder: number;
    showInDocument: boolean; showInSlide: boolean; isHighlight: boolean; landscape?: boolean; createdAt: string;
  }>;
  /** CTAM+ (มีตั้งแต่ v1.1) — นิยามประเด็น + ผล (เฉพาะ full) + รูปหลักฐาน */
  ctam?: {
    items: Array<{
      code: string; category: string; title: string; titleEn: string; guide: string; sortOrder: number;
      status: AssessmentStatus; content: string; responsible: string; updatedBy: string; updatedAt: string | null;
    }>;
    evidence: Array<{ code: string; filePath: string; originalName: string; mimeType: string; fileSize: number; title: string; caption: string; sortOrder: number; showInDocument: boolean; landscape?: boolean; createdAt: string }>;
  };
  /** HS4 ด้านที่ 9 ไซเบอร์ (มีตั้งแต่ v1.2) — ผลรายข้อ + รูปหลักฐาน (เฉพาะ full; นิยามเกณฑ์อยู่ในโค้ด) */
  hs4?: {
    items: Array<{ code: string; score: number | null; status: AssessmentStatus; content: string; suggestion: string; responsible: string; updatedBy: string; updatedAt: string | null }>;
    evidence: Array<{ code: string; filePath: string; originalName: string; mimeType: string; fileSize: number; title: string; caption: string; sortOrder: number; showInDocument: boolean; landscape?: boolean; createdAt: string }>;
  };
}

const sha = (s: string | Buffer) => crypto.createHash('sha256').update(s).digest('hex');

/** สร้างไฟล์ Backup — kind=template จะไม่รวมข้อมูลโรงพยาบาล/ผลประเมิน/หลักฐาน (ใช้เป็นแม่แบบติดตั้งที่ รพ.อื่น) */
export async function createBackup(opts: { kind: 'full' | 'template'; includeFiles: boolean }) {
  const [settings, pillars, groups, criteria, ctamItems, hs4Items] = await Promise.all([
    getSettings(), getPillars(), getGroups(), getCriteriaFull({ includeInactive: true }), getCtamItems().catch(() => []), getHs4Items().catch(() => []),
  ]);
  const pCode = new Map(pillars.map((p) => [p.id, p.code]));
  const bundle: CriteriaBundle = {
    format: 'smart-hospital-criteria',
    version: 1,
    title: `เกณฑ์ Smart Hospital ${settings.hospital.fiscalYear}`,
    fiscalYear: settings.hospital.fiscalYear,
    source: 'backup',
    generatedAt: new Date().toISOString(),
    pillars: pillars.map(({ id: _i, ...p }) => p),
    groups: groups.map(({ id: _i, pillarId, ...g }) => ({ ...g, pillarCode: pCode.get(pillarId) ?? '' })),
    criteria: criteria.map((c) => ({
      pillarCode: c.pillarCode, groupCode: c.groupCode, code: c.code, title: c.title, description: c.description, passCondition: c.passCondition,
      explanation: c.explanation, evidenceGuide: c.evidenceGuide, choiceType: c.choiceType, fullScore: c.fullScore, essentialScore: c.essentialScore,
      isEssential: c.isEssential, policyClass: c.policyClass, policyNote: c.policyNote, defaultResponsible: c.defaultResponsible, sortOrder: c.sortOrder,
      choices: c.choices.map(({ id: _i, ...ch }) => ch),
    })),
  };

  const full = opts.kind === 'full';
  const settingsOut: Partial<AppSettings> = { ...settings };
  if (!full) {
    // แม่แบบ: ล้างข้อมูลเฉพาะโรงพยาบาล
    settingsOut.hospital = { ...settings.hospital, nameTh: '', nameEn: '', shortName: '', code: '', address: '', director: '', coordinator: '', phone: '', email: '', website: '', logoPath: '', secondaryLogoPath: '' };
    settingsOut.certification = { ...settings.certification, ctam: { ...settings.certification.ctam, passed: false, passedItems: 0, note: '' } };
    settingsOut.slides = { ...settings.slides, backgroundPath: '', presenterName: '', presenterPosition: '', presentDate: '' }; // ภาพอาคาร/ผู้นำเสนอเป็นของ รพ.ต้นทาง
  }

  const data: BackupData = {
    settings: settingsOut,
    criteria: bundle,
    customCodes: criteria.filter((c) => c.isCustom).map((c) => c.code),
    inactiveCodes: criteria.filter((c) => !c.isActive).map((c) => c.code),
    assessments: full
      ? criteria.map((c) => ({
          code: c.code, status: c.assessment.status, selectedChoices: c.assessment.selectedChoices, score: c.assessment.score,
          essentialEarned: c.assessment.essentialEarned, resultNote: c.assessment.resultNote, suggestion: c.assessment.suggestion,
          responsible: c.assessment.responsible, priority: c.assessment.priority, targetQuarter: c.assessment.targetQuarter,
          updatedBy: c.assessment.updatedBy, updatedAt: c.assessment.updatedAt,
        }))
      : [],
    evidence: full
      ? criteria.flatMap((c) =>
          c.evidence.map((e) => ({
            code: c.code, filePath: e.filePath, originalName: e.originalName, mimeType: e.mimeType, fileSize: e.fileSize, title: e.title, caption: e.caption,
            sortOrder: e.sortOrder, showInDocument: e.showInDocument, showInSlide: e.showInSlide, isHighlight: e.isHighlight, landscape: !!e.landscape, createdAt: e.createdAt,
          })),
        )
      : [],
    ctam: {
      items: ctamItems.map((i) => ({
        code: i.code, category: i.category, title: i.title, titleEn: i.titleEn, guide: i.guide, sortOrder: i.sortOrder,
        status: full ? i.status : 'not_started', content: full ? i.content : '', responsible: full ? i.responsible : '',
        updatedBy: full ? i.updatedBy : '', updatedAt: full ? i.updatedAt : null,
      })),
      evidence: full
        ? ctamItems.flatMap((i) => i.evidence.map((e) => ({
            code: i.code, filePath: e.filePath, originalName: e.originalName, mimeType: e.mimeType, fileSize: e.fileSize, title: e.title,
            caption: e.caption, sortOrder: e.sortOrder, showInDocument: e.showInDocument, landscape: !!e.landscape, createdAt: e.createdAt,
          })))
        : [],
    },
    hs4: full
      ? {
          items: hs4Items.map((i) => ({
            code: i.code, score: i.score, status: i.status, content: i.content, suggestion: i.suggestion, responsible: i.responsible,
            updatedBy: i.updatedBy, updatedAt: i.updatedAt,
          })),
          evidence: hs4Items.flatMap((i) => i.evidence.map((e) => ({
            code: i.code, filePath: e.filePath, originalName: e.originalName, mimeType: e.mimeType, fileSize: e.fileSize, title: e.title,
            caption: e.caption, sortOrder: e.sortOrder, showInDocument: e.showInDocument, landscape: !!e.landscape, createdAt: e.createdAt,
          }))),
        }
      : undefined,
  };

  const zip = new JSZip();
  const dataJson = JSON.stringify(data, null, 1);
  let files = 0;
  let bytes = 0;
  if (opts.includeFiles) {
    const wanted = new Set<string>();
    data.evidence.forEach((e) => wanted.add(e.filePath));
    data.ctam?.evidence.forEach((e) => wanted.add(e.filePath));
    data.hs4?.evidence.forEach((e) => wanted.add(e.filePath));
    if (full) [settings.hospital.logoPath, settings.hospital.secondaryLogoPath].forEach((p) => p && wanted.add(p));
    [settings.document.customFontPath, settings.document.customFontBoldPath].forEach((p) => p && wanted.add(p));
    if (full && settings.slides.backgroundPath) wanted.add(settings.slides.backgroundPath);
    for (const rel of wanted) {
      try {
        const buf = await readRelative(rel);
        zip.file(`files/${rel}`, buf, { compression: 'STORE' });
        files++;
        bytes += buf.length;
      } catch {
        /* ไฟล์หาย — ข้าม */
      }
    }
  }
  const manifest: BackupManifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    app: 'smart-hospital-criteria',
    createdAt: new Date().toISOString(),
    kind: opts.kind,
    hospital: { nameTh: settings.hospital.nameTh, code: settings.hospital.code, province: settings.hospital.province },
    counts: { criteria: bundle.criteria.length, assessments: data.assessments.length, evidence: data.evidence.length + (data.ctam?.evidence.length ?? 0) + (data.hs4?.evidence.length ?? 0), files, bytes },
    sha256: sha(dataJson),
  };
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  zip.file('data.json', dataJson, { compression: 'DEFLATE' });
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  return { buffer, manifest };
}

/** ตรวจสอบไฟล์ Backup: รูปแบบ, เวอร์ชัน, checksum, path ปลอดภัย */
export async function inspectBackup(buf: Buffer) {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buf);
  } catch {
    throw new Error('ไฟล์ไม่ใช่ .zip ที่ถูกต้อง');
  }
  const mf = zip.file('manifest.json');
  const df = zip.file('data.json');
  if (!mf || !df) throw new Error('ไม่พบ manifest.json หรือ data.json — ไม่ใช่ไฟล์ Backup ของระบบนี้');
  const manifest = JSON.parse(await mf.async('string')) as BackupManifest;
  if (manifest.format !== BACKUP_FORMAT) throw new Error('รูปแบบไฟล์ Backup ไม่ถูกต้อง');
  if (manifest.version > BACKUP_VERSION) throw new Error(`ไฟล์ Backup เวอร์ชัน ${manifest.version} ใหม่กว่าระบบนี้ — กรุณาอัปเดตระบบก่อน`);
  const dataJson = await df.async('string');
  if (sha(dataJson) !== manifest.sha256) throw new Error('Checksum ไม่ตรง — ไฟล์ Backup อาจเสียหายหรือถูกแก้ไข');
  const data = JSON.parse(dataJson) as BackupData;
  if (data.criteria?.format !== 'smart-hospital-criteria' || !Array.isArray(data.criteria.criteria)) throw new Error('ข้อมูลเกณฑ์ใน Backup ไม่ถูกต้อง');
  const files = Object.keys(zip.files).filter((n) => n.startsWith('files/') && !zip.files[n].dir);
  for (const f of files) {
    const rel = f.slice(6);
    if (rel.includes('..') || path.isAbsolute(rel) || !FILE_DIRS.some((d) => rel.startsWith(d + '/'))) throw new Error(`พบไฟล์ที่ไม่อนุญาตใน Backup: ${f}`);
  }
  return { zip, manifest, data, files };
}

export interface RestoreOptions {
  restoreAssessments: boolean;
  restoreSettings: boolean;
  hospitalMode: 'backup' | 'keep' | 'new';
  newHospital?: Partial<HospitalSettings>;
}

/** Restore — แทนที่ผลประเมิน/หลักฐานทั้งหมดด้วยข้อมูลจากไฟล์ (สร้าง auto-backup ก่อนเสมอ) */
export async function applyRestore(buf: Buffer, opt: RestoreOptions) {
  const { zip, data, manifest, files } = await inspectBackup(buf);

  // 1) safety backup ของข้อมูลปัจจุบัน
  let safety = '';
  try {
    const { buffer } = await createBackup({ kind: 'full', includeFiles: true });
    safety = `backups/auto-before-restore-${new Date().toISOString().replace(/[:.]/g, '-')}.zip`;
    await writeRelative(safety, buffer);
  } catch {
    safety = '';
  }

  const current = await getSettings();

  // 2) เกณฑ์ (upsert ตามรหัส)
  const imp = await importBundle(data.criteria);
  if (data.customCodes?.length) {
    await query(`UPDATE criteria SET is_custom = 1 WHERE code IN (${data.customCodes.map(() => '?').join(',')})`, data.customCodes);
  }
  if (data.inactiveCodes?.length) {
    await query(`UPDATE criteria SET is_active = 0 WHERE code IN (${data.inactiveCodes.map(() => '?').join(',')})`, data.inactiveCodes);
  }

  // 3) ไฟล์
  const restoredFiles: string[] = [];
  for (const f of files) {
    const rel = f.slice(6);
    const content = await zip.file(f)!.async('nodebuffer');
    await writeRelative(rel, content);
    restoredFiles.push(rel);
  }

  // 4) ผลประเมิน + หลักฐาน
  let assessments = 0;
  let evidence = 0;
  if (opt.restoreAssessments && manifest.kind === 'full') {
    const ids = new Map((await query<{ id: number; code: string }>('SELECT id, code FROM criteria')).map((r) => [r.code, r.id]));
    const oldFiles = await query<{ file_path: string }>('SELECT file_path FROM evidence_files');
    await ensureColumn('evidence_files', 'landscape', LANDSCAPE_COLUMN);
    await transaction(async (c) => {
      await c.query('DELETE FROM evidence_files');
      await c.query(`UPDATE assessments SET status='not_started', selected_choices=NULL, score=0, essential_earned=0, result_note=NULL, suggestion=NULL, responsible='', priority='', target_quarter='', updated_by='', updated_at=NULL`);
      for (const a of data.assessments) {
        const id = ids.get(a.code);
        if (!id) continue;
        await c.query(
          `INSERT INTO assessments (criterion_id, status, selected_choices, score, essential_earned, result_note, suggestion, responsible, priority, target_quarter, updated_by, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE status=VALUES(status), selected_choices=VALUES(selected_choices), score=VALUES(score), essential_earned=VALUES(essential_earned),
             result_note=VALUES(result_note), suggestion=VALUES(suggestion), responsible=VALUES(responsible), priority=VALUES(priority),
             target_quarter=VALUES(target_quarter), updated_by=VALUES(updated_by), updated_at=VALUES(updated_at)`,
          [id, a.status, JSON.stringify(a.selectedChoices ?? []), a.score, a.essentialEarned, a.resultNote, a.suggestion, a.responsible, a.priority, a.targetQuarter, a.updatedBy, a.updatedAt],
        );
        assessments++;
      }
      for (const e of data.evidence) {
        const id = ids.get(e.code);
        if (!id) continue;
        await c.query(
          `INSERT INTO evidence_files (criterion_id, file_path, original_name, mime_type, file_size, title, caption, sort_order, show_in_document, landscape, show_in_slide, is_highlight, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, e.filePath, e.originalName, e.mimeType, e.fileSize, e.title, e.caption, e.sortOrder, e.showInDocument ? 1 : 0, e.landscape ? 1 : 0, e.showInSlide ? 1 : 0, e.isHighlight ? 1 : 0, e.createdAt],
        );
        evidence++;
      }
    });
    // ลบไฟล์รูปเดิมที่ไม่ได้ใช้แล้ว
    const keep = new Set(data.evidence.map((e) => e.filePath));
    for (const f of oldFiles) if (!keep.has(f.file_path) && !restoredFiles.includes(f.file_path)) await rm(resolveStoragePath(f.file_path), { force: true });
  }

  // 4.1) CTAM+ — นิยามประเด็น (upsert ตามรหัส) และผล/รูป (เฉพาะ full)
  let ctamItems = 0;
  let ctamEvidence = 0;
  if (data.ctam?.items?.length) {
    await ensureCtam();
    const replaceResults = opt.restoreAssessments && manifest.kind === 'full';
    const oldCtamFiles = replaceResults ? await query<{ file_path: string }>('SELECT file_path FROM ctam_evidence') : [];
    await transaction(async (c) => {
      if (replaceResults) {
        await c.query('DELETE FROM ctam_evidence');
        await c.query(`UPDATE ctam_items SET status='not_started', content=NULL, responsible='', updated_by='', updated_at=NULL`);
      }
      for (const i of data.ctam!.items) {
        await c.query(
          `INSERT INTO ctam_items (code, category, title, title_en, guide, sort_order) VALUES (?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE category=VALUES(category), title=VALUES(title), title_en=VALUES(title_en), guide=VALUES(guide), sort_order=VALUES(sort_order)`,
          [i.code, i.category, i.title, i.titleEn ?? '', i.guide ?? '', i.sortOrder ?? 0],
        );
        if (replaceResults) {
          await c.query('UPDATE ctam_items SET status=?, content=?, responsible=?, updated_by=?, updated_at=? WHERE code=?',
            [i.status, i.content, i.responsible, i.updatedBy, i.updatedAt ? new Date(i.updatedAt) : null, i.code]);
        }
        ctamItems++;
      }
      if (replaceResults) {
        const [rows] = await c.query('SELECT id, code FROM ctam_items');
        const ids = new Map((rows as Array<{ id: number; code: string }>).map((r) => [r.code, r.id]));
        for (const e of data.ctam!.evidence ?? []) {
          const id = ids.get(e.code);
          if (!id) continue;
          await c.query(
            `INSERT INTO ctam_evidence (item_id, file_path, original_name, mime_type, file_size, title, caption, sort_order, show_in_document, landscape, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, e.filePath, e.originalName, e.mimeType, e.fileSize, e.title, e.caption, e.sortOrder, e.showInDocument ? 1 : 0, e.landscape ? 1 : 0, new Date(e.createdAt)],
          );
          ctamEvidence++;
        }
      }
    });
    const keep = new Set((data.ctam.evidence ?? []).map((e) => e.filePath));
    for (const f of oldCtamFiles) if (!keep.has(f.file_path) && !restoredFiles.includes(f.file_path)) await rm(resolveStoragePath(f.file_path), { force: true });
  }

  // 4.2) HS4 ด้านที่ 9 — ผล/รูป (เฉพาะ full และไฟล์ที่มีข้อมูล HS4)
  let hs4Items = 0;
  let hs4Evidence = 0;
  if (opt.restoreAssessments && manifest.kind === 'full' && data.hs4?.items) {
    await ensureHs4();
    const oldHs4Files = await query<{ file_path: string }>('SELECT file_path FROM hs4_evidence');
    await transaction(async (c) => {
      await c.query('DELETE FROM hs4_evidence');
      await c.query(`UPDATE hs4_items SET score=NULL, status='not_started', content=NULL, suggestion=NULL, responsible='', updated_by='', updated_at=NULL`);
      for (const i of data.hs4!.items) {
        const [res] = await c.query('UPDATE hs4_items SET score=?, status=?, content=?, suggestion=?, responsible=?, updated_by=?, updated_at=? WHERE code=?',
          [i.score, i.status, i.content, i.suggestion ?? '', i.responsible, i.updatedBy, i.updatedAt ? new Date(i.updatedAt) : null, i.code]);
        if ((res as { affectedRows?: number }).affectedRows) hs4Items++;
      }
      const [rows] = await c.query('SELECT id, code FROM hs4_items');
      const ids = new Map((rows as Array<{ id: number; code: string }>).map((r) => [r.code, r.id]));
      for (const e of data.hs4!.evidence ?? []) {
        const id = ids.get(e.code);
        if (!id) continue;
        await c.query(
          `INSERT INTO hs4_evidence (item_id, file_path, original_name, mime_type, file_size, title, caption, sort_order, show_in_document, landscape, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, e.filePath, e.originalName, e.mimeType, e.fileSize, e.title, e.caption, e.sortOrder, e.showInDocument ? 1 : 0, e.landscape ? 1 : 0, new Date(e.createdAt)],
        );
        hs4Evidence++;
      }
    });
    const keep = new Set((data.hs4.evidence ?? []).map((e) => e.filePath));
    for (const f of oldHs4Files) if (!keep.has(f.file_path) && !restoredFiles.includes(f.file_path)) await rm(resolveStoragePath(f.file_path), { force: true });
  }

  // 5) การตั้งค่า + ข้อมูลโรงพยาบาล
  if (opt.restoreSettings && data.settings) {
    for (const k of SETTING_KEYS) {
      if (k === 'hospital') continue;
      const v = data.settings[k];
      if (v) await saveSetting(k, v as never);
    }
  }
  let hospital: HospitalSettings = current.hospital;
  if (opt.hospitalMode === 'backup' && data.settings.hospital) hospital = { ...current.hospital, ...data.settings.hospital };
  if (opt.hospitalMode === 'new') {
    hospital = { ...current.hospital, ...(data.settings.hospital ?? {}), ...(opt.newHospital ?? {}), logoPath: '', secondaryLogoPath: '' };
  }
  if (!hospital.nameTh) hospital.nameTh = current.hospital.nameTh || 'โรงพยาบาล';
  await saveSetting('hospital', hospital);

  await recomputeAllScores();
  await logActivity(null, 'restore', `กู้คืนจาก ${manifest.hospital.nameTh} (${manifest.hospital.code}) • ${assessments} ข้อ • ${evidence} หลักฐาน`);
  return { manifest, imported: imp, assessments, evidence, ctamItems, ctamEvidence, hs4Items, hs4Evidence, files: restoredFiles.length, safetyBackup: safety };
}

/** รายการไฟล์ auto-backup ที่ระบบสร้างไว้ */
export async function listStoredBackups() {
  const dir = path.join(storageRoot(), 'backups');
  try {
    const names = (await readdir(dir)).filter((n) => n.endsWith('.zip'));
    const out = await Promise.all(names.map(async (n) => ({ name: n, size: (await stat(path.join(dir, n))).size, rel: `backups/${n}` })));
    return out.sort((a, b) => b.name.localeCompare(a.name));
  } catch {
    return [];
  }
}

export async function saveTemp(buf: Buffer) {
  const token = crypto.randomBytes(12).toString('hex');
  const dir = path.join(storageRoot(), 'tmp');
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `${token}.zip`), buf);
  return token;
}
export async function readTemp(token: string) {
  if (!/^[a-f0-9]{24}$/.test(token)) throw new Error('token ไม่ถูกต้อง');
  return readFile(path.join(storageRoot(), 'tmp', `${token}.zip`));
}
export async function removeTemp(token: string) {
  if (/^[a-f0-9]{24}$/.test(token)) await rm(path.join(storageRoot(), 'tmp', `${token}.zip`), { force: true });
}
