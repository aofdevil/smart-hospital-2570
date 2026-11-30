import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Markdown } from '@/components/install/Markdown';
import { DownloadPanel } from '@/components/install/DownloadPanel';
import { getVersion } from '@/lib/distribution';

export const dynamic = 'force-dynamic';

/** ดาวน์โหลดระบบ & คู่มือการติดตั้งสำหรับโรงพยาบาลอื่น */
export default async function InstallGuidePage() {
  const [md, version] = await Promise.all([readFile(path.join(process.cwd(), 'docs/INSTALL-TH.md'), 'utf8'), getVersion()]);
  return (
    <div className="space-y-5">
      <DownloadPanel version={version} />
      <article className="card card-pad print-area manual-print mx-auto max-w-5xl">
        <Markdown source={md} />
      </article>
    </div>
  );
}
