import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { makeT } from './t.ts';
import { EN } from './en.ts';

/**
 * i18n completo (coach/universidad y web pública en inglés). Un texto nuevo sin traducción en estas pantallas hace
 * fallar CI: (1) cada tx('…') tiene su clave en en.ts; (2) los textos de las constantes en MAYÚSCULAS de esas pantallas
 * (tarjetas, listas de opciones, mapas de estado) también; (3) los avisos de las Server Actions de contacto, recruiting,
 * oportunidades y trials; (4) las etiquetas de dominio que se muestran con tx(); (5) la guía tiene su versión inglesa.
 */
const en = makeT('en');
const has = (s: string) => s in EN || en(s) !== s;

function files(path: string): string[] {
  if (!existsSync(path)) return [];
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path).flatMap((n) => files(join(path, n))).filter((f) => /\.tsx?$/.test(f) && !/\.test\.ts$/.test(f));
}

/** Pantallas que ya están enteras en inglés (las de recruiting y agencia las vigila recruit-parity.test.ts). */
const SCREENS = [
  'src/app/app/page.tsx', 'src/app/app/layout.tsx', 'src/app/app/opportunities/new', 'src/app/app/club', 'src/app/app/discover',
  'src/app/app/guia', 'src/app/oportunidades', 'src/app/organizaciones', 'src/app/precios', 'src/app/para', 'src/app/guia',
  'src/app/herramientas', 'src/app/calculadora', 'src/app/seguridad', 'src/app/test-opciones', 'src/app/athletes/[id]/AthletePage.tsx',
  'src/components/RoleHero.tsx', 'src/components/AthleteCard.tsx', 'src/components/OpportunityCard.tsx', 'src/components/TrustSeal.tsx',
  'src/components/GuideView.tsx', 'src/components/NetCostCalculator.tsx', 'src/components/landing/OptionsQuiz.tsx',
  'src/components/trials/TrialPanel.tsx', 'src/components/trials/TrialsBoard.tsx', 'src/components/passport/PassportView.tsx',
  'src/components/ActionForm.tsx', 'src/components/RecommendationForm.tsx', 'src/components/AiSearchBar.tsx', 'src/components/PublicShell.tsx',
  'src/app/page.tsx', 'src/components/MotionToggle.tsx', 'src/app/roster',
  // Ronda 2 (dic-2026): plan, encaje, familia, pipeline, marcas y 404.
  'src/components/PlanUnlocks.tsx', 'src/components/MatchBreakdown.tsx', 'src/components/family/FamilyHome.tsx',
  'src/components/family/GuardianVerification.tsx', 'src/components/trials/FamilyTrialCenter.tsx', 'src/components/trials/ProgramPanel.tsx',
  'src/components/pipeline/PipelineView.tsx', 'src/app/app/family/page.tsx', 'src/app/app/process/page.tsx',
  'src/app/app/campaigns', 'src/app/app/collaborations', 'src/app/not-found.tsx',
  // Discover y búsqueda universal (dic-2026).
  'src/components/discover', 'src/app/app/CommandPalette.tsx',
].flatMap(files);
/** Archivos con alguna pieza traducida (formularios compartidos): aquí solo se exige que cada tx('…') exista. */
const PARTIAL = ['src/components/support/SupportCenter.tsx', 'src/components/support/SupportForms.tsx', 'src/components/forms.tsx', 'src/components/growth.tsx', 'src/components/autonomy.tsx', 'src/app/preview/[screen]/page.tsx'].flatMap(files);

const txKeys = (src: string) => [...src.matchAll(/\btx\('((?:[^'\\]|\\.)*)'\)/g)].map((m) => m[1].replace(/\\'/g, "'"));
/** Textos de interfaz entre comillas simples: empiezan por mayúscula (o ¿/✓) y tienen al menos una palabra en minúscula. */
const uiLiterals = (src: string) =>
  [...src.matchAll(/'((?:[^'\\\n]|\\.){3,})'/g)].map((m) => m[1].replace(/\\'/g, "'"))
    .filter((s) => /^[A-ZÁÉÍÓÚ¿✓]/.test(s) && /\s/.test(s) && /[a-záéíóúñ]{2}/.test(s) && !/^https?:/.test(s));

/** Bloques `const NOMBRE = { … }` / `[ … ]` (constantes en mayúsculas) de un archivo. */
function constBlocks(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/(?:^|\n)(?:export )?const [A-Z][A-Z0-9_]+(?::[^=\n]+)? = ([{[])/g)) {
    const open = m[1];
    const close = open === '{' ? '}' : ']';
    let depth = 0;
    const start = m.index! + m[0].length - 1;
    for (let i = start; i < src.length; i++) {
      if (src[i] === open) depth++;
      else if (src[i] === close && --depth === 0) { out.push(src.slice(start, i + 1)); break; }
    }
  }
  return out;
}

test('cada tx() de las pantallas de coach/universidad y de la web pública tiene traducción', () => {
  assert.ok(SCREENS.length > 30, `pocas pantallas encontradas: ${SCREENS.length}`);
  const missing = [...SCREENS, ...PARTIAL].flatMap((f) => txKeys(readFileSync(f, 'utf8')).filter((k) => !has(k)).map((k) => `${f}: ${k}`));
  assert.deepEqual(missing, []);
});

test('los textos de las constantes de esas pantallas (tarjetas, opciones, estados) tienen traducción', () => {
  const missing = SCREENS.flatMap((f) => constBlocks(readFileSync(f, 'utf8')).flatMap(uiLiterals).filter((s) => !has(s)).map((s) => `${f}: ${s}`));
  assert.deepEqual(missing, []);
});

test('los avisos de las acciones de contacto, recruiting, oportunidades y trials (incluido el de NCAA) se traducen', () => {
  const actions = ['src/app/actions/connect.ts', 'src/app/actions/recruit.ts', 'src/app/actions/opportunities.ts', 'src/app/actions/trials.ts'];
  for (const f of actions) assert.match(readFileSync(f, 'utf8'), /localized\(/, `${f} no traduce sus resultados`);
  const missing = actions.flatMap((f) => uiLiterals(readFileSync(f, 'utf8')).filter((s) => !has(s)).map((s) => `${f}: ${s}`));
  assert.deepEqual(missing, []);
  // Frases con nombres o importes.
  assert.equal(en('Añadido a Bases 2027'), 'Added to Bases 2027');
  assert.equal(en('Candidatura enviada. La universidad podrá ver tu Passport y te avisaremos de cada cambio.'), "Application sent. The university will be able to see your Passport and we'll let you know about every change.");
  assert.match(en('Normas NCAA: vuestra universidad aún no puede iniciar contacto con este atleta por su curso. Guárdalo en una lista y escríbele cuando se abra la ventana.'), /^NCAA rules/);
});

test('las etiquetas de dominio que se muestran con tx() tienen traducción', async () => {
  const labels = await import('../domain/labels.ts');
  const trials = await import('../domain/trials.ts');
  const recruit = await import('../domain/recruit.ts');
  const passport = await import('../domain/passport.ts');
  const talent = await import('../domain/talent-search.ts');
  const trust = await import('../domain/trust.ts');
  const match = await import('../domain/match.ts');
  const netCost = await import('../domain/netCost.ts');
  const brand = await import('../../content/brand.ts');
  const { ACTORS } = await import('../domain/roles.ts');
  const values = (o: Record<string, unknown>) => Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).filter((x): x is string => typeof x === 'string') : []));
  const groups: [string, Record<string, unknown>][] = [
    ['OPPORTUNITY_TYPE_LABEL', labels.OPPORTUNITY_TYPE_LABEL], ['OPPORTUNITY_STATUS_LABEL', labels.OPPORTUNITY_STATUS_LABEL],
    ['ATHLETE_STATUS_LABEL', labels.ATHLETE_STATUS_LABEL], ['PIPELINE_STATUS_LABEL', labels.PIPELINE_STATUS_LABEL], ['ORG_TYPE_LABEL', labels.ORG_TYPE_LABEL],
    ['LINK_KIND_LABEL', labels.LINK_KIND_LABEL],
    ['REGISTRATION_STATUS_LABEL', trials.REGISTRATION_STATUS_LABEL], ['INVITATION_STATUS_LABEL', trials.INVITATION_STATUS_LABEL],
    ['ATTENDANCE_LABEL', trials.ATTENDANCE_LABEL], ['OUTCOME_LABEL', trials.OUTCOME_LABEL], ['AVAILABILITY_LABEL', trials.AVAILABILITY_LABEL],
    ['COST_TYPE_LABEL', trials.COST_TYPE_LABEL], ['TRIAL_ERROR', trials.TRIAL_ERROR],
    ['SCHOLARSHIP_LABEL', recruit.SCHOLARSHIP_LABEL], ['INTERNATIONAL_LABEL', recruit.INTERNATIONAL_LABEL], ['CONTACT_METHOD_LABEL', recruit.CONTACT_METHOD_LABEL],
    ['REQUIRED_MATERIAL_LABEL', recruit.REQUIRED_MATERIAL_LABEL],
    ['PROVENANCE_LABEL', passport.PROVENANCE_LABEL], ['PATHWAY_LABEL', passport.PATHWAY_LABEL], ['VIDEO_KIND_LABEL', passport.VIDEO_KIND_LABEL],
    ['ACHIEVEMENT_KIND_LABEL', passport.ACHIEVEMENT_KIND_LABEL], ['ACHIEVEMENT_LEVEL_LABEL', passport.ACHIEVEMENT_LEVEL_LABEL],
    ['EDUCATION_SYSTEM_LABEL', passport.EDUCATION_SYSTEM_LABEL], ['SPORT_LEVEL_LABEL', passport.SPORT_LEVEL_LABEL], ['SCHOOL_SIZE_LABEL', passport.SCHOOL_SIZE_LABEL],
    ['CAMPUS_LABEL', passport.CAMPUS_LABEL], ['passport.SCHOLARSHIP_LABEL', passport.SCHOLARSHIP_LABEL], ['passport.VISIBILITY_LABEL', passport.VISIBILITY_LABEL],
    ['SORTS', talent.SORTS], ['SIDE_LABEL', talent.SIDE_LABEL], ['TRUST_LABEL', trust.TRUST_LABEL], ['TIER_LABEL', match.TIER_LABEL],
    ['COST_LABELS', netCost.COST_LABELS], ['COST_SOURCE_LABELS', netCost.COST_SOURCE_LABELS], ['COST_SOURCE_SHORT', netCost.COST_SOURCE_SHORT],
    ['DIVISION_LABEL', netCost.DIVISION_LABEL], ['OFFER_CHECK_TEXT', netCost.OFFER_CHECK_TEXT], ['VERTICAL_STATUS_LABEL', brand.VERTICAL_STATUS_LABEL],
  ];
  const missing = groups.flatMap(([name, o]) => values(o).filter((v) => !has(v)).map((v) => `${name}: ${v}`));
  for (const v of brand.VERTICALS) for (const s of [v.name, v.text]) if (!has(s)) missing.push(`VERTICALS: ${s}`);
  for (const a of ACTORS) for (const s of a.services) if (!has(s)) missing.push(`ACTORS.services: ${s}`);
  for (const c of trust.trustLevel({ status: 'published', orgVerified: true, reviewed: true, financialSource: 'platform_verified', updatedAt: new Date().toISOString(), institutionLinksVerified: true }).checks) if (!has(c.label)) missing.push(`trust: ${c.label}`);
  if (!has(match.OVER_BUDGET_LABEL)) missing.push(match.OVER_BUDGET_LABEL);
  assert.deepEqual(missing, []);
});

test('unidades y frases con cifras en inglés: altura en pies/pulgadas, dólares y coste familiar', async () => {
  const { formatHeight, feetInches } = await import('./format.ts');
  const { usd } = await import('../domain/labels.ts');
  const { money, capacityLabel, costLine, priceLabel, eventWhen } = await import('../domain/trials.ts');
  assert.equal(feetInches(198), '6′6″');
  assert.equal(formatHeight(198, 'en'), '6′6″ (198 cm)');
  assert.equal(usd(18000, 'en'), '$18,000');
  assert.equal(usd(null, 'en'), 'No data');
  assert.equal(usd(18000).replace(/\s/g, ' '), '18.000 US$');
  assert.equal(money(150, 'EUR', 'en'), '€150.00');
  assert.equal(capacityLabel(20, 5, 'en'), '5 confirmed · 15 open');
  assert.equal(costLine({ component_type: 'program_fee', label: '', amount: 300, currency: 'EUR', required: true, included: false, period: 'per_month' }, 'en'), '€300.00 / month');
  assert.equal(priceLabel('free', [], 'en'), 'Free');
  assert.match(eventWhen('2027-06-12T08:00:00Z', 'Europe/Madrid', 'en'), /^Jun 12, 2027 · 10:00 \(Europe\/Madrid\)$/);
  // Coste de la familia (calculadora y trials): texto + importe ya formateado.
  assert.equal(en('Aportación familiar estimada / año'), 'Estimated family contribution / year');
  assert.equal(en('Coste obligatorio conocido:'), 'Known required cost:');
  assert.equal(en('primera temporada, incluye pagos únicos'), 'first season, includes one-off payments');
  assert.equal(en('Total 4 años'), 'Total 4 years');
  // Filtros del escaparate con cifras.
  assert.equal(en('Altura ≥ 180 cm'), 'Height ≥ 180 cm');
  assert.equal(en('Promoción 2027–2028'), 'Grad year 2027–2028');
  assert.equal(en('Página 2 de 5'), 'Page 2 of 5');
  assert.equal(en('3 pasos por completar'), '3 steps to complete');
});

test('la guía tiene su versión inglesa con los mismos capítulos y la misma estructura', async () => {
  const { GUIDE } = await import('../../content/guide.ts');
  const { GUIDE_EN, SOURCE_LABEL_EN, localizeChapter } = await import('../../content/guide-en.ts');
  assert.deepEqual(Object.keys(GUIDE_EN).sort(), GUIDE.map((c) => c.slug).sort());
  for (const c of GUIDE) {
    const e = GUIDE_EN[c.slug];
    assert.equal(e.sections.length, c.sections.length, c.slug);
    c.sections.forEach((s, i) => {
      assert.equal(e.sections[i].paragraphs?.length ?? 0, s.paragraphs?.length ?? 0, `${c.slug} §${i} párrafos`);
      assert.equal(e.sections[i].bullets?.length ?? 0, s.bullets?.length ?? 0, `${c.slug} §${i} viñetas`);
    });
    for (const s of c.sources) assert.ok(s.label in SOURCE_LABEL_EN, s.label);
    assert.equal(localizeChapter(c, 'es'), c);
  }
});
