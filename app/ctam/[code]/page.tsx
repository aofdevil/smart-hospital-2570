import { notFound } from 'next/navigation';
import { getCtamItems } from '@/lib/ctam';
import { CtamEditor } from '@/components/ctam/CtamEditor';

export const dynamic = 'force-dynamic';

export default async function CtamItemPage({ params }: { params: Promise<{ code: string }> }) {
  const code = decodeURIComponent((await params).code);
  const items = await getCtamItems();
  const idx = items.findIndex((i) => i.code === code);
  if (idx < 0) notFound();
  const it = items[idx];
  return (
    <CtamEditor
      key={it.code + (it.updatedAt ?? '')}
      item={it}
      total={items.length}
      prev={idx > 0 ? items[idx - 1].code : null}
      next={idx < items.length - 1 ? items[idx + 1].code : null}
      nav={items.map((i) => ({ code: i.code, no: i.no, title: i.title, status: i.status }))}
    />
  );
}
