import { z } from 'zod';
import { getDbConfig, resetPool, saveDbConfig, testConnection } from '@/lib/db';
import { importBundle, installSchema, readDefaultBundle } from '@/lib/installer';
import { recomputeAllScores, logActivity } from '@/lib/repo';
import { handle, ok } from '@/lib/http';

const CfgSchema = z.object({
  host: z.string().min(1),
  port: z.coerce.number().int().min(1).max(65535),
  database: z.string().regex(/^[A-Za-z0-9_]+$/, 'ชื่อฐานข้อมูลใช้ได้เฉพาะ A-Z, 0-9 และ _'),
  user: z.string().min(1),
  password: z.string().optional().default(''),
  connectionLimit: z.coerce.number().int().min(1).max(100).optional().default(10),
});

/** การตั้งค่า/ติดตั้งฐานข้อมูล: action = test | save | install */
export const POST = handle(async (req: Request) => {
  const body = await req.json();
  const current = getDbConfig();
  switch (body.action) {
    case 'test': {
      const c = CfgSchema.parse(body.config);
      const r = await testConnection({ ...c, password: c.password || current.password });
      return ok(r);
    }
    case 'save': {
      const c = CfgSchema.parse(body.config);
      const toSave: Record<string, unknown> = { host: c.host, port: c.port, database: c.database, user: c.user, connectionLimit: c.connectionLimit };
      if (c.password) toSave.password = c.password;
      saveDbConfig(toSave);
      await resetPool();
      return ok({ saved: true });
    }
    case 'install': {
      await installSchema();
      const r = await importBundle(readDefaultBundle());
      await recomputeAllScores();
      await logActivity(null, 'install', `ติดตั้งระบบ/นำเข้าเกณฑ์ ${r.criteriaAdded + r.criteriaUpdated} ข้อ`);
      return ok(r);
    }
    default:
      throw new Error('unknown action');
  }
});
