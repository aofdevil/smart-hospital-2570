'use client';
/**
 * SweetAlert2 wrapper — ใช้สีจากธีมปัจจุบันอัตโนมัติ และฟอนต์ Kanit
 */
import Swal, { type SweetAlertIcon, type SweetAlertOptions } from 'sweetalert2';

function cssColor(name: string, fallback: string) {
  if (typeof window === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v ? `rgb(${v})` : fallback;
}
const primary = () => cssColor('--primary-700', '#115c32');

export const swal = Swal.mixin({
  confirmButtonText: 'ตกลง',
  cancelButtonText: 'ยกเลิก',
  reverseButtons: true,
  didOpen: (el) => {
    const btn = el.querySelector<HTMLButtonElement>('.swal2-confirm');
    if (btn && !btn.dataset.danger) btn.style.backgroundColor = primary();
  },
});

export function toast(title: string, icon: SweetAlertIcon = 'success') {
  return Swal.fire({ toast: true, position: 'top-end', icon, title, showConfirmButton: false, timer: 2200, timerProgressBar: true });
}

export function alertError(e: unknown, title = 'เกิดข้อผิดพลาด') {
  const text = e instanceof Error ? e.message : String(e ?? 'ไม่ทราบสาเหตุ');
  return swal.fire({ icon: 'error', title, text });
}

export function alertSuccess(title: string, text?: string) {
  return swal.fire({ icon: 'success', title, text, timer: 1800, showConfirmButton: false });
}

export async function confirm(opts: { title: string; text?: string; html?: string; confirmText?: string; danger?: boolean; icon?: SweetAlertIcon }) {
  const r = await Swal.fire({
    icon: opts.icon ?? (opts.danger ? 'warning' : 'question'),
    title: opts.title,
    text: opts.text,
    html: opts.html,
    showCancelButton: true,
    reverseButtons: true,
    focusCancel: !!opts.danger,
    confirmButtonText: opts.confirmText ?? 'ยืนยัน',
    cancelButtonText: 'ยกเลิก',
    confirmButtonColor: opts.danger ? '#dc2626' : primary(),
  });
  return r.isConfirmed;
}

/** Progress modal สำหรับงานยาว (ส่งออก PDF / สร้างสไลด์ / Backup) */
export function progress(title: string, text = 'กรุณารอสักครู่...') {
  Swal.fire({
    title,
    html: `<div style="margin-top:4px">${text}</div>
      <div style="height:10px;background:#e2e8f0;border-radius:99px;margin-top:16px;overflow:hidden">
        <div id="swal-prog" style="height:100%;width:0%;background:${primary()};transition:width .2s"></div></div>
      <div id="swal-prog-text" style="margin-top:8px;font-size:13px;color:#64748b"></div>`,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false,
    didOpen: () => Swal.showLoading(),
  });
  return {
    update(pct: number, label?: string) {
      const bar = document.getElementById('swal-prog');
      if (bar) bar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      const t = document.getElementById('swal-prog-text');
      if (t && label !== undefined) t.textContent = label;
    },
    close: () => Swal.close(),
  };
}

export const swalOptions = (o: SweetAlertOptions) => o;
export { Swal };
