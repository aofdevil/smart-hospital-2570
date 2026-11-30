import { notFound } from 'next/navigation';
import { getHs4Items } from '@/lib/hs4';
import { Hs4Editor } from '@/components/hs4/Hs4Editor';

export const dynamic = 'force-dynamic';

export default async function Hs4ItemPage({ params }: { params: Promise<{ code: string }> }) {
  const code = decodeURIComponent((await params).code);
  const items = await getHs4Items();
  const idx = items.findIndex((i) => i.code === code);
  if (idx < 0) notFound();
  const it = items[idx];
  return (
    <Hs4Editor
      key={it.code + (it.updatedAt ?? '')}
      item={it}
      total={items.length}
      prev={idx > 0 ? items[idx - 1].code : null}
      next={idx < items.length - 1 ? items[idx + 1].code : null}
      nav={items.map((i) => ({ code: i.code, category: i.category, title: i.title, score: i.score }))}
    />
  );
}
