import { BackupCenter } from '@/components/settings/BackupCenter';
import { getSettings } from '@/lib/settings';
import { listStoredBackups } from '@/lib/backup';

export const dynamic = 'force-dynamic';

export default async function BackupPage() {
  const [settings, stored] = await Promise.all([getSettings(), listStoredBackups()]);
  return <BackupCenter hospital={settings.hospital} stored={stored} />;
}
