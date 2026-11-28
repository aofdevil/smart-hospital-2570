// helpers สำหรับแสดงผล (client + server)

const TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const TH_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

function toDate(d: Date | string | null | undefined) {
  if (!d) return null;
  const x = typeof d === 'string' ? new Date(d.replace(' ', 'T')) : d;
  return Number.isNaN(x.getTime()) ? null : x;
}

export function thaiDate(d: Date | string | null | undefined = new Date(), short = false) {
  const x = toDate(d);
  if (!x) return '-';
  return `${x.getDate()} ${(short ? TH_MONTHS_SHORT : TH_MONTHS)[x.getMonth()]} ${x.getFullYear() + 543}`;
}

export function thaiDateTime(d: Date | string | null | undefined) {
  const x = toDate(d);
  if (!x) return '-';
  return `${thaiDate(x, true)} ${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')} น.`;
}

export function num(n: number, digits = 0) {
  return (Number(n) || 0).toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: digits || 2 });
}

export function fileSize(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

export function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += Math.max(1, size)) out.push(arr.slice(i, i + Math.max(1, size)));
  return out;
}

export function cn(...xs: Array<string | false | null | undefined>) {
  return xs.filter(Boolean).join(' ');
}
