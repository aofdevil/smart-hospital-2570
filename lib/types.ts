// ===== Domain types ที่ใช้ร่วมกันทั้งฝั่ง Server และ Client =====

export type ChoiceType = 'yn' | 'multiple' | 'many_select' | 'one_select' | 'two_select' | 'manual';

export type AssessmentStatus = 'not_started' | 'in_progress' | 'pending_review' | 'passed' | 'failed';

export const STATUS_LABEL: Record<AssessmentStatus, string> = {
  not_started: 'ยังไม่เริ่ม',
  in_progress: 'กำลังดำเนินการ',
  pending_review: 'รอตรวจสอบ',
  passed: 'ผ่าน',
  failed: 'ไม่ผ่าน',
};

export const STATUS_ORDER: AssessmentStatus[] = ['passed', 'pending_review', 'in_progress', 'failed', 'not_started'];

export const CHOICE_TYPE_LABEL: Record<ChoiceType, string> = {
  yn: 'Y/N',
  multiple: 'multiple',
  many_select: 'many_select',
  one_select: 'one_select',
  two_select: 'two_select',
  manual: 'manual',
};

export const CHOICE_TYPE_HELP: Record<ChoiceType, string> = {
  yn: 'เลือก 1 จาก 2 (ผ่าน = คะแนนเต็ม / ไม่ผ่าน = 0)',
  multiple: 'เลือก 1 ระดับ ใช้คะแนนของระดับที่เลือก',
  many_select: 'เลือกได้หลายรายการ รวมคะแนนแต่ไม่เกินคะแนนเต็ม',
  one_select: 'เลือกได้หลายระบบ แต่คิดคะแนนสูงสุดเพียงครั้งเดียว',
  two_select: 'ต้องเลือกตัวเลือกที่ดำเนินการ ≥ 2 รายการ จึงได้คะแนน',
  manual: 'กรอกคะแนนเอง (เกณฑ์ที่เพิ่มเอง)',
};

export interface Pillar {
  id: number;
  code: string;
  name: string;
  nameEn: string;
  shortName: string;
  description: string;
  fullScore: number;
  essentialScore: number;
  color: string;
  sortOrder: number;
}

export interface CriteriaGroup {
  id: number;
  pillarId: number;
  code: string;
  name: string;
  fullScore: number;
  essentialScore: number;
  note: string;
  sortOrder: number;
}

export interface Choice {
  id?: number;
  code: string;
  label: string;
  value: number;
  requiredValue: number;
  isZero: boolean;
  sortOrder: number;
}

export interface Criterion {
  id: number;
  pillarId: number;
  groupId: number | null;
  code: string;
  title: string;
  description: string;
  passCondition: string;
  explanation: string;
  evidenceGuide: string;
  choiceType: ChoiceType;
  fullScore: number;
  essentialScore: number;
  isEssential: boolean;
  policyClass: string;
  policyNote: string;
  defaultResponsible: string;
  isCustom: boolean;
  isActive: boolean;
  sortOrder: number;
  choices: Choice[];
}

export interface Assessment {
  criterionId: number;
  status: AssessmentStatus;
  selectedChoices: string[];
  score: number;
  essentialEarned: number;
  resultNote: string;
  suggestion: string;
  responsible: string;
  priority: string;
  targetQuarter: string;
  updatedBy: string;
  updatedAt: string | null;
}

export interface EvidenceFile {
  id: number;
  criterionId: number;
  filePath: string;
  url: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  title: string;
  caption: string;
  sortOrder: number;
  showInDocument: boolean;
  showInSlide: boolean;
  isHighlight: boolean;
  /** แสดงในหน้าเอกสารแนวนอน (ใช้กับ HS4) */
  landscape?: boolean;
  createdAt: string;
}

/** เกณฑ์ + ผลประเมิน + หลักฐาน (รวมไว้ใช้ใน UI/เอกสาร/สไลด์) */
export interface CriterionFull extends Criterion {
  pillarCode: string;
  groupCode: string;
  groupName: string;
  assessment: Assessment;
  evidence: EvidenceFile[];
}

// ===== โครงสร้างไฟล์เกณฑ์ (seed / import) =====
export interface CriteriaBundle {
  format: 'smart-hospital-criteria';
  version: number;
  title: string;
  fiscalYear: string;
  source: string;
  generatedAt: string;
  pillars: Array<Omit<Pillar, 'id'>>;
  groups: Array<Omit<CriteriaGroup, 'id' | 'pillarId'> & { pillarCode: string }>;
  criteria: Array<
    Omit<Criterion, 'id' | 'pillarId' | 'groupId' | 'choices' | 'isCustom' | 'isActive'> & {
      pillarCode: string;
      groupCode: string;
      choices: Omit<Choice, 'id'>[];
    }
  >;
}
