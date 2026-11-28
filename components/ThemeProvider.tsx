'use client';
import { createContext, useContext, useMemo } from 'react';
import { resolveTheme, type ResolvedTheme, type ThemeColors } from '@/lib/theme';

const Ctx = createContext<ResolvedTheme | null>(null);

export function ThemeProvider({ colors, children }: { colors: ThemeColors; children: React.ReactNode }) {
  const value = useMemo(() => resolveTheme(colors), [colors]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** palette HEX ของธีมระบบ (ใช้กับกราฟ recharts) */
export function useTheme() {
  const v = useContext(Ctx);
  if (!v) return resolveTheme({ primary: '#136c3a', accent: '#ea7a1c', mint: '#4fd1a5' });
  return v;
}
