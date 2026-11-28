import { getSettings } from '@/lib/settings';
import { getDbConfig } from '@/lib/db';
import { getGroups, getPillars } from '@/lib/repo';
import { query } from '@/lib/db';
import { SettingsCenter, type CriteriaRow } from '@/components/settings/SettingsCenter';

export const dynamic = 'force-dynamic';

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab ?? 'hospital';
  const [settings, pillars, groups, rows] = await Promise.all([
    getSettings(),
    getPillars(),
    getGroups(),
    query<CriteriaRow>(
      `SELECT c.id, c.code, c.title, c.choice_type AS choiceType, c.full_score AS fullScore, c.essential_score AS essentialScore,
              c.is_custom AS isCustom, c.is_active AS isActive, p.code AS pillarCode
         FROM criteria c JOIN pillars p ON p.id = c.pillar_id ORDER BY p.sort_order, c.sort_order, c.id`,
    ),
  ]);
  const cfg = getDbConfig();
  return (
    <SettingsCenter
      tab={tab}
      settings={settings}
      pillars={pillars.map((p) => ({ code: p.code, name: p.name }))}
      groups={groups.map((g) => ({ code: g.code, name: g.name, pillarCode: pillars.find((p) => p.id === g.pillarId)?.code ?? '' }))}
      criteria={rows.map((r) => ({ ...r, isCustom: !!r.isCustom, isActive: !!r.isActive, fullScore: Number(r.fullScore), essentialScore: Number(r.essentialScore) }))}
      db={{ host: cfg.host, port: cfg.port, database: cfg.database, user: cfg.user, connectionLimit: cfg.connectionLimit }}
    />
  );
}
