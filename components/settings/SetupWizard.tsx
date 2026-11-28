'use client';
import { useState } from 'react';
import { Database, PlugZap, Save, Rocket, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/client/api';
import { alertError, progress, swal, toast } from '@/lib/client/swal';
import { DefaultLogo } from '@/components/ui/Logo';

interface Cfg { host: string; port: number; database: string; user: string; connectionLimit: number }

/** หน้าติดตั้งครั้งแรก / เมื่อเชื่อมต่อฐานข้อมูลไม่ได้ */
export function SetupWizard({ error, config }: { error: string; config: Cfg }) {
  const [cfg, setCfg] = useState({ ...config, password: '' });
  const [tested, setTested] = useState<null | { version: string; databaseExists: boolean; tables: number }>(null);
  const set = (k: keyof typeof cfg, v: string | number) => setCfg((c) => ({ ...c, [k]: v }));

  const test = async () => {
    try {
      const r = await api<{ version: string; databaseExists: boolean; tables: number }>('/api/setup', { method: 'POST', json: { action: 'test', config: cfg } });
      setTested(r);
      toast(`เชื่อมต่อสำเร็จ — ${r.version}`);
    } catch (e) {
      setTested(null);
      alertError(e, 'เชื่อมต่อไม่สำเร็จ');
    }
  };

  const save = async () => {
    try {
      await api('/api/setup', { method: 'POST', json: { action: 'save', config: cfg } });
      toast('บันทึกค่าการเชื่อมต่อแล้ว');
    } catch (e) {
      alertError(e);
    }
  };

  const install = async () => {
    const ok = await swal.fire({
      icon: 'question',
      title: 'สร้างตาราง & นำเข้าเกณฑ์?',
      html: `ระบบจะสร้างฐานข้อมูล <b>${cfg.database}</b> (ถ้ายังไม่มี) สร้างตารางทั้งหมด<br/>และนำเข้าเกณฑ์ Smart Hospital 2570 จำนวน 5 ด้าน 189 ข้อ<br/><small>ข้อมูลการประเมินเดิม (ถ้ามี) จะไม่ถูกลบ</small>`,
      showCancelButton: true,
      confirmButtonText: 'เริ่มติดตั้ง',
    });
    if (!ok.isConfirmed) return;
    const p = progress('กำลังติดตั้งระบบ', 'สร้างตารางและนำเข้าเกณฑ์...');
    p.update(30);
    try {
      await api('/api/setup', { method: 'POST', json: { action: 'save', config: cfg } });
      p.update(50);
      const r = await api<{ criteriaAdded: number; criteriaUpdated: number; choices: number }>('/api/setup', { method: 'POST', json: { action: 'install' } });
      p.update(100);
      p.close();
      await swal.fire({ icon: 'success', title: 'ติดตั้งสำเร็จ', html: `นำเข้าเกณฑ์ ${r.criteriaAdded + r.criteriaUpdated} ข้อ (${r.choices} ตัวเลือก)<br/>ไปที่หน้า "ตั้งค่าระบบ" เพื่อกรอกข้อมูลโรงพยาบาลและโลโก้` });
      window.location.href = '/settings';
    } catch (e) {
      p.close();
      alertError(e, 'ติดตั้งไม่สำเร็จ');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary-50 via-white to-mint-50 p-4">
      <div className="card w-full max-w-2xl overflow-hidden">
        <div className="flex items-center gap-4 bg-primary-800 px-6 py-5 text-white">
          <DefaultLogo size={52} color="rgb(var(--primary-700))" />
          <div>
            <div className="text-xl font-semibold">ติดตั้งระบบ Smart Hospital</div>
            <div className="text-sm text-white/75">Criteria & Evidence Management System — ตั้งค่าฐานข้อมูล MariaDB / MySQL</div>
          </div>
        </div>
        <div className="space-y-5 p-6">
          <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 shrink-0" size={18} />
            <div>{error}</div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Database Host</label><input className="input" value={cfg.host} onChange={(e) => set('host', e.target.value)} /></div>
            <div><label className="label">Port</label><input className="input" type="number" value={cfg.port} onChange={(e) => set('port', Number(e.target.value))} /></div>
            <div><label className="label">Database Name</label><input className="input" value={cfg.database} onChange={(e) => set('database', e.target.value)} /></div>
            <div><label className="label">User</label><input className="input" value={cfg.user} onChange={(e) => set('user', e.target.value)} /></div>
            <div className="sm:col-span-2">
              <label className="label">Password</label>
              <input className="input" type="password" placeholder="เว้นว่าง = ใช้ค่าจาก .env / ค่าที่บันทึกไว้" value={cfg.password} onChange={(e) => set('password', e.target.value)} />
            </div>
          </div>
          {tested && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
              <CheckCircle2 size={18} /> เชื่อมต่อได้ ({tested.version}) • ฐานข้อมูล{tested.databaseExists ? `มีอยู่แล้ว (${tested.tables} ตาราง)` : 'ยังไม่ถูกสร้าง'}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button className="btn-outline" onClick={test}><PlugZap size={16} /> ทดสอบการเชื่อมต่อ</button>
            <button className="btn-outline" onClick={save}><Save size={16} /> บันทึกค่าการเชื่อมต่อ</button>
            <button className="btn-primary ml-auto" onClick={install}><Rocket size={16} /> สร้างตาราง & นำเข้าเกณฑ์</button>
          </div>
          <p className="flex items-start gap-2 text-xs text-slate-500">
            <Database size={14} className="mt-0.5 shrink-0" />
            ค่าการเชื่อมต่อจะถูกบันทึกไว้ที่ storage/db-config.json (มีผลเหนือ .env) — หรือแก้ไขไฟล์ .env แล้วรัน <code>npm run db:init</code>
          </p>
        </div>
      </div>
    </div>
  );
}
