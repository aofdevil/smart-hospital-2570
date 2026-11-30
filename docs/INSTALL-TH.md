# คู่มือการติดตั้งระบบ Smart Hospital สำหรับโรงพยาบาลอื่น

ระบบบริหารจัดการเกณฑ์และหลักฐานโรงพยาบาลอัจฉริยะ (Smart Hospital Criteria & Evidence Management System) ปีงบประมาณ 2570

คู่มือนี้ใช้ติดตั้งระบบบนเซิร์ฟเวอร์ของโรงพยาบาลใหม่ ตั้งแต่เครื่องเปล่าจนเปิดใช้งานได้ ใช้เวลาประมาณ 30–60 นาที

---

## 1. สิ่งที่ต้องเตรียม

| รายการ | ข้อกำหนด |
|---|---|
| เซิร์ฟเวอร์ | Linux (AlmaLinux / Rocky 9, Ubuntu 22.04+) หรือ Windows 10/11/Server — RAM 2 GB ขึ้นไป, พื้นที่ว่าง 5 GB ขึ้นไป (เผื่อรูปหลักฐาน) |
| Node.js | เวอร์ชัน 20 หรือ 22 (LTS) |
| ฐานข้อมูล | MariaDB 10.6+ หรือ MySQL 8.0+ |
| ไฟล์ระบบ | ไฟล์ `smart-hospital-system-x.x.x.zip` (ดาวน์โหลดจากเมนู "ดาวน์โหลดระบบ & คู่มือ" ของ รพ.ต้นแบบ) |
| (ทางเลือก) ไฟล์แม่แบบ | ไฟล์ `.zip` แม่แบบจากเมนู Backup ของ รพ.ต้นแบบ — มีธีมสี รูปแบบเอกสาร/สไลด์ ที่ตั้งค่าไว้แล้ว |

> ระบบมาพร้อมเกณฑ์ สธ. 2570 ครบ 5 ด้าน 189 ข้อ ไม่ต้องกรอกเกณฑ์เอง

---

## 2. ติดตั้งบน Linux (AlmaLinux / Rocky Linux 9)

### 2.1 ติดตั้ง Node.js และ MariaDB

```bash
# Node.js 22 LTS
sudo dnf module enable -y nodejs:22
sudo dnf install -y nodejs unzip
node -v        # ต้องได้ v20 หรือ v22

# MariaDB (ข้ามได้ถ้ามีอยู่แล้ว)
sudo dnf install -y mariadb-server
sudo systemctl enable --now mariadb
sudo mysql_secure_installation      # ตั้งรหัสผ่าน root ของฐานข้อมูล
```

**Ubuntu 22.04 / 24.04** ใช้คำสั่งแทน:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs unzip mariadb-server
sudo systemctl enable --now mariadb
```

### 2.2 สร้างฐานข้อมูลและผู้ใช้สำหรับระบบ

ไม่ควรให้ระบบใช้ผู้ใช้ root — สร้างผู้ใช้เฉพาะที่เข้าถึงได้เพียงฐานข้อมูลนี้ (เปลี่ยน `รหัสผ่านที่ปลอดภัย` เป็นรหัสของท่าน)

```bash
sudo mysql -u root -p
```

```sql
CREATE DATABASE smart_hospital_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'smart_user'@'localhost' IDENTIFIED BY 'รหัสผ่านที่ปลอดภัย';
GRANT ALL PRIVILEGES ON smart_hospital_db.* TO 'smart_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

### 2.3 แตกไฟล์ระบบ

```bash
sudo mkdir -p /srv/smart-hospital
sudo unzip smart-hospital-system-*.zip -d /srv/smart-hospital
cd /srv/smart-hospital
```

### 2.4 ตั้งค่าการเชื่อมต่อฐานข้อมูล

```bash
cp .env.example .env
nano .env
```

แก้ไขค่าให้ตรงกับข้อ 2.2:

```
DB_HOST=localhost
DB_PORT=3306
DB_NAME=smart_hospital_db
DB_USER=smart_user
DB_PASSWORD=รหัสผ่านที่ปลอดภัย
```

```bash
chmod 600 .env       # ให้เจ้าของไฟล์อ่านได้คนเดียว
```

### 2.5 ติดตั้งแพ็กเกจ สร้างตาราง และ build

```bash
npm ci                 # ติดตั้งแพ็กเกจตาม package-lock.json (ต้องต่ออินเทอร์เน็ต)
npm run db:init        # สร้างตาราง + นำเข้าเกณฑ์ 189 ข้อ
npm run build          # build สำหรับใช้งานจริง
```

ผลที่ถูกต้องของ `npm run db:init`:

```
✅ สร้างฐานข้อมูลและตารางเรียบร้อย
✅ นำเข้าเกณฑ์: 5 ด้าน / 64 หมวด / เพิ่มใหม่ 189 ข้อ ...
```

### 2.6 ตั้งเป็น Service ให้รันถาวร (เปิดเครื่องแล้วทำงานเอง)

ในไฟล์ระบบมีตัวอย่างอยู่ที่ `deploy/smart-hospital.service`

```bash
# แก้ WorkingDirectory / ExecStart ให้ตรงกับตำแหน่งที่ติดตั้ง (ค่าเริ่มต้น /srv/smart-hospital)
sudo cp deploy/smart-hospital.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now smart-hospital
sudo systemctl status smart-hospital
```

> **SELinux (AlmaLinux/Rocky):** ห้ามติดตั้ง Node.js ไว้ใน `/root` หรือโฟลเดอร์ home — systemd จะรันไม่ได้ (Permission denied)
> ให้ใช้ Node จาก `dnf` (`/usr/bin/node`) หรือวางไว้ที่ `/opt/node`

### 2.7 เปิด Firewall ให้เครื่องในโรงพยาบาลเข้าใช้

ระบบ**ยังไม่มีหน้า Login** — เปิดให้เฉพาะวง LAN ของโรงพยาบาลเท่านั้น (เปลี่ยน `192.168.1.0/24` เป็นวงของท่าน เพิ่มได้หลายวง)

```bash
sudo firewall-cmd --permanent --add-rich-rule='rule family="ipv4" source address="192.168.1.0/24" port port="3000" protocol="tcp" accept'
sudo firewall-cmd --reload
```

Ubuntu (ufw): `sudo ufw allow from 192.168.1.0/24 to any port 3000 proto tcp`

เปิดใช้งานที่ **http://IP-ของเซิร์ฟเวอร์:3000**

---

## 3. ติดตั้งบน Windows

1. ติดตั้ง **Node.js 22 LTS** จาก https://nodejs.org (เลือก Windows Installer)
2. ติดตั้ง **MariaDB** จาก https://mariadb.org/download หรือใช้ MariaDB ที่มากับ XAMPP
3. สร้างฐานข้อมูลและผู้ใช้ตามข้อ 2.2 (ใช้ HeidiSQL หรือ phpMyAdmin ได้)
4. แตกไฟล์ระบบไปที่ `C:\smart-hospital`
5. คัดลอก `.env.example` เป็น `.env` แล้วแก้ค่าตามข้อ 2.4 (ใช้ Notepad)
6. เปิด **Command Prompt** แล้วรัน:

```bat
cd C:\smart-hospital
npm ci
npm run db:init
npm run build
npm start
```

7. ให้รันถาวรหลังเปิดเครื่อง — ใช้ **pm2**:

```bat
npm install -g pm2 pm2-windows-startup
pm2 start npm --name smart-hospital -- start
pm2 save
pm2-startup install
```

8. เปิด Windows Firewall ขาเข้า TCP พอร์ต 3000 เฉพาะวง LAN ของโรงพยาบาล

---

## 4. ตั้งค่าครั้งแรกหลังติดตั้ง

เปิดเว็บ → เมนู **ตั้งค่าระบบ**

1. **ข้อมูลโรงพยาบาล & โลโก้** — ชื่อโรงพยาบาล (ไทย/อังกฤษ), รหัสหน่วยบริการ, ประเภท, จังหวัด, เขตสุขภาพ, ผู้อำนวยการ, ผู้รับผิดชอบ → อัปโหลดโลโก้ → **บันทึก**
2. **ธีมสีระบบ** — เลือกสีประจำโรงพยาบาล
3. **รูปแบบเอกสาร / PDF** — เลือก Template, (ทางเลือก) อัปโหลดฟอนต์ TH Sarabun New `.ttf`
4. **รูปแบบสไลด์** — ชื่อผู้นำเสนอ, อัปโหลดภาพอาคารโรงพยาบาลเป็นพื้นหลังสไลด์
5. **ระดับรับรอง & CTAM+** — กรอกผล CTAM+ ของโรงพยาบาล

### ใช้แม่แบบจากโรงพยาบาลต้นแบบ (ทางเลือก)

ถ้าได้ไฟล์ **แม่แบบ** จาก รพ.ต้นแบบ: เมนู **Backup & Restore** → เลือกไฟล์ → เลือก **"ตั้งเป็นโรงพยาบาลใหม่"** → กรอกชื่อ/รหัส รพ. ของท่าน → พิมพ์ `RESTORE` เพื่อยืนยัน
ระบบจะได้ธีม รูปแบบเอกสาร และสไลด์เหมือนต้นแบบ โดยไม่มีข้อมูลการประเมินของ รพ.ต้นแบบติดมา

---

## 5. การใช้งานประจำวัน

| งาน | เมนู |
|---|---|
| ประเมิน/แนบหลักฐานรายข้อ | **บันทึกเกณฑ์ & หลักฐาน** → คลิกข้อ → เลือกตัวเลือก → แนบรูป → บันทึก |
| ดูข้อที่ยังไม่ผ่าน | **แดชบอร์ดภาพรวม** → "รายการข้อที่ยังไม่ผ่าน — แยกรายด้าน" |
| ติดตามข้อจำเป็น | **War Room ข้อจำเป็น** |
| ประเมิน CTAM+ (ไซเบอร์ 17 ข้อ) | **CTAM+ ความปลอดภัยไซเบอร์** → คลิกข้อ → เลือกสถานะ พิมพ์รายละเอียด แนบรูป → บันทึก • ปุ่ม "สร้างเอกสาร CTAM+ (PDF)" ได้เล่มพร้อมหน้าปกครบ 17 ข้อ |
| ประเมิน HS4 ด้านที่ 9 (ไซเบอร์ 28 ข้อ) | **HS4 ด้านที่ 9 ไซเบอร์** → คลิกข้อ → เลือกคะแนน 0 / 0.5 / 1 พิมพ์ผลการดำเนินงาน แนบรูป → บันทึก • ปุ่ม "สร้างเอกสาร HS4 ด้านที่ 9 (PDF)" |
| ทำเอกสาร PDF | **เอกสาร & ส่งออก PDF** → เลือกรายข้อ/รายด้าน/รวมเล่ม → ส่งออก PDF |
| ทำสไลด์ | **สไลด์นำเสนอ 16:9** → ส่งออก PDF / PPTX หรือโหมดนำเสนอเต็มจอ |
| อัปเดตเกณฑ์จาก สธ. | **ตั้งค่าระบบ → จัดการเกณฑ์** → "ดึงเกณฑ์ล่าสุดจาก Google Sheet" (ผลประเมินเดิมไม่หาย) |

---

## 6. การสำรองข้อมูล (สำคัญ)

- เมนู **Backup & Restore** → **Backup ข้อมูลทั้งหมด** → ได้ไฟล์ `.zip` ไฟล์เดียว (ข้อมูล + รูปหลักฐาน + โลโก้)
- แนะนำสำรองทุกสัปดาห์ และเก็บไว้นอกเซิร์ฟเวอร์ (NAS / Google Drive ของหน่วยงาน)
- รูปหลักฐานทั้งหมดอยู่ในโฟลเดอร์ `storage/` ของระบบ

---

## 7. การอัปเดตระบบเป็นเวอร์ชันใหม่

```bash
cd /srv/smart-hospital
# 1) Backup จากหน้าเว็บก่อนทุกครั้ง
# 2) แตกไฟล์เวอร์ชันใหม่ทับ (ไม่ทับ .env และ storage/ เพราะไม่มีในไฟล์ระบบ)
sudo unzip -o smart-hospital-system-NEW.zip -d /srv/smart-hospital
npm ci
npm run db:init        # อัปเดตโครงสร้างตาราง (ข้อมูลเดิมไม่หาย)
npm run build
sudo systemctl restart smart-hospital
```

---

## 8. แก้ปัญหาที่พบบ่อย

| อาการ | สาเหตุ / วิธีแก้ |
|---|---|
| เปิดเว็บแล้วขึ้นหน้า "ติดตั้งระบบ" | เชื่อมต่อฐานข้อมูลไม่ได้ — ตรวจค่าใน `.env` แล้วกด "ทดสอบการเชื่อมต่อ" ในหน้านั้น |
| `ER_ACCESS_DENIED_ERROR` | ชื่อผู้ใช้/รหัสผ่านฐานข้อมูลผิด — ตรวจ `.env` และข้อ 2.2 |
| เครื่องอื่นเข้าไม่ได้ (Timed out) | Firewall ยังไม่เปิดวง IP ของเครื่องนั้น (ข้อ 2.7) — ตรวจ IP เครื่องผู้ใช้ว่าอยู่วงไหน |
| URL ต้องใส่พอร์ต | ใช้ `http://IP:3000` (ไม่ต้องใส่ path ของโฟลเดอร์) |
| service ขึ้น `Permission denied` | SELinux — ย้าย Node.js ออกจาก `/root` (ข้อ 2.6) |
| `npm ci` ล้มเหลว | เซิร์ฟเวอร์ต้องต่ออินเทอร์เน็ตเพื่อดาวน์โหลดแพ็กเกจ หรือตั้ง proxy: `npm config set proxy http://proxy:port` |
| ดู log ของระบบ | `journalctl -u smart-hospital -f` |
| ฟอนต์ใน PDF ไม่ใช่ TH Sarabun New | อัปโหลดไฟล์ `.ttf` ที่ ตั้งค่าระบบ → รูปแบบเอกสาร |

---

## 9. ข้อควรระวังด้านความปลอดภัย

- ระบบยังไม่มีระบบ Login — **อย่าเปิดสู่อินเทอร์เน็ต** ให้ใช้ภายใน LAN หรือผ่าน VPN / reverse proxy ที่มี Basic Auth
- ใช้ผู้ใช้ฐานข้อมูลเฉพาะ (`smart_user`) ไม่ใช้ root
- ไฟล์ `.env` มีรหัสผ่านฐานข้อมูล — ห้ามแชร์ และไม่ต้องส่งให้โรงพยาบาลอื่น
- ข้อมูลในระบบเป็นข้อมูลการประเมินของหน่วยงาน ไม่ควรอัปโหลดรูปที่มีข้อมูลส่วนบุคคลผู้ป่วย (PDPA)
