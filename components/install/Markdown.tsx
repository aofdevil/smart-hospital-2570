/**
 * Markdown renderer ขนาดเล็กสำหรับคู่มือ (หัวข้อ, ย่อหน้า, รายการ, ตาราง, code block, quote, ตัวหนา, `code`, ลิงก์)
 * สร้างเป็น React element ทั้งหมด — ไม่ใช้ dangerouslySetInnerHTML
 */
import type { ReactNode } from 'react';

/** monospace + Kanit สำรองสำหรับอักษรไทย (คอมเมนต์ภาษาไทยในคำสั่ง) */
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Kanit', monospace";

function inline(text: string, key = 'i'): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)|]+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    const k = `${key}-${n++}`;
    if (t.startsWith('**')) out.push(<strong key={k} className="font-semibold text-slate-900">{t.slice(2, -2)}</strong>);
    else if (t.startsWith('`')) out.push(<code key={k} className="rounded bg-slate-100 px-1.5 py-0.5 text-[0.85em] text-primary-800" style={{ fontFamily: MONO }}>{t.slice(1, -1)}</code>);
    else out.push(<a key={k} href={t} target="_blank" rel="noreferrer" className="text-primary-700 underline">{t}</a>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r/g, '').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith('```')) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) buf.push(lines[i++]);
      i++;
      blocks.push(<pre key={k++} className="overflow-x-auto rounded-xl bg-slate-900 p-4 text-sm leading-relaxed text-slate-100" style={{ fontFamily: MONO }}>{buf.join('\n')}</pre>);
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      const lvl = h[1].length;
      const cls = lvl === 1 ? 'text-2xl font-semibold text-primary-900' : lvl === 2 ? 'mt-8 border-b border-primary-100 pb-2 text-xl font-semibold text-primary-800' : 'mt-5 text-lg font-semibold text-primary-800';
      blocks.push(<div key={k++} className={cls}>{inline(h[2])}</div>);
      i++;
      continue;
    }
    if (/^---+\s*$/.test(line)) { blocks.push(<hr key={k++} className="border-slate-200" />); i++; continue; }
    if (line.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith('|')) {
        if (!/^\|[\s:|-]+\|?\s*$/.test(lines[i])) rows.push(lines[i].replace(/^\||\|\s*$/g, '').split('|').map((c) => c.trim()));
        i++;
      }
      const [head, ...body] = rows;
      blocks.push(
        <div key={k++} className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <thead><tr className="bg-primary-50">{head.map((c, j) => <th key={j} className="px-3 py-2 text-left font-semibold text-primary-900">{inline(c)}</th>)}</tr></thead>
            <tbody>{body.map((r, ri) => <tr key={ri} className="border-t border-slate-100">{r.map((c, j) => <td key={j} className="px-3 py-2 align-top">{inline(c, `t${ri}${j}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (line.startsWith('>')) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) buf.push(lines[i++].replace(/^>\s?/, ''));
      blocks.push(<div key={k++} className="rounded-xl border-l-4 border-accent-400 bg-accent-50 px-4 py-3 text-sm text-slate-700">{buf.map((b, j) => <div key={j}>{inline(b, `q${j}`)}</div>)}</div>);
      continue;
    }
    if (/^(\s*[-*]|\s*\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items: string[] = [];
      while (i < lines.length && /^(\s*[-*]|\s*\d+\.)\s+/.test(lines[i])) items.push(lines[i++].replace(/^(\s*[-*]|\s*\d+\.)\s+/, ''));
      const L = ordered ? 'ol' : 'ul';
      blocks.push(<L key={k++} className={`${ordered ? 'list-decimal' : 'list-disc'} space-y-1 pl-6`}>{items.map((t, j) => <li key={j}>{inline(t, `l${j}`)}</li>)}</L>);
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#|```|\||>|---|\s*[-*]\s|\s*\d+\.\s)/.test(lines[i])) buf.push(lines[i++]);
    if (!buf.length) { buf.push(lines[i++]); }
    blocks.push(<p key={k++} className="leading-relaxed">{inline(buf.join(' '))}</p>);
  }
  return <div className="space-y-4 text-[15px] text-slate-700">{blocks}</div>;
}
