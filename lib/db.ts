/**
 * Database layer — mysql2 connection pool (MariaDB / MySQL)
 *
 * ลำดับการอ่านค่าเชื่อมต่อ:
 *   1) storage/db-config.json  (บันทึกจากหน้า "ตั้งค่า > ฐานข้อมูล")
 *   2) ตัวแปรแวดล้อม .env (DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD)
 */
import mysql, { type Pool, type PoolConnection, type RowDataPacket, type ResultSetHeader } from 'mysql2/promise';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { storageRoot } from '@/lib/storage';

export interface DbConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  connectionLimit: number;
}

const configFile = () => path.join(storageRoot(), 'db-config.json');

export function getDbConfig(): DbConfig {
  const env: DbConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    database: process.env.DB_NAME || 'smart_hospital_db',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    connectionLimit: Number(process.env.DB_POOL_LIMIT || 10),
  };
  try {
    if (existsSync(configFile())) {
      const saved = JSON.parse(readFileSync(configFile(), 'utf8')) as Partial<DbConfig>;
      return { ...env, ...Object.fromEntries(Object.entries(saved).filter(([, v]) => v !== undefined && v !== '')) } as DbConfig;
    }
  } catch (e) {
    console.error('[db] อ่าน storage/db-config.json ไม่สำเร็จ ใช้ค่าจาก .env แทน', e);
  }
  return env;
}

export function saveDbConfig(cfg: Partial<DbConfig>) {
  mkdirSync(storageRoot(), { recursive: true });
  const current = existsSync(configFile()) ? JSON.parse(readFileSync(configFile(), 'utf8')) : {};
  const next = { ...current, ...cfg };
  writeFileSync(configFile(), JSON.stringify(next, null, 2), { mode: 0o600 });
}

// เก็บ pool ไว้ใน globalThis เพื่อไม่ให้สร้างซ้ำตอน hot-reload ใน dev
const g = globalThis as unknown as { __shPool?: Pool; __shPoolKey?: string };

function poolKey(c: DbConfig) {
  return `${c.user}@${c.host}:${c.port}/${c.database}#${c.password.length}`;
}

export function getPool(): Pool {
  const cfg = getDbConfig();
  const key = poolKey(cfg);
  if (!g.__shPool || g.__shPoolKey !== key) {
    if (g.__shPool) g.__shPool.end().catch(() => undefined);
    g.__shPool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      connectionLimit: cfg.connectionLimit,
      waitForConnections: true,
      charset: 'utf8mb4',
      timezone: '+07:00',
      dateStrings: true,
      decimalNumbers: true,
      connectTimeout: 10000,
    });
    g.__shPoolKey = key;
  }
  return g.__shPool;
}

export async function resetPool() {
  if (g.__shPool) await g.__shPool.end().catch(() => undefined);
  g.__shPool = undefined;
  g.__shPoolKey = undefined;
}

export class DbError extends Error {
  constructor(message: string, public code?: string, public cause?: unknown) {
    super(message);
  }
}

/** แปลง error ของ MySQL เป็นข้อความภาษาไทยที่เข้าใจง่าย */
export function explainDbError(e: unknown): string {
  const err = e as { code?: string; message?: string; sqlMessage?: string };
  switch (err?.code) {
    case 'ECONNREFUSED': return 'เชื่อมต่อฐานข้อมูลไม่ได้ — ตรวจสอบว่า MariaDB/MySQL ทำงานอยู่ และ Host/Port ถูกต้อง';
    case 'ER_ACCESS_DENIED_ERROR': return 'ชื่อผู้ใช้หรือรหัสผ่านฐานข้อมูลไม่ถูกต้อง';
    case 'ER_BAD_DB_ERROR': return 'ไม่พบฐานข้อมูลที่ระบุ — กด "สร้างฐานข้อมูล/ตาราง" ในหน้าติดตั้ง หรือรัน npm run db:init';
    case 'ER_NO_SUCH_TABLE': return 'ยังไม่ได้สร้างตารางในฐานข้อมูล — กด "สร้างตาราง & นำเข้าเกณฑ์" หรือรัน npm run db:init';
    case 'ETIMEDOUT': return 'หมดเวลาการเชื่อมต่อฐานข้อมูล';
    case 'ENOTFOUND': return 'ไม่พบ Host ของฐานข้อมูล';
    default: return err?.sqlMessage || err?.message || 'เกิดข้อผิดพลาดกับฐานข้อมูล';
  }
}

export async function query<T = RowDataPacket>(sql: string, params: unknown[] = []): Promise<T[]> {
  try {
    const [rows] = await getPool().query<RowDataPacket[]>(sql, params);
    return rows as unknown as T[];
  } catch (e) {
    throw new DbError(explainDbError(e), (e as { code?: string }).code, e);
  }
}

export async function execute(sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
  try {
    const [res] = await getPool().query<ResultSetHeader>(sql, params);
    return res;
  } catch (e) {
    throw new DbError(explainDbError(e), (e as { code?: string }).code, e);
  }
}

export async function transaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  let conn: PoolConnection | undefined;
  try {
    conn = await getPool().getConnection();
    await conn.beginTransaction();
    const out = await fn(conn);
    await conn.commit();
    return out;
  } catch (e) {
    if (conn) await conn.rollback().catch(() => undefined);
    if (e instanceof DbError) throw e;
    throw new DbError(explainDbError(e), (e as { code?: string }).code, e);
  } finally {
    conn?.release();
  }
}

/** ทดสอบการเชื่อมต่อ (ไม่ต้องมีฐานข้อมูลอยู่ก่อน) */
export async function testConnection(cfg: DbConfig) {
  const conn = await mysql.createConnection({
    host: cfg.host, port: cfg.port, user: cfg.user, password: cfg.password, connectTimeout: 8000, charset: 'utf8mb4',
  });
  try {
    const [v] = await conn.query<RowDataPacket[]>('SELECT VERSION() AS v');
    const [dbs] = await conn.query<RowDataPacket[]>('SHOW DATABASES LIKE ?', [cfg.database]);
    let tables = 0;
    if (dbs.length) {
      const [t] = await conn.query<RowDataPacket[]>(
        'SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = ?', [cfg.database]);
      tables = Number(t[0].n);
    }
    return { version: String(v[0].v), databaseExists: dbs.length > 0, tables };
  } finally {
    await conn.end();
  }
}

const ensuredColumns = new Map<string, Promise<void>>();
/**
 * เพิ่มคอลัมน์ให้ตารางที่สร้างไว้ก่อนแล้ว (ถ้ายังไม่มี) — ตรวจผ่าน information_schema เพื่อรองรับทั้ง MariaDB และ MySQL
 * ทำครั้งเดียวต่อ process (ถ้าล้มเหลวจะลองใหม่ครั้งถัดไป)
 */
export function ensureColumn(table: string, column: string, definition: string): Promise<void> {
  const key = `${table}.${column}`;
  let p = ensuredColumns.get(key);
  if (!p) {
    p = (async () => {
      const [row] = await query<{ n: number }>(
        'SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?', [table, column]);
      if (!Number(row?.n)) await execute(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    })().catch((e) => {
      ensuredColumns.delete(key);
      throw e;
    });
    ensuredColumns.set(key, p);
  }
  return p;
}

/** คอลัมน์ landscape (หน้าเอกสารแนวนอนรายรูป) ของตารางรูปหลักฐาน — v1.2 */
export const LANDSCAPE_COLUMN = "TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 = แสดงในหน้าเอกสารแนวนอน' AFTER show_in_document";
