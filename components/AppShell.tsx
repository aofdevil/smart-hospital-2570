'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import {
  LayoutDashboard, PackageOpen, ClipboardList, ShieldAlert, BookOpen, Presentation, Settings, DatabaseBackup, Menu, X, RefreshCw, Clock, ShieldCheck, Lock, ShieldHalf,
} from 'lucide-react';
import { HospitalLogo } from '@/components/ui/Logo';
import { cn, thaiDateTime } from '@/lib/format';
import type { HospitalSettings } from '@/lib/settings-schema';

export interface HeaderStats {
  score: number;
  fullScore: number;
  essentialEarned: number;
  essentialScore: number;
  levelName: string;
  levelPassed: boolean;
  levelColor: string;
  ctamPassed: boolean;
  ctamText: string;
  ctamPending: number;
  count: number;
  essentialPending: number;
  passPercent: number;
  essentialPercent: number;
}

const NAV = [
  { href: '/', label: 'แดชบอร์ดภาพรวม', sub: 'Executive Dashboard', icon: LayoutDashboard },
  { href: '/criteria', label: 'บันทึกเกณฑ์ & หลักฐาน', sub: 'Master Tracker', icon: ClipboardList, badge: 'count' as const },
  { href: '/essentials', label: 'War Room ข้อจำเป็น', sub: 'Essential Gate', icon: ShieldAlert, badge: 'essential' as const },
  { href: '/ctam', label: 'CTAM+ ความปลอดภัยไซเบอร์', sub: '17 ข้อ • เอกสาร PDF', icon: Lock, badge: 'ctam' as const },
  { href: '/hs4', label: 'HS4 ด้านที่ 9 ไซเบอร์', sub: '6 หมวด 28 ข้อ • เอกสาร PDF', icon: ShieldHalf },
  { href: '/documents', label: 'เอกสาร & ส่งออก PDF', sub: 'Evidence Book (A4)', icon: BookOpen },
  { href: '/slides', label: 'สไลด์นำเสนอ 16:9', sub: 'Auto Slide Generator', icon: Presentation },
  { href: '/settings', label: 'ตั้งค่าระบบ', sub: 'Hospital • Theme • Template', icon: Settings },
  { href: '/backup', label: 'Backup & Restore', sub: 'ย้ายข้ามโรงพยาบาล', icon: DatabaseBackup },
  { href: '/install', label: 'ดาวน์โหลดระบบ & คู่มือ', sub: 'ติดตั้งให้ รพ.อื่น', icon: PackageOpen },
];

export function AppShell({ hospital, stats, children }: { hospital: HospitalSettings; stats: HeaderStats; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <div className="min-h-screen">
      {/* ===== Header ===== */}
      <header className="no-print sticky top-0 z-40 bg-primary-800 text-white shadow-md">
        <div className="flex items-center gap-3 px-4 py-2.5 md:px-6">
          <button className="rounded-lg p-1.5 hover:bg-white/10 lg:hidden" onClick={() => setOpen((v) => !v)} aria-label="เมนู">
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
          <Link href="/" className="flex min-w-0 items-center gap-3">
            <HospitalLogo path={hospital.logoPath} size={46} />
            {hospital.secondaryLogoPath && <HospitalLogo path={hospital.secondaryLogoPath} size={46} className="hidden sm:block" />}
            <div className="min-w-0">
              <div className="truncate text-base font-semibold md:text-lg">
                Smart Hospital {hospital.fiscalYear} — {hospital.nameTh}
              </div>
              <div className="truncate text-xs text-white/75">
                {hospital.code} • {hospital.hospitalType} • {hospital.province}
              </div>
            </div>
          </Link>
          <div className="ml-auto hidden items-center gap-2 xl:flex">
            <div className="chip border-white/20 bg-black/15">
              คะแนนรวม: <b>{stats.score} / {stats.fullScore}</b>
              <span className="text-white/40">|</span>
              จำเป็น: <b className="text-accent-300">{stats.essentialEarned} / {stats.essentialScore}</b>
            </div>
            <div className={cn('chip border-white/30 font-medium', stats.levelPassed ? 'bg-white text-primary-800' : 'bg-red-50 text-red-600')}>
              {stats.levelName}
            </div>
            <Link href="/ctam" className={cn('chip font-medium', stats.ctamPassed ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-600')}>
              <ShieldCheck size={15} /> {stats.ctamText}
            </Link>
            <div className="chip border-white/20 bg-black/15 text-sm">
              <Clock size={15} /> {now ? thaiDateTime(now) : '—'}
            </div>
          </div>
          <button
            className="ml-auto rounded-xl border border-white/25 p-2 hover:bg-white/10 xl:ml-0"
            title="รีเฟรชข้อมูล"
            onClick={() => start(() => router.refresh())}
          >
            <RefreshCw size={18} className={pending ? 'animate-spin' : ''} />
          </button>
        </div>
      </header>

      <div className="flex">
        {/* ===== Sidebar ===== */}
        <aside
          className={cn(
            'no-print fixed inset-y-0 left-0 z-30 w-72 shrink-0 border-r border-slate-200 bg-white pt-[68px] transition-transform lg:sticky lg:top-[68px] lg:h-[calc(100vh-68px)] lg:translate-x-0 lg:pt-0',
            open ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <div className="flex h-full flex-col">
            <div className="border-b border-slate-100 px-5 py-4">
              <div className="text-sm font-semibold text-primary-800">เมนูระบบประเมินปีงบ {hospital.fiscalYear}</div>
              <div className="text-xs text-slate-500">เกณฑ์มาตรฐาน สธ. 5 ด้าน {stats.count} ข้อ</div>
            </div>
            <nav className="thin-scroll flex-1 space-y-1 overflow-y-auto p-3">
              {NAV.map((n) => {
                const active = isActive(n.href);
                const Icon = n.icon;
                const badge = n.badge === 'count' ? stats.count : n.badge === 'essential' ? stats.essentialPending : n.badge === 'ctam' ? stats.ctamPending : null;
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3.5 py-3 transition',
                      active ? 'bg-primary-800 text-white shadow-md' : 'text-slate-700 hover:bg-primary-50',
                    )}
                  >
                    <Icon size={20} className={active ? 'text-white' : 'text-primary-700'} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{n.label}</div>
                      <div className={cn('truncate text-xs', active ? 'text-white/75' : 'text-slate-500')}>{n.sub}</div>
                    </div>
                    {badge !== null && badge > 0 && (
                      <span
                        className={cn(
                          'rounded-md border px-1.5 py-0.5 text-xs font-medium',
                          n.badge === 'essential' || n.badge === 'ctam'
                            ? active ? 'border-white/30 bg-white/15 text-white' : 'border-accent-300 bg-accent-50 text-accent-700'
                            : active ? 'border-white/30 bg-white/15 text-white' : 'border-primary-200 bg-primary-50 text-primary-700',
                        )}
                      >
                        {n.badge === 'essential' || n.badge === 'ctam' ? `${badge} เหลือ` : badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
            <div className="space-y-3 border-t border-slate-100 p-4 text-xs">
              <div>
                <div className="mb-1 flex justify-between text-slate-600"><span>ผ่านเกณฑ์ (รายข้อ)</span><b>{stats.passPercent}%</b></div>
                <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-primary-500" style={{ width: `${stats.passPercent}%` }} /></div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-slate-600"><span>คะแนนจำเป็น</span><b>{stats.essentialPercent}%</b></div>
                <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-accent-500" style={{ width: `${stats.essentialPercent}%` }} /></div>
              </div>
            </div>
          </div>
        </aside>
        {open && <div className="no-print fixed inset-0 z-20 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}

        <main className="min-w-0 flex-1 p-4 md:p-6 xl:p-8">{children}</main>
      </div>
    </div>
  );
}
