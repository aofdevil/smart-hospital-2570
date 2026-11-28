/* eslint-disable @next/next/no-img-element */
import { fileUrl } from '@/lib/storage-url';

/** โลโก้โรงพยาบาล — ถ้ายังไม่อัปโหลดจะแสดงไอคอนเริ่มต้น */
export function HospitalLogo({ path, size = 44, className = '', ring = true }: { path?: string; size?: number; className?: string; ring?: boolean }) {
  if (path) {
    return (
      <img
        src={fileUrl(path)}
        alt="logo"
        width={size}
        height={size}
        className={`${ring ? 'rounded-full bg-white p-0.5 ring-2 ring-white/70' : ''} object-contain ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return <DefaultLogo size={size} className={`text-primary-700 ${className}`} />;
}

export function DefaultLogo({ size = 44, className = '', color = 'currentColor' }: { size?: number; className?: string; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <circle cx="32" cy="32" r="30" fill="#fff" stroke={color} strokeWidth="3" />
      <circle cx="32" cy="32" r="23" fill="none" stroke={color} strokeWidth="1.5" strokeDasharray="3 3" opacity=".6" />
      <rect x="26" y="15" width="12" height="34" rx="3" fill={color} />
      <rect x="15" y="26" width="34" height="12" rx="3" fill={color} />
      <path d="M20 46c6-4 18-4 24 0" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}
