'use client';
/**
 * ส่งออก DOM → ภาพ → PDF / PPTX
 *  - ใช้ html-to-image (SVG foreignObject) ทำให้ฟอนต์ไทย (Kanit / TH Sarabun) แสดงผลเหมือนบนหน้าจอทุกประการ ไม่เพี้ยน ไม่ตกขอบ
 *  - ฝังฟอนต์ครั้งเดียว (fontEmbedCSS) แล้วใช้ซ้ำทุกหน้าเพื่อความเร็ว
 */

type Progress = (done: number, total: number) => void;

async function renderNodes(nodes: HTMLElement[], opts: { pixelRatio: number; type: 'jpeg' | 'png'; onProgress?: Progress }) {
  const { toJpeg, toPng, getFontEmbedCSS } = await import('html-to-image');
  await document.fonts.ready;
  const fontEmbedCSS = nodes.length ? await getFontEmbedCSS(nodes[0]) : '';
  const out: string[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    await waitImages(node);
    const o = { pixelRatio: opts.pixelRatio, fontEmbedCSS, backgroundColor: '#ffffff', cacheBust: false, quality: 0.93, skipAutoScale: true };
    out.push(opts.type === 'png' ? await toPng(node, o) : await toJpeg(node, o));
    opts.onProgress?.(i + 1, nodes.length);
    await new Promise((r) => setTimeout(r, 0)); // ให้ UI อัปเดต progress
  }
  return out;
}

async function waitImages(node: HTMLElement) {
  const imgs = Array.from(node.querySelectorAll('img'));
  await Promise.all(imgs.map((img) => (img.complete ? Promise.resolve() : new Promise((r) => { img.onload = img.onerror = () => r(null); }))));
}

export async function exportPdf(nodes: HTMLElement[], opts: { kind: 'a4' | 'slide'; filename: string; onProgress?: Progress; quality?: 'normal' | 'high' }) {
  const { jsPDF } = await import('jspdf');
  const ratio = opts.kind === 'a4' ? (opts.quality === 'high' ? 2.5 : 2) : opts.quality === 'high' ? 1.5 : 1;
  const images = await renderNodes(nodes, { pixelRatio: ratio, type: 'jpeg', onProgress: opts.onProgress });
  // หน้า A4 แนวนอนปนแนวตั้งได้ (ดูจากขนาดจริงของแต่ละหน้า)
  const land = nodes.map((n) => opts.kind === 'a4' && n.offsetWidth > n.offsetHeight);
  const pdf =
    opts.kind === 'a4'
      ? new jsPDF({ unit: 'mm', format: 'a4', orientation: land[0] ? 'landscape' : 'portrait', compress: true })
      : new jsPDF({ unit: 'px', format: [1920, 1080], orientation: 'landscape', compress: true, hotfixes: ['px_scaling'] });
  images.forEach((img, i) => {
    const [w, h] = opts.kind === 'a4' ? (land[i] ? [297, 210] : [210, 297]) : [1920, 1080];
    if (i > 0) opts.kind === 'a4' ? pdf.addPage('a4', land[i] ? 'landscape' : 'portrait') : pdf.addPage();
    pdf.addImage(img, 'JPEG', 0, 0, w, h, undefined, 'FAST');
  });
  pdf.save(opts.filename);
}

export async function exportPptx(nodes: HTMLElement[], opts: { filename: string; title?: string; onProgress?: Progress }) {
  const PptxGenJS = (await import('pptxgenjs')).default;
  const images = await renderNodes(nodes, { pixelRatio: 1, type: 'jpeg', onProgress: opts.onProgress });
  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_WIDE';
  pres.title = opts.title ?? 'Smart Hospital';
  for (const img of images) {
    const s = pres.addSlide();
    s.addImage({ data: img, x: 0, y: 0, w: 13.333, h: 7.5 });
  }
  await pres.writeFile({ fileName: opts.filename });
}

export async function exportPng(node: HTMLElement, filename: string) {
  const [img] = await renderNodes([node], { pixelRatio: 1, type: 'png' });
  const a = document.createElement('a');
  a.href = img;
  a.download = filename;
  a.click();
}
