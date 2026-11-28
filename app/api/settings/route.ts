import { getSettings, saveSetting, SETTING_KEYS, type AppSettings, type SettingKey } from '@/lib/settings';
import { handle, ok } from '@/lib/http';
import { logActivity } from '@/lib/repo';
import { normalizeHex } from '@/lib/theme';

export const GET = handle(async () => ok(await getSettings()));

/** บันทึกการตั้งค่าทีละหมวด: body = { key, value } */
export const PUT = handle(async (req: Request) => {
  const { key, value } = (await req.json()) as { key: SettingKey; value: AppSettings[SettingKey] };
  if (!SETTING_KEYS.includes(key)) throw new Error('หมวดการตั้งค่าไม่ถูกต้อง');
  if (!value || typeof value !== 'object') throw new Error('ข้อมูลไม่ถูกต้อง');
  const v = structuredClone(value) as unknown as Record<string, unknown>;
  // ป้องกันค่าสีผิดรูปแบบ
  for (const k of ['colors'] as const) {
    const c = v[k] as Record<string, string> | undefined;
    if (c) for (const ck of Object.keys(c)) c[ck] = normalizeHex(c[ck]);
  }
  if (key === 'hospital') {
    const h = v as Record<string, unknown>;
    if (!String(h.nameTh ?? '').trim()) throw new Error('กรุณาระบุชื่อโรงพยาบาล (ภาษาไทย)');
  }
  await saveSetting(key, v as unknown as AppSettings[typeof key]);
  await logActivity(null, 'settings', `แก้ไขการตั้งค่า: ${key}`);
  return ok({ saved: true, settings: await getSettings() });
});
