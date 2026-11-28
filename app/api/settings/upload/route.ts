import { getSettings, saveSetting } from '@/lib/settings';
import { handle, ok } from '@/lib/http';
import { IMAGE_MIME, MAX_UPLOAD_BYTES, removeRelative, sanitizeSvg, saveBuffer, sniffFont, sniffImage } from '@/lib/storage';

type Kind = 'logo' | 'secondaryLogo' | 'font' | 'fontBold' | 'slideBackground';
const KINDS: Kind[] = ['logo', 'secondaryLogo', 'font', 'fontBold', 'slideBackground'];

/** อัปโหลดโลโก้โรงพยาบาล / โลโก้หน่วยงานต้นสังกัด / ฟอนต์เอกสาร (TH Sarabun New .ttf) */
export const POST = handle(async (req: Request) => {
  const fd = await req.formData();
  const kind = String(fd.get('kind')) as Kind;
  if (!KINDS.includes(kind)) throw new Error('ประเภทไฟล์ไม่ถูกต้อง');
  const file = fd.get('file');
  if (!(file instanceof File) || !file.size) throw new Error('กรุณาเลือกไฟล์');
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('ไฟล์มีขนาดใหญ่เกินกำหนด');
  let buf = Buffer.from(await file.arrayBuffer());
  const s = await getSettings();
  let rel: string;
  if (kind === 'font' || kind === 'fontBold') {
    const ext = sniffFont(buf);
    if (!ext) throw new Error('ไฟล์ฟอนต์ไม่ถูกต้อง (รองรับ .ttf .otf .woff .woff2)');
    rel = await saveBuffer('fonts', buf, ext);
    const old = kind === 'font' ? s.document.customFontPath : s.document.customFontBoldPath;
    await removeRelative(old);
    const doc = { ...s.document, font: 'custom' as const, [kind === 'font' ? 'customFontPath' : 'customFontBoldPath']: rel };
    if (kind === 'font' && s.document.font !== 'custom') doc.baseFontSize = 16; // TH Sarabun New ใช้ขนาด 16pt
    await saveSetting('document', doc);
  } else {
    const mime = sniffImage(buf);
    if (!mime) throw new Error('ไฟล์โลโก้ต้องเป็นรูปภาพ PNG, JPG, WebP, GIF หรือ SVG');
    if (mime === 'image/svg+xml') buf = sanitizeSvg(buf);
    rel = await saveBuffer('branding', buf, IMAGE_MIME[mime]);
    if (kind === 'slideBackground') {
      await removeRelative(s.slides.backgroundPath);
      await saveSetting('slides', { ...s.slides, backgroundPath: rel });
      return ok({ path: rel });
    }
    const field = kind === 'logo' ? 'logoPath' : 'secondaryLogoPath';
    await removeRelative(s.hospital[field]);
    await saveSetting('hospital', { ...s.hospital, [field]: rel });
  }
  return ok({ path: rel });
});

export const DELETE = handle(async (req: Request) => {
  const kind = new URL(req.url).searchParams.get('kind') as Kind;
  const s = await getSettings();
  if (kind === 'logo' || kind === 'secondaryLogo') {
    const field = kind === 'logo' ? 'logoPath' : 'secondaryLogoPath';
    await removeRelative(s.hospital[field]);
    await saveSetting('hospital', { ...s.hospital, [field]: '' });
  } else if (kind === 'slideBackground') {
    await removeRelative(s.slides.backgroundPath);
    await saveSetting('slides', { ...s.slides, backgroundPath: '' });
  } else if (kind === 'font' || kind === 'fontBold') {
    const field = kind === 'font' ? 'customFontPath' : 'customFontBoldPath';
    await removeRelative(s.document[field]);
    const doc = { ...s.document, [field]: '' };
    if (kind === 'font') { doc.font = 'sarabun'; doc.baseFontSize = 12; }
    await saveSetting('document', doc);
  } else throw new Error('ประเภทไม่ถูกต้อง');
  return ok({ removed: true });
});
