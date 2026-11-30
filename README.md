# Smart Hospital Criteria & Evidence Management System

ระบบบริหารจัดการเกณฑ์และหลักฐานโรงพยาบาลอัจฉริยะ (MOPH Smart Hospital ปีงบประมาณ 2570)
**Next.js 15 (App Router) + MariaDB/MySQL** • ฟอนต์ระบบ **Kanit** • ฟอนต์เอกสาร **TH Sarabun (Sarabun / อัปโหลด TH Sarabun New ได้)** • แจ้งเตือนด้วย **SweetAlert2**

เกณฑ์เริ่มต้นนำเข้าจาก Google Sheet เกณฑ์ สธ. 2570 ครบ **5 ด้าน / 64 หมวด / 189 ข้อ / 590 ตัวเลือก — คะแนนเต็ม 1,100 / คะแนนจำเป็น 560**
พร้อม scoring engine ตามกติกา `Y/N`, `multiple`, `many_select`, `one_select`, `two_select` และการแปลผลระดับ เงิน/ทอง/เพชร + CTAM+ + AI Maturity

---

## 1. ติดตั้งและรัน

ต้องการ **Node.js ≥ 20.9** และ **MariaDB 10.6+ / MySQL 8+**

```bash
# 1) ติดตั้งแพ็กเกจ
npm install

# 2) สร้างผู้ใช้ฐานข้อมูล (ทำครั้งเดียว ด้วยสิทธิ์ root ของ MariaDB)
mysql -u root -p -e "CREATE USER 'smart_user'@'localhost' IDENTIFIED BY 'รหัสผ่าน';
  GRANT ALL PRIVILEGES ON smart_hospital_db.* TO 'smart_user'@'localhost'; FLUSH PRIVILEGES;"

# 3) ตั้งค่าการเชื่อมต่อ
cp .env.example .env      # แล้วแก้ DB_USER / DB_PASSWORD

# 4) สร้างฐานข้อมูล + ตาราง + นำเข้าเกณฑ์ 189 ข้อ
npm run db:init

# 5) รัน
npm run dev               # พัฒนา  → http://localhost:3000
npm run build && npm start   # ใช้งานจริง
```

> ข้ามขั้นที่ 3–4 ได้: เปิดเว็บแล้วระบบจะแสดง **หน้าติดตั้ง** ให้กรอกค่าฐานข้อมูล → ทดสอบ → กด “สร้างตาราง & นำเข้าเกณฑ์”
> จากนั้นไปที่ **ตั้งค่าระบบ** เพื่อกรอกชื่อโรงพยาบาล รหัสหน่วยบริการ และอัปโหลดโลโก้

คำสั่งเพิ่มเติม
| คำสั่ง | หน้าที่ |
|---|---|
| `npm run db:init -- --file my.json` | นำเข้าเกณฑ์จากไฟล์ JSON อื่น (upsert ไม่ลบผลประเมิน) |
| `npm run criteria:pull [-- <sheetUrl>]` | ดึงเกณฑ์ล่าสุดจาก Google Sheet → `db/seed/criteria-2570.json` |
| `npm run typecheck` | ตรวจ TypeScript |

**Production (แนะนำ)**: รันด้วย `pm2 start npm --name smart-hospital -- start` หลัง reverse proxy (nginx) และ
ตั้ง `client_max_body_size 512m;` เพื่อรองรับไฟล์ Backup ขนาดใหญ่ — ระบบ **ไม่มีระบบ login** ในเวอร์ชันนี้ ควรใช้ภายในเครือข่ายโรงพยาบาล หรือเปิด Basic Auth ที่ nginx

---

> **ติดตั้งให้โรงพยาบาลอื่น:** ดูคู่มือฉบับเต็ม [docs/INSTALL-TH.md](docs/INSTALL-TH.md) หรือเมนู **ดาวน์โหลดระบบ & คู่มือ** ในระบบ (ดาวน์โหลดไฟล์ระบบ .zip พร้อมคู่มือได้ทันที)

## 2. ฟีเจอร์

| เมนู | รายละเอียด |
|---|---|
| **แดชบอร์ด** `/` | คะแนนรวม/จำเป็น ระดับรับรองสด, CTAM+, AI Maturity, การ์ด 5 ด้าน (ผ่าน/ยังไม่ผ่าน), กราฟเปรียบเทียบ, Radar, สถานะ, **รายการข้อที่ยังไม่ผ่านแยกรายด้าน คลิกเข้าแก้ไข/แนบหลักฐานได้ทันที**, กิจกรรมล่าสุด |
| **Master Tracker** `/criteria` | ค้นหา/กรอง (ด้าน หมวด สถานะ จำเป็น หลักฐาน ความเร่งด่วน ไตรมาส) เรียงลำดับ แบ่งหน้า ส่งออก CSV |
| **บันทึกรายข้อ** `/criteria/[code]` | รายละเอียดเกณฑ์/เงื่อนไข, เลือกตัวเลือกมาตรฐาน → คำนวณคะแนนสด, สถานะ (ผ่าน/ไม่ผ่าน/กำลังดำเนินการ/รอตรวจสอบ/ยังไม่เริ่ม) ระบบแนะนำอัตโนมัติ, ผลดำเนินงาน, ข้อเสนอแนะ, ผู้รับผิดชอบ, **แนบรูปหลายรูป (ลากวาง/Ctrl+V), Caption, ลากเรียงลำดับ, Lightbox, ลบด้วย Swal2**, ปุ่มบันทึก & ไปข้อถัดไป |
| **War Room** `/essentials` | ติดตามข้อจำเป็น All-or-Nothing |
| **CTAM+ ไซเบอร์** `/ctam` | แบบประเมินความมั่นคงปลอดภัยไซเบอร์ **17 ข้อ** (เรียงตามเลขข้อทางการ เกณฑ์ปี 2569) บันทึกสถานะ ผู้รับผิดชอบ **ข้อความ** และ **รูปภาพหลักฐาน** รายข้อ → ผล CTAM+ (ผ่าน x/17) คำนวณอัตโนมัติไปใช้กับระดับเพชร • `/ctam/document` สร้างเอกสาร A4/PDF **หน้าปกแสดงครบ 17 ข้อ** พร้อมผลและเลขหน้า แล้วตามด้วยเนื้อหารายข้อ |
| **HS4 ด้านที่ 9 ไซเบอร์** `/hs4` | มาตรฐานระบบบริการสุขภาพ (กรม สบส.) ด้านที่ 9 ด้านการรักษาความมั่นคงปลอดภัยไซเบอร์ **6 หมวด 28 ข้อ (CS.1.1–CS.6.3)** ข้อละ 1 คะแนน — เลือกระดับคะแนน 0 / 0.5 / 1 ตามแนวทางการประเมิน (สถานะแนะนำอัตโนมัติ) บันทึกผลการดำเนินงาน ข้อเสนอแนะ ผู้รับผิดชอบ และรูปหลักฐานรายข้อ • `/hs4/document` เอกสาร A4/PDF หน้าปกสรุปคะแนนครบ 28 ข้อพร้อมเลขหน้า |
| **เอกสาร & PDF** `/documents` | เอกสารรายข้อ / สรุปรายด้าน / รวมเล่ม 5 ด้าน (ปก สารบัญพร้อมเลขหน้า Executive Summary ตาราง ภาพหลักฐาน ช่องลงนาม) จัดหน้า A4 อัตโนมัติ → **ส่งออก PDF** หรือพิมพ์ |
| **สไลด์ 16:9** `/slides` | สร้างอัตโนมัติ: ปก, ภาพรวม, ตารางผ่าน/ไม่ผ่าน, **ชุดสไลด์แยกแต่ละด้าน** (สรุป จุดเด่น/เร่งด่วน, คะแนนรายหมวด, ข้อที่ยังไม่ผ่าน, ภาพหลักฐานไฮไลต์), สรุปแผน → โหมดนำเสนอเต็มจอ, ส่งออก **PDF / PPTX / PNG** |
| **ตั้งค่า** `/settings` | ข้อมูล รพ. + โลโก้ 2 ช่อง, **ธีมสีระบบ** (preset/กำหนดเอง พรีวิวสด), **รูปแบบ + สีเอกสาร** (แยกจากระบบได้, อัปโหลดฟอนต์ TH Sarabun New .ttf), **รูปแบบ + สีสไลด์**, ระดับรับรอง/CTAM+/AI band, **จัดการเกณฑ์** (ดึงจาก Google Sheet, นำเข้า/ส่งออก JSON, เพิ่ม/แก้ไข/ปิดใช้งานเกณฑ์และตัวเลือก), ฐานข้อมูล |
| **Backup & Restore** `/backup` | .zip ไฟล์เดียว (manifest + data.json + รูป/โลโก้/ฟอนต์) ตรวจ SHA-256, **แม่แบบสำหรับ รพ.อื่น**, Restore แบบ 2 ขั้น (ตรวจสอบ → ยืนยัน) เลือกใช้ข้อมูล รพ.จากไฟล์ / คงเดิม / **ตั้งเป็นโรงพยาบาลใหม่**, auto-backup ก่อนกู้คืนทุกครั้ง |

**ฟอนต์ใน PDF**: เอกสาร/สไลด์ถูกแปลงเป็นภาพด้วย html-to-image (ฝังฟอนต์เว็บ) → jsPDF จึงแสดงสระ/วรรณยุกต์ไทยเหมือนบนจอทุกประการ ไม่เพี้ยน ไม่ตกขอบ (ข้อแลกเปลี่ยน: ข้อความใน PDF ค้นหา/คัดลอกไม่ได้ — หากต้องการข้อความแบบเลือกได้ ใช้ปุ่ม “พิมพ์” → Save as PDF)

---

### CTAM+ ความมั่นคงปลอดภัยไซเบอร์ (17 ข้อ) — ตั้งแต่ v1.1.0

บันทึกผล ข้อความ และรูปหลักฐานรายข้อ (เรียงตามเลขข้อทางการ 1–17) แล้วกดปุ่มเดียวได้เอกสาร PDF ที่หน้าปกแสดงครบทั้ง 17 ข้อ พร้อมผลและเลขหน้า

| ภาพรวม 17 ข้อ `/ctam` | บันทึกรายข้อ (สถานะ ข้อความ รูป) |
|---|---|
| ![CTAM+ ภาพรวม](docs/images/ctam-overview.png) | ![CTAM+ บันทึกรายข้อ](docs/images/ctam-editor.png) |

| หน้าปกเอกสาร (ครบ 17 ข้อ) | หน้าเนื้อหารายข้อ | ตัวสร้างเอกสาร `/ctam/document` |
|---|---|---|
| ![ปก CTAM+](docs/images/ctam-doc-cover.png) | ![หน้าเนื้อหา](docs/images/ctam-doc-page.png) | ![ตัวสร้างเอกสาร](docs/images/ctam-studio.png) |

> ภาพหน้าจอใช้ข้อมูลตัวอย่าง

### HS4 ด้านที่ 9 ไซเบอร์ + หน้าแนวนอน/จำนวนรูปต่อหน้า — ตั้งแต่ v1.2.0

- **HS4 ด้านที่ 9** `/hs4` — มาตรฐานระบบบริการสุขภาพ ด้านการรักษาความมั่นคงปลอดภัยไซเบอร์ 6 หมวด 28 ข้อ (CS.1.1–CS.6.3) ให้คะแนน 0 / 0.5 / 1 ตามแนวทางการประเมิน พร้อมวัตถุประสงค์ เอกสารประกอบ และอ้างอิงกฎหมาย/มาตรฐาน • เอกสาร `/hs4/document` หน้าปกสรุปคะแนนครบ 28 ข้อพร้อมเลขหน้า
- **หน้าแนวตั้ง/แนวนอนรายรูป** — ปุ่ม แนวตั้ง/แนวนอน ที่รูปหลักฐาน (เกณฑ์หลัก, CTAM+, HS4) รูปแนวนอนขึ้นหน้า A4 แนวนอนในเอกสาร ผสมกับหน้าแนวตั้งในเรื่องเดียวกันได้ ทั้งพรีวิว ส่งออก PDF และพิมพ์
- **จำนวนรูปต่อหน้า 1–4** — รูปขยายเต็มพื้นที่หน้า (1 = เต็มหน้า, 4 = 2×2) ตั้งค่าเริ่มต้นได้ที่ ตั้งค่า → รูปแบบเอกสาร
- **การพิมพ์** — พิมพ์สีพื้นหลัง/แถบสีของเอกสารครบ และแก้ปัญหาหน้าว่างแทรก/ท้ายกระดาษล้นไปหน้าถัดไป

## 3. สถาปัตยกรรม & โครงสร้างโฟลเดอร์

```
Browser ──► Next.js App Router
             ├─ Server Components (app/**/page.tsx)  ── อ่าน DB ผ่าน lib/repo.ts
             ├─ API Routes (app/api/**)              ── เขียน DB / อัปโหลด / Backup
             └─ Client Components (components/**)    ── UI, กราฟ, จัดหน้า, Export
                         │
lib/db.ts (mysql2 pool) ─┴─► MariaDB/MySQL (localhost)      storage/ (ไฟล์อัปโหลด)
```

```
app/
  layout.tsx                 ฟอนต์, ธีม CSS vars, AppShell / หน้าติดตั้ง
  page.tsx                   Dashboard
  criteria/ [code]/          Master Tracker / บันทึกรายข้อ
  essentials/ ctam/ documents/ slides/ settings/ backup/
  api/
    setup/                   ทดสอบ/บันทึกค่า DB, สร้างตาราง + seed
    assessments/[id]         บันทึกผลประเมิน (คำนวณคะแนนฝั่ง server)
    evidence/ [id]/ reorder/ อัปโหลด/แก้/ลบ/เรียงรูปหลักฐาน
    criteria/ [id]/ import/ export/   จัดการนิยามเกณฑ์
    settings/ upload/        ตั้งค่า, โลโก้, ฟอนต์
    backup/ restore/         Backup & Restore
    files/[...path]          เสิร์ฟไฟล์จาก storage (กัน path traversal)
components/
  AppShell.tsx  ThemeProvider.tsx  ui/ (badges, Logo, Lightbox)
  dashboard/  criteria/ (Tracker, Editor, EvidenceManager)
  doc/        blocks.tsx (เนื้อหาเอกสาร) templates.tsx (ปก/หัว-ท้าย) Paginator.tsx (จัดหน้า A4) DocumentStudio.tsx
  slides/     deck.ts (ลำดับสไลด์) templates.tsx (ปก/กรอบ) SlideRenderer.tsx (เนื้อหา) SlideStudio.tsx
  charts/svg.tsx  (กราฟ SVG สำหรับเอกสาร/สไลด์)
  settings/   SettingsCenter, CriterionDefEditor, BackupCenter, SetupWizard
lib/
  db.ts  installer.ts  repo.ts  settings.ts / settings-schema.ts  scoring.ts  theme.ts
  storage.ts  backup.ts  criteria/sheetImport.ts  client/ (swal, api, exporter)
db/schema.sql  db/seed/criteria-2570.json  scripts/ (db-init, pull-criteria)
storage/       evidence/ branding/ fonts/ backups/ db-config.json  (ไม่อยู่ใน git)
```

---

## 4. Database Schema

| ตาราง | หน้าที่ |
|---|---|
| `app_settings` | key → JSON (`hospital`, `theme`, `document`, `slides`, `certification`, `criteriaSource`) — เพิ่มหัวข้อตั้งค่าใหม่ไม่ต้องแก้ schema |
| `pillars` | 5 ด้าน (code, name, คะแนนเต็ม/จำเป็น, สี) |
| `criteria_groups` | หมวด x.x |
| `criteria` | ข้อเกณฑ์ x.x.x (รายละเอียด, เงื่อนไข, แนวทางหลักฐาน, `choice_type`, คะแนนเต็ม/จำเป็น, `is_custom`, `is_active`) |
| `criterion_choices` | ตัวเลือกของแต่ละข้อ (code, label, value, required_value, is_zero) |
| `assessments` | ผลประเมิน 1:1 กับข้อ (status, selected_choices JSON, score, essential_earned, บันทึก, ข้อเสนอแนะ, ผู้รับผิดชอบ, priority, ไตรมาส) |
| `evidence_files` | รูปหลักฐาน (path, caption, sort_order, show_in_document, show_in_slide, is_highlight) |
| `ctam_items` | CTAM+ 17 ข้อ: นิยาม (code, หมวด, ชื่อ, แนวทางหลักฐาน) + ผล (status, content, ผู้รับผิดชอบ) — สร้าง/seed อัตโนมัติเมื่อเปิดใช้ครั้งแรก |
| `ctam_evidence` | รูปหลักฐาน CTAM+ (เก็บใน `storage/evidence/ctam/<code>/`) |
| `activity_logs` | ประวัติการเปลี่ยนแปลง |

ทุกอย่างอ้างอิง **รหัสข้อ (code)** เป็นหลัก → นำเข้าเกณฑ์ชุดใหม่หรือ Restore ข้าม รพ. ได้โดยผลประเมินเดิมไม่หาย

---

## 5. จุดขยายในอนาคต (ไม่ต้องรื้อโครงสร้าง)

| ต้องการปรับ | แก้ที่ |
|---|---|
| **เกณฑ์ 5 ด้าน** ฉบับใหม่ | ตั้งค่า → จัดการเกณฑ์ → “ดึงเกณฑ์ล่าสุดจาก Google Sheet” / นำเข้า JSON (รูปแบบ = ไฟล์ที่ได้จาก “ส่งออกเกณฑ์”) — ถ้าโครงสร้างชีตเปลี่ยน แก้ `lib/criteria/sheetImport.ts` ไฟล์เดียว |
| กติกาคะแนน / ระดับรับรอง | `lib/scoring.ts` และ ตั้งค่า → ระดับรับรอง |
| **รูปแบบเอกสารมาตรฐาน** | เนื้อหา: `components/doc/blocks.tsx` • ปก/หัว-ท้ายกระดาษ: เพิ่ม object ใน `DOC_TEMPLATES` (`components/doc/templates.tsx`) |
| **รูปแบบสไลด์** | ลำดับ/ประเภท: `components/slides/deck.ts` • หน้าตา: เพิ่ม object ใน `SLIDE_TEMPLATES` • เนื้อหาแต่ละประเภท: `SlideRenderer.tsx` |
| สีธีม | ตั้งค่า (ระบบ / เอกสาร / สไลด์ แยกกัน) — preset ใหม่เพิ่มใน `THEME_PRESETS` (`lib/theme.ts`) |

---

## License

เผยแพร่ภายใต้สัญญาอนุญาต [MIT](LICENSE) — นำไปใช้ แก้ไข และเผยแพร่ต่อได้ โดยคงข้อความลิขสิทธิ์ไว้
