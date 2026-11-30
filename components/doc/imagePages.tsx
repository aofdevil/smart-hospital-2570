/* eslint-disable @next/next/no-img-element */
/**
 * หน้าภาพหลักฐาน (ใช้ร่วมกันระหว่างเอกสาร HS4 และ CTAM+)
 *  - แบ่งรูปเป็นช่วงต่อเนื่องตามแนวหน้า (แนวตั้ง/แนวนอน) โดยคงลำดับรูปเดิม
 *  - จัดหน้าละ 1–4 รูป ขยายเต็มพื้นที่หน้า (หน้าที่เหลือรูปน้อยกว่าจะขยายใหญ่ขึ้นตามจำนวนจริง)
 */
import { SubTitle, type Block } from '@/components/doc/blocks';
import { BODY_HEIGHT, BODY_HEIGHT_LANDSCAPE } from '@/components/doc/Paginator';
import { chunk } from '@/lib/format';
import type { EvidenceFile } from '@/lib/types';

export type ImagesPerPage = 1 | 2 | 3 | 4;
type ImgRef = { e: EvidenceFile; n: number };

/** สร้างบล็อกหน้าภาพ — label = ข้อความหน้าเลขภาพ (เช่น "CS.1.1" → "ภาพที่ CS.1.1-1"), contLabel = ใช้ในหัวข้อ "(ต่อ)" */
export function imagePageBlocks(args: { keyPrefix: string; label: string; contLabel: string; images: EvidenceFile[]; perPage: ImagesPerPage }): Block[] {
  const { keyPrefix, label, contLabel, images, perPage } = args;
  const runs: Array<{ landscape: boolean; list: ImgRef[] }> = [];
  images.forEach((e, i) => {
    const land = !!e.landscape;
    const last = runs[runs.length - 1];
    if (last && last.landscape === land) last.list.push({ e, n: i + 1 });
    else runs.push({ landscape: land, list: [{ e, n: i + 1 }] });
  });
  const blocks: Block[] = [];
  let pageNo = 0;
  runs.forEach((run, si) => {
    chunk(run.list, perPage).forEach((group, gi) => {
      pageNo++;
      blocks.push({
        key: `${keyPrefix}-imgpage${si}-${gi}`,
        breakBefore: true,
        gap: 0,
        landscape: run.landscape,
        el: (
          <ImagePage
            label={label}
            heading={pageNo === 1 ? `ภาพหลักฐานประกอบ (${images.length} ภาพ)` : `ภาพหลักฐานประกอบ ${contLabel} (ต่อ)`}
            group={group}
            landscape={run.landscape}
          />
        ),
      });
    });
  });
  return blocks;
}

/** แถว × คอลัมน์ ตามจำนวนรูปในหน้า — แนวตั้งเรียงซ้อนลง, แนวนอนเรียงข้างกัน, 4 รูป = 2×2 */
function gridOf(count: number, landscape: boolean): [rows: number, cols: number] {
  if (count >= 4) return [2, 2];
  return landscape ? [1, count] : [count, 1];
}

/** หน้าภาพหลักฐาน: ใช้พื้นที่เนื้อหาเต็มหน้า (สูงเท่าพื้นที่หน้า A4 ตามแนว) */
function ImagePage({ label, heading, group, landscape }: { label: string; heading: string; group: ImgRef[]; landscape: boolean }) {
  const height = (landscape ? BODY_HEIGHT_LANDSCAPE : BODY_HEIGHT) - 2;
  const [rows, cols] = gridOf(group.length, landscape);
  return (
    <div style={{ height, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <SubTitle>{heading}</SubTitle>
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`, gap: 10 }}>
        {group.map(({ e, n }) => (
          <figure key={e.id} style={{ margin: 0, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column', border: '1px solid #e2e8f0', borderRadius: 6, padding: 6, background: '#fff', overflow: 'hidden' }}>
            <div style={{ flex: 1, minHeight: 0, position: 'relative', background: '#f8fafc' }}>
              <img src={e.url} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
            <figcaption style={{ marginTop: 4, fontSize: '0.85em', lineHeight: 1.35, maxHeight: '2.8em', overflow: 'hidden' }}>
              <b>ภาพที่ {label}-{n}</b> {e.title}
              {e.caption && <span style={{ color: '#475569' }}> — {e.caption}</span>}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
