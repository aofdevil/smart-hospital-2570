-- =====================================================================
-- Smart Hospital Criteria & Evidence Management System — Database Schema
-- MariaDB 10.6+ / MySQL 8.0+   (utf8mb4 รองรับภาษาไทยครบถ้วน)
-- =====================================================================

-- ค่าตั้งค่าระบบ (เก็บเป็น JSON ต่อ key: hospital, theme, document, slides, certification, ...)
CREATE TABLE IF NOT EXISTS app_settings (
  setting_key    VARCHAR(64)  NOT NULL PRIMARY KEY,
  setting_value  LONGTEXT     NOT NULL,
  updated_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ด้านการประเมิน (5 ด้าน)
CREATE TABLE IF NOT EXISTS pillars (
  id               INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code             VARCHAR(10)  NOT NULL,
  name             VARCHAR(255) NOT NULL,
  name_en          VARCHAR(255) NOT NULL DEFAULT '',
  short_name       VARCHAR(100) NOT NULL DEFAULT '',
  description      TEXT         NULL,
  full_score       DECIMAL(8,2) NOT NULL DEFAULT 0,
  essential_score  DECIMAL(8,2) NOT NULL DEFAULT 0,
  color            VARCHAR(20)  NOT NULL DEFAULT '#0f766e',
  sort_order       INT          NOT NULL DEFAULT 0,
  UNIQUE KEY uq_pillar_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- หมวดย่อย (x.x)
CREATE TABLE IF NOT EXISTS criteria_groups (
  id               INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  pillar_id        INT          NOT NULL,
  code             VARCHAR(20)  NOT NULL,
  name             TEXT         NOT NULL,
  full_score       DECIMAL(8,2) NOT NULL DEFAULT 0,
  essential_score  DECIMAL(8,2) NOT NULL DEFAULT 0,
  note             TEXT         NULL,
  sort_order       INT          NOT NULL DEFAULT 0,
  UNIQUE KEY uq_group_code (code),
  KEY idx_group_pillar (pillar_id),
  CONSTRAINT fk_group_pillar FOREIGN KEY (pillar_id) REFERENCES pillars(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ข้อเกณฑ์ (x.x.x) = หน่วยให้คะแนน
CREATE TABLE IF NOT EXISTS criteria (
  id                   INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  pillar_id            INT          NOT NULL,
  group_id             INT          NULL,
  code                 VARCHAR(30)  NOT NULL,
  title                TEXT         NOT NULL,
  description          MEDIUMTEXT   NULL,
  pass_condition       MEDIUMTEXT   NULL,
  explanation          MEDIUMTEXT   NULL,
  evidence_guide       MEDIUMTEXT   NULL,
  choice_type          ENUM('yn','multiple','many_select','one_select','two_select','manual') NOT NULL DEFAULT 'yn',
  full_score           DECIMAL(8,2) NOT NULL DEFAULT 0,
  essential_score      DECIMAL(8,2) NOT NULL DEFAULT 0,
  is_essential         TINYINT(1)   NOT NULL DEFAULT 0,
  policy_class         VARCHAR(120) NOT NULL DEFAULT '',
  policy_note          TEXT         NULL,
  default_responsible  VARCHAR(255) NOT NULL DEFAULT '',
  is_custom            TINYINT(1)   NOT NULL DEFAULT 0,
  is_active            TINYINT(1)   NOT NULL DEFAULT 1,
  sort_order           INT          NOT NULL DEFAULT 0,
  created_at           TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_criteria_code (code),
  KEY idx_criteria_pillar (pillar_id),
  KEY idx_criteria_group (group_id),
  CONSTRAINT fk_criteria_pillar FOREIGN KEY (pillar_id) REFERENCES pillars(id) ON DELETE CASCADE,
  CONSTRAINT fk_criteria_group  FOREIGN KEY (group_id)  REFERENCES criteria_groups(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ตัวเลือกการประเมินของแต่ละข้อ (Y/N, ระดับ, รายการ ...)
CREATE TABLE IF NOT EXISTS criterion_choices (
  id              INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  criterion_id    INT          NOT NULL,
  code            VARCHAR(40)  NOT NULL,
  label           TEXT         NOT NULL,
  value           DECIMAL(8,2) NOT NULL DEFAULT 0,
  required_value  DECIMAL(8,2) NOT NULL DEFAULT 0,
  is_zero         TINYINT(1)   NOT NULL DEFAULT 0,
  sort_order      INT          NOT NULL DEFAULT 0,
  UNIQUE KEY uq_choice (criterion_id, code),
  CONSTRAINT fk_choice_criterion FOREIGN KEY (criterion_id) REFERENCES criteria(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ผลการประเมินรายข้อ (1:1 กับ criteria)
CREATE TABLE IF NOT EXISTS assessments (
  criterion_id      INT          NOT NULL PRIMARY KEY,
  status            ENUM('not_started','in_progress','pending_review','passed','failed') NOT NULL DEFAULT 'not_started',
  selected_choices  TEXT         NULL COMMENT 'JSON array ของรหัสตัวเลือก',
  score             DECIMAL(8,2) NOT NULL DEFAULT 0,
  essential_earned  DECIMAL(8,2) NOT NULL DEFAULT 0,
  result_note       MEDIUMTEXT   NULL COMMENT 'บันทึกผลการดำเนินงาน / คำอธิบายประกอบ',
  suggestion        MEDIUMTEXT   NULL COMMENT 'ข้อเสนอแนะ / แผนพัฒนา',
  responsible       VARCHAR(255) NOT NULL DEFAULT '',
  priority          VARCHAR(4)   NOT NULL DEFAULT '',
  target_quarter    VARCHAR(4)   NOT NULL DEFAULT '',
  updated_by        VARCHAR(255) NOT NULL DEFAULT '',
  updated_at        DATETIME     NULL,
  KEY idx_assessment_status (status),
  CONSTRAINT fk_assessment_criterion FOREIGN KEY (criterion_id) REFERENCES criteria(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ไฟล์รูปภาพหลักฐานของแต่ละข้อ
CREATE TABLE IF NOT EXISTS evidence_files (
  id                INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  criterion_id      INT          NOT NULL,
  file_path         VARCHAR(500) NOT NULL COMMENT 'path สัมพัทธ์ภายใน STORAGE_DIR',
  original_name     VARCHAR(255) NOT NULL DEFAULT '',
  mime_type         VARCHAR(100) NOT NULL DEFAULT '',
  file_size         INT          NOT NULL DEFAULT 0,
  title             VARCHAR(255) NOT NULL DEFAULT '',
  caption           TEXT         NULL,
  sort_order        INT          NOT NULL DEFAULT 0,
  show_in_document  TINYINT(1)   NOT NULL DEFAULT 1,
  landscape         TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '1 = แสดงในหน้าเอกสารแนวนอน',
  show_in_slide     TINYINT(1)   NOT NULL DEFAULT 1,
  is_highlight      TINYINT(1)   NOT NULL DEFAULT 0,
  created_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_evidence_criterion (criterion_id, sort_order),
  CONSTRAINT fk_evidence_criterion FOREIGN KEY (criterion_id) REFERENCES criteria(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ประวัติการเปลี่ยนแปลง
CREATE TABLE IF NOT EXISTS activity_logs (
  id            BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
  criterion_id  INT          NULL,
  action        VARCHAR(50)  NOT NULL,
  detail        TEXT         NULL,
  actor         VARCHAR(255) NOT NULL DEFAULT '',
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_log_criterion (criterion_id),
  KEY idx_log_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- CTAM+ ความมั่นคงปลอดภัยไซเบอร์ (17 ประเด็น) — นิยามประเด็น + ผลการประเมิน
CREATE TABLE IF NOT EXISTS ctam_items (
  id            INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code          VARCHAR(20)  NOT NULL,
  category      VARCHAR(30)  NOT NULL DEFAULT '',
  title         TEXT         NOT NULL,
  title_en      VARCHAR(255) NOT NULL DEFAULT '',
  guide         MEDIUMTEXT   NULL COMMENT 'แนวทางหลักฐาน',
  sort_order    INT          NOT NULL DEFAULT 0,
  status        ENUM('not_started','in_progress','pending_review','passed','failed') NOT NULL DEFAULT 'not_started',
  content       MEDIUMTEXT   NULL COMMENT 'รายละเอียด / ผลการดำเนินงาน (ข้อความในเอกสาร)',
  responsible   VARCHAR(255) NOT NULL DEFAULT '',
  updated_by    VARCHAR(255) NOT NULL DEFAULT '',
  updated_at    DATETIME     NULL,
  UNIQUE KEY uq_ctam_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- รูปภาพหลักฐาน CTAM+
CREATE TABLE IF NOT EXISTS ctam_evidence (
  id                INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  item_id           INT          NOT NULL,
  file_path         VARCHAR(500) NOT NULL,
  original_name     VARCHAR(255) NOT NULL DEFAULT '',
  mime_type         VARCHAR(100) NOT NULL DEFAULT '',
  file_size         INT          NOT NULL DEFAULT 0,
  title             VARCHAR(255) NOT NULL DEFAULT '',
  caption           TEXT         NULL,
  sort_order        INT          NOT NULL DEFAULT 0,
  show_in_document  TINYINT(1)   NOT NULL DEFAULT 1,
  landscape         TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '1 = แสดงในหน้าเอกสารแนวนอน',
  created_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ctam_ev_item (item_id, sort_order),
  CONSTRAINT fk_ctam_ev_item FOREIGN KEY (item_id) REFERENCES ctam_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- HS4 มาตรฐานระบบบริการสุขภาพ ด้านที่ 9 การรักษาความมั่นคงปลอดภัยไซเบอร์ (CS.1.1–CS.6.3) — ผลประเมินรายข้อ
-- (นิยามเกณฑ์อยู่ใน lib/hs4-schema.ts)
CREATE TABLE IF NOT EXISTS hs4_items (
  id            INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code          VARCHAR(20)  NOT NULL,
  sort_order    INT          NOT NULL DEFAULT 0,
  score         DECIMAL(3,1) NULL COMMENT 'NULL = ยังไม่ประเมิน, 0 / 0.5 / 1',
  status        ENUM('not_started','in_progress','pending_review','passed','failed') NOT NULL DEFAULT 'not_started',
  content       MEDIUMTEXT   NULL COMMENT 'ผลการดำเนินงาน (ข้อความในเอกสาร)',
  suggestion    MEDIUMTEXT   NULL COMMENT 'ข้อเสนอแนะ / แผนพัฒนา',
  responsible   VARCHAR(255) NOT NULL DEFAULT '',
  updated_by    VARCHAR(255) NOT NULL DEFAULT '',
  updated_at    DATETIME     NULL,
  UNIQUE KEY uq_hs4_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- รูปภาพหลักฐาน HS4 ด้านที่ 9
CREATE TABLE IF NOT EXISTS hs4_evidence (
  id                INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  item_id           INT          NOT NULL,
  file_path         VARCHAR(500) NOT NULL,
  original_name     VARCHAR(255) NOT NULL DEFAULT '',
  mime_type         VARCHAR(100) NOT NULL DEFAULT '',
  file_size         INT          NOT NULL DEFAULT 0,
  title             VARCHAR(255) NOT NULL DEFAULT '',
  caption           TEXT         NULL,
  sort_order        INT          NOT NULL DEFAULT 0,
  show_in_document  TINYINT(1)   NOT NULL DEFAULT 1,
  landscape         TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '1 = แสดงในหน้าเอกสารแนวนอน',
  created_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_hs4_ev_item (item_id, sort_order),
  CONSTRAINT fk_hs4_ev_item FOREIGN KEY (item_id) REFERENCES hs4_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
