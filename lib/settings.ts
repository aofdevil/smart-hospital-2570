/**
 * อ่าน/บันทึกค่าตั้งค่าระบบจากตาราง app_settings (server only)
 */
import { query, execute } from '@/lib/db';
import { DEFAULT_SETTINGS, deepMerge, type AppSettings, type SettingKey } from '@/lib/settings-schema';
import { getCtamSummarySafe } from '@/lib/ctam';

export * from '@/lib/settings-schema';

export async function getSettings(): Promise<AppSettings> {
  const rows = await query<{ setting_key: string; setting_value: string }>('SELECT setting_key, setting_value FROM app_settings');
  let s: AppSettings = structuredClone(DEFAULT_SETTINGS);
  for (const r of rows) {
    if (!(r.setting_key in s)) continue;
    try {
      const v = JSON.parse(r.setting_value);
      (s as unknown as Record<string, unknown>)[r.setting_key] = deepMerge((s as unknown as Record<string, unknown>)[r.setting_key], v);
    } catch {
      /* ignore broken json */
    }
  }
  // ผล CTAM+ คำนวณจากผลประเมินรายประเด็นจริง (หน้า /ctam)
  const ctam = await getCtamSummarySafe();
  if (ctam) s.certification.ctam = { ...s.certification.ctam, passed: ctam.passed, passedItems: ctam.passedItems, totalItems: ctam.totalItems };
  return s;
}

/** ดึง settings แบบไม่ throw (ใช้ใน layout เมื่อ DB ยังไม่พร้อม) */
export async function getSettingsSafe(): Promise<{ settings: AppSettings; dbError: string | null }> {
  try {
    return { settings: await getSettings(), dbError: null };
  } catch (e) {
    return { settings: structuredClone(DEFAULT_SETTINGS), dbError: (e as Error).message };
  }
}

export async function saveSetting<K extends SettingKey>(key: K, value: AppSettings[K]) {
  await execute(
    'INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)',
    [key, JSON.stringify(value)],
  );
}

