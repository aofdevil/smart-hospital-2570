/**
 * CTAM+ (ความมั่นคงปลอดภัยไซเบอร์) — นิยามประเด็นประเมินเริ่มต้น 17 ข้อ (ตามเกณฑ์ปี 2569 เรียงตามลำดับข้อทางการ)
 * ใช้ได้ทั้งฝั่ง Server และ Client — ประเด็นถูก seed ลงตาราง ctam_items ครั้งแรก
 * (แก้ชื่อ/แนวทางหลักฐานภายหลังได้จากหน้าแก้ไขประเด็น)
 */
import type { AssessmentStatus, EvidenceFile } from '@/lib/types';

export const CTAM_CATEGORIES = [
  { key: 'backup', no: 1, name: 'การสำรองข้อมูลและกู้คืนระบบ', short: 'สำรอง/กู้คืน', color: '#0f766e' },
  { key: 'protect', no: 2, name: 'การป้องกันและควบคุมสิทธิ์', short: 'ป้องกัน/สิทธิ์', color: '#1d4ed8' },
  { key: 'monitor', no: 3, name: 'การเฝ้าระวังและตรวจสอบช่องโหว่', short: 'เฝ้าระวัง/ช่องโหว่', color: '#b45309' },
  { key: 'system', no: 4, name: 'การจัดการระบบและซอฟต์แวร์', short: 'ระบบ/ซอฟต์แวร์', color: '#7c3aed' },
  { key: 'policy', no: 5, name: 'นโยบายและบุคลากร', short: 'นโยบาย/บุคลากร', color: '#be123c' },
] as const;
export type CtamCategoryKey = (typeof CTAM_CATEGORIES)[number]['key'];

export interface CtamItemDef {
  code: string;
  category: CtamCategoryKey;
  title: string;
  titleEn: string;
  guide: string;
}

/** เรียงตามลำดับข้อทางการ (ข้อ 1–17) — รหัส C01..C17 = เลขข้อ */
export const CTAM_DEFAULT_ITEMS: CtamItemDef[] = [
  { code: 'C01', category: 'backup', title: 'การสำรองข้อมูล', titleEn: 'Backup', guide: 'นโยบาย/รอบการสำรองข้อมูล (3-2-1), ตำแหน่งจัดเก็บ (on-site / off-site / offline), log การ backup ล่าสุด และผลทดสอบการกู้คืน (Restore test)' },
  { code: 'C02', category: 'protect', title: 'โปรแกรมป้องกันไวรัส', titleEn: 'Antivirus Software', guide: 'ภาพหน้าจอ console แสดงจำนวนเครื่องที่ติดตั้ง/อัปเดต signature ล่าสุด, ครอบคลุมเครื่องลูกข่ายและเซิร์ฟเวอร์' },
  { code: 'C03', category: 'protect', title: 'การควบคุมการเข้าถึง', titleEn: 'Access Control', guide: 'ระเบียบการขอ/ยกเลิกสิทธิ์, ทะเบียนผู้ใช้งาน, การทบทวนสิทธิ์รายรอบ, การกำหนดรหัสผ่านตามนโยบาย' },
  { code: 'C04', category: 'protect', title: 'การจัดการบัญชีพิเศษ', titleEn: 'Privileged Access Management', guide: 'ทะเบียนบัญชี admin/root, การแยกบัญชีสิทธิ์สูง, การบันทึกการใช้งาน (session log), การเปลี่ยนรหัสผ่านตามรอบ' },
  { code: 'C05', category: 'backup', title: 'แผนความต่อเนื่องทางธุรกิจ', titleEn: 'BCP / DRP', guide: 'แผน BCP/DRP ที่ผู้บริหารอนุมัติ, RTO/RPO ของระบบสำคัญ (HIS/LIS/PACS), บันทึกการซ้อมแผนและผลการทบทวน' },
  { code: 'C06', category: 'system', title: 'การอัปเดต OS', titleEn: 'OS Patching', guide: 'นโยบาย/รอบการ patch, ภาพหน้าจอ WSUS หรือระบบจัดการ patch, สัดส่วนเครื่องที่อัปเดตครบ, รายการ OS ที่หมดอายุการสนับสนุน' },
  { code: 'C07', category: 'protect', title: 'การยืนยันตัวตนหลายปัจจัย', titleEn: 'MFA / 2FA', guide: 'ระบบที่เปิดใช้ MFA (อีเมล, VPN, ระบบ admin, ระบบสำคัญ), ภาพหน้าจอการตั้งค่า และสัดส่วนผู้ใช้ที่เปิดใช้งาน' },
  { code: 'C08', category: 'protect', title: 'ไฟร์วอลล์เว็บแอปพลิเคชัน', titleEn: 'WAF (Web Application Firewall)', guide: 'รายการเว็บไซต์/เว็บแอปที่อยู่หลัง WAF, policy ที่เปิดใช้, ตัวอย่างรายงานการบล็อกการโจมตี' },
  { code: 'C09', category: 'monitor', title: 'การจัดการ Log', titleEn: 'Log Management', guide: 'ระบบจัดเก็บ log ส่วนกลาง, ระยะเวลาเก็บรักษา (≥ 90 วัน ตาม พ.ร.บ.คอมพิวเตอร์), การป้องกันการแก้ไข log' },
  { code: 'C10', category: 'monitor', title: 'ระบบ SIEM', titleEn: 'Security Event Monitoring', guide: 'แหล่ง log ที่ส่งเข้า SIEM, use case/กฎการแจ้งเตือน, ตัวอย่าง alert และการตอบสนองเหตุการณ์' },
  { code: 'C11', category: 'monitor', title: 'การสแกนช่องโหว่', titleEn: 'Vulnerability Assessment Scan', guide: 'รายงานผลการสแกนช่องโหว่ล่าสุด, ขอบเขตเครื่องที่สแกน, แผน/ผลการแก้ไขช่องโหว่ระดับ Critical/High' },
  { code: 'C12', category: 'system', title: 'ปิดระบบที่ไม่ใช้', titleEn: 'Decommission Unused Systems', guide: 'ทะเบียนระบบ/เซิร์ฟเวอร์/บริการ, ผลการสำรวจระบบที่ไม่ใช้งาน, บันทึกการปิดพอร์ต/บริการ/บัญชีที่ไม่จำเป็น' },
  { code: 'C13', category: 'system', title: 'การอัปเดตซอฟต์แวร์', titleEn: 'Software Update / Patch', guide: 'ทะเบียนซอฟต์แวร์พร้อมเวอร์ชัน, การอัปเดตซอฟต์แวร์สำคัญ (HIS, เบราว์เซอร์, Java, Office), บันทึกการอัปเดตล่าสุด' },
  { code: 'C14', category: 'system', title: 'การแบ่งเครือข่าย', titleEn: 'Network Segmentation', guide: 'แผนผังเครือข่าย (VLAN/Zone), การแยกเครือข่ายเซิร์ฟเวอร์ ผู้ใช้ อุปกรณ์การแพทย์ และ Guest, กฎ firewall ระหว่างโซน' },
  { code: 'C15', category: 'system', title: 'ลิขสิทธิ์ซอฟต์แวร์', titleEn: 'Licensed Software', guide: 'ทะเบียนลิขสิทธิ์ซอฟต์แวร์ (OS, Office, Antivirus ฯลฯ), หลักฐานการจัดซื้อ/สัญญา, การใช้ซอฟต์แวร์ Open Source ทดแทน' },
  { code: 'C16', category: 'monitor', title: 'การทดสอบเจาะระบบ', titleEn: 'Penetration Testing', guide: 'รายงาน Pentest (ภายใน/ภายนอก), ขอบเขตระบบที่ทดสอบ, ผลการแก้ไขและการทดสอบซ้ำ (Retest)' },
  { code: 'C17', category: 'policy', title: 'นโยบายและการฝึกอบรม', titleEn: 'Cyber/PDPA Policy & Training', guide: 'นโยบายและแนวปฏิบัติด้านไซเบอร์/PDPA ที่ประกาศใช้, DPO/ผู้รับผิดชอบ, หลักฐานการอบรม Security Awareness และผลการประเมินบุคลากร' },
];

export interface CtamItem extends CtamItemDef {
  id: number;
  no: number;
  sortOrder: number;
  status: AssessmentStatus;
  content: string;
  responsible: string;
  updatedBy: string;
  updatedAt: string | null;
  evidence: EvidenceFile[];
}

export interface CtamSummary {
  passed: boolean;
  passedItems: number;
  totalItems: number;
  status: Record<AssessmentStatus, number>;
  evidenceCount: number;
}

export function ctamCategory(key: string) {
  return CTAM_CATEGORIES.find((c) => c.key === key) ?? CTAM_CATEGORIES[CTAM_CATEGORIES.length - 1];
}

export function summarizeCtam(items: CtamItem[]): CtamSummary {
  const status: Record<AssessmentStatus, number> = { passed: 0, failed: 0, in_progress: 0, pending_review: 0, not_started: 0 };
  items.forEach((i) => status[i.status]++);
  return {
    passed: items.length > 0 && status.passed === items.length,
    passedItems: status.passed,
    totalItems: items.length,
    status,
    evidenceCount: items.reduce((s, i) => s + i.evidence.length, 0),
  };
}
