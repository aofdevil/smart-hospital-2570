// client-safe: สร้าง URL ของไฟล์ใน storage
export function fileUrl(rel: string | null | undefined) {
  if (!rel) return '';
  return '/api/files/' + rel.split('/').map(encodeURIComponent).join('/');
}
