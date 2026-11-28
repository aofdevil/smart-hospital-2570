#!/usr/bin/env bash
# สคริปต์ช่วยติดตั้งหลังแตกไฟล์และแก้ .env แล้ว (ดูคู่มือ docs/INSTALL-TH.md)
# ใช้งาน: cd /srv/smart-hospital && bash deploy/install-linux.sh
set -euo pipefail
cd "$(dirname "$0")/.."
command -v node >/dev/null || { echo "❌ ไม่พบ Node.js — ติดตั้งตามคู่มือข้อ 2.1 ก่อน"; exit 1; }
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
[ "$NODE_MAJOR" -ge 20 ] || { echo "❌ ต้องใช้ Node.js 20 ขึ้นไป (ตอนนี้ $(node -v))"; exit 1; }
[ -f .env ] || { cp .env.example .env; chmod 600 .env; echo "⚠️  สร้างไฟล์ .env แล้ว — กรุณาแก้ DB_USER / DB_PASSWORD แล้วรันสคริปต์นี้อีกครั้ง"; exit 1; }
grep -q '^DB_PASSWORD=change_me' .env && { echo "⚠️  ยังไม่ได้แก้ DB_PASSWORD ใน .env"; exit 1; }
echo "📦 ติดตั้งแพ็กเกจ..."; npm ci
echo "🗄️  สร้างตาราง + นำเข้าเกณฑ์..."; npm run db:init
echo "🏗️  Build..."; npm run build
echo "✅ เสร็จแล้ว — ทดลองรัน: npm start  แล้วเปิด http://IP-เซิร์ฟเวอร์:3000"
echo "   ตั้งเป็น service ถาวร: ดูคู่มือข้อ 2.6 (deploy/smart-hospital.service)"
