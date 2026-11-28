import { buildPalette, type ThemeColors } from '@/lib/theme';
import { fileUrl } from '@/lib/storage-url';
import type { DocumentSettings } from '@/lib/settings-schema';

/** CSS variables สำหรับเอกสาร (สีแยกจากระบบได้) + ฟอนต์ TH Sarabun ที่ผู้ใช้อัปโหลด */
export function docThemeCss(colors: ThemeColors, doc: DocumentSettings, scope = '.doc-root') {
  const p = buildPalette(colors.primary);
  const a = buildPalette(colors.accent);
  const m = buildPalette(colors.mint);
  const custom = doc.font === 'custom' && doc.customFontPath;
  const face = custom
    ? `@font-face{font-family:'DocCustom';src:url('${fileUrl(doc.customFontPath)}');font-weight:400;font-style:normal;font-display:block}
       ${doc.customFontBoldPath ? `@font-face{font-family:'DocCustom';src:url('${fileUrl(doc.customFontBoldPath)}');font-weight:700;font-style:normal;font-display:block}` : ''}`
    : '';
  return `${face}
${scope}{
  --doc-font:${custom ? "'DocCustom'" : "'Sarabun'"};
  --doc-fs:${doc.baseFontSize || 12}pt;
  --dp-50:${p[50]};--dp-100:${p[100]};--dp-200:${p[200]};--dp-300:${p[300]};--dp-500:${p[500]};--dp-600:${p[600]};--dp-700:${p[700]};--dp-800:${p[800]};--dp-900:${p[900]};
  --da-50:${a[50]};--da-100:${a[100]};--da-200:${a[200]};--da-500:${a[500]};--da-600:${a[600]};--da-700:${a[700]};
  --dm-50:${m[50]};--dm-100:${m[100]};--dm-200:${m[200]};--dm-300:${m[300]};--dm-500:${m[500]};--dm-700:${m[700]};
}
${scope} .doc-table th{background:var(--dp-800);color:#fff;border-color:var(--dp-800)}
${scope} .doc-table.light th{background:var(--dp-50);color:var(--dp-900);border-color:#cbd5e1}
${scope} .doc-row td{border-top:0}
${scope} .doc-h1,${scope} .doc-h2{color:var(--dp-900)}
${scope} .doc-h3{color:var(--dp-800)}
`;
}
