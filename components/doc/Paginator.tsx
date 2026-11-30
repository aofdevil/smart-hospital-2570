'use client';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Block } from '@/components/doc/blocks';
import type { DocContext, DocTemplate } from '@/components/doc/templates';

/** ความสูงพื้นที่เนื้อหาในหน้า A4 (1123 - หัว 112 - ท้าย 76) */
export const BODY_HEIGHT = 935;
/** ความสูงพื้นที่เนื้อหาในหน้า A4 แนวนอน (794 - หัว 112 - ท้าย 76) */
export const BODY_HEIGHT_LANDSCAPE = 606;

type Page = { cover: true; el?: ReactNode } | { cover: false; blocks: Block[]; landscape: boolean };

/**
 * จัดบล็อกลงหน้า A4 อัตโนมัติ:
 *  - วัดความสูงจริงของทุกบล็อก (หลังโหลดฟอนต์) ในคอนเทนเนอร์ที่กว้างเท่าพื้นที่พิมพ์
 *  - breakBefore = ขึ้นหน้าใหม่, keepWithNext = ไม่ทิ้งหัวข้อไว้ท้ายหน้า, rowOf = ใส่หัวตารางซ้ำเมื่อขึ้นหน้าใหม่
 */
export function paginate(blocks: Block[], heights: Map<string, number>): Page[] {
  const pages: Page[] = [];
  let cur: Block[] = [];
  let used = 0;
  let curLand = false;
  const headers = new Map(blocks.filter((b) => b.headerOf).map((b) => [b.headerOf!, b]));
  const flush = () => {
    if (cur.length) pages.push({ cover: false, blocks: cur, landscape: curLand });
    cur = [];
    used = 0;
  };
  blocks.forEach((b, i) => {
    if (b.cover) {
      flush();
      pages.push({ cover: true, el: b.el });
      return;
    }
    const land = !!b.landscape;
    if (b.breakBefore || (cur.length && land !== curLand)) flush();
    curLand = land;
    const bodyHeight = land ? BODY_HEIGHT_LANDSCAPE : BODY_HEIGHT;
    const h = heights.get(b.key) ?? 0;
    let need = h;
    if (b.keepWithNext) {
      // รวมความสูงของบล็อกถัดไปที่ต้องอยู่ด้วยกัน (หัวข้อ + หัวตาราง + แถวแรก)
      let j = i;
      while (blocks[j]?.keepWithNext && blocks[j + 1] && !blocks[j + 1].breakBefore && !blocks[j + 1].cover && !!blocks[j + 1].landscape === land) {
        j++;
        need += heights.get(blocks[j].key) ?? 0;
      }
    }
    if (used + need > bodyHeight && cur.length) {
      flush();
      if (b.rowOf && headers.has(b.rowOf)) {
        const hb = headers.get(b.rowOf)!;
        cur.push({ ...hb, key: `${hb.key}~${pages.length}` });
        used += heights.get(hb.key) ?? 0;
      }
    }
    cur.push(b);
    used += h;
  });
  flush();
  return pages;
}

export function BlockWrap({ b }: { b: Block }) {
  return <div data-block={b.key} style={{ paddingBottom: b.gap ?? 8, display: 'flow-root' }}>{b.el}</div>;
}

export function PaginatedDocument({
  blocks, ctx, template, zoom, onLayout,
}: {
  blocks: Block[];
  ctx: DocContext;
  template: DocTemplate;
  zoom: number;
  onLayout?: (info: { pageOf: Record<string, number>; total: number }) => void;
}) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<Page[] | null>(null);

  useLayoutEffect(() => {
    let cancelled = false;
    (async () => {
      await document.fonts.ready;
      if (cancelled || !measureRef.current) return;
      const heights = new Map<string, number>();
      measureRef.current.parentElement!.querySelectorAll<HTMLElement>('.doc-measure [data-block]').forEach((el) => heights.set(el.dataset.block!, el.offsetHeight));
      const p = paginate(blocks, heights);
      setPages(p);
      if (onLayout) {
        const pageOf: Record<string, number> = {};
        p.forEach((pg, i) => { if (!pg.cover) pg.blocks.forEach((b) => { if (!(b.key in pageOf)) pageOf[b.key] = i + 1; }); });
        onLayout({ pageOf, total: p.length });
      }
    })();
    return () => { cancelled = true; };
  }, [blocks]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = pages?.length ?? 0;
  return (
    <>
      <div ref={measureRef} className="doc-measure" aria-hidden>
        {blocks.filter((b) => !b.cover && !b.landscape).map((b) => <BlockWrap key={b.key} b={b} />)}
      </div>
      <div className="doc-measure doc-measure-landscape" aria-hidden>
        {blocks.filter((b) => !b.cover && b.landscape).map((b) => <BlockWrap key={b.key} b={b} />)}
      </div>
      {!pages ? (
        <div className="py-20 text-center text-slate-500">กำลังจัดหน้าเอกสาร...</div>
      ) : (
        <div className="flex flex-col items-center gap-6">
          {pages.map((pg, i) => (
            <ScaledPage key={i} zoom={zoom} index={i} landscape={!pg.cover && pg.landscape}>
              {pg.cover ? (
                pg.el ?? <template.Cover ctx={ctx} />
              ) : (
                <template.Frame ctx={ctx} page={i + 1} total={total}>
                  {pg.blocks.map((b) => <BlockWrap key={b.key} b={b} />)}
                </template.Frame>
              )}
            </ScaledPage>
          ))}
        </div>
      )}
    </>
  );
}

function ScaledPage({ zoom, index, landscape, children }: { zoom: number; index: number; landscape?: boolean; children: ReactNode }) {
  const [w, h] = landscape ? [1123, 794] : [794, 1123];
  return (
    <div className={landscape ? 'doc-scale landscape shadow-xl' : 'doc-scale shadow-xl'} style={{ width: w * zoom, height: h * zoom }}>
      <div data-doc-page={index} style={{ width: w, height: h, transform: `scale(${zoom})`, transformOrigin: 'top left' }}>{children}</div>
    </div>
  );
}
