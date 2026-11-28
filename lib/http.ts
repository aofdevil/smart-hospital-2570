/** helpers สำหรับ API route handlers */
import { NextResponse } from 'next/server';
import { DbError } from '@/lib/db';

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function fail(e: unknown, status = 400) {
  const message = e instanceof Error ? e.message : String(e);
  if (!(e instanceof DbError) && status >= 500) console.error(e);
  return NextResponse.json({ error: message }, { status: e instanceof DbError ? 500 : status });
}

/** ห่อ handler ให้จับ error ทั้งหมดและตอบกลับเป็น JSON { error } */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      return fail(e, e instanceof DbError ? 500 : 400);
    }
  };
}
