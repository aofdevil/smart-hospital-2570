/**
 * Settings schema + ค่าเริ่มต้น (ใช้ได้ทั้ง client/server — ห้าม import db ที่นี่)
 * เพิ่มหัวข้อตั้งค่าใหม่ได้โดยเพิ่ม key ใน DEFAULT_SETTINGS (ไม่ต้องแก้ schema ฐานข้อมูล)
 */
import { THEME_PRESETS, type ThemeColors } from '@/lib/theme';
import { DEFAULT_SHEET_GIDS, DEFAULT_SHEET_ID } from '@/lib/criteria/sheetImport';

export interface HospitalSettings {
  nameTh: string;
  nameEn: string;
  shortName: string;
  code: string;
  hospitalType: string;
  address: string;
  province: string;
  healthRegion: string;
  parentOrg: string;
  department: string;
  phone: string;
  email: string;
  website: string;
  director: string;
  directorPosition: string;
  coordinator: string;
  coordinatorPosition: string;
  fiscalYear: string;
  logoPath: string;
  secondaryLogoPath: string;
}

export interface ThemeSettings {
  preset: string;
  colors: ThemeColors;
}

export interface DocumentSettings {
  template: string;
  useSystemColors: boolean;
  colors: ThemeColors;
  font: 'sarabun' | 'custom';
  customFontPath: string;
  customFontBoldPath: string;
  customFontName: string;
  baseFontSize: number; // pt (TH Sarabun New ≈ 16, Sarabun ≈ 12)
  coverTitle: string;
  coverSubtitle: string;
  headerText: string;
  footerText: string;
  showLogo: boolean;
  showSecondaryLogo: boolean;
  showSignature: boolean;
  signatureTitle: string;
  imagesPerRow: 1 | 2 | 3;
  /** จำนวนรูปหลักฐานต่อหน้าในเอกสาร (ค่าเริ่มต้น) — รูปขยายเต็มพื้นที่หน้า */
  imagesPerPage: 1 | 2 | 3 | 4;
  includeChoices: boolean;
  includeGuide: boolean;
}

export interface SlideSettings {
  template: string;
  useSystemColors: boolean;
  colors: ThemeColors;
  presenterName: string;
  presenterPosition: string;
  presentDate: string;
  footerText: string;
  includeOverview: boolean;
  includeFailedList: boolean;
  includeEvidence: boolean;
  includeGroupScores: boolean;
  evidencePerSlide: 2 | 4 | 6;
  failedPerSlide: number;
  /** ภาพพื้นหลังสไลด์ (เช่น ภาพอาคารโรงพยาบาล) */
  backgroundPath: string;
  /** ความเข้มภาพพื้นหลังบนปก/สไลด์เนื้อหา (0–1) */
  backgroundOpacityCover: number;
  backgroundOpacityContent: number;
}

export interface CertificationLevel {
  key: string;
  name: string;
  minScore: number;
  requireEssential: boolean;
  requireCtam: boolean;
  color: string;
}

export interface CertificationSettings {
  levels: CertificationLevel[];
  ctam: { passed: boolean; passedItems: number; totalItems: number; note: string; coverTitle: string; coverSubtitle: string };
  /** HS4 ด้านที่ 9 ไซเบอร์ — ข้อความหน้าปกเอกสาร */
  hs4: { coverTitle: string; coverSubtitle: string };
  aiBands: Array<{ name: string; min: number; max: number; meaning: string }>;
}

export interface CriteriaSourceSettings {
  sheetUrl: string;
  gids: typeof DEFAULT_SHEET_GIDS;
  lastImportedAt: string;
}

export interface AppSettings {
  hospital: HospitalSettings;
  theme: ThemeSettings;
  document: DocumentSettings;
  slides: SlideSettings;
  certification: CertificationSettings;
  criteriaSource: CriteriaSourceSettings;
}

const moph = THEME_PRESETS[0].colors;

export const DEFAULT_SETTINGS: AppSettings = {
  hospital: {
    nameTh: 'โรงพยาบาลตัวอย่าง',
    nameEn: 'Sample Hospital',
    shortName: 'รพ.ตัวอย่าง',
    code: '00000',
    hospitalType: 'M2 - โรงพยาบาลชุมชนแม่ข่าย',
    address: '',
    province: 'จังหวัดตัวอย่าง',
    healthRegion: 'เขตสุขภาพที่ 7',
    parentOrg: 'กระทรวงสาธารณสุข',
    department: 'กลุ่มงานสุขภาพดิจิทัล',
    phone: '',
    email: '',
    website: '',
    director: '',
    directorPosition: 'ผู้อำนวยการโรงพยาบาล',
    coordinator: '',
    coordinatorPosition: 'นักวิชาการคอมพิวเตอร์',
    fiscalYear: '2570',
    logoPath: '',
    secondaryLogoPath: '',
  },
  theme: { preset: 'moph', colors: { ...moph } },
  document: {
    template: 'official',
    useSystemColors: true,
    colors: { ...moph },
    font: 'sarabun',
    customFontPath: '',
    customFontBoldPath: '',
    customFontName: 'TH Sarabun New',
    baseFontSize: 12,
    coverTitle: 'เอกสารหลักฐานประกอบการประเมิน\nโรงพยาบาลอัจฉริยะ (Smart Hospital)',
    coverSubtitle: 'เอกสารประกอบการประเมินโรงพยาบาลอัจฉริยะ ประจำปีงบประมาณ พ.ศ. {fiscalYear}',
    headerText: '{parentOrg} • {healthRegion} • {province}',
    footerText: '{nameTh} — Smart Hospital {fiscalYear}',
    showLogo: true,
    showSecondaryLogo: true,
    showSignature: true,
    signatureTitle: 'ผู้รับรองข้อมูล',
    imagesPerRow: 2,
    imagesPerPage: 1,
    includeChoices: true,
    includeGuide: false,
  },
  slides: {
    template: 'wave',
    useSystemColors: true,
    colors: { ...moph },
    presenterName: '',
    presenterPosition: '',
    presentDate: '',
    footerText: '{nameTh} {province} — Smart Hospital {fiscalYear}',
    includeOverview: true,
    includeFailedList: true,
    includeEvidence: true,
    includeGroupScores: true,
    evidencePerSlide: 4,
    failedPerSlide: 8,
    backgroundPath: '',
    backgroundOpacityCover: 0.35,
    backgroundOpacityContent: 0.07,
  },
  certification: {
    levels: [
      { key: 'diamond', name: 'ระดับเพชร', minScore: 800, requireEssential: true, requireCtam: true, color: '#2563eb' },
      { key: 'gold', name: 'ระดับทอง', minScore: 700, requireEssential: true, requireCtam: false, color: '#ca8a04' },
      { key: 'silver', name: 'ระดับเงิน', minScore: 600, requireEssential: false, requireCtam: false, color: '#64748b' },
    ],
    ctam: {
      passed: false, passedItems: 0, totalItems: 17, note: '',
      coverTitle: 'รายงานผลการประเมินความมั่นคงปลอดภัยไซเบอร์\nCTAM+ (17 ข้อ)',
      coverSubtitle: 'ตามเกณฑ์การประเมินปี 2569 • ปีงบประมาณ {fiscalYear}',
    },
    hs4: {
      coverTitle: 'รายงานผลการประเมินมาตรฐานระบบบริการสุขภาพ\nด้านที่ 9 ด้านการรักษาความมั่นคงปลอดภัยไซเบอร์',
      coverSubtitle: 'Cyber Security (CS) • 6 หมวด 28 ข้อ • ปีงบประมาณ {fiscalYear}',
    },
    aiBands: [
      { name: 'Pre-AI', min: 0, max: 19, meaning: 'ยังไม่มีการบริหาร AI อย่างเป็นระบบ' },
      { name: 'AI Aware', min: 20, max: 39, meaning: 'มีนโยบาย ผู้รับผิดชอบ ทะเบียน AI และ AI literacy' },
      { name: 'AI Ready', min: 40, max: 59, meaning: 'มี use case roadmap, data readiness และ risk assessment' },
      { name: 'AI Enabled', min: 60, max: 79, meaning: 'มี AI ใช้งานจริง พร้อม validation, human oversight และ incident monitoring' },
      { name: 'AI Driven', min: 80, max: 99, meaning: 'AI ใช้งานจริงและสร้างผลลัพธ์ที่วัดได้ พร้อม performance monitoring' },
      { name: 'AI Organization', min: 100, max: 100, meaning: 'AI เป็น organizational capability มี portfolio governance และ continuous improvement' },
    ],
  },
  criteriaSource: {
    sheetUrl: `https://docs.google.com/spreadsheets/d/${DEFAULT_SHEET_ID}/edit`,
    gids: DEFAULT_SHEET_GIDS,
    lastImportedAt: '',
  },
};

export type SettingKey = keyof AppSettings;
export const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as SettingKey[];

function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}
export function deepMerge<T>(base: T, over: unknown): T {
  if (!isObj(base) || !isObj(over)) return (over === undefined ? base : (over as T));
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(over)) {
    const b = (base as Record<string, unknown>)[k];
    out[k] = isObj(b) && isObj(v) ? deepMerge(b, v) : v === undefined ? b : v;
  }
  return out as T;
}

/** แทนที่ {placeholder} ด้วยข้อมูลโรงพยาบาล เช่น "{nameTh} — {fiscalYear}" */
export function fillTemplate(text: string, h: HospitalSettings) {
  return (text || '').replace(/\{(\w+)\}/g, (_, k) => String((h as unknown as Record<string, unknown>)[k] ?? ''));
}

export function effectiveDocColors(s: AppSettings) {
  return s.document.useSystemColors ? s.theme.colors : s.document.colors;
}
export function effectiveSlideColors(s: AppSettings) {
  return s.slides.useSystemColors ? s.theme.colors : s.slides.colors;
}
