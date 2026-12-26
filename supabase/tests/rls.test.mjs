// Pruebas negativas y positivas de RLS por rol.
// Uso: DATABASE_URL=postgres://postgres@localhost:5433/postgres node supabase/tests/rls.test.mjs
// Crea una base de datos desechable, aplica el stub de Supabase + migraciones y prueba cada actor.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const here = dirname(fileURLToPath(import.meta.url));
const baseUrl = process.env.DATABASE_URL ?? 'postgres://postgres@localhost:5433/postgres';
const dbName = `gala_rls_${Date.now()}`;

const admin = new pg.Client({ connectionString: baseUrl });
await admin.connect();
await admin.query(`create database ${dbName}`);
const url = new URL(baseUrl);
url.pathname = `/${dbName}`;
const db = new pg.Client({ connectionString: url.toString() });
await db.connect();

let passed = 0;
let failed = 0;
const results = [];

async function check(name, fn) {
  try {
    await fn();
    passed++;
    results.push(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    results.push(`  ✗ ${name}\n      ${err.message}`);
  }
}

/** Ejecuta SQL como un usuario concreto (null = anónimo) dentro de una transacción. */
async function as(userId, sql, params = []) {
  await db.query('begin');
  try {
    await db.query(`set local role ${userId ? 'authenticated' : 'anon'}`);
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [
      JSON.stringify(userId ? { sub: userId, role: 'authenticated' } : { role: 'anon' }),
    ]);
    const res = await db.query(sql, params);
    await db.query('commit');
    return res;
  } catch (err) {
    await db.query('rollback');
    if (process.env.DEBUG_SQL) err.message += ` ⟨${userId}: ${sql.replace(/\s+/g, ' ').slice(0, 90)}⟩`;
    throw err;
  }
}

async function expectError(fn, pattern) {
  try {
    await fn();
  } catch (err) {
    if (pattern && !pattern.test(err.message)) throw new Error(`Error inesperado: ${err.message}`);
    return;
  }
  throw new Error('Se esperaba un error y la operación se permitió');
}

function eq(actual, expected, label = '') {
  if (actual !== expected) throw new Error(`${label} esperado ${expected}, obtenido ${actual}`);
}

const yearsAgo = (n) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - n);
  return d.toISOString().slice(0, 10);
};

try {
  // --- Esquema ---------------------------------------------------------------
  await db.query(readFileSync(join(here, 'supabase_stub.sql'), 'utf8'));
  const migDir = join(here, '..', 'migrations');
  for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) {
    await db.query(readFileSync(join(migDir, f), 'utf8'));
  }

  // Fase 5: las pruebas anteriores dan por hecho un tutor ya verificado (declaración + revisión). Este disparador
  // SOLO de pruebas lo simula al aprobarse un vínculo; el bloque «Fase 5» lo desactiva para probar la verificación real.
  await db.query(`create or replace function public.test_autoverify_guardian() returns trigger language plpgsql set search_path = public as $$
    begin
      if new.status = 'approved' and new.parent_id is not null and new.athlete_id is not null
         and new.relationship in ('parent', 'mother', 'father', 'legal_guardian') then
        if not exists (select 1 from public.guardian_attestations where link_id = new.id) then
          insert into public.guardian_attestations (link_id, parent_id, athlete_id, statement_version, relationship)
          values (new.id, new.parent_id, new.athlete_id, public.guardian_statement_version(), new.relationship);
        end if;
      end if;
      return null;
    end $$`);
  await db.query(`create trigger test_autoverify_guardian after insert or update of status on public.parent_athlete_links
    for each row execute function public.test_autoverify_guardian()`);
  await db.query(`revoke all on function public.test_autoverify_guardian() from public, anon, authenticated`);
  // …y con la declaración hecha, la verificación automática pasa (las edades de los fixtures no son realistas).
  await db.query(`create or replace function public.guardian_auto_checks(p_link uuid) returns boolean language sql stable security definer set search_path = public as $$ select true $$`);
  await db.query(`update public.feature_flags set enabled = true where key = 'guardian_auto_verify'`);

  // --- Actores ---------------------------------------------------------------
  const u = {
    adult: randomUUID(), minor: randomUUID(), privateAth: randomUUID(), parent: randomUUID(),
    coach: randomUUID(), coach2: randomUUID(), agent: randomUUID(), brand: randomUUID(), admin: randomUUID(),
    uni: randomUUID(),
  };
  for (const [name, id] of Object.entries(u)) {
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`,
      [id, `${name}@test.dev`, { display_name: name }]);
  }
  const roles = { adult: 'athlete', minor: 'athlete', privateAth: 'athlete', parent: 'parent', coach: 'coach',
    coach2: 'coach', agent: 'agent', brand: 'brand', uni: 'university' };
  for (const [name, role] of Object.entries(roles)) {
    await as(u[name], `insert into user_roles (user_id, role) values ($1, $2)`, [u[name], role]);
    const dob = name === 'minor' ? yearsAgo(16) : yearsAgo(25);
    await as(u[name], `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [u[name], dob]);
  }
  await db.query(`insert into user_roles (user_id, role) values ($1, 'admin')`, [u.admin]);
  await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [u.admin, yearsAgo(30)]);

  for (const [name, vis] of [['adult', 'members'], ['minor', 'members'], ['privateAth', 'private']]) {
    await as(u[name], `insert into athlete_profiles (user_id, sport_id, graduation_year, profile_visibility, stats_visibility)
      values ($1, 'basketball', 2027, $2, $2)`, [u[name], vis]);
  }
  await as(u.minor, `insert into athlete_academics (athlete_id, gpa, gpa_scale) values ($1, 3.6, 4.0)`, [u.minor]);

  const countVisible = async (viewer, athlete) =>
    (await as(viewer, `select count(*)::int as n from athlete_profiles where user_id = $1`, [athlete])).rows[0].n;

  results.push('\nIdentidad y COPPA');
  await check('rechaza una fecha de nacimiento de menor de 13 años', async () => {
    const kid = randomUUID();
    await db.query(`insert into auth.users (id, email) values ($1, 'kid@test.dev')`, [kid]);
    await expectError(() => as(kid, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`,
      [kid, yearsAgo(12)]), /coppa_minimum_age/);
  });
  await check('el alta de un menor de 13 falla entera (no queda cuenta)', async () => {
    const kid = randomUUID();
    await expectError(() => db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'kid2@test.dev', $2)`,
      [kid, { date_of_birth: yearsAgo(12) }]), /coppa_minimum_age/);
    eq((await db.query(`select count(*)::int n from auth.users where id = $1`, [kid])).rows[0].n, 0);
  });
  await check('el alta guarda la fecha de nacimiento en la tabla privada', async () => {
    const teen = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'teen@test.dev', $2)`,
      [teen, { date_of_birth: yearsAgo(15), display_name: 'teen' }]);
    eq((await db.query(`select count(*)::int n from private_profile_data where user_id = $1`, [teen])).rows[0].n, 1);
  });
  await check('nadie puede asignarse el rol admin', async () => {
    await expectError(() => as(u.brand, `insert into user_roles (user_id, role) values ($1, 'admin')`, [u.brand]));
  });
  await check('una marca no puede leer la fecha de nacimiento de un atleta', async () => {
    eq((await as(u.brand, `select count(*)::int n from private_profile_data where user_id = $1`, [u.adult])).rows[0].n, 0);
  });
  await check('el perfil se crea automáticamente al registrarse', async () => {
    eq((await db.query(`select display_name from profiles where id = $1`, [u.coach])).rows[0].display_name, 'coach');
  });

  results.push('\nVisibilidad de atletas y protección de menores');
  await check('una marca ve al atleta adulto con visibilidad "members"', async () => eq(await countVisible(u.brand, u.adult), 1));
  await check('una marca NO ve al atleta menor', async () => eq(await countVisible(u.brand, u.minor), 0));
  await check('un agente NO ve al atleta menor', async () => eq(await countVisible(u.agent, u.minor), 0));
  await check('nadie ajeno ve un perfil privado', async () => eq(await countVisible(u.brand, u.privateAth), 0));
  await check('un anónimo no ve perfiles "members"', async () => eq(await countVisible(null, u.adult), 0));
  await check('un anónimo nunca ve a un menor aunque sea "public"', async () => {
    await as(u.minor, `update athlete_profiles set profile_visibility = 'public' where user_id = $1`, [u.minor]);
    eq(await countVisible(null, u.minor), 0);
    await as(u.minor, `update athlete_profiles set profile_visibility = 'members' where user_id = $1`, [u.minor]);
  });
  await check('el nombre de un menor tampoco se filtra por la tabla profiles', async () => {
    eq((await as(u.brand, `select count(*)::int n from profiles where id = $1`, [u.minor])).rows[0].n, 0);
  });
  await check('el presupuesto familiar no es visible ni para un coach verificado', async () => {
    await as(u.adult, `insert into athlete_finances (athlete_id, annual_budget_usd) values ($1, 15000)`, [u.adult]);
    eq((await as(u.brand, `select count(*)::int n from athlete_finances where athlete_id = $1`, [u.adult])).rows[0].n, 0);
  });
  await check('un atleta no puede editar el perfil de otro', async () => {
    const r = await as(u.adult, `update athlete_profiles set headline = 'hack' where user_id = $1`, [u.minor]);
    eq(r.rowCount, 0);
  });

  results.push('\nOrganizaciones y verificación');
  let uniId;
  await check('un coach individual NO puede crear una universidad', async () => {
    await expectError(() => as(u.coach, `insert into organizations (name, type, created_by) values ('Coach U', 'university', $1)`, [u.coach]));
  });
  await check('la cuenta universidad crea su organización (sin verificar) y queda como admin', async () => {
    uniId = (await as(u.uni, `insert into organizations (name, type, created_by, division)
      values ('Test State University', 'university', $1, 'ncaa_d1') returning id`, [u.uni])).rows[0].id;
    eq((await as(u.uni, `select member_role from organization_members where organization_id = $1`, [uniId])).rows[0].member_role, 'admin');
    // En el resto de pruebas el coach trabaja para esta universidad (añadido por su admin).
    await as(u.uni, `insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'coach')`, [uniId, u.coach]);
  });
  await check('una marca no puede crear una "universidad"', async () => {
    await expectError(() => as(u.brand, `insert into organizations (name, type, created_by) values ('Fake U', 'university', $1)`, [u.brand]));
  });
  await check('la universidad NO puede autoverificarse', async () => {
    await expectError(() => as(u.uni, `update organizations set verification_status = 'verified' where id = $1`, [uniId]), /verification_admin_only/);
  });
  await check('un coach (no admin de la organización) no puede editarla', async () => {
    eq((await as(u.coach, `update organizations set name = 'Hack U' where id = $1`, [uniId])).rowCount, 0);
  });
  await check('la universidad sí puede enviarse a verificación', async () => {
    await as(u.uni, `update organizations set verification_status = 'submitted' where id = $1`, [uniId]);
  });
  await check('coach de organización NO verificada no ve al menor', async () => eq(await countVisible(u.coach, u.minor), 0));
  await check('admin verifica la organización y queda auditado', async () => {
    await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [uniId]);
    eq((await as(u.admin, `select count(*)::int n from audit_logs where entity_id = $1 and details->>'to' = 'verified'`, [uniId])).rows[0].n, 1);
  });
  await check('coach de universidad verificada NO ve a un menor sin tutor activo vinculado (QA menores)', async () => eq(await countVisible(u.coach, u.minor), 0));
  await check('cambiar el tipo de una organización verificada la devuelve a revisión', async () => {
    const brandOrg = (await as(u.brand, `insert into organizations (name, type, created_by) values ('Brand Co', 'brand', $1) returning id`, [u.brand])).rows[0].id;
    await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [brandOrg]);
    await as(u.brand, `update organizations set type = 'university' where id = $1`, [brandOrg]);
    eq((await as(u.brand, `select verification_status from organizations where id = $1`, [brandOrg])).rows[0].verification_status, 'submitted');
    eq(await countVisible(u.brand, u.minor), 0, 'la marca sigue sin ver al menor:');
  });
  await check('nadie puede añadirse a sí mismo a una organización ajena', async () => {
    await expectError(() => as(u.coach2, `insert into organization_members (organization_id, user_id) values ($1, $2)`, [uniId, u.coach2]));
  });

  results.push('\nOportunidades');
  let oppId;
  await check('el coach crea una oportunidad en borrador', async () => {
    oppId = (await as(u.coach, `insert into opportunities (organization_id, created_by, type, title, description, sport_id, graduation_years)
      values ($1, $2, 'athletic_scholarship', 'Point guard 2027', 'Buscamos base internacional para la temporada 2027-28.', 'basketball', '{2027}')
      returning id`, [uniId, u.coach])).rows[0].id;
  });
  await check('un borrador no es visible para atletas ni anónimos', async () => {
    eq((await as(u.adult, `select count(*)::int n from opportunities where id = $1`, [oppId])).rows[0].n, 0);
    eq((await as(null, `select count(*)::int n from opportunities where id = $1`, [oppId])).rows[0].n, 0);
  });
  await check('el coach NO puede publicar sin revisión', async () => {
    await expectError(() => as(u.coach, `update opportunities set status = 'published' where id = $1`, [oppId]), /admin_only/);
  });
  await check('admin publica tras revisión y queda visible para todos', async () => {
    await as(u.coach, `update opportunities set status = 'pending_review' where id = $1`, [oppId]);
    await as(u.admin, `update opportunities set status = 'published' where id = $1`, [oppId]);
    eq((await as(null, `select count(*)::int n from opportunities where id = $1`, [oppId])).rows[0].n, 1);
  });
  await check('si el coach edita una oportunidad publicada, se revisa de nuevo (sola si está limpia)', async () => {
    await as(u.coach, `update opportunities set title = 'Point guard 2027 (actualizada)' where id = $1`, [oppId]);
    eq((await as(u.coach, `select status from opportunities where id = $1`, [oppId])).rows[0].status, 'published', 'edición limpia:');
    await as(u.coach, `update opportunities set description = 'Beca con plaza garantizada si haces un depósito previo.' where id = $1`, [oppId]);
    eq((await as(u.coach, `select status from opportunities where id = $1`, [oppId])).rows[0].status, 'pending_review', 'con alarmas:');
    await as(u.admin, `update opportunities set status = 'published' where id = $1`, [oppId]);
  });
  await check('ANÓNIMO: no lee columnas internas de una oportunidad publicada', async () => {
    await expectError(() => as(null, `select review_note from opportunities where id = $1`, [oppId]), /permission denied/);
    await expectError(() => as(null, `select created_by from opportunities where id = $1`, [oppId]), /permission denied/);
    await expectError(() => as(null, `select reviewed_by from opportunities where id = $1`, [oppId]), /permission denied/);
    await expectError(() => as(null, `select * from opportunities where id = $1`, [oppId]), /permission denied/);
  });
  await check('ANÓNIMO: sí lee los datos públicos y si está revisada, no quién la revisó', async () => {
    const r = (await as(null, `select title, status, is_reviewed from opportunities where id = $1`, [oppId])).rows[0];
    eq(r.status, 'published');
    eq(r.is_reviewed, true);
  });
  await check('ANÓNIMO: no lee quién creó ni quién verificó una organización', async () => {
    await expectError(() => as(null, `select created_by from organizations where id = $1`, [uniId]), /permission denied/);
    await expectError(() => as(null, `select verified_by from organizations where id = $1`, [uniId]), /permission denied/);
    eq((await as(null, `select name, verification_status from organizations where id = $1`, [uniId])).rows[0].verification_status, 'verified');
  });
  await check('ANÓNIMO: las columnas que piden /oportunidades y /oportunidades/[id] son legibles (contrato con src/lib/data/public-opportunity.ts)', async () => {
    const r = await as(null, `select o.id, o.title, o.type, o.sport_id, o.position_ids, o.graduation_years, o.division, o.min_gpa_4, o.english_required,
        o.location, o.start_term, o.places, o.deadline, o.annual_cost_usd, o.aid_amount_usd, o.financial_source, o.description, o.status,
        o.is_reviewed, o.updated_at, g.name, g.type, g.verification_status, g.website
      from opportunities o join organizations g on g.id = o.organization_id where o.id = $1`, [oppId]);
    eq(r.rowCount, 1);
  });
  await check('CON SESIÓN: el miembro de la organización sigue viendo la nota de revisión', async () => {
    eq((await as(u.coach, `select count(review_note)::int >= 0 ok from opportunities where id = $1`, [oppId])).rows[0].ok, true);
  });

  results.push('\nCandidaturas y CRM');
  let appId;
  await check('el atleta aplica y se registra el historial', async () => {
    appId = (await as(u.adult, `insert into applications (opportunity_id, athlete_id, status) values ($1, $2, 'offer') returning id, status`,
      [oppId, u.adult])).rows[0].id;
    const st = (await as(u.adult, `select status from applications where id = $1`, [appId])).rows[0].status;
    eq(st, 'applied', 'el atleta no puede autoasignarse un estado:');
  });
  await check('no se puede aplicar dos veces', async () => {
    await expectError(() => as(u.adult, `insert into applications (opportunity_id, athlete_id) values ($1, $2)`, [oppId, u.adult]));
  });
  await check('el atleta no puede marcarse "offer"', async () => {
    await expectError(() => as(u.adult, `update applications set status = 'offer' where id = $1`, [appId]), /athlete_can_only_withdraw/);
  });
  await check('el coach mueve la candidatura en el pipeline', async () => {
    await as(u.coach, `update applications set status = 'interview' where id = $1`, [appId]);
    eq((await as(u.adult, `select count(*)::int n from application_status_history where application_id = $1`, [appId])).rows[0].n, 2);
  });
  await check('el historial de estados es inmutable', async () => {
    await expectError(() => as(u.coach, `delete from application_status_history where application_id = $1`, [appId]));
  });
  await check('las notas internas no son visibles para el atleta', async () => {
    await as(u.coach, `insert into application_notes (application_id, author_id, body) values ($1, $2, 'Buen IQ de juego')`, [appId, u.coach]);
    eq((await as(u.adult, `select count(*)::int n from application_notes where application_id = $1`, [appId])).rows[0].n, 0);
  });
  await check('otra organización no ve la candidatura', async () => {
    eq((await as(u.coach2, `select count(*)::int n from applications where id = $1`, [appId])).rows[0].n, 0);
  });

  results.push('\nFamilia ↔ atleta');
  let token;
  await check('la familia crea una invitación', async () => {
    token = (await as(u.parent, `insert into parent_athlete_links (parent_id, invited_by) values ($1, $1) returning invitation_token`,
      [u.parent])).rows[0].invitation_token;
  });
  await check('antes de aceptar, la familia no ve al menor', async () => eq(await countVisible(u.parent, u.minor), 0));
  await check('la familia no puede aprobarse a sí misma', async () => {
    await expectError(() => as(u.parent, `update parent_athlete_links set athlete_id = $1, status = 'approved', approved_at = now()
      where invitation_token = $2`, [u.minor, token]));
  });
  await check('el atleta acepta y la familia ve perfil y académico', async () => {
    await as(u.minor, `select accept_family_invitation($1)`, [token]);
    eq(await countVisible(u.parent, u.minor), 1);
    eq(await countVisible(u.coach, u.minor), 1, 'con tutor activo, el coach de la universidad verificada SÍ ve al menor:');
    eq((await as(u.parent, `select count(*)::int n from athlete_academics where athlete_id = $1`, [u.minor])).rows[0].n, 1);
  });
  await check('la familia no puede ampliarse permisos', async () => {
    await expectError(() => as(u.parent, `update parent_athlete_links set can_edit_profile = true where parent_id = $1`, [u.parent]),
      /only_athlete_sets_family_permissions/);
  });
  await check('una marca no puede usar el token para vincularse', async () => {
    await expectError(() => as(u.brand, `select accept_family_invitation($1)`, [token]), /invitation_invalid/);
  });
  await check('un atleta menor NO puede desvincular ni pausar a su tutor (guardian_change_requires_guardian)', async () => {
    await expectError(() => as(u.minor, `update parent_athlete_links set status = 'revoked' where athlete_id = $1`, [u.minor]), /guardian_change_requires_guardian/);
    const link = (await db.query(`select id from parent_athlete_links where athlete_id = $1 and parent_id = $2`, [u.minor, u.parent])).rows[0].id;
    await expectError(() => as(u.minor, `select family_link_restrict($1, true, 'pausa')`, [link]), /guardian_change_requires_guardian/);
    eq(await countVisible(u.parent, u.minor), 1, 'la familia sigue viéndole');
  });
  await check('el tutor sí puede renunciar y deja de ver al menor', async () => {
    await as(u.parent, `update parent_athlete_links set status = 'revoked' where parent_id = $1 and athlete_id = $2`, [u.parent, u.minor]);
    eq(await countVisible(u.parent, u.minor), 0);
  });

  results.push('\nListas, consentimientos y auditoría');
  await check('una marca no puede guardar a un menor en su lista', async () => {
    await expectError(() => as(u.brand, `insert into saved_athletes (owner_id, athlete_id) values ($1, $2)`, [u.brand, u.minor]));
  });
  await check('las listas de un coach son privadas', async () => {
    await as(u.coach, `insert into saved_athletes (owner_id, athlete_id, private_note) values ($1, $2, 'seguir')`, [u.coach, u.adult]);
    eq((await as(u.agent, `select count(*)::int n from saved_athletes where athlete_id = $1`, [u.adult])).rows[0].n, 0);
  });
  await check('un anónimo puede registrar su consentimiento de cookies, pero no leerlo', async () => {
    await as(null, `insert into cookie_consent_logs (anonymous_id, analytics_allowed, functional_allowed, third_party_allowed)
      values ('anon-12345678', false, true, false)`);
    await expectError(() => as(null, `select * from cookie_consent_logs`));
  });
  await check('nadie puede borrar el registro de auditoría', async () => {
    await expectError(() => as(u.admin, `delete from audit_logs`));
  });
  await check('el directorio de talento respeta la RLS (marca ve 1 de 3 atletas)', async () => {
    eq((await as(u.brand, `select count(*)::int n from athlete_directory`)).rows[0].n, 1);
  });

  results.push('\nEquipo de la universidad (invitaciones a coaches)');
  let orgToken;
  await check('la universidad invita a un coach y este se une al equipo', async () => {
    orgToken = (await as(u.uni, `insert into organization_invitations (organization_id, invited_by) values ($1, $2) returning token`, [uniId, u.uni])).rows[0].token;
    await as(u.coach2, `select accept_organization_invitation($1)`, [orgToken]);
    eq((await as(u.coach2, `select count(*)::int n from organization_members where organization_id = $1 and user_id = $2`, [uniId, u.coach2])).rows[0].n, 1);
    eq((await as(u.coach2, `select public.is_verified_recruiter() v`)).rows[0].v, true, 'reclutador verificado');
    eq(await countVisible(u.coach2, u.minor), 0, 'el menor sin tutor activo (su familia renunció) no es visible:');
  });
  await check('un coach no admin no puede crear invitaciones', async () => {
    await expectError(() => as(u.coach2, `insert into organization_invitations (organization_id, invited_by) values ($1, $2)`, [uniId, u.coach2]));
  });
  await check('una marca no puede usar una invitación de equipo', async () => {
    const tk = (await as(u.uni, `insert into organization_invitations (organization_id, invited_by) values ($1, $2) returning token`, [uniId, u.uni])).rows[0].token;
    await expectError(() => as(u.brand, `select accept_organization_invitation($1)`, [tk]), /coach_role_required/);
  });

  results.push('\nCartera de agentes');
  let agencyId; let repId;
  const inOneYear = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
  const BASIC_PERMS = ['passport.view', 'opportunities.manage', 'pipeline.view', 'pipeline.manage', 'tasks.manage', 'deadlines.manage', 'messages.participate'];
  const repRequest = async (agent, agency, athlete, o = {}) => (await as(agent,
    `select representation_request($1, $2, $3, $4::text[], $5::text[], $6::text[], $7::text[], $8::date, coalesce($9::date, current_date), $10::uuid) id`,
    [agency, athlete, o.type || 'non_exclusive', o.sports || ['basketball'], o.territories || ['WORLD'], o.categories || ['university', 'club', 'academy'],
     o.perms || BASIC_PERMS, o.end || inOneYear, o.start || null, o.opportunity || null])).rows[0].id;
  await check('el agente crea su agencia y pide representar a un adulto', async () => {
    agencyId = (await as(u.agent, `insert into organizations (name, type, created_by) values ('Top Agency', 'agency', $1) returning id`, [u.agent])).rows[0].id;
    await expectError(() => repRequest(u.agent, agencyId, u.adult), /agency_not_verified/);
    await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [agencyId]);
    repId = await repRequest(u.agent, agencyId, u.adult);
    eq((await as(u.agent, `select status from agent_representations where id = $1`, [repId])).rows[0].status, 'requested', 'no puede autoactivarse:');
    eq(await repRequest(u.agent, agencyId, u.adult), repId, 'idempotente:');
  });
  await check('nadie inserta representaciones a mano: solo la función transaccional', async () => {
    await expectError(() => as(u.agent, `insert into agent_representations (agency_id, agent_id, athlete_id, end_date) values ($1, $2, $3, current_date + 30)`, [agencyId, u.agent, u.minor]), /representation_rpc_only|row-level/);
  });
  await check('el agente no puede aceptar en nombre del atleta', async () => {
    await expectError(() => as(u.agent, `update agent_representations set status = 'active' where id = $1`, [repId]), /representation_rpc_only/);
    await expectError(() => as(u.agent, `select representation_respond($1, true)`, [repId]), /not_found/);
  });
  await check('el atleta acepta y la representación queda activa', async () => {
    eq((await as(u.adult, `select representation_respond($1, true) s`, [repId])).rows[0].s, 'active');
    eq((await as(u.agent, `select status from agent_representations where id = $1`, [repId])).rows[0].status, 'active');
  });
  await check('otra organización no ve la cartera del agente', async () => {
    eq((await as(u.brand, `select count(*)::int n from agent_representations`)).rows[0].n, 0);
  });

  results.push('\nAgent Workspace: notas privadas de agencia');
  const agent2 = randomUUID();
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'agent2@test.dev', $2)`, [agent2, { display_name: 'agent2' }]);
  await as(agent2, `insert into user_roles (user_id, role) values ($1, 'agent')`, [agent2]);
  await as(agent2, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [agent2, yearsAgo(35)]);
  const agency2 = (await as(agent2, `insert into organizations (name, type, created_by) values ('Rival Agency', 'agency', $1) returning id`, [agent2])).rows[0].id;
  let noteId; let followId;
  await check('el agente anota y programa un seguimiento sobre un atleta de su cartera', async () => {
    noteId = (await as(u.agent, `insert into agency_athlete_notes (agency_id, athlete_id, author_id, body) values ($1, $2, $3, 'Muy buena reunión') returning id`,
      [agencyId, u.adult, u.agent])).rows[0].id;
    followId = (await as(u.agent, `insert into agency_athlete_notes (agency_id, athlete_id, author_id, kind, body, due_date) values ($1, $2, $3, 'follow_up', 'Llamar al coach', current_date + 3) returning id`,
      [agencyId, u.adult, u.agent])).rows[0].id;
    eq((await as(u.agent, `select count(*)::int n from agency_athlete_notes where athlete_id = $1`, [u.adult])).rows[0].n, 2);
  });
  await check('el atleta nunca ve las notas internas de la agencia', async () => {
    eq((await as(u.adult, `select count(*)::int n from agency_athlete_notes`)).rows[0].n, 0);
  });
  await check('otra agencia no ve ni puede escribir notas de la primera', async () => {
    eq((await as(agent2, `select count(*)::int n from agency_athlete_notes`)).rows[0].n, 0);
    await expectError(() => as(agent2, `insert into agency_athlete_notes (agency_id, athlete_id, author_id, body) values ($1, $2, $3, 'x')`,
      [agencyId, u.adult, agent2]), /row-level security|agency_required/);
  });
  await check('una agencia no puede anotar atletas con los que no tiene relación', async () => {
    await expectError(() => as(agent2, `insert into agency_athlete_notes (agency_id, athlete_id, author_id, body) values ($1, $2, $3, 'x')`,
      [agency2, u.adult, agent2]), /row-level security/);
  });
  await check('nadie fuera de la agencia puede sondear su cartera', async () => {
    eq((await as(agent2, `select agency_has_relationship($1, $2) r`, [agencyId, u.adult])).rows[0].r, false);
    eq((await as(u.agent, `select agency_has_relationship($1, $2) r`, [agencyId, u.adult])).rows[0].r, true);
  });
  await check('Mis atletas: el UUID de un atleta ajeno no devuelve ningún registro a otra agencia', async () => {
    for (const t of ['agent_representations', 'recruiting_cases', 'athlete_offers', 'agency_athlete_notes']) {
      eq((await as(agent2, `select count(*)::int n from ${t} where athlete_id = $1`, [u.adult])).rows[0].n, 0, t);
    }
    eq((await as(u.agent, `select count(*)::int n from agent_representations where athlete_id = $1`, [u.adult])).rows[0].n > 0, true, 'la propia agencia sí');
  });
  await check('Ficha 360: las notas internas de la agencia no llegan al atleta, a una universidad ni a otra agencia', async () => {
    for (const who of [u.adult, u.coach, u.uni, agent2]) {
      eq((await as(who, `select count(*)::int n from agency_athlete_notes where athlete_id = $1`, [u.adult])).rows[0].n, 0);
    }
    eq((await as(u.agent, `select count(*)::int n from agency_athlete_notes where athlete_id = $1`, [u.adult])).rows[0].n > 0, true, 'la propia agencia sí');
  });
  await check('nadie se hace pasar por otro autor', async () => {
    await expectError(() => as(u.agent, `insert into agency_athlete_notes (agency_id, athlete_id, author_id, body) values ($1, $2, $3, 'x')`,
      [agencyId, u.adult, agent2]), /row-level security/);
  });
  await check('solo el autor edita y la nota no cambia de agencia ni de atleta', async () => {
    eq((await as(agent2, `update agency_athlete_notes set body = 'hackeado' where id = $1`, [noteId])).rowCount, 0);
    await expectError(() => as(u.agent, `update agency_athlete_notes set agency_id = $2 where id = $1`, [noteId, agency2]), /note_immutable|row-level security/);
    await as(u.agent, `update agency_athlete_notes set body = 'Reunión: interés de 2 universidades' where id = $1`, [noteId]);
  });
  await check('completar un seguimiento registra la fecha', async () => {
    await as(u.agent, `update agency_athlete_notes set done = true where id = $1`, [followId]);
    const r = (await as(u.agent, `select done, done_at is not null as stamped from agency_athlete_notes where id = $1`, [followId])).rows[0];
    eq(`${r.done}${r.stamped}`, 'truetrue');
  });
  await check('una nota simple no admite fecha de seguimiento', async () => {
    await expectError(() => as(u.agent, `insert into agency_athlete_notes (agency_id, athlete_id, author_id, kind, body, due_date) values ($1, $2, $3, 'note', 'x', current_date)`,
      [agencyId, u.adult, u.agent]), /note_due_only_follow_up/);
  });
  await check('solo el autor borra una nota', async () => {
    eq((await as(agent2, `delete from agency_athlete_notes where id = $1`, [noteId])).rowCount, 0);
    eq((await as(u.agent, `delete from agency_athlete_notes where id = $1`, [noteId])).rowCount, 1);
  });
  await check('nadie puede borrar una representación (el historial se conserva)', async () => {
    eq((await as(u.agent, `delete from agent_representations where id = $1`, [repId])).rowCount, 0);
    eq((await as(u.adult, `delete from agent_representations where id = $1`, [repId])).rowCount, 0);
  });
  await check('cada cambio de una representación queda auditado', async () => {
    eq((await as(u.admin, `select count(*)::int n from audit_logs where entity = 'agent_representations' and entity_id = $1`, [repId])).rows[0].n, 2);
  });

  results.push('\nOfertas de marcas');
  let brandOrg2; let campId;
  await check('la marca crea una oferta en borrador y no puede publicarla', async () => {
    brandOrg2 = (await as(u.brand, `insert into organizations (name, type, created_by) values ('Brand Two', 'brand', $1) returning id`, [u.brand])).rows[0].id;
    campId = (await as(u.brand, `insert into brand_campaigns (brand_org_id, created_by, title, description, kind, deliverables, compensation_kind)
      values ($1, $2, 'Embajador 2026', 'Buscamos atletas para contenido en redes durante la temporada.', 'ambassador', '2 reels al mes', 'product') returning id`,
      [brandOrg2, u.brand])).rows[0].id;
    await expectError(() => as(u.brand, `update brand_campaigns set status = 'published' where id = $1`, [campId]), /admin_only/);
  });
  await check('el admin no puede publicar si la marca no está verificada', async () => {
    await expectError(() => as(u.admin, `update brand_campaigns set status = 'published' where id = $1`, [campId]), /brand_not_verified/);
  });
  await check('marca verificada + revisión → publicada', async () => {
    await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [brandOrg2]);
    await as(u.admin, `update brand_campaigns set status = 'published' where id = $1`, [campId]);
    eq((await as(u.adult, `select count(*)::int n from brand_campaigns where id = $1`, [campId])).rows[0].n, 1);
  });
  await check('un menor no puede aplicar a una oferta de marca', async () => {
    await expectError(() => as(u.minor, `insert into campaign_applications (campaign_id, athlete_id, rules_acknowledged) values ($1, $2, true)`, [campId, u.minor]), /adults_only/);
  });
  await check('un adulto aplica (confirmando revisar su normativa) y la marca lo ve', async () => {
    await expectError(() => as(u.adult, `insert into campaign_applications (campaign_id, athlete_id) values ($1, $2)`, [campId, u.adult]));
    await as(u.adult, `insert into campaign_applications (campaign_id, athlete_id, rules_acknowledged) values ($1, $2, true)`, [campId, u.adult]);
    eq((await as(u.brand, `select count(*)::int n from campaign_applications where campaign_id = $1`, [campId])).rows[0].n, 1);
    eq((await as(u.agent, `select count(*)::int n from campaign_applications where campaign_id = $1`, [campId])).rows[0].n, 0);
  });
  await check('la marca no puede marcar "withdrawn" por el atleta', async () => {
    await expectError(() => as(u.brand, `update campaign_applications set status = 'withdrawn' where campaign_id = $1`, [campId]), /only_athlete/);
  });

  results.push('\nGala IA');
  await check('el límite diario de IA no se puede saltar', async () => {
    let last = true;
    for (let i = 0; i < 41; i++) last = (await as(u.adult, `select consume_ai_request() as ok`)).rows[0].ok;
    eq(last, false);
  });
  await check('un anónimo no consume IA', async () => {
    await expectError(() => as(null, `select consume_ai_request()`));
  });

  results.push('\nInstituciones con datos oficiales');
  let instId;
  await check('solo admin importa instituciones', async () => {
    await expectError(() => as(u.uni, `insert into institutions (name) values ('Fake College')`));
    instId = (await as(u.admin, `insert into institutions (ipeds_unitid, name, state, website_url, data_source, source_fetched_at)
      values (999001, 'Test State University', 'IN', 'https://www.test.edu', 'college_scorecard', now()) returning id`)).rows[0].id;
  });
  await check('solo admin vincula la universidad con su institución', async () => {
    await expectError(() => as(u.uni, `update organizations set institution_id = $1 where id = $2`, [instId, uniId]), /institution_link_admin_only/);
    await as(u.admin, `update organizations set institution_id = $1 where id = $2`, [instId, uniId]);
  });
  await check('la universidad no puede tocar los datos oficiales importados', async () => {
    await expectError(() => as(u.uni, `update institutions set cost_attendance_usd = 1 where id = $1`, [instId]), /official_data_admin_only/);
  });
  await check('la universidad edita sus enlaces y quedan pendientes de revisión', async () => {
    await as(u.admin, `update institutions set athletics_url = 'https://athletics.test.edu' where id = $1`, [instId]);
    await as(u.uni, `update institutions set virtual_tour_url = 'https://www.test.edu/visit' where id = $1`, [instId]);
    eq((await as(u.uni, `select links_verified_at from institutions where id = $1`, [instId])).rows[0].links_verified_at, null);
  });
  await check('un coach que no es admin de la universidad no edita la institución', async () => {
    eq((await as(u.coach2, `update institutions set athletics_url = 'https://evil.example' where id = $1`, [instId])).rowCount, 0);
  });

  results.push('\nEnlaces del atleta y denuncias');
  await check('el atleta añade un enlace pero no puede autoverificarlo', async () => {
    await expectError(() => as(u.adult, `insert into athlete_links (athlete_id, kind, url, verified) values ($1, 'club_profile', 'https://club.example/p/1', true)`, [u.adult]));
    await as(u.adult, `insert into athlete_links (athlete_id, kind, url) values ($1, 'club_profile', 'https://club.example/p/1')`, [u.adult]);
  });
  await check('los enlaces de un menor no son visibles para una marca', async () => {
    await as(u.minor, `insert into athlete_links (athlete_id, kind, url) values ($1, 'highlight_video', 'https://video.example/1')`, [u.minor]);
    eq((await as(u.brand, `select count(*)::int n from athlete_links where athlete_id = $1`, [u.minor])).rows[0].n, 0);
  });
  await check('una denuncia de seguridad infantil entra con prioridad máxima', async () => {
    const r = (await as(u.parent, `insert into content_reports (entity_type, entity_id, reason, priority) values ('athlete_profile', $1, 'child_safety', 3) returning id`, [u.adult])).rows[0];
    eq((await as(u.admin, `select priority from content_reports where id = $1`, [r.id])).rows[0].priority, 0);
  });
  await check('cerrar una denuncia exige motivo', async () => {
    const id = (await as(u.brand, `insert into content_reports (entity_type, entity_id, reason) values ('opportunity', $1, 'spam') returning id`, [oppId])).rows[0].id;
    await expectError(() => as(u.admin, `update content_reports set status = 'dismissed' where id = $1`, [id]), /decision_reason_required/);
    await as(u.admin, `update content_reports set status = 'dismissed', decision_reason = 'Oferta revisada y correcta' where id = $1`, [id]);
  });

  results.push('\nContacto seguro');
  let reqId;
  await check('organización verificada contacta a un adulto; él acepta y conversan', async () => {
    reqId = (await as(u.coach, `insert into contact_requests (organization_id, requested_by, athlete_id, message)
      values ($1, $2, $3, 'Hola, nos gustaría hablar contigo sobre la beca 2027.') returning id`, [uniId, u.coach, u.adult])).rows[0].id;
    await expectError(() => as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'hola')`, [reqId, u.coach]), /conversation_not_open/);
    await as(u.adult, `update contact_requests set status = 'accepted' where id = $1`, [reqId]);
    await as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Gracias por aceptar')`, [reqId, u.coach]);
    eq((await as(u.adult, `select count(*)::int n from contact_messages where request_id = $1`, [reqId])).rows[0].n, 1);
  });
  const unvAgency = (await as(u.agent, `insert into organizations (name, type, created_by) values ('Agencia sin verificar', 'agency', $1) returning id`, [u.agent])).rows[0].id;
  await check('una organización sin verificar no puede contactar', async () => {
    await expectError(() => as(u.agent, `insert into contact_requests (organization_id, requested_by, athlete_id, message)
      values ($1, $2, $3, 'Quiero representarte, hablemos por favor.')`, [unvAgency, u.agent, u.adult]), /verified_organization_required/);
  });
  let minorReq;
  await check('contactar a un menor exige familia vinculada y su aprobación', async () => {
    const tk = (await as(u.parent, `insert into parent_athlete_links (parent_id, invited_by) values ($1, $1) returning invitation_token`, [u.parent])).rows[0].invitation_token;
    await as(u.minor, `select accept_family_invitation($1)`, [tk]);
    minorReq = (await as(u.coach, `insert into contact_requests (organization_id, requested_by, athlete_id, message)
      values ($1, $2, $3, 'Hola, nos interesa tu perfil para la temporada 2027.') returning id, status`, [uniId, u.coach, u.minor])).rows[0].id;
    eq((await as(u.minor, `select status from contact_requests where id = $1`, [minorReq])).rows[0].status, 'pending_guardian');
    await expectError(() => as(u.minor, `update contact_requests set status = 'accepted' where id = $1`, [minorReq]), /transition_not_allowed/);
    await as(u.parent, `update contact_requests set status = 'pending' where id = $1`, [minorReq]);
    await as(u.minor, `update contact_requests set status = 'accepted' where id = $1`, [minorReq]);
  });
  await check('con un menor no se pueden compartir teléfonos ni emails', async () => {
    await expectError(() => as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Escríbeme a coach@test.edu')`, [minorReq, u.coach]), /contact_data_not_allowed/);
    await expectError(() => as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Llámame al +1 555 123 4567')`, [minorReq, u.coach]), /contact_data_not_allowed/);
    await as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Te enviamos el calendario de visitas por aquí')`, [minorReq, u.coach]);
  });
  await check('la familia lee la conversación del menor; una marca no', async () => {
    eq((await as(u.parent, `select count(*)::int n from contact_messages where request_id = $1`, [minorReq])).rows[0].n, 1);
    eq((await as(u.brand, `select count(*)::int n from contact_messages where request_id = $1`, [minorReq])).rows[0].n, 0);
  });
  await check('marcas de lectura: solo quien participa marca; cada uno ve solo las suyas; nada de escritura directa', async () => {
    await as(u.coach, `select contact_mark_read($1)`, [reqId]);
    await as(u.adult, `select contact_mark_read($1)`, [reqId]);
    eq((await as(u.coach, `select count(*)::int n from contact_thread_reads where request_id = $1`, [reqId])).rows[0].n, 1, 'coach ve solo la suya:');
    eq((await as(u.adult, `select count(*)::int n from contact_thread_reads where user_id = $1`, [u.coach])).rows[0].n, 0, 'el atleta no ve la del coach:');
    await expectError(() => as(u.brand, `select contact_mark_read($1)`, [reqId]), /not_allowed/);
    await expectError(() => as(u.coach, `insert into contact_thread_reads (request_id, user_id) values ($1, $2)`, [reqId, u.adult]), /permission denied/);
    await expectError(() => as(u.coach, `update contact_thread_reads set last_read_at = now() - interval '1 year'`), /permission denied/);
    await expectError(() => as(null, `select contact_mark_read($1)`, [reqId]), /permission denied|not_allowed/);
  });
  await check('el admin solo lee una conversación con denuncia abierta, y queda auditado', async () => {
    eq((await as(u.admin, `select count(*)::int n from contact_messages`)).rows[0].n, 0, 'sin acceso directo:');
    const rep = (await as(u.parent, `insert into content_reports (entity_type, entity_id, reason) values ('contact_request', $1, 'harassment') returning id`, [minorReq])).rows[0].id;
    eq((await as(u.admin, `select count(*)::int n from admin_read_thread($1, $2)`, [minorReq, rep])).rows[0].n, 1);
    eq((await as(u.admin, `select count(*)::int n from audit_logs where action = 'moderation.thread_viewed'`)).rows[0].n, 1);
  });

  results.push('\nActualidad');
  await check('solo organizaciones verificadas publican; la editorial es del admin', async () => {
    await expectError(() => as(u.agent, `insert into news_posts (organization_id, author_id, kind, title, body) values ($1, $2, 'announcement', 'Nueva agencia', 'Abrimos oficina en Valencia para atletas.')`, [unvAgency, u.agent]), /verified_organization_required/);
    await expectError(() => as(u.brand, `insert into news_posts (author_id, kind, title, body) values ($1, 'story', 'Editorial falsa', 'Contenido sin organización de prueba.')`, [u.brand]));
    await as(u.uni, `insert into news_posts (organization_id, author_id, kind, title, body) values ($1, $2, 'announcement', 'Jornada de puertas abiertas', 'Visita virtual del campus el 1 de diciembre.')`, [uniId, u.uni]);
  });
  await check('un fichaje solo se publica con el consentimiento del atleta', async () => {
    const id = (await as(u.uni, `insert into news_posts (organization_id, author_id, kind, title, body, athlete_id) values ($1, $2, 'signing', 'Nuevo fichaje 2027', 'Damos la bienvenida a nuestro nuevo base internacional.', $3) returning id`, [uniId, u.uni, u.adult])).rows[0].id;
    eq((await as(null, `select count(*)::int n from news_posts where id = $1`, [id])).rows[0].n, 0, 'oculto hasta consentir:');
    await as(u.adult, `update news_posts set status = 'published' where id = $1`, [id]);
    eq((await as(null, `select count(*)::int n from news_posts where id = $1`, [id])).rows[0].n, 1);
  });
  await check('nadie puede etiquetar a un menor en una publicación', async () => {
    await expectError(() => as(u.uni, `insert into news_posts (organization_id, author_id, kind, title, body, athlete_id) values ($1, $2, 'signing', 'Fichaje menor', 'Texto de prueba suficientemente largo.', $3)`, [uniId, u.uni, u.minor]), /minors_not_taggable/);
  });

  results.push('\nNotificaciones internas');
  await check('el sistema avisa al atleta, a la familia del menor y a quien contactó', async () => {
    eq((await as(u.adult, `select count(*)::int n from notifications where kind = 'contact.new'`)).rows[0].n >= 1, true, 'atleta:');
    eq((await as(u.parent, `select count(*)::int n from notifications where kind = 'contact.guardian_review'`)).rows[0].n >= 1, true, 'familia:');
    eq((await as(u.coach, `select count(*)::int n from notifications where kind = 'contact.accepted'`)).rows[0].n >= 1, true, 'coach:');
  });
  await check('nadie lee ni crea notificaciones ajenas', async () => {
    eq((await as(u.brand, `select count(*)::int n from notifications where user_id = $1`, [u.adult])).rows[0].n, 0);
    await expectError(() => as(u.brand, `insert into notifications (user_id, kind, title) values ($1, 'x', 'Falsa')`, [u.adult]));
  });
  await check('el usuario marca como leída, pero no puede reescribirla', async () => {
    await as(u.adult, `update notifications set read_at = now() where user_id = $1`, [u.adult]);
    await expectError(() => as(u.adult, `update notifications set title = 'otra' where user_id = $1`, [u.adult]), /notification_immutable/);
  });

  results.push('\nAcademia SAT/TOEFL');
  await check('el atleta guarda su progreso y la familia del menor lo sigue', async () => {
    await as(u.minor, `insert into academy_progress (user_id, exam, topic_id) values ($1, 'sat', 'rw-conventions')`, [u.minor]);
    await as(u.minor, `insert into academy_attempts (user_id, exam, correct, total) values ($1, 'sat', 7, 10)`, [u.minor]);
    eq((await as(u.parent, `select count(*)::int n from academy_attempts where user_id = $1`, [u.minor])).rows[0].n, 1);
  });
  await check('una organización no ve el estudio de un atleta', async () => {
    eq((await as(u.coach, `select count(*)::int n from academy_attempts where user_id = $1`, [u.minor])).rows[0].n, 0);
    eq((await as(u.brand, `select count(*)::int n from academy_progress where user_id = $1`, [u.minor])).rows[0].n, 0);
  });
  await check('no se pueden registrar más aciertos que preguntas', async () => {
    await expectError(() => as(u.adult, `insert into academy_attempts (user_id, exam, correct, total) values ($1, 'toefl', 11, 10)`, [u.adult]));
  });

  results.push('\nBúsquedas guardadas');
  await check('un coach guarda una búsqueda; un atleta no puede', async () => {
    await as(u.coach, `insert into saved_searches (owner_id, label, filters) values ($1, 'Bases 2027', '{"sport":"basketball","grad":"2027"}')`, [u.coach]);
    await expectError(() => as(u.adult, `insert into saved_searches (owner_id, label, filters) values ($1, 'Yo', '{}')`, [u.adult]), /recruiter_role_required/);
  });
  await check('solo se aceptan filtros conocidos y solo las ve su dueño', async () => {
    await expectError(() => as(u.coach, `insert into saved_searches (owner_id, label, filters) values ($1, 'Raro', '{"dob":"2010"}')`, [u.coach]));
    eq((await as(u.coach2, `select count(*)::int n from saved_searches`)).rows[0].n, 0);
  });

  results.push('\nNovedades del atleta');
  await check('las novedades siguen la visibilidad del perfil', async () => {
    await as(u.adult, `insert into athlete_updates (athlete_id, kind, body) values ($1, 'result', '24 puntos y 8 rebotes en la final autonómica')`, [u.adult]);
    eq((await as(u.brand, `select count(*)::int n from athlete_updates where athlete_id = $1`, [u.adult])).rows[0].n, 1, 'marca ve al adulto:');
    eq((await as(null, `select count(*)::int n from athlete_updates where athlete_id = $1`, [u.adult])).rows[0].n, 0, 'anónimo no:');
  });
  await check('la novedad de un menor solo la ven reclutadores verificados', async () => {
    await as(u.minor, `insert into athlete_updates (athlete_id, kind, body) values ($1, 'academic', 'He aprobado el primer trimestre con media de 9')`, [u.minor]);
    eq((await as(u.brand, `select count(*)::int n from athlete_updates where athlete_id = $1`, [u.minor])).rows[0].n, 0, 'marca:');
    eq((await as(u.coach, `select count(*)::int n from athlete_updates where athlete_id = $1`, [u.minor])).rows[0].n, 1, 'coach verificado:');
  });
  await check('un menor no puede publicar datos de contacto', async () => {
    await expectError(() => as(u.minor, `insert into athlete_updates (athlete_id, kind, body) values ($1, 'other', 'Escríbeme a mi instagram @yo')`, [u.minor]), /contact_data_not_allowed/);
  });
  await check('nadie publica en nombre de otro atleta', async () => {
    await as(u.brand, `insert into athlete_updates (athlete_id, kind, body) values ($1, 'other', 'Texto suplantado por la marca')`, [u.brand]).catch(() => {});
    eq((await as(u.admin, `select count(*)::int n from athlete_updates where body like '%suplantado%' and athlete_id <> $1`, [u.brand])).rows[0].n, 0);
  });

  results.push('\nPlanes y servicios (validación comercial)');
  let srId;
  await check('un usuario solicita un plan y no puede autoaprobarse', async () => {
    srId = (await as(u.uni, `insert into service_requests (user_id, plan_code, organization_id, status) values ($1, 'org_recruit', $2, 'won') returning id`, [u.uni, uniId])).rows[0].id;
    eq((await as(u.uni, `select status from service_requests where id = $1`, [srId])).rows[0].status, 'new');
    eq((await as(u.uni, `update service_requests set status = 'won' where id = $1`, [srId])).rowCount, 0);
  });
  await check('no se puede solicitar en nombre de una organización ajena', async () => {
    await expectError(() => as(u.brand, `insert into service_requests (user_id, plan_code, organization_id) values ($1, 'org_recruit', $2)`, [u.brand, uniId]), /not_org_member/);
  });
  await check('el admin gestiona el pipeline; otros no lo ven', async () => {
    await as(u.admin, `update service_requests set status = 'contacted', admin_note = 'Llamada el lunes' where id = $1`, [srId]);
    eq((await as(u.brand, `select count(*)::int n from service_requests where id = $1`, [srId])).rows[0].n, 0);
  });

  results.push('\nPanel de mando');
  await check('solo el admin obtiene métricas y liquidez', async () => {
    const m = (await as(u.admin, `select admin_metrics(30) as m`)).rows[0].m;
    eq(m.north_star >= 2, true, 'north star:');
    eq(m.queues.service_requests_new, 0, 'cola de solicitudes:');
    await as(u.admin, `select * from admin_liquidity()`);
    await expectError(() => as(u.coach, `select admin_metrics(30)`), /admin_only/);
    await expectError(() => as(u.brand, `select * from admin_liquidity()`), /admin_only/);
  });
  await check('la universidad no puede tocar el SAT medio oficial', async () => {
    await expectError(() => as(u.uni, `update institutions set sat_avg = 1500 where id = $1`, [instId]), /official_data_admin_only/);
  });

  results.push('\nBloqueo');
  await check('el atleta bloquea a una organización: deja de verle y no puede volver a pedir contacto', async () => {
    eq(await countVisible(u.coach, u.adult), 1, 'antes:');
    await as(u.adult, `update contact_requests set status = 'blocked' where id = $1`, [reqId]);
    eq(await countVisible(u.coach, u.adult), 0, 'después (coach):');
    eq(await countVisible(u.coach2, u.adult), 0, 'después (otro coach de la misma universidad):');
    eq(await countVisible(u.brand, u.adult), 1, 'otra organización sigue viéndole:');
    await expectError(() => as(u.coach, `insert into contact_requests (organization_id, requested_by, athlete_id, message)
      values ($1, $2, $3, 'Volvemos a intentarlo con otra propuesta')`, [uniId, u.coach, u.adult]), /blocked_by_athlete/);
  });
  await check('quien contactó no sabe si fue un rechazo o un bloqueo', async () => {
    eq((await as(u.coach, `select count(*)::int n from notifications where kind = 'contact.closed'`)).rows[0].n, 1);
  });

  results.push('\nCentro de documentos');
  await check('el atleta y su familia gestionan documentos; nadie más los ve', async () => {
    await as(u.minor, `insert into athlete_documents (athlete_id, kind, title, due_date) values ($1, 'transcript', 'Notas de 4.º ESO', '2027-03-01')`, [u.minor]);
    await as(u.parent, `update athlete_documents set due_date = '2027-02-15' where athlete_id = $1`, [u.minor]).catch(() => {});
    eq((await as(u.parent, `select count(*)::int n from athlete_documents where athlete_id = $1`, [u.minor])).rows[0].n, 1, 'familia:');
    eq((await as(u.coach, `select count(*)::int n from athlete_documents where athlete_id = $1`, [u.minor])).rows[0].n, 0, 'coach verificado:');
    eq((await as(u.admin, `select count(*)::int n from athlete_documents where athlete_id = $1`, [u.minor])).rows[0].n, 0, 'admin:');
  });
  await check('la ruta del archivo debe pertenecer al atleta', async () => {
    await expectError(() => as(u.adult, `insert into athlete_documents (athlete_id, kind, title, storage_path, uploaded_at) values ($1, 'passport', 'Pasaporte', $2, now())`,
      [u.adult, `${u.minor}/pasaporte.pdf`]), /path_belongs_to_athlete/);
  });

  results.push('\nPortal de academias y clubes');
  let clubId; let rosterToken;
  await check('solo un club verificado crea enlaces de roster', async () => {
    clubId = (await as(u.coach2, `insert into organizations (name, type, created_by) values ('CB Valencia Academy', 'academy', $1) returning id`, [u.coach2])).rows[0].id;
    await expectError(() => as(u.coach2, `insert into club_roster_invites (organization_id, created_by, season) values ($1, $2, '2026-27')`, [clubId, u.coach2]));
    await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [clubId]);
    rosterToken = (await as(u.coach2, `insert into club_roster_invites (organization_id, created_by, season) values ($1, $2, '2026-27') returning token`, [clubId, u.coach2])).rows[0].token;
  });
  await check('el atleta se une con consentimiento y el club valida su estadística', async () => {
    await as(u.adult, `select accept_roster_invitation($1, true)`, [rosterToken]);
    const stat = (await as(u.adult, `insert into athlete_statistics (athlete_id, stat_definition_id, season, value)
      values ($1, (select id from sport_stat_definitions where code = 'ppg'), '2026-27', 18.5) returning id`, [u.adult])).rows[0].id;
    await as(u.coach2, `select club_verify_statistic($1, $2)`, [stat, clubId]);
    eq((await as(u.adult, `select source::text s from athlete_statistics where id = $1`, [stat])).rows[0].s, 'club_verified');
    await expectError(() => as(u.adult, `update athlete_statistics set value = 30 where id = $1 returning id`, [stat]).then((r) => { if (!r.rowCount) throw new Error('bloqueado'); }));
  });
  await check('un club no valida a quien no está en su roster', async () => {
    const other = (await as(u.minor, `insert into athlete_statistics (athlete_id, stat_definition_id, season, value)
      values ($1, (select id from sport_stat_definitions where code = 'rpg'), '2026-27', 7) returning id`, [u.minor])).rows[0].id;
    await expectError(() => as(u.coach2, `select club_verify_statistic($1, $2)`, [other, clubId]), /not_in_roster/);
  });
  await check('el resumen respeta si el atleta comparte su progreso', async () => {
    eq((await as(u.coach2, `select count(*)::int n from club_roster_summary($1)`, [clubId])).rows[0].n, 1);
    await as(u.adult, `update club_roster set status = 'left' where athlete_id = $1`, [u.adult]);
    eq((await as(u.coach2, `select count(*)::int n from club_roster_summary($1)`, [clubId])).rows[0].n, 0);
    await expectError(() => as(u.brand, `select * from club_roster_summary($1)`, [clubId]), /org_member_required/);
  });

  results.push('\nEmbudo y conservación');
  await check('los eventos solo admiten la lista cerrada y solo los lee el admin', async () => {
    await as(u.adult, `select log_event('passport_saved', '{}')`);
    await expectError(() => as(u.adult, `select log_event('lo_que_sea', '{}')`));
    eq((await as(u.brand, `select count(*)::int n from product_events`)).rows[0].n, 0);
    eq((await as(u.admin, `select count(*)::int n from admin_event_counts(30)`)).rows[0].n >= 1, true);
  });
  await check('el borrado automático lo ejecuta el admin o el sistema, nunca un usuario', async () => {
    await expectError(() => as(u.brand, `select run_retention()`), /admin_only/);
    await as(u.admin, `select run_retention()`);
  });

  results.push('\nOperación autónoma');
  await check('una universidad con email .edu de su web se verifica sola; con gmail espera revisión', async () => {
    const good = randomUUID(); const bad = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ($1, 'coach@stateu.edu', '{}', now()), ($2, 'coachstate@gmail.com', '{}', now())`, [good, bad]);
    for (const id of [good, bad]) {
      await as(id, `insert into user_roles (user_id, role) values ($1, 'university')`, [id]);
      await as(id, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [id, yearsAgo(35)]);
    }
    const g = (await as(good, `insert into organizations (name, type, created_by, website, verification_status) values ('State U', 'university', $1, 'https://www.stateu.edu', 'submitted') returning id`, [good])).rows[0].id;
    const b = (await as(bad, `insert into organizations (name, type, created_by, website, verification_status) values ('Fake State', 'university', $1, 'https://www.stateu.edu', 'submitted') returning id`, [bad])).rows[0].id;
    eq((await db.query(`select verification_status::text v from organizations where id = $1`, [g])).rows[0].v, 'verified', 'dominio .edu:');
    eq((await db.query(`select verification_status::text v from organizations where id = $1`, [b])).rows[0].v, 'submitted', 'gmail:');
  });
  await check('ORG-REV · verificada solo por dominio: ve adultos, pero no ve menores ni les escribe hasta que la revisa una persona', async () => {
    const owner = randomUUID(); const webde = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ($1, 'director@clubdominio.es', '{}', now()), ($2, 'clubfalso@web.de', '{}', now())`, [owner, webde]);
    for (const id of [owner, webde]) {
      await as(id, `insert into user_roles (user_id, role) values ($1, 'coach')`, [id]);
      await as(id, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [id, yearsAgo(40)]);
    }
    const club = (await as(owner, `insert into organizations (name, type, created_by, website, verification_status) values ('Club Dominio', 'club', $1, 'https://www.clubdominio.es', 'submitted') returning id`, [owner])).rows[0].id;
    const fake = (await as(webde, `insert into organizations (name, type, created_by, website, verification_status) values ('Club Web', 'club', $1, 'https://web.de', 'submitted') returning id`, [webde])).rows[0].id;
    const st = async (id) => (await db.query(`select verification_status::text v, verified_by from organizations where id = $1`, [id])).rows[0];
    eq((await st(club)).v, 'verified', 'dominio propio:');
    eq((await st(club)).verified_by, null, 'sin revisión humana:');
    eq((await st(fake)).v, 'submitted', 'correo gratuito europeo:');
    eq((await as(owner, `select public.is_verified_recruiter() v`)).rows[0].v, true, 'reclutador verificado:');
    eq(await countVisible(owner, u.minor), 0, 'menor:');
    eq(await countVisible(owner, u.adult), 1, 'adulto:');
    // Rechazado, pero con el mismo error que cualquier perfil oculto: el error no revela que el atleta es menor.
    const hiddenErr = await as(owner, `insert into contact_requests (organization_id, requested_by, athlete_id, message)
      values ($1, $2, $3, 'Hola, nos interesa tu perfil para la temporada.')`, [club, owner, u.minor]).then(() => '', (e) => e.message);
    if (!hiddenErr) throw new Error('una organización sin revisar no debe poder escribir a un menor');
    if (hiddenErr.includes('reviewed_organization_required')) throw new Error('el error no debe revelar que es menor: ' + hiddenErr);
    // Nadie se marca revisado a sí mismo: el guardián devuelve verified_by a su valor y la función es solo de admin.
    await as(owner, `update organizations set verified_by = $2 where id = $1`, [club, owner]).catch(() => {});
    eq((await st(club)).verified_by, null, 'no se autorrevisa:');
    await expectError(() => as(owner, `select admin_confirm_org_review($1)`, [club]), /admin_only/);
    await as(u.admin, `select admin_confirm_org_review($1)`, [club]);
    eq((await st(club)).verified_by, u.admin, 'revisada por el admin:');
    eq(await countVisible(owner, u.minor), 1, 'menor tras la revisión:');
    const req = (await as(owner, `insert into contact_requests (organization_id, requested_by, athlete_id, message)
      values ($1, $2, $3, 'Hola, nos interesa tu perfil para la temporada.') returning status`, [club, owner, u.minor])).rows[0].status;
    eq(req, 'pending_guardian', 'el contacto pasa por la familia:');
    await expectError(() => as(u.admin, `select admin_confirm_org_review($1)`, [club]), /not_pending_review/);
    // Una agencia verificada solo por dominio y sin representación aprobada por la familia tampoco llega al menor,
    // y el rechazo no revela que lo es.
    const agOwner = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ($1, 'agente@agenciadominio.es', '{}', now())`, [agOwner]);
    await as(agOwner, `insert into user_roles (user_id, role) values ($1, 'agent')`, [agOwner]);
    await as(agOwner, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [agOwner, yearsAgo(40)]);
    const ag = (await as(agOwner, `insert into organizations (name, type, created_by, website, verification_status) values ('Agencia Dominio', 'agency', $1, 'https://agenciadominio.es', 'submitted') returning id`, [agOwner])).rows[0].id;
    eq((await st(ag)).v, 'verified', 'agencia por dominio:');
    const agErr = await as(agOwner, `insert into contact_requests (organization_id, requested_by, athlete_id, message) values ($1, $2, $3, 'Hola, nos interesa tu perfil para la temporada.')`, [ag, agOwner, u.minor]).then(() => '', (e) => e.message);
    if (!agErr) throw new Error('una agencia sin representación no debe poder escribir a un menor');
    if (agErr.includes('reviewed_organization_required')) throw new Error('el error no debe revelar que es menor: ' + agErr);
  });
  await check('ORG-REV-2 · estar en una organización revisada no permite actuar con menores en nombre de otra solo verificada por dominio', async () => {
    const dual = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ($1, 'scout@dualclub.es', '{}', now())`, [dual]);
    await as(dual, `insert into user_roles (user_id, role) values ($1, 'coach')`, [dual]);
    await as(dual, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [dual, yearsAgo(33)]);
    const B = (await as(dual, `insert into organizations (name, type, created_by, website, verification_status) values ('Dual Club', 'club', $1, 'https://dualclub.es', 'submitted') returning id`, [dual])).rows[0].id;
    eq((await db.query(`select verification_status::text v, verified_by from organizations where id = $1`, [B])).rows[0].verified_by, null, 'B solo por dominio:');
    // Además es analista de una universidad revisada por el admin: como persona, ve al menor.
    await db.query(`insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'analyst')`, [uniId, dual]);
    eq((await as(dual, `select public.is_reviewed_recruiter() v`)).rows[0].v, true, 'revisado vía la universidad:');
    eq(await countVisible(dual, u.minor), 1, 've al menor como persona:');
    // Pero en nombre de B, no.
    eq((await as(dual, `select public.can_discover_athlete($1, $2) v`, [B, u.minor])).rows[0].v, false, 'descubrir como B:');
    const list = (await as(dual, `insert into org_shortlists (organization_id, name, visibility, owner_id) values ($1, 'Lista B', 'team', $2) returning id`, [B, dual])).rows[0].id;
    await expectError(() => as(dual, `insert into org_shortlist_members (shortlist_id, organization_id, athlete_id) values ($1, $2, $3)`, [list, B, u.minor]), /reviewed_organization_required/);
    await expectError(() => as(dual, `insert into info_requests (organization_id, athlete_id, requested_by, kind, message)
      values ($1, $2, $3, 'transcript', 'Queremos tu expediente académico, por favor.')`, [B, u.minor, dual]), /reviewed_organization_required/);
    await expectError(() => as(dual, `insert into contact_requests (organization_id, requested_by, athlete_id, message)
      values ($1, $2, $3, 'Hola, nos interesa tu perfil para la temporada.')`, [B, dual, u.minor]), /reviewed_organization_required/);
    // Abrir un proceso (org_candidates) en nombre de B: lo frena la política de inserción.
    await expectError(() => as(dual, `insert into org_candidates (organization_id, athlete_id, source) values ($1, $2, 'discovery')`, [B, u.minor]), /row-level security|reviewed_organization_required/);
    // Registrar una oferta en nombre de B sobre un proceso que ya existiera (creado aquí sin RLS para la prueba).
    const candB = (await db.query(`insert into org_candidates (organization_id, athlete_id, source) values ($1, $2, 'discovery') returning id`, [B, u.minor])).rows[0].id;
    await expectError(() => as(dual, `select org_record_offer($1, 40000, 10000, 'unknown', true, null, 'unknown')`, [candB]), /reviewed_organization_required|not_allowed/);
    eq((await db.query(`select count(*)::int n from athlete_offers where athlete_id = $1 and university_name = 'Dual Club'`, [u.minor])).rows[0].n, 0, 'sin oferta de B:');
    // La función auxiliar de la política no informa a quien no es de esa organización.
    eq((await as(u.adult, `select public.org_may_handle_athlete($1, $2) v`, [B, u.minor])).rows[0].v, true, 'ajeno: no revela nada:');
    eq((await as(dual, `select public.org_may_handle_athlete($1, $2) v`, [B, u.minor])).rows[0].v, false, 'miembro de B:');
    // Lista de permitidos: revisada (no marca) o agencia con representación vigente. Marca, nunca.
    const mayAct = async (org) => (await db.query(`select public.org_may_act_on_minor($1, $2) v`, [org, u.minor])).rows[0].v;
    eq(await mayAct(uniId), true, 'universidad revisada:');
    eq(await mayAct(B), false, 'club solo por dominio:');
    // Creadas sin RLS para la prueba (un entrenador no crea agencias ni marcas). La agencia queda sin revisión humana.
    const ag = (await db.query(`insert into organizations (name, type, created_by, website, verification_status) values ('Dual Agencia', 'agency', $1, 'https://dualagencia.es', 'submitted') returning id`, [dual])).rows[0].id;
    eq((await db.query(`select verified_by from organizations where id = $1`, [ag])).rows[0].verified_by, null, 'agencia sin revisión humana:');
    eq(await mayAct(ag), false, 'agencia por dominio sin representación:');
    const brand = (await db.query(`insert into organizations (name, type, created_by, website, verification_status) values ('Dual Marca', 'brand', $1, 'https://dualmarca.es', 'submitted') returning id`, [dual])).rows[0].id;
    await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [brand]);
    eq((await db.query(`select verified_by is not null v from organizations where id = $1`, [brand])).rows[0].v, true, 'marca revisada por el admin:');
    eq(await mayAct(brand), false, 'una marca nunca trata con menores:');
    // En nombre de la universidad revisada, sí: ve, descubre y guarda.
    eq((await as(dual, `select public.org_may_handle_athlete($1, $2) v`, [uniId, u.minor])).rows[0].v, true, 'miembro de la universidad revisada:');
    const listU = (await as(dual, `insert into org_shortlists (organization_id, name, visibility, owner_id) values ($1, 'Lista U', 'private', $2) returning id`, [uniId, dual])).rows[0].id;
    await as(dual, `insert into org_shortlist_members (shortlist_id, organization_id, athlete_id) values ($1, $2, $3)`, [listU, uniId, u.minor]);
    // Traspasar a B la lista de la universidad metería al menor en B sin pasar por ninguna comprobación.
    await expectError(() => as(dual, `update org_shortlists set organization_id = $1 where id = $2`, [B, listU]), /identity_fields_immutable/);
    eq((await db.query(`select organization_id o from org_shortlists where id = $1`, [listU])).rows[0].o, uniId, 'la lista sigue en la universidad:');
    await as(dual, `update org_shortlists set name = 'Lista U2' where id = $1`, [listU]); // el resto de la lista se edita igual
    // Una lista antigua de B que ya tuviera al menor (insertado aquí sin disparadores) no se convierte en proceso.
    await db.query(`delete from org_candidates where id = $1`, [candB]);
    await db.query(`set session_replication_role = replica`);
    try { await db.query(`insert into org_shortlist_members (shortlist_id, organization_id, athlete_id) values ($1, $2, $3)`, [list, B, u.minor]); }
    finally { await db.query(`set session_replication_role = default`); }
    await expectError(() => as(dual, `select shortlist_promote($1, $2)`, [list, u.minor]), /reviewed_organization_required/);
    eq((await db.query(`select count(*)::int n from org_candidates where organization_id = $1`, [B])).rows[0].n, 0, 'B sin procesos de menores:');
    // Control con un adulto: B sí guarda, abre el proceso desde la lista e invita. Lo que se frena es solo el menor.
    const grown = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'control-adulto@test.dev', '{}')`, [grown]);
    await as(grown, `insert into user_roles (user_id, role) values ($1, 'athlete')`, [grown]);
    await as(grown, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [grown, yearsAgo(21)]);
    await as(grown, `insert into athlete_profiles (user_id, sport_id, graduation_year, profile_visibility) values ($1, 'basketball', 2027, 'members')`, [grown]);
    await as(dual, `insert into org_shortlist_members (shortlist_id, organization_id, athlete_id) values ($1, $2, $3)`, [list, B, grown]);
    eq(typeof (await as(dual, `select shortlist_promote($1, $2) id`, [list, grown])).rows[0].id, 'string', 'adulto en proceso de B:');
    const opp = (await as(dual, `insert into opportunities (organization_id, created_by, type, title, description, sport_id, start_at, timezone, city, country, age_category_code, deadline)
      values ($1, $2, 'tryout', 'Trial Dual', 'Prueba para bases U18 durante dos días en Valencia.', 'basketball', now() + interval '30 days', 'Europe/Madrid', 'Valencia', 'ES', 'U18', current_date + 20) returning id`, [B, dual])).rows[0].id;
    await as(dual, `insert into trial_details (opportunity_id, registration_mode, price_status) values ($1, 'application_required', 'free')`, [opp]);
    await as(dual, `insert into opportunity_requirements (opportunity_id, kind, strength, params, label) values ($1, 'age', 'required', '{"min": 15, "max": 18}', 'Edad')`, [opp]);
    await as(u.admin, `update opportunities set status = 'published' where id = $1`, [opp]);
    await expectError(() => as(dual, `select trial_org_invite($1, $2)`, [opp, u.minor]), /reviewed_organization_required/);
    eq(typeof (await as(dual, `select trial_org_invite($1, $2) id`, [opp, grown])).rows[0].id, 'string', 'B invita a un adulto:');
    // El menor sí puede presentarse por su cuenta a B; B recibe la candidatura, pero no puede registrarle una oferta.
    await as(u.minor, `insert into applications (opportunity_id, athlete_id) values ($1, $2)`, [opp, u.minor]);
    const own = (await db.query(`select id, source from org_candidates where organization_id = $1 and athlete_id = $2`, [B, u.minor])).rows;
    eq(own.length === 1 && own[0].source, 'application', 'candidatura propia del menor:');
    await expectError(() => as(dual, `select org_record_offer($1, 40000, 10000, 'unknown', true, null, 'unknown')`, [own[0].id]), /reviewed_organization_required/);
    // Quien no ve al atleta recibe el mismo rechazo para un menor, un adulto oculto o un identificador inventado.
    const solo = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ($1, 'solo@dualclub.es', '{}', now())`, [solo]);
    await as(solo, `insert into user_roles (user_id, role) values ($1, 'coach')`, [solo]);
    await db.query(`insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'admin')`, [B, solo]);
    const orphan = randomUUID(); // menor sin familia vinculada: antes daba 'guardian_required'
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'huerfano@test.dev', '{}')`, [orphan]);
    await as(orphan, `insert into user_roles (user_id, role) values ($1, 'athlete')`, [orphan]);
    await as(orphan, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [orphan, yearsAgo(15)]);
    const errOf = (sql, params) => as(solo, sql, params).then(() => 'permitido', (e) => e.message);
    for (const [label, sql] of [
      ['contacto', `insert into contact_requests (organization_id, requested_by, athlete_id, message) values ($1, $2, $3, 'Hola, nos interesa tu perfil para la temporada.')`],
      ['información', `insert into info_requests (organization_id, requested_by, athlete_id, kind, message) values ($1, $2, $3, 'transcript', 'Queremos tu expediente académico, por favor.')`],
      ['noticia', `insert into news_posts (organization_id, author_id, kind, title, body, athlete_id) values ($1, $2, 'signing', 'Fichaje de prueba', 'Texto de prueba suficientemente largo.', $3)`],
    ]) {
      const seen = new Set();
      for (const who of [orphan, u.privateAth, randomUUID()]) seen.add(await errOf(sql, [B, solo, who]));
      eq(seen.size, 1, `${label}: un solo error para quien no ve al atleta (${[...seen].join(' | ')}):`);
      if (/permitido|guardian|minor|ncaa/.test([...seen][0])) throw new Error(`${label}: ${[...seen][0]}`);
    }
    // Un ajeno a la universidad que escribe en su nombre: mismo rechazo aunque el atleta la haya bloqueado o la ventana NCAA esté cerrada.
    const asU = `insert into contact_requests (organization_id, requested_by, athlete_id, message) values ($1, $2, $3, 'Hola, nos interesa tu perfil para la temporada.')`;
    const blockedRow = (await db.query(`select id, status from contact_requests where organization_id = $1 and athlete_id = $2 limit 1`, [uniId, u.minor])).rows[0];
    await db.query(`set session_replication_role = replica`);
    let tmpReq = null;
    try {
      if (blockedRow) await db.query(`update contact_requests set status = 'blocked' where id = $1`, [blockedRow.id]);
      else tmpReq = (await db.query(`insert into contact_requests (organization_id, requested_by, athlete_id, message, status) values ($1, $2, $3, 'Mensaje de prueba para el bloqueo.', 'blocked') returning id`, [uniId, u.uni, u.minor])).rows[0].id;
    } finally { await db.query(`set session_replication_role = default`); }
    const outs = new Set();
    for (const who of [u.minor, orphan, u.privateAth, randomUUID()]) outs.add(await errOf(asU, [uniId, solo, who]));
    await db.query(`set session_replication_role = replica`);
    try {
      if (blockedRow) await db.query(`update contact_requests set status = $2 where id = $1`, [blockedRow.id, blockedRow.status]);
      else await db.query(`delete from contact_requests where id = $1`, [tmpReq]);
    } finally { await db.query(`set session_replication_role = default`); }
    eq(outs.size, 1, `ajeno a la organización: un solo error (${[...outs].join(' | ')}):`);
    if (/permitido|blocked|guardian|minor|ncaa/.test([...outs][0])) throw new Error('ajeno: ' + [...outs][0]);
    // La visita de quien ve al menor por su universidad no se apunta a su club sin revisar.
    await db.query(`update organization_members set created_at = now() - interval '5 years' where organization_id = $1 and user_id = $2`, [B, dual]);
    await as(dual, `select record_passport_view($1)`, [u.minor]);
    eq((await db.query(`select viewer_org_id o from passport_views where athlete_id = $1 and viewer_id = $2`, [u.minor, dual])).rows[0].o, uniId, 'visita apuntada a la universidad:');
    await db.query(`insert into passport_views (athlete_id, viewer_id, viewer_org_id, viewer_kind) values ($1, $2, $3, 'club')`, [u.minor, solo, B]);
    const names = (await as(u.minor, `select organizations o from passport_view_stats($1)`, [u.minor])).rows[0].o;
    if (names.includes('Dual Club')) throw new Error('las estadísticas del menor nombran a un club sin revisar');
    await db.query(`delete from passport_views where viewer_id = any($1)`, [[dual, solo]]);
    // Limpieza: otras pruebas toman filas al azar o cuentan organizaciones y miembros; no deben encontrar estas.
    await db.query(`delete from org_shortlist_members where shortlist_id = any($1)`, [[list, listU]]);
    await db.query(`delete from org_shortlists where id = any($1)`, [[list, listU]]);
    await db.query(`delete from organizations where id = any($1)`, [[B, ag, brand]]);
    await db.query(`delete from auth.users where id = any($1)`, [[grown, solo, orphan]]);
  });
  await check('una oportunidad limpia de una organización verificada se publica sola; con alarmas espera', async () => {
    const clean = (await as(u.uni, `insert into opportunities (organization_id, created_by, type, title, description, sport_id, status)
      values ($1, $2, 'athletic_scholarship', 'Beca baloncesto 2028', 'Beca parcial para base internacional con buen expediente.', 'basketball', 'pending_review') returning status`, [uniId, u.uni])).rows[0].status;
    eq(clean, 'published', 'limpia:');
    const risky = (await as(u.uni, `insert into opportunities (organization_id, created_by, type, title, description, sport_id, status)
      values ($1, $2, 'athletic_scholarship', 'Beca garantizada', 'Plaza garantizada con depósito previo por transferencia.', 'basketball', 'pending_review') returning status`, [uniId, u.uni])).rows[0].status;
    eq(risky, 'pending_review', 'con alarmas:');
  });
  await check('una denuncia de seguridad infantil oculta la novedad al momento', async () => {
    const upd = (await as(u.admin, `select id from athlete_updates where athlete_id = $1 limit 1`, [u.adult])).rows[0].id;
    await as(u.brand, `insert into content_reports (entity_type, entity_id, reason) values ('athlete_update', $1, 'child_safety')`, [upd]);
    eq((await as(u.brand, `select count(*)::int n from athlete_updates where id = $1`, [upd])).rows[0].n, 0);
  });
  await check('un atleta borra su cuenta él mismo, con consentimientos y candidaturas incluidos', async () => {
    const leaver = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'leaver@test.dev', $2)`, [leaver, { display_name: 'leaver', date_of_birth: yearsAgo(20) }]);
    await as(leaver, `insert into user_roles (user_id, role) values ($1, 'athlete')`, [leaver]);
    await as(leaver, `insert into athlete_profiles (user_id, sport_id, graduation_year) values ($1, 'basketball', 2027)`, [leaver]);
    await as(leaver, `insert into consents (user_id, purpose, document_version, granted) values ($1, 'terms', '2026-11', true)`, [leaver]);
    await expectError(() => as(leaver, `select delete_my_account('no')`), /confirmation_required/);
    await as(leaver, `select delete_my_account('ELIMINAR')`);
    eq((await db.query(`select count(*)::int n from auth.users where id = $1`, [leaver])).rows[0].n, 0);
    await as(u.adult, `insert into consents (user_id, purpose, document_version, granted) values ($1, 'terms', '2026-11', true)`, [u.adult]);
    await expectError(() => db.query(`update consents set granted = false where user_id = $1`, [u.adult]), /immutable_record/);
  });
  await check('los planes se conceden por jerarquía: Signature incluye Elite y Core', async () => {
    await db.query(`insert into entitlements (user_id, plan_code, source, reference) values ($1, 'family_signature', 'stripe', 'cs_test_sig')`, [u.adult]);
    const r = (await as(u.adult, `select has_plan($1, 'family_core') c, has_plan($1, 'family_elite') e, has_plan($1, 'family_signature') s`, [u.adult])).rows[0];
    eq(`${r.c}${r.e}${r.s}`, 'truetruetrue');
    await expectError(() => as(u.adult, `insert into entitlements (user_id, plan_code, source, reference) values ($1, 'family_elite', 'stripe', 'x')`, [u.adult]), /row-level security/);
  });
  await check('ofertas externas: solo atleta y familia con permiso, nunca organizaciones', async () => {
    await as(u.adult, `insert into athlete_offers (athlete_id, university_name, annual_cost_usd, aid_amount_usd) values ($1, 'State University', 60000, 20000)`, [u.adult]);
    eq((await as(u.adult, `select count(*)::int n from athlete_offers where athlete_id = $1`, [u.adult])).rows[0].n, 1);
    eq((await as(u.uni, `select count(*)::int n from athlete_offers where athlete_id = $1`, [u.adult])).rows[0].n, 0);
    await expectError(() => as(u.uni, `insert into athlete_offers (athlete_id, university_name) values ($1, 'Fake')`, [u.adult]), /row-level security/);
    await expectError(() => as(u.adult, `insert into athlete_offers (athlete_id, university_name, annual_cost_usd, aid_amount_usd) values ($1, 'X Uni', 1000, 5000)`, [u.adult]), /offer_aid_not_above_cost/);
  });

  // ---------------------------------------------------------------------------
  results.push('\nOleada 1: enlace privado de reclutamiento');
  const teen = randomUUID(); const teenParent = randomUUID();
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'teen2@test.dev', $2), ($3, 'teenparent@test.dev', $4)`,
    [teen, { display_name: 'Lucía Ferrer Pons' }, teenParent, { display_name: 'Marta Pons' }]);
  await as(teen, `insert into user_roles (user_id, role) values ($1, 'athlete')`, [teen]);
  await as(teen, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [teen, yearsAgo(16)]);
  await as(teenParent, `insert into user_roles (user_id, role) values ($1, 'parent')`, [teenParent]);
  await as(teenParent, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [teenParent, yearsAgo(45)]);
  await as(teen, `insert into athlete_profiles (user_id, sport_id, graduation_year, current_team, city, highlight_video_url, profile_visibility)
    values ($1, 'basketball', 2028, 'Valencia Basket U16', 'Valencia', 'https://video.example/teen', 'members')`, [teen]);
  await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given)
    values ($1, $2, $1, 'approved', now(), 'parent', true)`, [teenParent, teen]);
  await db.query(`update athlete_profiles set city = 'Madrid', current_team = 'CB Estudiantes', highlight_video_url = 'https://video.example/adult' where user_id = $1`, [u.adult]);

  let adultToken; let adultLinkId; let teenToken;
  await check('un atleta adulto crea su enlace y el token lo genera la base de datos', async () => {
    const r = (await as(u.adult, `insert into recruiting_links (athlete_id, label, token) values ($1, 'Coach Smith', 'elegido-por-mi') returning id, token, expires_at > now() + interval '29 days' as d30`, [u.adult])).rows[0];
    adultLinkId = r.id; adultToken = r.token;
    if (!/^[a-f0-9]{64}$/.test(adultToken)) throw new Error(`token no aleatorio: ${adultToken}`);
    eq(r.d30, true, 'caduca a los 30 días por defecto:');
  });
  await check('la caducidad nunca supera 90 días', async () => {
    const r = (await as(u.adult, `insert into recruiting_links (athlete_id, label, expires_at) values ($1, 'Largo', now() + interval '400 days') returning expires_at <= now() + interval '90 days 1 minute' as capped`, [u.adult])).rows[0];
    eq(r.capped, true);
  });
  await check('un menor no puede crear su propio enlace', async () => {
    await expectError(() => as(teen, `insert into recruiting_links (athlete_id, label) values ($1, 'x')`, [teen]), /guardian_required|row-level security/);
  });
  await check('su madre o padre (vínculo aprobado) sí puede crearlo', async () => {
    teenToken = (await as(teenParent, `insert into recruiting_links (athlete_id, label) values ($1, 'Coach Brown') returning token`, [teen])).rows[0].token;
  });
  await check('nadie más puede crear enlaces de un atleta', async () => {
    await expectError(() => as(u.coach, `insert into recruiting_links (athlete_id, label) values ($1, 'x')`, [u.adult]), /row-level security/);
    await expectError(() => as(u.agent, `insert into recruiting_links (athlete_id, label) values ($1, 'x')`, [u.adult]), /row-level security/);
  });
  await check('los enlaces (y sus tokens) solo los ven el atleta y su familia', async () => {
    eq((await as(u.coach, `select count(*)::int n from recruiting_links`)).rows[0].n, 0);
    eq((await as(null, `select count(*)::int n from recruiting_links`).catch(() => ({ rows: [{ n: 0 }] }))).rows[0].n, 0);
    eq((await as(teenParent, `select count(*)::int n from recruiting_links where athlete_id = $1`, [teen])).rows[0].n, 1);
    eq((await as(teen, `select count(*)::int n from recruiting_links where athlete_id = $1`, [teen])).rows[0].n, 1);
  });
  await check('sin iniciar sesión, un enlace válido muestra la ficha y registra la visita', async () => {
    const r = (await as(null, `select * from get_recruiting_card($1)`, [adultToken])).rows;
    eq(r.length, 1);
    eq(r[0].display_name, 'adult');
    eq(r[0].current_team, 'CB Estudiantes');
    eq(r[0].video_url, 'https://video.example/adult');
    eq((await as(u.adult, `select count(*)::int n from recruiting_link_views where link_id = $1`, [adultLinkId])).rows[0].n, 1);
  });
  await check('la ficha de un menor oculta apellidos, equipo y ciudad', async () => {
    const r = (await as(null, `select * from get_recruiting_card($1)`, [teenToken])).rows[0];
    eq(r.display_name, 'Lucía F.');
    eq(r.current_team, null);
    eq(r.city, null);
    eq(r.is_minor, true);
  });
  await check('la ficha nunca incluye el presupuesto familiar', async () => {
    const cols = (await as(null, `select * from get_recruiting_card($1)`, [adultToken])).fields.map((f) => f.name);
    if (cols.some((c) => /budget|financ/.test(c))) throw new Error(`columna sensible: ${cols}`);
  });
  await check('un token inventado no devuelve nada', async () => {
    eq((await as(null, `select * from get_recruiting_card($1)`, ['f'.repeat(64)])).rows.length, 0);
  });
  await check('un enlace caducado no devuelve nada', async () => {
    const tk = (await as(u.adult, `insert into recruiting_links (athlete_id, label) values ($1, 'old') returning token`, [u.adult])).rows[0].token;
    // Simula el paso del tiempo (el trigger impide cambiar la caducidad a cualquiera).
    await db.query(`set session_replication_role = replica`);
    await db.query(`update recruiting_links set expires_at = now() - interval '1 day' where token = $1`, [tk]);
    await db.query(`set session_replication_role = origin`);
    eq((await as(null, `select * from get_recruiting_card($1)`, [tk])).rows.length, 0);
  });
  await check('al revocarlo deja de funcionar y no se puede reactivar', async () => {
    await as(u.adult, `update recruiting_links set revoked_at = now() where id = $1`, [adultLinkId]);
    eq((await as(null, `select * from get_recruiting_card($1)`, [adultToken])).rows.length, 0);
    await expectError(() => as(u.adult, `update recruiting_links set revoked_at = null where id = $1`, [adultLinkId]), /link_immutable/);
  });
  await check('un enlace no cambia de atleta ni de token', async () => {
    const id = (await as(u.adult, `insert into recruiting_links (athlete_id, label) values ($1, 'z') returning id`, [u.adult])).rows[0].id;
    await expectError(() => as(u.adult, `update recruiting_links set token = 'x' where id = $1`, [id]), /link_immutable/);
  });
  await check('las visitas solo las ve el atleta o su familia', async () => {
    eq((await as(u.coach, `select count(*)::int n from recruiting_link_views`)).rows[0].n, 0);
    await expectError(() => as(u.coach, `insert into recruiting_link_views (link_id) values ($1)`, [adultLinkId]), /row-level security|permission denied/);
  });

  results.push('\nFase 1: bloquear a una persona');
  // Punto de partida limpio: la conversación coach-atleta de pruebas anteriores quedó bloqueada a nivel de organización.
  await db.query(`set session_replication_role = replica`);
  await db.query(`update contact_requests set status = 'accepted' where id = $1`, [reqId]);
  await db.query(`set session_replication_role = origin`);
  await check('antes de bloquear, el coach ve al atleta y puede escribirle', async () => {
    eq((await as(u.coach, `select public.can_view_athlete($1) v`, [u.adult])).rows[0].v, true);
    await as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Antes del bloqueo')`, [reqId, u.coach]);
  });
  await check('nadie puede bloquear en nombre de otro ni bloquearse a sí mismo', async () => {
    await expectError(() => as(u.agent, `insert into user_blocks (blocker_id, blocked_id) values ($1, $2)`, [u.adult, u.coach]), /row-level security/);
    await expectError(() => as(u.adult, `insert into user_blocks (blocker_id, blocked_id) values ($1, $1)`, [u.adult]), /check constraint|violates/);
  });
  await check('el atleta bloquea al coach: deja de ver su perfil', async () => {
    await as(u.adult, `insert into user_blocks (blocker_id, blocked_id, reason) values ($1, $2, 'Insistente')`, [u.adult, u.coach]);
    eq((await as(u.coach, `select public.can_view_athlete($1) v`, [u.adult])).rows[0].v, false);
  });
  await check('con el bloqueo nadie de los dos puede escribir en la conversación', async () => {
    await expectError(() => as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'hola')`, [reqId, u.coach]), /row-level security/);
    await expectError(() => as(u.adult, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'hola')`, [reqId, u.adult]), /row-level security/);
  });
  await check('el bloqueado no sabe quién le ha bloqueado (no ve la fila)', async () => {
    eq((await as(u.coach, `select count(*)::int n from user_blocks`)).rows[0].n, 0);
    eq((await as(u.adult, `select count(*)::int n from user_blocks`)).rows[0].n, 1);
  });
  await check('la madre o el padre de un menor bloquea en su nombre', async () => {
    await as(teenParent, `insert into user_blocks (blocker_id, blocked_id) values ($1, $2)`, [teenParent, u.agent]);
    eq((await as(u.agent, `select public.is_blocked_by_user($1) v`, [teen])).rows[0].v, true);
    eq((await as(u.agent, `select public.can_view_athlete($1) v`, [teen])).rows[0].v, false);
  });
  await check('al desbloquear todo vuelve a funcionar', async () => {
    await as(u.adult, `delete from user_blocks where blocker_id = $1 and blocked_id = $2`, [u.adult, u.coach]);
    eq((await as(u.coach, `select public.can_view_athlete($1) v`, [u.adult])).rows[0].v, true);
    await as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Después del desbloqueo')`, [reqId, u.coach]);
  });
  await check('los bloqueos no se pueden editar (solo crear y borrar)', async () => {
    await as(u.adult, `insert into user_blocks (blocker_id, blocked_id) values ($1, $2)`, [u.adult, u.brand]);
    const r = await as(u.adult, `update user_blocks set blocked_id = $2 where blocker_id = $1 returning 1`, [u.adult, u.coach]).catch((e) => e);
    if (!(r instanceof Error) && r.rows.length) throw new Error('se pudo editar un bloqueo');
  });

  results.push('\nFase 1: derechos de imagen');
  await check('el atleta registra que tiene derecho a publicar su vídeo', async () => {
    await as(u.adult, `insert into consents (user_id, purpose, document_version, granted) values ($1, 'media_rights', 'media-2026-11', true)`, [u.adult]);
    eq((await as(u.adult, `select count(*)::int n from consents where purpose = 'media_rights'`)).rows[0].n, 1);
  });
  await check('nadie registra ese consentimiento en nombre de otro', async () => {
    await expectError(() => as(u.coach, `insert into consents (user_id, purpose, document_version, granted) values ($1, 'media_rights', 'x', true)`, [u.adult]), /row-level security/);
  });

  results.push('\nCumplimiento NCAA: ventana de contacto');
  const farYear = new Date().getFullYear() + 4; // aún en 1.º-2.º de bachillerato: ventana D-I cerrada
  await check('fecha de apertura: 15 de junio tras el 2.º curso (general), 1 de agosto en béisbol, sin límite en D-III', async () => {
    eq((await db.query(`select public.ncaa_contact_opens_on(2030, 'ncaa_d1', 'basketball')::text d`)).rows[0].d, '2028-06-15');
    eq((await db.query(`select public.ncaa_contact_opens_on(2030, 'ncaa_d1', 'baseball')::text d`)).rows[0].d, '2028-08-01');
    eq((await db.query(`select public.ncaa_contact_opens_on(2030, 'ncaa_d1', 'softball')::text d`)).rows[0].d, '2028-09-02', 'sóftbol D-I:');
    eq((await db.query(`select public.ncaa_contact_opens_on(2030, 'ncaa_d2', 'softball')::text d`)).rows[0].d, '2028-06-15', 'sóftbol D-II:');
    eq((await db.query(`select public.ncaa_contact_opens_on(2030, 'ncaa_d3', 'basketball') d`)).rows[0].d, null);
    eq((await db.query(`select public.ncaa_contact_opens_on(null, 'ncaa_d1', 'basketball') d`)).rows[0].d, null);
  });
  await check('una universidad D-I no puede iniciar contacto antes de la ventana NCAA', async () => {
    await db.query(`update athlete_profiles set graduation_year = $2 where user_id = $1`, [teen, farYear]);
    await db.query(`delete from contact_requests where athlete_id = $1`, [teen]);
    await expectError(() => as(u.coach, `insert into contact_requests (organization_id, requested_by, athlete_id, message)
      values ($1, $2, $3, 'Hola, nos interesa tu perfil para dentro de unos años.')`, [uniId, u.coach, teen]), /ncaa_contact_window_closed/);
  });
  await check('con la ventana abierta la misma universidad sí puede', async () => {
    await db.query(`update athlete_profiles set graduation_year = 2027 where user_id = $1`, [teen]);
    await as(u.coach, `insert into contact_requests (organization_id, requested_by, athlete_id, message)
      values ($1, $2, $3, 'Hola, nos interesa tu perfil para la temporada que viene.')`, [uniId, u.coach, teen]);
  });
  await check('QA coach #1 · una solicitud de información también respeta la ventana NCAA', async () => {
    await db.query(`update athlete_profiles set graduation_year = $2 where user_id = $1`, [teen, farYear]);
    const before = (await db.query(`select count(*)::int n from notifications where user_id = $1`, [teen])).rows[0].n;
    await expectError(() => as(u.coach, `insert into info_requests (organization_id, athlete_id, requested_by, kind, message)
      values ($1, $2, $3, 'transcript', 'Queremos tu expediente aunque aún seas sophomore.')`, [uniId, teen, u.coach]), /ncaa_contact_window_closed/);
    eq((await db.query(`select count(*)::int n from notifications where user_id = $1`, [teen])).rows[0].n, before, 'sin notificación al atleta');
    await db.query(`update athlete_profiles set graduation_year = 2027 where user_id = $1`, [teen]);
  });
  await check('QA coach #3 · universidad sin división: se aplica la regla D-I (conservadora); D-III declarada no se bloquea', async () => {
    await db.query(`update athlete_profiles set graduation_year = $2 where user_id = $1`, [teen, farYear]);
    await db.query(`delete from contact_requests where athlete_id = $1`, [teen]);
    await db.query(`update organizations set division = null where id = $1`, [uniId]);
    try {
      await expectError(() => as(u.coach, `insert into contact_requests (organization_id, requested_by, athlete_id, message)
        values ($1, $2, $3, 'Hola, nos interesa tu perfil para dentro de unos años.')`, [uniId, u.coach, teen]), /ncaa_contact_window_closed/);
      await expectError(() => as(u.coach, `insert into info_requests (organization_id, athlete_id, requested_by, kind, message)
        values ($1, $2, $3, 'transcript', 'Queremos tu expediente académico.')`, [uniId, teen, u.coach]), /ncaa_contact_window_closed/);
      await db.query(`update organizations set division = 'ncaa_d3' where id = $1`, [uniId]);
      await as(u.coach, `insert into contact_requests (organization_id, requested_by, athlete_id, message)
        values ($1, $2, $3, 'Hola, en D-III no hay ventana de contacto electrónico.')`, [uniId, u.coach, teen]);
    } finally {
      await db.query(`update organizations set division = 'ncaa_d1' where id = $1`, [uniId]);
      await db.query(`delete from contact_requests where athlete_id = $1`, [teen]);
      await db.query(`update athlete_profiles set graduation_year = 2027 where user_id = $1`, [teen]);
    }
  });
  await check('la comprobación NCAA interna no se puede consultar desde la API (revela el año de graduación)', async () => {
    for (const role of ['anon', 'authenticated']) {
      eq((await db.query(`select has_function_privilege($1, 'public.ncaa_contact_closed(uuid, uuid)', 'execute') p`, [role])).rows[0].p, false, role);
    }
  });

  results.push('\nEndurecimiento: funciones internas sin acceso anónimo');
  for (const fn of ['has_role(\'admin\')', 'is_verified_recruiter()', `is_blocked_by_athlete('${teen}')`, `has_connection_with_athlete('${teen}')`]) {
    await check(`sin sesión no se puede llamar a ${fn.split('(')[0]}`, async () => {
      await expectError(() => as(null, `select public.${fn}`), /permission denied/);
    });
  }
  await check('con sesión siguen funcionando (las usan las políticas)', async () => {
    await as(u.coach, `select public.has_role('university'), public.is_verified_recruiter()`);
  });
  await check('las políticas públicas siguen funcionando sin sesión (perfiles públicos)', async () => {
    await as(null, `select count(*) from athlete_profiles`);
  });

  results.push('\nNetworking: avisos automáticos');
  await check('mensaje nuevo: avisa a la otra parte, no a quien escribe', async () => {
    await as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Te paso el calendario de visitas.')`, [reqId, u.coach]);
    eq((await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = 'message.new'`, [u.adult])).rows[0].n >= 1, true);
    eq((await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = 'message.new'`, [u.coach])).rows[0].n, 0);
  });
  await check('mensajes seguidos: un solo aviso sin leer por conversación', async () => {
    await as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Y otra cosa más.')`, [reqId, u.coach]);
    eq((await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = 'message.new' and read_at is null`, [u.adult])).rows[0].n, 1);
  });
  await check('perfil abierto: avisa al atleta una vez al día por enlace', async () => {
    await as(null, `select * from get_recruiting_card($1)`, [adultToken]);
    await as(null, `select * from get_recruiting_card($1)`, [adultToken]);
    eq((await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = 'profile.view'`, [u.adult])).rows[0].n, 1);
  });
  await check('beca publicada: avisa a atletas de ese deporte, no a organizaciones', async () => {
    eq((await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = 'opportunity.match'`, [u.adult])).rows[0].n >= 1, true);
    eq((await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = 'opportunity.match'`, [u.coach])).rows[0].n, 0);
  });

  results.push('\nNetworking: recomendaciones del club');
  await db.query(`set session_replication_role = replica`);
  await db.query(`update club_roster set status = 'active', ended_at = null where athlete_id = $1 and organization_id = $2`, [u.adult, clubId]);
  await db.query(`set session_replication_role = default`);
  let recId;
  await check('el club verificado recomienda a un atleta de su roster; queda pendiente', async () => {
    const r = (await as(u.coach2, `insert into club_recommendations (athlete_id, organization_id, body)
      values ($1, $2, 'Base trabajador y líder del vestuario. Ha mejorado cada temporada y entrena con el primer equipo.') returning id, status, author_id`, [u.adult, clubId])).rows[0];
    recId = r.id; eq(r.status, 'pending'); eq(r.author_id, u.coach2);
  });
  await check('no recomienda quien no es del club ni a quien no está en su roster', async () => {
    await expectError(() => as(u.brand, `insert into club_recommendations (athlete_id, organization_id, body) values ($1, $2, 'Recomendación de alguien que no pertenece al club en absoluto.')`, [u.adult, clubId]), /club_admin_required|row-level security/);
    await expectError(() => as(u.coach2, `insert into club_recommendations (athlete_id, organization_id, body) values ($1, $2, 'Recomendación para alguien que no está en el roster del club.')`, [u.minor, clubId]), /not_in_roster/);
  });
  await check('pendiente: la ve el atleta, no un coach externo; el club no puede publicarla', async () => {
    eq((await as(u.adult, `select count(*)::int n from club_recommendations where id = $1`, [recId])).rows[0].n, 1);
    eq((await as(u.coach, `select count(*)::int n from club_recommendations where id = $1`, [recId])).rows[0].n, 0);
    await expectError(() => as(u.coach2, `update club_recommendations set status = 'published' where id = $1`, [recId]), /recommendation_transition_not_allowed|row-level security/);
  });
  await check('el atleta la publica y la ven los coaches verificados', async () => {
    await as(u.adult, `update club_recommendations set status = 'published' where id = $1`, [recId]);
    eq((await as(u.coach, `select count(*)::int n from club_recommendations where id = $1`, [recId])).rows[0].n, 1);
    eq((await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = 'recommendation.new'`, [u.adult])).rows[0].n, 1);
  });

  results.push('\nNetworking: preguntas abiertas en cada beca');
  const pubOpp = (await db.query(`select id from opportunities where title = 'Beca baloncesto 2028' and status = 'published' limit 1`)).rows[0].id;
  let qId;
  await check('un atleta pregunta en una beca publicada', async () => {
    qId = (await as(u.adult, `insert into opportunity_questions (opportunity_id, body) values ($1, '¿Qué nivel de inglés pedís para la admisión?') returning id`, [pubOpp])).rows[0].id;
    eq((await db.query(`select asker_id from opportunity_questions where id = $1`, [qId])).rows[0].asker_id, u.adult);
  });
  await check('en público no se comparten emails, teléfonos ni redes', async () => {
    await expectError(() => as(u.adult, `insert into opportunity_questions (opportunity_id, body) values ($1, 'Escribidme a atleta@test.dev por favor')`, [pubOpp]), /contact_data_not_allowed/);
  });
  await check('sin responder: la ven quien pregunta y la organización, no otros atletas', async () => {
    eq((await as(u.privateAth, `select count(*)::int n from opportunity_questions where id = $1`, [qId])).rows[0].n, 0);
    eq((await as(u.uni, `select count(*)::int n from opportunity_questions where id = $1`, [qId])).rows[0].n, 1);
  });
  await check('el atleta no puede responder; la organización sí y queda visible para todos', async () => {
    await as(u.adult, `update opportunity_questions set answer = 'Me respondo yo' where id = $1`, [qId]);
    eq((await db.query(`select answer from opportunity_questions where id = $1`, [qId])).rows[0].answer, null);
    await as(u.uni, `update opportunity_questions set answer = 'Pedimos TOEFL 80 o Duolingo 105.' where id = $1`, [qId]);
    eq((await as(u.privateAth, `select count(*)::int n from opportunity_questions where id = $1`, [qId])).rows[0].n, 1);
    eq((await as(null, `select count(*)::int n from opportunity_questions where id = $1`, [qId])).rows[0].n, 1);
    eq((await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = 'question.answered'`, [u.adult])).rows[0].n, 1);
  });
  await check('quién preguntó no se expone (ni en público ni a otros usuarios)', async () => {
    await expectError(() => as(null, `select asker_id from opportunity_questions where id = $1`, [qId]), /permission denied/);
    await expectError(() => as(u.uni, `select asker_id from opportunity_questions where id = $1`, [qId]), /permission denied/);
  });

  results.push('\nNetworking: Showcase Day');
  let evId;
  await check('solo administración crea jornadas', async () => {
    await expectError(() => as(u.coach, `insert into showcase_events (title, starts_at, ends_at) values ('Jornada falsa', now(), now() + interval '1 day')`), /row-level security/);
    evId = (await as(u.admin, `insert into showcase_events (title, sport_id, starts_at, ends_at) values ('Showcase baloncesto', 'basketball', now() + interval '7 days', now() + interval '8 days') returning id`)).rows[0].id;
  });
  await check('el atleta se inscribe y puede retirarse', async () => {
    await as(u.adult, `insert into showcase_entries (event_id, athlete_id) values ($1, $2)`, [evId, u.adult]);
    eq((await as(u.adult, `select count(*)::int n from showcase_entries where event_id = $1`, [evId])).rows[0].n, 1);
    await expectError(() => as(u.coach, `insert into showcase_entries (event_id, athlete_id) values ($1, $2)`, [evId, u.adult]), /row-level security|duplicate/);
  });
  await check('antes de empezar, las organizaciones no ven a los inscritos', async () => {
    eq((await as(u.coach, `select count(*)::int n from showcase_entries where event_id = $1`, [evId])).rows[0].n, 0);
  });
  await check('en directo: los ven reclutadores verificados, no marcas', async () => {
    await db.query(`update showcase_events set starts_at = now() - interval '1 hour', ends_at = now() + interval '1 day' where id = $1`, [evId]);
    eq((await as(u.coach, `select count(*)::int n from showcase_entries where event_id = $1`, [evId])).rows[0].n, 1);
    eq((await as(u.brand, `select count(*)::int n from showcase_entries where event_id = $1`, [evId])).rows[0].n, 0);
  });
  await check('el atleta se retira', async () => {
    await as(u.adult, `delete from showcase_entries where event_id = $1 and athlete_id = $2`, [evId, u.adult]);
    eq((await db.query(`select count(*)::int n from showcase_entries where event_id = $1`, [evId])).rows[0].n, 0);
  });

  results.push('\nAgency Core: procesos, contactos, tareas y aislamiento');
  // Segunda agencia (otra persona) para probar el aislamiento entre agencias.
  await db.query(`set session_replication_role = replica`);
  const agencyB = (await db.query(`insert into organizations (name, type, created_by) values ('Agencia B', 'agency', $1) returning id`, [u.brand])).rows[0].id;
  await db.query(`insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'admin')`, [agencyB, u.brand]);
  await db.query(`set session_replication_role = default`);
  let caseId; let contactId;
  await check('la agencia guarda un contacto de coach privado', async () => {
    contactId = (await as(u.agent, `insert into agency_contacts (agency_id, institution_name, sport_id, name, role_title, email)
      values ($1, 'University of Example', 'basketball', 'Coach Rivera', 'Assistant Coach', 'rivera@example.edu') returning id`, [agencyId])).rows[0].id;
  });
  await check('abre un proceso atleta + universidad + temporada con un atleta que representa', async () => {
    const r = (await as(u.agent, `insert into recruiting_cases (agency_id, athlete_id, institution_name, sport_id, cycle, contact_id, next_action, next_action_due)
      values ($1, $2, 'University of Example', 'basketball', '2027-28', $3, 'Enviar vídeo al coach', current_date + 3) returning id, stage, owner_id`, [agencyId, u.adult, contactId])).rows[0];
    caseId = r.id; eq(r.stage, 'research'); eq(r.owner_id, u.agent);
  });
  await check('no abre procesos para atletas que no representa', async () => {
    await expectError(() => as(u.agent, `insert into recruiting_cases (agency_id, athlete_id, institution_name, sport_id, cycle) values ($1, $2, 'X University', 'basketball', '2027-28')`, [agencyId, u.privateAth]), /representation_required|row-level security/);
  });
  await check('cambiar de fase deja historial automático con autor', async () => {
    await as(u.agent, `update recruiting_cases set stage = 'contacted' where id = $1`, [caseId]);
    const h = (await as(u.agent, `select kind, from_stage, to_stage, actor_id from recruiting_case_activities where case_id = $1 and kind = 'stage_change' and from_stage is not null`, [caseId])).rows[0];
    eq(h.from_stage, 'research'); eq(h.to_stage, 'contacted'); eq(h.actor_id, u.agent);
  });
  await check('registra una interacción y una tarea con responsable y fecha', async () => {
    await as(u.agent, `insert into recruiting_case_activities (case_id, kind, body) values ($1, 'email', 'Enviado vídeo de la temporada')`, [caseId]);
    await as(u.agent, `insert into recruiting_case_tasks (case_id, title, assignee_id, due_date) values ($1, 'Llamar al coach', $2, current_date + 5)`, [caseId, u.agent]);
    eq((await as(u.agent, `select count(*)::int n from recruiting_case_tasks where case_id = $1`, [caseId])).rows[0].n, 1);
  });
  await check('una tarea no se asigna a alguien de fuera de la agencia', async () => {
    await expectError(() => as(u.agent, `insert into recruiting_case_tasks (case_id, title, assignee_id) values ($1, 'x tarea', $2)`, [caseId, u.brand]), /assignee_not_member/);
  });
  await check('AISLAMIENTO: una segunda agencia no ve procesos, historial, tareas ni contactos', async () => {
    for (const t of ['recruiting_cases', 'recruiting_case_activities', 'recruiting_case_tasks', 'agency_contacts']) {
      eq((await as(u.brand, `select count(*)::int n from ${t}`)).rows[0].n, 0, t);
    }
    eq((await as(u.brand, `update recruiting_cases set stage = 'closed' where id = $1`, [caseId])).rowCount, 0);
  });
  await check('el atleta no ve el proceso hasta que la agencia lo comparte; nunca las notas internas', async () => {
    await as(u.agent, `insert into recruiting_case_activities (case_id, kind, body) values ($1, 'note', 'Nota interna: coach dudoso')`, [caseId]);
    eq((await as(u.adult, `select count(*)::int n from recruiting_cases where id = $1`, [caseId])).rows[0].n, 0);
    await as(u.agent, `update recruiting_cases set shared_with_athlete = true where id = $1`, [caseId]);
    eq((await as(u.adult, `select count(*)::int n from recruiting_cases where id = $1`, [caseId])).rows[0].n, 1);
    eq((await as(u.adult, `select count(*)::int n from recruiting_case_activities where case_id = $1 and kind = 'note'`, [caseId])).rows[0].n, 0);
    eq((await as(u.adult, `select count(*)::int n from recruiting_case_activities where case_id = $1 and kind = 'stage_change'`, [caseId])).rows[0].n, 2, 'apertura + cambio:');
    eq((await as(u.adult, `select count(*)::int n from recruiting_case_tasks where case_id = $1`, [caseId])).rows[0].n, 0);
  });
  await check('el atleta recibe un aviso al compartir y al cambiar de fase un proceso compartido (no antes)', async () => {
    const count = async () => (await as(u.adult, `select count(*)::int n from notifications where user_id = $1 and kind like 'case.%'`, [u.adult])).rows[0].n;
    const before = await count();
    await as(u.agent, `update recruiting_cases set stage = 'response_received' where id = $1`, [caseId]);
    eq(await count(), before + 1, 'cambio de fase compartido:');
    await as(u.agent, `update recruiting_cases set next_action = 'Preparar visita' where id = $1`, [caseId]);
    eq(await count(), before + 1, 'cambiar solo la próxima acción no avisa:');
    await as(u.agent, `update recruiting_cases set shared_with_athlete = false where id = $1`, [caseId]);
    await as(u.agent, `update recruiting_cases set stage = 'active_conversation' where id = $1`, [caseId]);
    eq(await count(), before + 1, 'sin compartir no avisa:');
    await as(u.agent, `update recruiting_cases set shared_with_athlete = true where id = $1`, [caseId]);
    eq(await count(), before + 2, 'al volver a compartir avisa:');
  });
  await check('rol de solo lectura: sin asignación no ve; asignado como viewer ve pero no escribe (12B)', async () => {
    await db.query(`set session_replication_role = replica`);
    await db.query(`insert into organization_members (organization_id, user_id, member_role, agency_role) values ($1, $2, 'recruiter', 'viewer')`, [agencyId, u.coach2]);
    await db.query(`set session_replication_role = default`);
    eq((await as(u.coach2, `select count(*)::int n from recruiting_cases where id = $1`, [caseId])).rows[0].n, 0, 'sin asignación');
    await as(u.agent, `select representation_assign($1, $2, 'viewer')`, [repId, u.coach2]);
    eq((await as(u.coach2, `select count(*)::int n from recruiting_cases where id = $1`, [caseId])).rows[0].n, 1);
    eq((await as(u.coach2, `update recruiting_cases set stage = 'closed' where id = $1`, [caseId])).rowCount, 0);
  });
  await check('un miembro sin rol de administrador no puede cambiarse el rol a sí mismo', async () => {
    eq((await as(u.coach2, `update organization_members set agency_role = 'owner' where organization_id = $1 and user_id = $2`, [agencyId, u.coach2])).rowCount, 0);
  });
  await check('métricas de agencias: solo admin, con datos reales', async () => {
    await expectError(() => as(u.agent, `select public.admin_agency_metrics(30)`), /admin_only/);
    const m = (await as(u.admin, `select public.admin_agency_metrics(30) m`)).rows[0].m;
    eq(m.agencies_with_cases, 1); eq(m.cases_total, 1); eq(m.cases_opened, 1);
    eq(typeof m.by_stage, 'object');
    eq(m.contacts_total, 1);
  });
  await check('REVOCACIÓN: con la relación terminada no se abren procesos nuevos', async () => {
    eq((await as(u.adult, `select representation_end($1, 'Fin de la relación') s`, [repId])).rows[0].s, 'revoked');
    await expectError(() => as(u.agent, `insert into recruiting_cases (agency_id, athlete_id, institution_name, sport_id, cycle) values ($1, $2, 'Otra University', 'basketball', '2027-28')`, [agencyId, u.adult]), /representation_required/);
  });
  results.push('\nPassport v2: bloques, procedencia, vídeos, objetivos y visitas');
  await check('verified_orgs: una universidad verificada ve el bloque; una marca y un anónimo no', async () => {
    await as(u.adult, `update athlete_profiles set profile_visibility = 'public', videos_visibility = 'verified_orgs' where user_id = $1`, [u.adult]);
    await as(u.adult, `insert into athlete_videos (athlete_id, kind, url, is_featured) values ($1, 'highlight', 'https://youtu.be/x', true)`, [u.adult]);
    eq((await as(u.uni, `select count(*)::int n from athlete_videos where athlete_id = $1`, [u.adult])).rows[0].n, 1, 'uni');
    eq((await as(u.brand, `select count(*)::int n from athlete_videos where athlete_id = $1`, [u.adult])).rows[0].n, 0, 'marca');
    eq((await as(null, `select count(*)::int n from athlete_videos where athlete_id = $1`, [u.adult])).rows[0].n, 0, 'anon');
  });
  await check('solo un vídeo destacado por atleta', async () => {
    await expectError(() => as(u.adult, `insert into athlete_videos (athlete_id, kind, url, is_featured) values ($1, 'full_game', 'https://youtu.be/y', true)`, [u.adult]));
  });
  await check('nadie puede añadir vídeos al Passport de otro', async () => {
    await expectError(() => as(u.brand, `insert into athlete_videos (athlete_id, kind, url) values ($1, 'clip', 'https://youtu.be/z')`, [u.adult]));
  });
  await check('menor: ningún bloque se guarda como público', async () => {
    await as(u.minor, `update athlete_profiles set profile_visibility = 'public', videos_visibility = 'public', goals_visibility = 'public' where user_id = $1`, [u.minor]);
    const r = (await db.query(`select profile_visibility::text p, videos_visibility::text v, goals_visibility::text g from athlete_profiles where user_id = $1`, [u.minor])).rows[0];
    eq(r.p, 'members', 'perfil'); eq(r.v, 'members', 'vídeos'); eq(r.g, 'verified_orgs', 'objetivos');
  });
  await check('el atleta no puede marcar su nota como documentada', async () => {
    await as(u.minor, `update athlete_academics set gpa_source = 'documented', english_source = 'club_verified' where athlete_id = $1`, [u.minor]);
    const r = (await db.query(`select gpa_source::text g, english_source::text e from athlete_academics where athlete_id = $1`, [u.minor])).rows[0];
    eq(r.g, 'self_reported'); eq(r.e, 'self_reported');
  });
  await check('si el atleta cambia una nota documentada, vuelve a "declarado"', async () => {
    await as(u.admin, `update athlete_academics set gpa_source = 'documented' where athlete_id = $1`, [u.minor]);
    await as(u.minor, `update athlete_academics set gpa = 3.9 where athlete_id = $1`, [u.minor]);
    eq((await db.query(`select gpa_source::text g from athlete_academics where athlete_id = $1`, [u.minor])).rows[0].g, 'self_reported');
  });
  await check('estadísticas: misma temporada en dos equipos, sin poder autoverificarse', async () => {
    const def = (await db.query(`select id from sport_stat_definitions where sport_id = 'basketball' and code = 'ppg'`)).rows[0].id;
    await as(u.adult, `insert into athlete_statistics (athlete_id, stat_definition_id, season, value, team, competition) values ($1, $2, '2025-26', 14.2, 'Club A', 'Liga U18')`, [u.adult, def]);
    await as(u.adult, `insert into athlete_statistics (athlete_id, stat_definition_id, season, value, team, competition) values ($1, $2, '2025-26', 18.0, 'Selección', 'Europeo U18')`, [u.adult, def]);
    await expectError(() => as(u.adult, `insert into athlete_statistics (athlete_id, stat_definition_id, season, value, team, source) values ($1, $2, '2024-25', 10, 'Club A', 'club_verified')`, [u.adult, def]));
  });
  await check('objetivos: nunca visibles para anónimos; sí para el propio atleta', async () => {
    await as(u.adult, `insert into athlete_goals (athlete_id, pathways, countries) values ($1, '{ncaa_d1,naia}', '{US}')`, [u.adult]);
    await expectError(() => as(null, `select count(*) from athlete_goals where athlete_id = $1`, [u.adult]));
    eq((await as(u.adult, `select count(*)::int n from athlete_goals where athlete_id = $1`, [u.adult])).rows[0].n, 1);
  });
  await check('objetivos: rechaza un camino que no existe', async () => {
    await expectError(() => as(u.adult, `update athlete_goals set pathways = '{lottery}' where athlete_id = $1`, [u.adult]));
  });
  await check('visitas reales: la universidad cuenta una vez al día; el propio atleta no cuenta', async () => {
    await as(u.uni, `select record_passport_view($1)`, [u.adult]);
    await as(u.uni, `select record_passport_view($1)`, [u.adult]);
    await as(u.adult, `select record_passport_view($1)`, [u.adult]);
    const r = (await as(u.adult, `select * from passport_view_stats($1)`, [u.adult])).rows[0];
    eq(Number(r.total_views), 1, 'total'); eq(Number(r.university_views), 1, 'uni');
  });
  await check('visitas: nadie más puede leer las estadísticas ni la tabla', async () => {
    eq(Number((await as(u.brand, `select * from passport_view_stats($1)`, [u.adult])).rows[0].total_views), 0);
    await expectError(() => as(u.uni, `select count(*) from passport_views`));
  });
  await check('un perfil privado no registra visitas de terceros', async () => {
    await as(u.uni, `select record_passport_view($1)`, [u.privateAth]);
    eq((await db.query(`select count(*)::int n from passport_views where athlete_id = $1`, [u.privateAth])).rows[0].n, 0);
  });
  await check('edad: visible como número para quien ve el perfil; nunca para anónimos si es menor', async () => {
    eq((await as(u.uni, `select athlete_age($1) a`, [u.minor])).rows[0].a, 16);
    eq((await as(null, `select athlete_age($1) a`, [u.minor])).rows[0].a, null);
    eq((await as(u.brand, `select athlete_age($1) a`, [u.minor])).rows[0].a, null);
  });
  await check('nombre de usuario: formato y reservados', async () => {
    await expectError(() => as(u.adult, `update athlete_profiles set username = 'Admin' where user_id = $1`, [u.adult]));
    await expectError(() => as(u.adult, `update athlete_profiles set username = 'admin' where user_id = $1`, [u.adult]));
    await as(u.adult, `update athlete_profiles set username = 'lucia-martinez' where user_id = $1`, [u.adult]);
  });

  results.push('\nGala Match v2: guardados, señales y datos oficiales');
  const gmInst = (await db.query(`insert into institutions (name, state, sports_offered, data_source) values ('Test University', 'FL', '{basketball}', 'college_scorecard') returning id`)).rows[0].id;
  await check('el atleta guarda una universidad con estado y shortlist propia', async () => {
    await as(u.adult, `insert into saved_items (athlete_id, target_kind, target_id, shortlist_tier, match_score_at_save) values ($1, 'institution', $2, 'target', 80)`, [u.adult, gmInst]);
    eq((await as(u.adult, `select status from saved_items where athlete_id = $1`, [u.adult])).rows[0].status, 'saved');
  });
  await check('no se puede guardar algo que no existe ni por otra persona', async () => {
    await expectError(() => as(u.adult, `insert into saved_items (athlete_id, target_kind, target_id) values ($1, 'institution', gen_random_uuid())`, [u.adult]), /target_not_found/);
    await expectError(() => as(u.brand, `insert into saved_items (athlete_id, target_kind, target_id) values ($1, 'institution', $2)`, [u.adult, gmInst]));
  });
  await check('los guardados son privados: ni universidades ni marcas los ven', async () => {
    eq((await as(u.uni, `select count(*)::int n from saved_items where athlete_id = $1`, [u.adult])).rows[0].n, 0);
    eq((await as(u.brand, `select count(*)::int n from saved_items`)).rows[0].n, 0);
  });
  await check('señales: cada atleta solo escribe y lee las suyas', async () => {
    await as(u.adult, `insert into match_signals (athlete_id, target_kind, target_id, signal, match_score, engine_version) values ($1, 'institution', $2, 'hidden', 40, 'gm-2.0')`, [u.adult, gmInst]);
    await expectError(() => as(u.uni, `insert into match_signals (athlete_id, target_kind, target_id, signal) values ($1, 'institution', $2, 'viewed')`, [u.adult, gmInst]));
    eq((await as(u.uni, `select count(*)::int n from match_signals`)).rows[0].n, 0);
  });
  await check('datos oficiales nuevos: solo admin; la procedencia deportiva la fija la base de datos', async () => {
    await as(u.admin, `update organizations set institution_id = $1 where id = $2`, [gmInst, uniId]);
    await expectError(() => as(u.uni, `update institutions set net_price_usd = 1000 where id = $1`, [gmInst]), /official_data_admin_only/);
    await as(u.uni, `update institutions set division = 'ncaa_d2', athletic_source = 'manual_admin' where id = $1`, [gmInst]);
    eq((await db.query(`select athletic_source from institutions where id = $1`, [gmInst])).rows[0].athletic_source, 'organization');
  });

  results.push('\nUniversidades v2: programas, reclamaciones, ciclo de vida y avisos');
  await check('programas: la organización verificada los gestiona; la procedencia la fija la base de datos', async () => {
    await as(u.uni, `insert into institution_programs (institution_id, sport_id, gender, division, source, source_url) values ($1, 'tennis', 'women', 'ncaa_d2', 'official_external', 'https://fake.example')`, [gmInst]);
    const r = (await db.query(`select source, source_url from institution_programs where institution_id = $1 and sport_id = 'tennis'`, [gmInst])).rows[0];
    eq(r.source, 'organization'); eq(r.source_url, null);
    eq((await db.query(`select 'tennis' = any(sports_offered) ok from institutions where id = $1`, [gmInst])).rows[0].ok, true, 'sincroniza sports_offered');
  });
  await check('programas: una marca u otra universidad no pueden tocarlos; cualquiera los lee', async () => {
    await expectError(() => as(u.brand, `insert into institution_programs (institution_id, sport_id, gender, source) values ($1, 'soccer', 'men', 'organization')`, [gmInst]));
    eq((await as(null, `select count(*)::int n from institution_programs where institution_id = $1`, [gmInst])).rows[0].n >= 1, true);
  });
  await check('reclamar universidad: dominio comprobado, privada y solo un admin la aprueba', async () => {
    await as(u.admin, `update institutions set website_url = 'https://www.testu.edu' where id = $1`, [gmInst]);
    await as(u.coach, `insert into institution_claims (institution_id, user_id, work_email, role_title) values ($1, $2, 'coach@athletics.testu.edu', 'Head Coach')`, [gmInst, u.coach]);
    eq((await db.query(`select domain_matches from institution_claims where user_id = $1`, [u.coach])).rows[0].domain_matches, true);
    eq((await as(u.brand, `select count(*)::int n from institution_claims`)).rows[0].n, 0);
    await as(u.coach, `update institution_claims set status = 'approved' where user_id = $1`, [u.coach]).catch(() => null);
    eq((await db.query(`select status from institution_claims where user_id = $1`, [u.coach])).rows[0].status, 'pending');
  });
  await check('reclamar universidad: no se puede reclamar en nombre de una organización ajena', async () => {
    await expectError(() => as(u.brand, `insert into institution_claims (institution_id, user_id, organization_id, work_email, role_title) values ($1, $2, $3, 'x@testu.edu', 'Coach')`, [gmInst, u.brand, uniId]), /not_org_admin/);
  });
  await check('oportunidad: la organización puede cerrarla o marcarla cubierta, pero no republicarla', async () => {
    const opp = (await db.query(`select id from opportunities where organization_id = $1 and status = 'published' limit 1`, [uniId])).rows[0];
    if (!opp) return;
    await as(u.uni, `update opportunities set status = 'filled' where id = $1`, [opp.id]);
    await expectError(() => as(u.uni, `update opportunities set status = 'published' where id = $1`, [opp.id]), /opportunity_status_admin_only/);
    await as(u.admin, `update opportunities set status = 'published' where id = $1`, [opp.id]);
  });
  await check('caducidad: una oportunidad con plazo vencido pasa a "expired"; solo admin o el sistema la ejecutan', async () => {
    await expectError(() => as(u.uni, `select expire_stale_opportunities()`), /admin_only/);
    const opp = (await db.query(`select id from opportunities where organization_id = $1 and status = 'published' limit 1`, [uniId])).rows[0];
    if (!opp) return;
    await db.query(`alter table opportunities disable trigger user`);
    await db.query(`update opportunities set deadline = current_date - 2 where id = $1`, [opp.id]);
    await db.query(`alter table opportunities enable trigger user`);
    await as(u.admin, `select expire_stale_opportunities()`);
    eq((await db.query(`select status::text s from opportunities where id = $1`, [opp.id])).rows[0].s, 'expired');
  });
  await check('aviso: quien guardó la universidad recibe una notificación al publicarse una oportunidad', async () => {
    await as(u.admin, `update organizations set institution_id = $1 where id = $2`, [gmInst, uniId]);
    const opp = (await db.query(`select id from opportunities where organization_id = $1 limit 1`, [uniId])).rows[0];
    if (!opp) return;
    await db.query(`alter table opportunities disable trigger user`);
    await db.query(`update opportunities set status = 'draft', deadline = current_date + 30 where id = $1`, [opp.id]);
    await db.query(`alter table opportunities enable trigger user`);
    await as(u.admin, `update opportunities set status = 'published' where id = $1`, [opp.id]);
    eq((await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = 'saved_university_opportunity'`, [u.adult])).rows[0].n >= 1, true);
  });

  results.push('\nAthlete Command Center: tareas, preferencias de avisos y recordatorios');
  await check('tareas: el atleta marca las suyas; otro usuario no las ve ni las toca', async () => {
    await as(u.adult, `insert into athlete_task_state (athlete_id, task_key, status) values ($1, 'compare', 'done')`, [u.adult]);
    eq((await as(u.brand, `select count(*)::int n from athlete_task_state`)).rows[0].n, 0);
    await expectError(() => as(u.brand, `insert into athlete_task_state (athlete_id, task_key, status) values ($1, 'x', 'done')`, [u.adult]));
    eq((await db.query(`select updated_by from athlete_task_state where athlete_id = $1`, [u.adult])).rows[0].updated_by, u.adult);
  });
  await check('tareas: posponer exige una fecha futura razonable', async () => {
    await expectError(() => as(u.adult, `insert into athlete_task_state (athlete_id, task_key, status, snoozed_until) values ($1, 'matches', 'snoozed', current_date - 1)`, [u.adult]), /invalid_snooze/);
    await as(u.adult, `insert into athlete_task_state (athlete_id, task_key, status, snoozed_until) values ($1, 'matches', 'snoozed', current_date + 3)`, [u.adult]);
  });
  await check('avisos: una categoría silenciada no genera notificación; lo esencial siempre llega', async () => {
    await as(u.adult, `insert into notification_preferences (user_id, category, in_app) values ($1, 'matches', false)`, [u.adult]);
    const before = (await db.query(`select count(*)::int n from notifications where user_id = $1`, [u.adult])).rows[0].n;
    await db.query(`select notify($1, 'saved_university_opportunity', 't', 'b', '/app')`, [u.adult]);
    await db.query(`select notify($1, 'contact.request', 't', 'b', '/app')`, [u.adult]);
    eq((await db.query(`select count(*)::int n from notifications where user_id = $1`, [u.adult])).rows[0].n, before + 1);
    await expectError(() => as(u.adult, `insert into notification_preferences (user_id, category, in_app) values ($1, 'essential', false)`, [u.adult]));
    await expectError(() => as(u.brand, `insert into notification_preferences (user_id, category, in_app) values ($1, 'messages', false)`, [u.adult]));
  });
  await check('recordatorios: solo plazos oficiales guardados, sin duplicados y no ejecutable por usuarios', async () => {
    await expectError(() => as(u.adult, `select notify_upcoming_deadlines()`));
    await db.query(`delete from notification_preferences where user_id = $1`, [u.adult]);
    const opp = (await db.query(`select id from opportunities where organization_id = $1 and status = 'published' limit 1`, [uniId])).rows[0];
    if (!opp) return;
    await db.query(`alter table opportunities disable trigger user`);
    await db.query(`update opportunities set deadline = current_date + 7 where id = $1`, [opp.id]);
    await db.query(`alter table opportunities enable trigger user`);
    await as(u.adult, `insert into saved_items (athlete_id, target_kind, target_id) values ($1, 'opportunity', $2) on conflict do nothing`, [u.adult, opp.id]);
    await db.query(`select notify_upcoming_deadlines()`);
    await db.query(`select notify_upcoming_deadlines()`);
    eq((await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = 'deadline.d7'`, [u.adult])).rows[0].n, 1);
  });

  results.push('\nOpportunity Pipeline: procesos, línea de tiempo, tareas, contactos, documentos y ofertas');
  let procId;
  await check('proceso: el atleta mueve la etapa y queda en la línea de tiempo con fuente "usuario"', async () => {
    procId = (await as(u.adult, `insert into saved_items (athlete_id, target_kind, target_id) values ($1, 'institution', $2) on conflict (athlete_id, target_kind, target_id) do update set note = saved_items.note returning id`, [u.adult, gmInst])).rows[0].id;
    await as(u.adult, `update saved_items set status = 'contacted', next_action = 'Enviar vídeo', next_action_due = current_date + 3 where id = $1`, [procId]);
    const ev = (await db.query(`select kind, source from pipeline_events where process_id = $1 order by id`, [procId])).rows;
    eq(ev.some((e) => e.kind === 'stage_changed' && e.source === 'user'), true);
    eq(ev.some((e) => e.kind === 'next_action'), true);
  });
  await check('línea de tiempo: el usuario no puede fingir eventos de la organización ni de la plataforma', async () => {
    await as(u.adult, `insert into pipeline_events (athlete_id, process_id, kind, source, title, channel) values ($1, $2, 'interaction', 'organization', 'Llamada con el coach', 'call')`, [u.adult, procId]);
    eq((await db.query(`select source from pipeline_events where process_id = $1 and kind = 'interaction'`, [procId])).rows[0].source, 'user');
    await expectError(() => as(u.adult, `insert into pipeline_events (athlete_id, process_id, kind, source, title) values ($1, $2, 'application_update', 'user', 'x')`, [u.adult, procId]), /event_kind_not_allowed/);
    await as(u.adult, `delete from pipeline_events where process_id = $1 and kind = 'stage_changed'`, [procId]);
    eq((await db.query(`select count(*)::int n from pipeline_events where process_id = $1 and kind = 'stage_changed'`, [procId])).rows[0].n >= 1, true, 'la auditoría no se borra');
  });
  await check('pipeline aislado: otro usuario no ve procesos, eventos, tareas ni contactos', async () => {
    await as(u.adult, `insert into pipeline_tasks (athlete_id, process_id, title, due_date) values ($1, $2, 'Pedir expediente', current_date + 1)`, [u.adult, procId]);
    await as(u.adult, `insert into pipeline_contacts (athlete_id, process_id, name, role, email) values ($1, $2, 'Coach Demo', 'Assistant coach', 'coach@example.edu')`, [u.adult, procId]);
    for (const t of ['saved_items', 'pipeline_events', 'pipeline_tasks', 'pipeline_contacts']) {
      eq((await as(u.brand, `select count(*)::int n from ${t} where athlete_id = $1`, [u.adult])).rows[0].n, 0, t);
      eq((await as(u.coach, `select count(*)::int n from ${t} where athlete_id = $1`, [u.adult])).rows[0].n, 0, t);
    }
    await expectError(() => as(u.brand, `insert into pipeline_tasks (athlete_id, title) values ($1, 'spam')`, [u.adult]));
  });
  await check('pipeline: no se pueden colgar tareas o contactos de un proceso ajeno', async () => {
    await expectError(() => as(u.privateAth, `insert into pipeline_tasks (athlete_id, process_id, title) values ($1, $2, 'x tarea')`, [u.privateAth, procId]));
    await expectError(() => as(u.privateAth, `insert into pipeline_contacts (athlete_id, process_id, name) values ($1, $2, 'Nombre')`, [u.privateAth, procId]));
  });
  await check('ofertas: lo que registra el atleta nunca figura como de la organización y abre su proceso', async () => {
    await as(u.adult, `insert into athlete_offers (athlete_id, university_name, institution_id, source, in_writing) values ($1, 'Test U', $2, 'organization', false)`, [u.adult, gmInst]);
    const o = (await db.query(`select source, process_id from athlete_offers where athlete_id = $1 and institution_id = $2`, [u.adult, gmInst])).rows[0];
    eq(o.source, 'athlete'); eq(o.process_id, procId);
    eq((await db.query(`select status from saved_items where id = $1`, [procId])).rows[0].status, 'offer');
  });
  await check('decisión: solo un compromiso activo por atleta', async () => {
    await as(u.adult, `update saved_items set status = 'committed' where id = $1`, [procId]);
    const opp = (await db.query(`select id from opportunities where status = 'published' limit 1`)).rows[0];
    if (!opp) return;
    const other = (await as(u.adult, `insert into saved_items (athlete_id, target_kind, target_id) values ($1, 'opportunity', $2) on conflict (athlete_id, target_kind, target_id) do update set note = saved_items.note returning id`, [u.adult, opp.id])).rows[0].id;
    await expectError(() => as(u.adult, `update saved_items set status = 'committed' where id = $1`, [other]));
    eq((await db.query(`select decided_at is not null ok from saved_items where id = $1`, [procId])).rows[0].ok, true);
  });
  await check('candidatura: crea o avanza el proceso con fuente "organización" y no retrocede', async () => {
    const opp = (await db.query(`select id from opportunities where organization_id = $1 and status = 'published' and (deadline is null or deadline >= current_date) limit 1`, [uniId])).rows[0];
    if (!opp) throw new Error('sin oportunidad de prueba');
    await db.query(`delete from applications where athlete_id = $1 and opportunity_id = $2`, [u.privateAth, opp.id]);
    await as(u.privateAth, `insert into applications (opportunity_id, athlete_id) values ($1, $2)`, [opp.id, u.privateAth]);
    const p = (await db.query(`select id, status from saved_items where athlete_id = $1 and target_id = $2`, [u.privateAth, opp.id])).rows[0];
    eq(p.status, 'applied');
    await as(u.uni, `update applications set status = 'interview' where athlete_id = $1 and opportunity_id = $2`, [u.privateAth, opp.id]);
    eq((await db.query(`select status from saved_items where id = $1`, [p.id])).rows[0].status, 'call');
    eq((await db.query(`select count(*)::int n from pipeline_events where process_id = $1 and source = 'organization' and kind = 'application_update'`, [p.id])).rows[0].n >= 1, true);
    await as(u.uni, `update applications set status = 'contacted' where athlete_id = $1 and opportunity_id = $2`, [u.privateAth, opp.id]);
    eq((await db.query(`select status from saved_items where id = $1`, [p.id])).rows[0].status, 'call', 'no retrocede');
  });
  await check('documentos del proceso: solo se enlazan documentos propios', async () => {
    const doc = (await as(u.privateAth, `insert into athlete_documents (athlete_id, kind, title) values ($1, 'transcript', 'Expediente') returning id`, [u.privateAth])).rows[0].id;
    await expectError(() => as(u.adult, `insert into process_documents (process_id, athlete_id, kind, document_id) values ($1, $2, 'transcript', $3)`, [procId, u.adult, doc]));
    await as(u.adult, `insert into process_documents (process_id, athlete_id, kind) values ($1, $2, 'transcript')`, [procId, u.adult]);
  });

  results.push('\nGala AI: métricas sin contenido, feedback y límites');
  await check('ai: cada usuario registra y ve solo sus métricas; el feedback solo sobre sus peticiones', async () => {
    const rid = randomUUID();
    await as(u.adult, `select log_ai_event($1, 'next_action', 'model', 'ok', 'anthropic', 'm', 10, 20, 1, 300, '/app')`, [rid]);
    eq((await as(u.brand, `select count(*)::int n from ai_events where id = $1`, [rid])).rows[0].n, 0);
    eq((await as(u.adult, `select user_id from ai_events where id = $1`, [rid])).rows[0].user_id, u.adult);
    await expectError(() => as(u.brand, `insert into ai_feedback (request_id, user_id, rating) values ($1, $2, 1)`, [rid, u.brand]));
    await as(u.adult, `insert into ai_feedback (request_id, user_id, rating, reason) values ($1, $2, -1, 'wrong')`, [rid, u.adult]);
    await expectError(() => as(u.adult, `insert into ai_events (id, user_id, intent, mode, outcome) values ($1, $2, 'x', 'model', 'ok')`, [randomUUID(), u.adult]));
  });
  await check('ai: ráfaga de 6 por minuto y estadísticas solo para admin', async () => {
    const r = [];
    for (let i = 0; i < 7; i++) r.push((await as(u.coach, `select consume_ai_request() ok`)).rows[0].ok);
    eq(r.slice(0, 6).every(Boolean), true); eq(r[6], false);
    await expectError(() => as(u.adult, `select * from admin_ai_stats()`), /admin_only/);
    eq((await as(u.admin, `select requests from admin_ai_stats()`)).rows[0].requests >= 1, true);
  });

  results.push('\nCoach & University Portal: roles, aislamiento, shortlists, notas, candidatos, solicitudes y documentos');
  let uniB; let listTeam; let listPriv;
  const otherUni = randomUUID();
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'otheruni@test.dev', $2)`, [otherUni, { display_name: 'Other Uni' }]);
  await as(otherUni, `insert into user_roles (user_id, role) values ($1, 'university')`, [otherUni]);
  await as(otherUni, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [otherUni, yearsAgo(40)]);
  await check('roles: admisiones no descubre ni gestiona pipeline; organización sin verificar no toca atletas', async () => {
    uniB = (await as(otherUni, `insert into organizations (name, type, created_by) values ('Uni B', 'university', $1) returning id`, [otherUni])).rows[0].id;
    eq((await as(otherUni, `select org_can($1, 'discover') ok`, [uniB])).rows[0].ok, false, 'sin verificar');
    eq((await as(otherUni, `select org_can($1, 'needs') ok`, [uniB])).rows[0].ok, true, 'configurar sí');
    await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [uniB]);
    await as(u.uni, `update organization_members set member_role = 'admissions' where organization_id = $1 and user_id = $2`, [uniId, u.coach]);
    eq((await as(u.coach, `select org_can($1, 'discover') d, org_can($1, 'academic') a`, [uniId])).rows[0].d, false);
    await as(u.uni, `update organization_members set member_role = 'assistant_coach' where organization_id = $1 and user_id = $2`, [uniId, u.coach]);
    eq((await as(u.coach, `select org_can($1, 'discover') ok`, [uniId])).rows[0].ok, true);
    eq((await as(u.coach, `select org_can($1, 'manage_members') ok`, [uniId])).rows[0].ok, false);
  });
  await check('shortlists: privada solo para su dueño; de equipo para el staff; otra universidad no ve nada', async () => {
    listTeam = (await as(u.uni, `insert into org_shortlists (organization_id, name, visibility, owner_id) values ($1, '2027 PG', 'team', $2) returning id`, [uniId, u.uni])).rows[0].id;
    listPriv = (await as(u.coach, `insert into org_shortlists (organization_id, name, visibility, owner_id) values ($1, 'Mía', 'private', $2) returning id`, [uniId, u.coach])).rows[0].id;
    await as(u.uni, `insert into org_shortlist_members (shortlist_id, organization_id, athlete_id) values ($1, $2, $3)`, [listTeam, uniId, u.adult]);
    eq((await as(u.coach, `select count(*)::int n from org_shortlist_members where shortlist_id = $1`, [listTeam])).rows[0].n, 1);
    eq((await as(otherUni, `select count(*)::int n from org_shortlists where organization_id = $1`, [uniId])).rows[0].n, 0);
    eq((await as(u.adult, `select count(*)::int n from org_shortlist_members where athlete_id = $1`, [u.adult])).rows[0].n, 0, 'el atleta no ve shortlists');
    await expectError(() => as(otherUni, `insert into org_shortlist_members (shortlist_id, organization_id, athlete_id) values ($1, $2, $3)`, [listTeam, uniB, u.privateAth]));
    await expectError(() => as(u.uni, `insert into org_shortlist_members (shortlist_id, organization_id, athlete_id) values ($1, $2, $3)`, [listTeam, uniId, u.adult]), /duplicate|unique/);
  });
  await check('shortlist: no se puede añadir un atleta que no puedes ver ni asignar a alguien de fuera', async () => {
    await as(u.privateAth, `update athlete_profiles set profile_visibility = 'private' where user_id = $1`, [u.privateAth]);
    await expectError(() => as(u.uni, `insert into org_shortlist_members (shortlist_id, organization_id, athlete_id) values ($1, $2, $3)`, [listTeam, uniId, u.privateAth]));
    await expectError(() => as(u.uni, `update org_shortlist_members set assigned_to = $2 where shortlist_id = $1`, [listTeam, otherUni]), /assignee_not_member/);
    await as(u.uni, `update org_shortlist_members set assigned_to = $2, review_status = 'reviewed' where shortlist_id = $1`, [listTeam, u.coach]);
  });
  await check('notas internas: nunca las ve el atleta ni otra universidad', async () => {
    await as(u.coach, `insert into org_notes (organization_id, athlete_id, author_id, body) values ($1, $2, $3, 'Ver partido completo')`, [uniId, u.adult, u.coach]);
    eq((await as(u.adult, `select count(*)::int n from org_notes`)).rows[0].n, 0);
    eq((await as(otherUni, `select count(*)::int n from org_notes`)).rows[0].n, 0);
    eq((await as(u.uni, `select count(*)::int n from org_notes where athlete_id = $1`, [u.adult])).rows[0].n, 1);
  });
  await check('candidatos: la etapa interna es privada de la organización; la asignación exige ser miembro', async () => {
    const c = (await as(u.uni, `insert into org_candidates (organization_id, athlete_id, internal_stage) values ($1, $2, 'priority_review') on conflict (organization_id, athlete_id) do update set internal_stage = 'priority_review' returning id`, [uniId, u.adult])).rows[0].id;
    eq((await as(u.adult, `select count(*)::int n from org_candidates`)).rows[0].n, 0);
    eq((await as(otherUni, `select count(*)::int n from org_candidates where organization_id = $1`, [uniId])).rows[0].n, 0);
    await expectError(() => as(u.uni, `update org_candidates set assigned_to = $2 where id = $1`, [c, otherUni]), /assignee_not_member/);
    await as(u.uni, `update org_candidates set assigned_to = $2 where id = $1`, [c, u.coach]);
    const kinds = (await as(u.uni, `select kind from org_activity where organization_id = $1 and athlete_id = $2`, [uniId, u.adult])).rows.map((r) => r.kind);
    eq(kinds.includes('shortlisted') && kinds.includes('note_added') && kinds.includes('assigned'), true);
    await expectError(() => as(u.uni, `update org_activity set kind = 'export' where organization_id = $1`, [uniId]));
  });
  await check('solicitud de información: el atleta decide y el acceso al documento caduca', async () => {
    const doc = (await as(u.adult, `insert into athlete_documents (athlete_id, kind, title) values ($1, 'transcript', 'Expediente') returning id`, [u.adult])).rows[0].id;
    const req = (await as(u.coach, `insert into info_requests (organization_id, athlete_id, requested_by, kind, message) values ($1, $2, $3, 'transcript', 'Necesitamos tu expediente académico') returning id, status`, [uniId, u.adult, u.coach])).rows[0];
    eq(req.status, 'pending');
    eq((await as(u.coach, `select count(*)::int n from athlete_documents where id = $1`, [doc])).rows[0].n, 0, 'existe ≠ compartido');
    await expectError(() => as(u.coach, `select respond_info_request($1, true, $2, null)`, [req.id, doc]));
    await as(u.adult, `select respond_info_request($1, true, $2, current_date + 10)`, [req.id, doc]);
    eq((await as(u.coach, `select count(*)::int n from athlete_documents where id = $1`, [doc])).rows[0].n, 1);
    eq((await as(otherUni, `select count(*)::int n from athlete_documents where id = $1`, [doc])).rows[0].n, 0);
    await as(u.coach, `select log_document_access($1)`, [req.id]);
    await db.query(`update info_requests set shared_until = current_date - 1 where id = $1`, [req.id]);
    eq((await as(u.coach, `select count(*)::int n from athlete_documents where id = $1`, [doc])).rows[0].n, 0, 'caducado');
  });
  await check('menores: la solicitud va a la familia y el menor no puede compartir solo', async () => {
    await as(u.minor, `update athlete_profiles set profile_visibility = 'verified_orgs' where user_id = $1`, [u.minor]);
    const r = (await as(u.uni, `insert into info_requests (organization_id, athlete_id, requested_by, kind, message) values ($1, $2, $3, 'full_game_video', 'Queremos ver un partido completo') returning id, status`, [uniId, u.minor, u.uni])).rows[0];
    eq(r.status, 'pending_guardian');
    await expectError(() => as(u.minor, `select respond_info_request($1, true, null, null)`, [r.id]), /guardian_required/);
  });
  await check('búsqueda: un bloque deportivo privado no se ve ni se puede filtrar', async () => {
    await as(u.adult, `update athlete_profiles set profile_visibility = 'public', sport_visibility = 'private', height_cm = 181 where user_id = $1`, [u.adult]);
    const row = (await as(u.coach, `select sport_id, height_cm from athlete_directory where user_id = $1`, [u.adult])).rows[0];
    eq(row.sport_id, null); eq(row.height_cm, null);
    eq((await as(u.coach, `select count(*)::int n from athlete_directory where user_id = $1 and height_cm >= 180`, [u.adult])).rows[0].n, 0);
    eq((await as(u.adult, `select height_cm from athlete_directory where user_id = $1`, [u.adult])).rows[0].height_cm, 181, 'el atleta sí');
    await as(u.adult, `update athlete_profiles set sport_visibility = 'members' where user_id = $1`, [u.adult]);
  });
  await check('búsqueda de talento: los filtros nuevos respetan el bloque de visibilidad y no son un oráculo', async () => {
    await as(u.adult, `update athlete_profiles set profile_visibility = 'public', sport_visibility = 'members', nationality = 'ES', weight_kg = 78, dominant_side = 'left', league = 'Liga demo', years_experience = 6 where user_id = $1`, [u.adult]);
    await as(u.adult, `insert into athlete_languages (athlete_id, language_code, level) values ($1, 'en', 'b2') on conflict (athlete_id, language_code) do update set level = 'b2'`, [u.adult]);
    const r = (await as(u.coach, `select nationality, weight_kg, dominant_side, league, years_experience, english_level from athlete_directory where user_id = $1`, [u.adult])).rows[0];
    eq(r.nationality, 'ES'); eq(r.weight_kg, 78); eq(r.dominant_side, 'left'); eq(r.english_level, 'b2');
    eq((await as(u.coach, `select count(*)::int n from athlete_directory where user_id = $1 and dominant_side = 'left' and weight_kg between 70 and 80`, [u.adult])).rows[0].n, 1, 'filtrable');
    // Bloque deportivo privado: peso, lateralidad, liga y experiencia desaparecen y no se pueden filtrar.
    await as(u.adult, `update athlete_profiles set sport_visibility = 'private' where user_id = $1`, [u.adult]);
    const h = (await as(u.coach, `select weight_kg, dominant_side, league, years_experience from athlete_directory where user_id = $1`, [u.adult])).rows[0];
    eq(h.weight_kg, null); eq(h.dominant_side, null); eq(h.league, null); eq(h.years_experience, null);
    eq((await as(u.coach, `select count(*)::int n from athlete_directory where user_id = $1 and dominant_side = 'left'`, [u.adult])).rows[0].n, 0, 'oculto = no filtrable');
    eq((await as(u.adult, `select weight_kg from athlete_directory where user_id = $1`, [u.adult])).rows[0].weight_kg, 78, 'el atleta sí');
    await as(u.adult, `update athlete_profiles set sport_visibility = 'members' where user_id = $1`, [u.adult]);
    // Estadística validada por club: solo cuenta si el bloque de estadísticas es visible.
    const def = (await db.query(`select id from sport_stat_definitions limit 1`)).rows[0].id;
    await db.query(`insert into athlete_statistics (athlete_id, stat_definition_id, season, value, source) values ($1, $2, '2026', 1, 'club_verified') on conflict do nothing`, [u.adult, def]);
    await as(u.adult, `update athlete_profiles set stats_visibility = 'members' where user_id = $1`, [u.adult]);
    eq((await as(u.coach, `select has_verified_stats v from athlete_directory where user_id = $1`, [u.adult])).rows[0].v, true);
    await as(u.adult, `update athlete_profiles set stats_visibility = 'private' where user_id = $1`, [u.adult]);
    eq((await as(u.coach, `select has_verified_stats v from athlete_directory where user_id = $1`, [u.adult])).rows[0].v, false, 'oculto');
    await as(u.adult, `update athlete_profiles set stats_visibility = 'members' where user_id = $1`, [u.adult]);
  });
  await check('becas: sin información no se puede anunciar ayuda; la confirmada solo vive en la oferta', async () => {
    const opp = (await db.query(`select id from opportunities where organization_id = $1 limit 1`, [uniId])).rows[0];
    if (!opp) return;
    await expectError(() => as(u.uni, `update opportunities set scholarship_status = 'not_provided', aid_amount_usd = 20000 where id = $1`, [opp.id]));
    await expectError(() => as(u.uni, `update opportunities set scholarship_status = 'confirmed_in_offer' where id = $1`, [opp.id]));
  });
  await check('oferta de la organización: entra en la entidad compartida y la ve el atleta', async () => {
    const c = (await as(u.uni, `select id from org_candidates where organization_id = $1 and athlete_id = $2`, [uniId, u.adult])).rows[0].id;
    await expectError(() => as(u.coach, `select org_record_offer($1, 40000, 10000, 'yes', true, null, 'athletic')`, [c]), /not_allowed/);
    await as(u.uni, `select org_record_offer($1, 40000, 10000, 'yes', true, null, 'athletic')`, [c]);
    eq((await as(u.adult, `select count(*)::int n from athlete_offers where source = 'organization'`)).rows[0].n >= 1, true);
  });
  await check('salida de staff: pierde el acceso, se liberan asignaciones y queda en auditoría; siempre queda un admin', async () => {
    await as(u.uni, `delete from organization_members where organization_id = $1 and user_id = $2`, [uniId, u.coach]);
    eq((await as(u.coach, `select count(*)::int n from org_candidates where organization_id = $1`, [uniId])).rows[0].n, 0);
    eq((await as(u.uni, `select count(*)::int n from org_candidates where organization_id = $1 and assigned_to = $2`, [uniId, u.coach])).rows[0].n, 0);
    eq((await as(u.uni, `select visibility from org_shortlists where id = $1`, [listPriv])).rows[0].visibility, 'team', 'su lista privada pasa al equipo');
    eq((await as(u.uni, `select count(*)::int n from org_activity where organization_id = $1 and kind = 'member_removed'`, [uniId])).rows[0].n, 1);
    await expectError(() => as(u.uni, `delete from organization_members where organization_id = $1 and user_id = $2`, [uniId, u.uni]), /last_admin/);
    await as(u.uni, `insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'coach')`, [uniId, u.coach]);
  });

  // ---------------------------------------------------------------- Fase 04 · foto del encaje al guardar
  await check('foto de encaje: el atleta la guarda en su guardado; nadie más la lee; tamaño acotado', async () => {
    const snap = JSON.stringify({ v: 'gm-2.0', s: 82, c: 'medium', f: { english: ['unknown', 'Inglés', 'athlete'] } });
    await as(u.adult, `update saved_items set match_snapshot = $2::jsonb where athlete_id = $1 and target_kind = 'institution' and target_id = $3`, [u.adult, snap, gmInst]);
    eq((await as(u.adult, `select match_snapshot->>'c' c from saved_items where athlete_id = $1 and target_id = $2`, [u.adult, gmInst])).rows[0].c, 'medium');
    eq((await as(u.uni, `select count(*)::int n from saved_items where match_snapshot is not null`)).rows[0].n, 0);
    await expectError(() => as(u.adult, `update saved_items set match_snapshot = to_jsonb(repeat('x', 20000)) where athlete_id = $1`, [u.adult]));
  });

  // ---------------------------------------------------------------- Fase 06 · historial de Gala AI (opcional)
  await check('gala ai: sin activar el historial no se puede guardar nada', async () => {
    await expectError(() => as(u.adult, `insert into ai_conversations (user_id, title) values ($1, 'x')`, [u.adult]), /history_disabled/);
  });
  await check('gala ai: con historial, solo el dueño ve y escribe; desactivarlo lo borra todo', async () => {
    await as(u.adult, `insert into ai_preferences (user_id, save_history) values ($1, true) on conflict (user_id) do update set save_history = true`, [u.adult]);
    const cid = (await as(u.adult, `insert into ai_conversations (user_id, title) values ($1, 'Plazos') returning id`, [u.adult])).rows[0].id;
    await as(u.adult, `insert into ai_messages (conversation_id, user_id, role, content) values ($1, $2, 'user', 'hola')`, [cid, u.adult]);
    eq((await as(u.parent, `select count(*)::int n from ai_messages`)).rows[0].n, 0, 'la familia no lo ve');
    eq((await as(u.uni, `select count(*)::int n from ai_conversations`)).rows[0].n, 0, 'una organización no lo ve');
    await expectError(() => as(u.uni, `insert into ai_messages (conversation_id, user_id, role, content) values ($1, $2, 'user', 'x')`, [cid, u.uni]));
    await as(u.adult, `update ai_preferences set save_history = false where user_id = $1`, [u.adult]);
    eq((await as(u.adult, `select count(*)::int n from ai_conversations`)).rows[0].n, 0, 'al desactivar se borra');
  });

  // ---------------------------------------------------------------- 11 / 11A · Trials & Academy Programs
  results.push('\nPrompt 11A: Trials & Academy Programs');
  // Organización verificada (club o academia) cuyo creador queda como dueño.
  const verifiedOrg = async (owner, name, type) => {
    const id = (await as(owner, `insert into organizations (name, type, created_by) values ($1, $2, $3) returning id`, [name, type, owner])).rows[0].id;
    await as(owner, `update organizations set verification_status = 'submitted' where id = $1`, [id]);
    await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [id]);
    const st = (await db.query(`select verification_status, org_status from organizations where id = $1`, [id])).rows[0];
    eq(`${st.verification_status}/${st.org_status}`, 'verified/active', 'organización verificada');
    return id;
  };
  // Trial o programa completo y publicable (las reglas de publicación las aplica la BD).
  const makeOpp = async (owner, org, { type = 'tryout', price = 'free', amount = null, mode = 'direct', capacity = null, extraCosts = [], title = 'Trial U18 base' } = {}) => {
    const id = (await as(owner, `insert into opportunities (organization_id, created_by, type, title, description, sport_id, start_at, timezone, city, country, age_category_code)
      values ($1, $2, $3, $4, 'Prueba para bases U18 durante dos días en Valencia.', 'basketball', now() + interval '30 days', 'Europe/Madrid', 'Valencia', 'ES', 'U18') returning id`,
      [org, owner, type, title])).rows[0].id;
    if (mode === 'application_required' || type === 'academy') await as(owner, `update opportunities set deadline = current_date + 20 where id = $1`, [id]);

    if (type === 'academy') {
      await as(owner, `insert into academy_program_details (opportunity_id, calendar_type, price_status, capacity) values ($1, 'fixed_term', $2, $3)`, [id, price, capacity]);
    } else {
      await as(owner, `insert into trial_details (opportunity_id, registration_mode, price_status, capacity) values ($1, $2, $3, $4)`, [id, mode, price, capacity]);
    }
    if (amount != null) await as(owner, `insert into opportunity_cost_components (opportunity_id, component_type, label, amount, currency) values ($1, $2, $3, $4, 'EUR')`,
      [id, type === 'academy' ? 'program_fee' : 'registration', type === 'academy' ? 'Cuota del programa' : 'Inscripción', amount]);
    for (const c of extraCosts) await as(owner, `insert into opportunity_cost_components (opportunity_id, component_type, label, amount, currency, required, included) values ($1, $2, $3, $4, $5, $6, $7)`,
      [id, c.type, c.label, c.amount ?? null, c.amount != null ? 'EUR' : null, c.required ?? true, c.included ?? false]);
    await as(owner, `insert into opportunity_requirements (opportunity_id, kind, strength, params, label) values ($1, 'age', 'required', '{"min": 15, "max": 18}', 'Edad')`, [id]);
    await as(u.admin, `update opportunities set status = 'published' where id = $1`, [id]);
    return id;
  };
  const startEvent = (opp) => as(u.admin, `update opportunities set start_at = now() - interval '1 hour' where id = $1`, [opp]);

  let clubA; let academyC; let freeTrial; let paidTrial; let inviteTrial; let program; let agencyT;
  await check('11A publicación: solo con lo obligatorio (fecha, lugar, categoría, coste, requisitos) y mensajes concretos', async () => {
    clubA = await verifiedOrg(u.coach2, 'Club Trials CF', 'club');
    const draft = (await as(u.coach2, `insert into opportunities (organization_id, created_by, type, title, description, sport_id)
      values ($1, $2, 'tryout', 'Trial sin datos', 'Borrador incompleto para comprobar la validación.', 'basketball') returning id`, [clubA, u.coach2])).rows[0].id;
    await expectError(() => as(u.coach2, `update opportunities set status = 'pending_review' where id = $1`, [draft]), /not_publishable:.*details/);
    await as(u.coach2, `insert into trial_details (opportunity_id, price_status) values ($1, 'paid')`, [draft]);
    const gaps = (await as(u.coach2, `select opportunity_publish_gaps($1) g`, [draft])).rows[0].g;
    for (const g of ['location', 'age_category', 'requirements', 'date', 'price']) eq(gaps.includes(g), true, `falta ${g}`);
    // Un trial de pago nunca se publica sin importe; «0 €» o null nunca equivalen a «gratis».
    await expectError(() => as(u.coach2, `insert into opportunity_cost_components (opportunity_id, component_type, label, amount) values ($1, 'registration', 'Inscripción', 150)`, [draft]), /cost_amount_has_currency/);
    await expectError(() => as(u.coach2, `insert into trial_details (opportunity_id) values ($1)`, [draft]), /duplicate key/);
    // Especialización solo para su tipo; equipo de otra organización imposible.
    const uniOpp = (await as(u.uni, `insert into opportunities (organization_id, created_by, type, title, description, sport_id) values ($1, $2, 'athletic_scholarship', 'Beca', 'Beca universitaria completa de baloncesto.', 'basketball') returning id`, [uniId, u.uni])).rows[0].id;
    await expectError(() => as(u.uni, `insert into trial_details (opportunity_id) values ($1)`, [uniOpp]), /not_a_trial/);
    await expectError(() => db.query(`update opportunities set timezone = 'Mars/Olympus' where id = $1`, [draft]), /invalid_timezone/);
  });

  await check('11A escenario 1 · trial gratuito: candidatura → club acepta → familia aprueba → club confirma → asistencia → recruiting', async () => {
    freeTrial = await makeOpp(u.coach2, clubA, { mode: 'application_required' });
    eq((await as(u.anon ?? null, `select price_status from trial_details where opportunity_id = $1`, [freeTrial])).rows[0].price_status, 'free', 'público ve «gratis» declarado');
    // Modo candidatura: no se puede inscribir sin candidatura aceptada.
    await expectError(() => as(u.minor, `select trial_register($1, $2)`, [freeTrial, u.minor]), /application_required/);
    const app = (await as(u.minor, `insert into applications (opportunity_id, athlete_id, organization_id) values ($1, $2, $3) returning id, organization_id, guardian_consent_status`, [freeTrial, u.minor, uniId])).rows[0];
    eq(app.organization_id, clubA, 'el tenant lo decide la oportunidad, no el cliente');
    eq(app.guardian_consent_status, 'pending');
    // El atleta no puede aceptarse a sí mismo; otra organización tampoco decide.
    await expectError(() => as(u.minor, `update applications set status = 'accepted' where id = $1`, [app.id]), /athlete_can_only_withdraw/);
    await expectError(() => as(u.uni, `select application_org_decide($1, 'accepted')`, [app.id]), /not_allowed/);
    eq((await as(u.coach2, `select application_org_decide($1, 'accepted') s`, [app.id])).rows[0].s, 'accepted');
    eq((await as(u.coach2, `select application_org_decide($1, 'accepted') s`, [app.id])).rows[0].s, 'accepted', 'doble clic idempotente');
    const reg = (await as(u.minor, `select id, status, guardian_status, origin, application_id from opportunity_registrations where opportunity_id = $1 and athlete_id = $2`, [freeTrial, u.minor])).rows[0];
    eq(reg.status, 'pending'); eq(reg.guardian_status, 'pending'); eq(reg.origin, 'application'); eq(reg.application_id, app.id);
    // Sin la familia no se confirma.
    await expectError(() => as(u.coach2, `select trial_org_action($1, 'confirm')`, [reg.id]), /invalid_transition|guardian_consent_missing/);
    await expectError(() => as(u.minor, `select trial_respond($1, 'guardian_approve')`, [reg.id]), /invalid_transition/);
    eq((await as(u.parent, `select trial_respond($1, 'guardian_approve') s`, [reg.id])).rows[0].s, 'registered');
    eq((await as(u.parent, `select count(*)::int n from consents where user_id = $1 and purpose = 'trial_participation' and target_id = $2 and granted`, [u.minor, freeTrial])).rows[0].n >= 1, true, 'consentimiento granular registrado');
    eq((await as(u.coach2, `select trial_org_action($1, 'confirm') s`, [reg.id])).rows[0].s, 'confirmed');
    // Asistencia: desconocida hasta que el club la registra; nunca antes del evento; el atleta no puede marcarla.
    await expectError(() => as(u.coach2, `select attendance_record($1, 'no_show')`, [reg.id]), /event_not_started/);
    await expectError(() => as(u.minor, `insert into opportunity_attendance (registration_id, opportunity_id, organization_id, athlete_id, status) values ($1, $2, $3, $4, 'attended')`, [reg.id, freeTrial, clubA, u.minor]), /permission denied/);
    eq((await as(u.minor, `select count(*)::int n from opportunity_attendance where registration_id = $1`, [reg.id])).rows[0].n, 0, 'confirmado ≠ asistió');
    await startEvent(freeTrial);
    eq((await as(u.coach2, `select attendance_record($1, 'attended') s`, [reg.id])).rows[0].s, 'attended');
    eq((await as(u.coach2, `select attendance_record($1, 'attended') s`, [reg.id])).rows[0].s, 'attended', 'check-in doble no duplica');
    eq((await as(u.minor, `select status from opportunity_registrations where id = $1`, [reg.id])).rows[0].status, 'completed');
    // Resultado interno + mensaje compartido; recruiting central sin duplicar y sin oferta.
    await as(u.coach2, `select outcome_record($1, 'start_recruiting_process', 'Muy buena lectura de juego', 'Queremos seguir hablando contigo.')`, [reg.id]);
    const cand = (await as(u.coach2, `select id, source, registration_id from org_candidates where organization_id = $1 and athlete_id = $2`, [clubA, u.minor])).rows;
    eq(cand.length, 1); eq(cand[0].source === 'trial' || cand[0].source === 'application', true); eq(cand[0].registration_id, reg.id);
    await as(u.coach2, `select start_recruiting_from_trial($1)`, [reg.id]);
    eq((await as(u.coach2, `select count(*)::int n from org_candidates where organization_id = $1 and athlete_id = $2`, [clubA, u.minor])).rows[0].n, 1, 'sin duplicar el proceso');
    eq((await as(u.minor, `select count(*)::int n from opportunity_outcomes`)).rows[0].n, 0, 'el resultado interno no es visible para el atleta');
    eq((await as(u.parent, `select count(*)::int n from opportunity_outcomes`)).rows[0].n, 0, 'ni para la familia');
    eq((await as(u.minor, `select athlete_update from opportunity_registrations where id = $1`, [reg.id])).rows[0].athlete_update, 'Queremos seguir hablando contigo.');
  });

  await check('11A escenario 2 · trial de pago: coste transparente (obligatorio vs opcional) y pago preparado, nunca marcable desde el cliente', async () => {
    academyC = await verifiedOrg(u.coach, 'Academia C', 'academy');
    paidTrial = await makeOpp(u.coach, academyC, { price: 'paid', amount: 150, capacity: 1, title: 'Trial de pago', extraCosts: [
      { type: 'accommodation', label: 'Alojamiento', amount: 80, required: false }, { type: 'meals', label: 'Comidas', included: true }] });
    const costs = (await as(u.adult, `select component_type, amount, required, included from opportunity_cost_components where opportunity_id = $1 order by sort, component_type`, [paidTrial])).rows;
    eq(costs.length, 3, 'el atleta ve todos los componentes');
    const reg = (await as(u.adult, `select trial_register($1, $2) id`, [paidTrial, u.adult])).rows[0].id;
    eq((await as(u.adult, `select status, payment_status from opportunity_registrations where id = $1`, [reg])).rows[0].payment_status, 'pending');
    const pays = (await as(u.adult, `select amount, currency, status from payment_requirements where registration_id = $1`, [reg])).rows;
    eq(pays.length, 1, 'solo lo obligatorio con importe (no el alojamiento opcional ni lo incluido)');
    eq(Number(pays[0].amount), 150); eq(pays[0].status, 'pending');
    await expectError(() => as(u.adult, `update payment_requirements set status = 'paid' where registration_id = $1`, [reg]), /permission denied/);
    await expectError(() => as(u.coach, `update payment_requirements set status = 'paid' where registration_id = $1`, [reg]), /permission denied/);
    // Capacidad confirmada: plazas libres derivadas; no se confirma por encima.
    eq((await as(u.coach, `select trial_org_action($1, 'confirm') s`, [reg])).rows[0].s, 'confirmed');
    eq((await as(u.coach, `select opportunity_visible_confirmed_count($1) n`, [paidTrial])).rows[0].n, 1);
    const reg2 = (await as(u.privateAth, `select trial_register($1, $2) id`, [paidTrial, u.privateAth])).rows[0].id;
    await expectError(() => as(u.coach, `select trial_org_action($1, 'confirm')`, [reg2]), /capacity_reached/);
    eq((await as(u.coach, `select trial_org_action($1, 'waitlist') s`, [reg2])).rows[0].s, 'waitlisted');
  });

  await check('11A agente: con representación activa propone; si cuesta dinero el atleta acepta antes; no inscribe a quien no representa', async () => {
    agencyT = (await as(u.agent, `insert into organizations (name, type, created_by) values ('Agency Trials', 'agency', $1) returning id`, [u.agent])).rows[0].id;
    await expectError(() => as(u.agent, `select trial_register($1, $2, $3)`, [paidTrial, u.adult, agencyT]), /not_allowed/);
    await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [agencyT]);
    { const rid = await repRequest(u.agent, agencyT, u.adult); await as(u.adult, `select representation_respond($1, true)`, [rid]); }
    const t3 = await makeOpp(u.coach, academyC, { price: 'paid', amount: 40, title: 'Trial agente' });
    eq((await as(u.agent, `select count(*)::int n from agent_representations where agency_id = $1 and athlete_id = $2 and status = 'active'`, [agencyT, u.adult])).rows[0].n, 1, 'representación activa');
    {
      const r = (await as(u.agent, `select trial_register($1, $2, $3) id`, [t3, u.adult, agencyT])).rows[0].id;
      const row = (await as(u.agent, `select status, needs_athlete_ok from opportunity_registrations where id = $1`, [r])).rows[0];
      eq(row.status, 'pending'); eq(row.needs_athlete_ok, true);
      await expectError(() => as(u.agent, `select trial_respond($1, 'confirm_cost')`, [r]), /invalid_transition/);
      eq((await as(u.agent, `select trial_register($1, $2, $3) id`, [t3, u.adult, agencyT])).rows[0].id, r, 'idempotente');
      eq((await as(u.adult, `select trial_respond($1, 'confirm_cost') s`, [r])).rows[0].s, 'registered');
    }
    await expectError(() => as(u.agent, `select trial_register($1, $2, $3)`, [t3, u.privateAth, agencyT]), /not_allowed/);
    await expectError(() => as(u.adult, `insert into opportunity_registrations (opportunity_id, organization_id, athlete_id, status, origin) values ($1, $2, $3, 'confirmed', 'athlete')`, [t3, academyC, u.adult]), /permission denied/);
  });

  await check('11A escenario 3 · invitación del club: interesado ≠ inscrito; la familia aprueba y se crea la inscripción con su procedencia', async () => {
    inviteTrial = await makeOpp(u.coach2, clubA, { mode: 'invitation_only', title: 'Trial por invitación' });
    await expectError(() => as(u.adult, `select trial_register($1, $2)`, [inviteTrial, u.adult]), /invitation_required/);
    await expectError(() => as(u.uni, `select trial_org_invite($1, $2)`, [inviteTrial, u.minor]), /not_allowed/);
    const inv = (await as(u.coach2, `select trial_org_invite($1, $2, 'shortlist') id`, [inviteTrial, u.minor])).rows[0].id;
    eq((await as(u.coach2, `select trial_org_invite($1, $2, 'shortlist') id`, [inviteTrial, u.minor])).rows[0].id, inv, 'invitación idempotente');
    eq((await as(u.adult, `select count(*)::int n from opportunity_invitations where id = $1`, [inv])).rows[0].n, 0, 'otros atletas no la ven');
    eq((await as(u.minor, `select invitation_respond($1, 'viewed') s`, [inv])).rows[0].s, 'viewed');
    eq((await as(u.minor, `select invitation_respond($1, 'interested') s`, [inv])).rows[0].s, 'interested');
    eq((await as(u.minor, `select count(*)::int n from opportunity_registrations where opportunity_id = $1`, [inviteTrial])).rows[0].n, 0, 'interesado no crea inscripción');
    eq((await as(u.parent, `select invitation_respond($1, 'guardian_approve') s`, [inv])).rows[0].s, 'registered');
    const reg = (await as(u.minor, `select status, origin, invitation_id, guardian_status from opportunity_registrations where opportunity_id = $1 and athlete_id = $2`, [inviteTrial, u.minor])).rows[0];
    eq(reg.status, 'registered'); eq(reg.origin, 'club_invite'); eq(reg.invitation_id, inv); eq(reg.guardian_status, 'approved');
    eq((await as(u.minor, `select status from opportunity_invitations where id = $1`, [inv])).rows[0].status, 'converted_to_registration');
  });

  await check('QA coach #2 · una universidad no invita a su campus antes de la ventana NCAA (división null → regla D-I)', async () => {
    const camp = await makeOpp(u.uni, uniId, { type: 'camp_showcase', mode: 'invitation_only', title: 'Campus de verano' });
    await db.query(`update athlete_profiles set graduation_year = $2 where user_id = $1`, [teen, farYear]);
    try {
      await expectError(() => as(u.uni, `select trial_org_invite($1, $2, 'discovery', null, 'Ven a nuestro campus')`, [camp, teen]), /ncaa_contact_window_closed/);
      eq((await db.query(`select count(*)::int n from opportunity_invitations where opportunity_id = $1`, [camp])).rows[0].n, 0, 'sin invitación');
      await db.query(`update organizations set division = null where id = $1`, [uniId]);
      await expectError(() => as(u.uni, `select trial_org_invite($1, $2)`, [camp, teen]), /ncaa_contact_window_closed/);
      await db.query(`update organizations set division = 'ncaa_d1' where id = $1`, [uniId]);
      await db.query(`update athlete_profiles set graduation_year = 2027 where user_id = $1`, [teen]);
      const inv = (await as(u.uni, `select trial_org_invite($1, $2) id`, [camp, teen])).rows[0].id;
      eq(typeof inv, 'string', 'con la ventana abierta sí invita');
    } finally {
      await db.query(`update organizations set division = 'ncaa_d1' where id = $1`, [uniId]);
      await db.query(`update athlete_profiles set graduation_year = 2027 where user_id = $1`, [teen]);
    }
  });

  await check('11A escenario 4 · programa de academia: candidatura → aceptada → plaza ofrecida → aceptada → matrícula (aceptado ≠ matriculado)', async () => {
    program = await makeOpp(u.coach, academyC, { type: 'academy', price: 'paid', amount: 8000, title: 'Programa anual', extraCosts: [
      { type: 'accommodation', label: 'Alojamiento', amount: 4500 }, { type: 'registration', label: 'Matrícula', amount: 250 }, { type: 'meals', label: 'Comidas', included: true },
      { type: 'transport', label: 'Viaje', required: false }] });
    const req = (await as(u.adult, `select coalesce(sum(amount), 0)::int t from opportunity_cost_components where opportunity_id = $1 and required and not included`, [program])).rows[0].t;
    eq(req, 12750, 'coste obligatorio conocido sin inventar el viaje');
    const app = (await as(u.adult, `insert into applications (opportunity_id, athlete_id) values ($1, $2) returning id`, [program, u.adult])).rows[0].id;
    await as(u.coach, `select application_org_decide($1, 'accepted')`, [app]);
    const enr = (await as(u.adult, `select id, status, application_id from program_enrollments where opportunity_id = $1 and athlete_id = $2`, [program, u.adult])).rows[0];
    eq(enr.status, 'offered'); eq(enr.application_id, app);
    await expectError(() => as(u.adult, `update program_enrollments set status = 'enrolled' where id = $1`, [enr.id]).then((r) => { if (!r.rowCount) throw new Error('permission denied (0 filas)'); }), /permission denied/);
    await expectError(() => as(u.coach, `select enrollment_org_action($1, 'enroll')`, [enr.id]), /invalid_transition/);
    eq((await as(u.adult, `select enrollment_respond($1, 'accept') s`, [enr.id])).rows[0].s, 'accepted');
    eq((await as(u.adult, `select count(*)::int n from payment_requirements where enrollment_id = $1`, [enr.id])).rows[0].n, 3, 'cuota + alojamiento + matrícula');
    eq((await as(u.coach, `select enrollment_org_action($1, 'enroll') s`, [enr.id])).rows[0].s, 'enrolled');
    eq((await as(u.coach, `select enrollment_org_action($1, 'activate') s`, [enr.id])).rows[0].s, 'active');
    await expectError(() => as(u.coach, `select application_org_decide($1, 'declined')`, [app]), /invalid_transition/);
  });

  await check('11A integridad: equipo de otro tenant imposible, candidatura duplicada bloqueada', async () => {
    const progA = (await as(u.coach2, `insert into org_programs (organization_id, sport_id, gender, name) values ($1, 'basketball', 'women', 'Femenino') returning id`, [clubA])).rows[0].id;
    const teamA = (await as(u.coach2, `insert into org_teams (organization_id, program_id, name, age_category_code, created_by) values ($1, $2, 'U18 A', 'U18', $3) returning id`, [clubA, progA, u.coach2])).rows[0].id;
    // Un programa de otra organización no puede alojar un equipo de este club.
    const progC = (await as(u.coach, `insert into org_programs (organization_id, sport_id, gender, name) values ($1, 'basketball', 'men', 'Masculino') returning id`, [academyC])).rows[0].id;
    await expectError(() => as(u.coach2, `insert into org_teams (organization_id, program_id, name, created_by) values ($1, $2, 'Intruso', $3)`, [clubA, progC, u.coach2]), /team_program_org|row-level security/);
    // Un trial de la academia no puede apuntar al equipo del club.
    await expectError(() => as(u.coach, `update opportunities set team_id = $1 where id = $2`, [teamA, paidTrial]), /team|violates|row-level security/);
    eq((await db.query(`select team_id from opportunities where id = $1`, [paidTrial])).rows[0].team_id, null, 'sin equipo ajeno');
    // Segunda candidatura activa a la misma oportunidad: bloqueada.
    await expectError(() => as(u.minor, `insert into applications (opportunity_id, athlete_id) values ($1, $2)`, [freeTrial, u.minor]), /duplicate key|already/);
  });

  await check('11A escenario 5 · multitenant: otro club no modifica el trial ni ve candidaturas, inscripciones, asistencia, resultados ni matrículas', async () => {
    const r = await as(u.uni, `update trial_details set price_status = 'free' where opportunity_id = $1`, [paidTrial]);
    eq(r.rowCount, 0, 'no modifica');
    eq((await as(u.uni, `update opportunity_cost_components set amount = 1 where opportunity_id = $1`, [paidTrial])).rowCount, 0, 'no cambia precios');
    for (const t of ['applications', 'opportunity_registrations', 'opportunity_invitations', 'opportunity_attendance', 'opportunity_outcomes', 'program_enrollments', 'payment_requirements']) {
      eq((await as(u.uni, `select count(*)::int n from ${t} where organization_id in ($1, $2)`, [clubA, academyC])).rows[0].n, 0, t);
      eq((await as(u.brand, `select count(*)::int n from ${t} where organization_id in ($1, $2)`, [clubA, academyC])).rows[0].n, 0, `${t} (marca)`);
    }
    const reg = (await db.query(`select id from opportunity_registrations where opportunity_id = $1 limit 1`, [freeTrial])).rows[0].id;
    for (const sql of [`select trial_org_action($1, 'decline')`, `select attendance_record($1, 'no_show')`, `select outcome_record($1, 'closed')`, `select start_recruiting_from_trial($1)`]) {
      await expectError(() => as(u.uni, sql, [reg]), /not_allowed/);
    }
    eq((await as(u.adult, `select count(*)::int n from opportunity_registrations where athlete_id <> $1`, [u.adult])).rows[0].n, 0, 'un atleta no ve quién más participa');
  });

  // ---------------------------------------------------------------- 11B · RLS & seguridad de Clubs & Academies
  results.push('\nPrompt 11B: RLS & seguridad de Clubs & Academies');
  const v = { scoutU18: randomUUID(), directorA: randomUUID(), viewerA: randomUUID(), ownerB: randomUUID(), unverified: randomUUID(), exParent: randomUUID() };
  for (const [name, id] of Object.entries(v)) {
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, `${name}@test.dev`, { display_name: name }]);
    await as(id, `insert into user_roles (user_id, role) values ($1, $2)`, [id, name === 'exParent' ? 'parent' : 'coach']);
  }
  let progFem; let teamU18; let teamFirst; let trialU18; let trialFirst; let clubB; let docT; let docMed;
  await check('11B equipos: el scout del U18 no ve el First Team; el director deportivo ve ambos', async () => {
    progFem = (await db.query(`select id from org_programs where organization_id = $1 and sport_id = 'basketball' and gender = 'women'`, [clubA])).rows[0]?.id
      ?? (await as(u.coach2, `insert into org_programs (organization_id, sport_id, gender, name) values ($1, 'basketball', 'women', 'Femenino base') returning id`, [clubA])).rows[0].id;
    teamU18 = (await as(u.coach2, `insert into org_teams (organization_id, program_id, name, age_category_code, created_by) values ($1, $2, 'U18 Femenino', 'U18', $3) returning id`, [clubA, progFem, u.coach2])).rows[0].id;
    teamFirst = (await as(u.coach2, `insert into org_teams (organization_id, program_id, name, age_category_code, created_by) values ($1, $2, 'Primer equipo', 'FIRST_TEAM', $3) returning id`, [clubA, progFem, u.coach2])).rows[0].id;
    await as(u.coach2, `insert into organization_members (organization_id, user_id, member_role, team_scope, team_ids) values ($1, $2, 'recruiter', 'selected', $3)`, [clubA, v.scoutU18, [teamU18]]);
    await as(u.coach2, `insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'athletic_director')`, [clubA, v.directorA]);
    await as(u.coach2, `insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'viewer')`, [clubA, v.viewerA]);
    // Un equipo de otra organización no se puede asignar a un miembro.
    await expectError(() => as(u.coach2, `update organization_members set team_scope = 'selected', team_ids = $1 where organization_id = $2 and user_id = $3`, [[randomUUID()], clubA, v.viewerA]), /team_not_in_org/);
    trialU18 = await makeOpp(u.coach2, clubA, { title: 'Trial U18 femenino' });
    trialFirst = await makeOpp(u.coach2, clubA, { title: 'Trial primer equipo' });
    await as(u.admin, `update opportunities set team_id = $1 where id = $2`, [teamU18, trialU18]);
    await as(u.admin, `update opportunities set team_id = $1 where id = $2`, [teamFirst, trialFirst]);
    for (const t of [trialU18, trialFirst]) await as(u.adult, `select trial_register($1, $2)`, [t, u.adult]);
    const sees = async (who, t) => (await as(who, `select count(*)::int n from opportunity_registrations where opportunity_id = $1`, [t])).rows[0].n;
    eq(await sees(v.scoutU18, trialU18), 1, 'scout U18 → su equipo');
    eq(await sees(v.scoutU18, trialFirst), 0, 'scout U18 → First Team');
    eq(await sees(v.directorA, trialFirst), 1, 'director → First Team');
    eq(await sees(v.viewerA, trialU18), 0, 'viewer sin permisos');
    const regFirst = (await db.query(`select id from opportunity_registrations where opportunity_id = $1`, [trialFirst])).rows[0].id;
    await expectError(() => as(v.scoutU18, `select trial_org_action($1, 'confirm')`, [regFirst]), /not_allowed/);
    await expectError(() => as(v.scoutU18, `select trial_org_invite($1, $2)`, [trialFirst, u.adult]), /not_allowed/);
    eq((await as(v.directorA, `select trial_org_action($1, 'confirm') s`, [regFirst])).rows[0].s, 'confirmed');
    // Borrador de otro equipo: invisible para el scout; visible para el director.
    await as(u.admin, `update opportunities set status = 'draft' where id = $1`, [trialFirst]).catch(() => null);
    const draft = (await as(u.coach2, `insert into opportunities (organization_id, created_by, type, title, description, sport_id, team_id, program_id) values ($1, $2, 'tryout', 'Borrador First Team', 'Trial interno todavía en preparación.', 'basketball', $3, $4) returning id`, [clubA, u.coach2, teamFirst, progFem])).rows[0].id;
    eq((await as(v.scoutU18, `select count(*)::int n from opportunities where id = $1`, [draft])).rows[0].n, 0, 'scout no ve borrador de otro equipo');
    eq((await as(v.directorA, `select count(*)::int n from opportunities where id = $1`, [draft])).rows[0].n, 1, 'director sí');
    for (const who of [u.adult, u.parent, u.uni, null]) eq((await as(who, `select count(*)::int n from opportunities where id = $1`, [draft])).rows[0].n, 0, `borrador oculto a ${who}`);
  });

  await check('11B aislamiento: el Club B no accede a nada privado del Club A (cambiar organization_id no ayuda)', async () => {
    clubB = await verifiedOrg(v.ownerB, 'Club B Basket', 'club');
    const tables = ['applications', 'opportunity_registrations', 'opportunity_invitations', 'opportunity_attendance', 'opportunity_outcomes',
      'program_enrollments', 'payment_requirements', 'org_candidates', 'recruiting_needs', 'org_shortlists', 'org_notes', 'document_access_grants'];
    for (const t of tables) eq((await as(v.ownerB, `select count(*)::int n from ${t} where organization_id = $1`, [clubA])).rows[0].n, 0, t);
    const reg = (await db.query(`select id from opportunity_registrations where opportunity_id = $1`, [trialU18])).rows[0].id;
    for (const sql of [`select trial_org_action($1, 'confirm')`, `select attendance_record($1, 'attended')`, `select outcome_record($1, 'closed')`, `select start_recruiting_from_trial($1)`]) {
      await expectError(() => as(v.ownerB, sql, [reg]), /not_allowed/);
    }
    // Insertar con el organization_id de otro club tampoco sirve.
    await expectError(() => as(v.ownerB, `insert into recruiting_needs (organization_id, sport_id, title) values ($1, 'basketball', 'Base U18')`, [clubA]), /row-level security|violates/);
    await expectError(() => as(v.ownerB, `insert into org_shortlists (organization_id, name, owner_id) values ($1, 'Robada', $2)`, [clubA, v.ownerB]), /row-level security|violates/);
    eq((await as(v.ownerB, `update opportunities set title = 'hackeado' where id = $1`, [trialU18])).rowCount, 0, 'no edita trials ajenos');
    // Presupuesto familiar: ningún club lo ve.
    for (const who of [u.coach2, v.directorA, v.ownerB]) eq((await as(who, `select count(*)::int n from athlete_finances`)).rows[0].n, 0, 'family budget');
  });

  await check('11B candidaturas: el staff no cambia el estado de un trial por UPDATE directo; el atleta no se acepta ni aplica por otro', async () => {
    const t = await makeOpp(u.coach2, clubA, { mode: 'application_required', title: 'Trial con candidatura' });
    const app = (await as(u.adult, `insert into applications (opportunity_id, athlete_id) values ($1, $2) returning id`, [t, u.adult])).rows[0].id;
    await expectError(() => as(u.coach2, `update applications set status = 'accepted' where id = $1`, [app]), /use_application_org_decide/);
    await expectError(() => as(u.adult, `update applications set status = 'accepted' where id = $1`, [app]), /athlete_can_only_withdraw|use_application/);
    await expectError(() => as(u.adult, `insert into applications (opportunity_id, athlete_id) values ($1, $2)`, [t, u.privateAth]), /row-level security/);
    eq((await as(v.viewerA, `select count(*)::int n from applications where id = $1`, [app])).rows[0].n, 0, 'viewer no ve candidaturas');
    await expectError(() => as(v.ownerB, `select application_org_decide($1, 'accepted')`, [app]), /not_allowed/);
    eq((await as(u.coach2, `select application_org_decide($1, 'waitlisted') s`, [app])).rows[0].s, 'waitlisted');
  });

  await check('Trials «primero candidatura» (QA atleta #2): el atleta presenta candidatura, el club la ve y la acepta → queda inscrito', async () => {
    const t = await makeOpp(u.coach2, clubA, { mode: 'application_required', title: 'Trial candidatura adulto' });
    // Sin candidatura aceptada no hay inscripción directa.
    await expectError(() => as(u.adult, `select trial_register($1, $2)`, [t, u.adult]), /application_required/);
    // Nadie presenta candidatura por otro (ni la familia ni el club): solo el propio atleta.
    await expectError(() => as(u.parent, `insert into applications (opportunity_id, athlete_id) values ($1, $2)`, [t, u.minor]), /row-level security/);
    await expectError(() => as(u.coach2, `insert into applications (opportunity_id, athlete_id) values ($1, $2)`, [t, u.adult]), /row-level security/);
    const app = (await as(u.adult, `insert into applications (opportunity_id, athlete_id, athlete_message) values ($1, $2, 'Disponible todo junio') returning id, status, guardian_consent_status`, [t, u.adult])).rows[0];
    eq(app.status, 'applied'); eq(app.guardian_consent_status, 'not_required', 'adulto: sin tutor');
    await expectError(() => as(u.adult, `insert into applications (opportunity_id, athlete_id) values ($1, $2)`, [t, u.adult]), /duplicate key|unique/);
    // El club la ve (con el mensaje); otra organización no.
    eq((await as(u.coach2, `select athlete_message from applications where id = $1`, [app.id])).rows[0]?.athlete_message, 'Disponible todo junio');
    eq((await as(v.ownerB, `select count(*)::int n from applications where id = $1`, [app.id])).rows[0].n, 0, 'otro club no ve la candidatura');
    eq((await as(u.coach2, `select application_org_decide($1, 'accepted') s`, [app.id])).rows[0].s, 'accepted');
    const reg = (await as(u.adult, `select status, origin, guardian_status from opportunity_registrations where opportunity_id = $1 and athlete_id = $2`, [t, u.adult])).rows[0];
    eq(reg.status, 'registered'); eq(reg.origin, 'application'); eq(reg.guardian_status, 'not_required');
  });

  await check('11B documentos: concesión con finalidad y caducidad; otro club, caducada o revocada → nada; los muy sensibles, solo nominales', async () => {
    docT = (await as(u.adult, `insert into athlete_documents (athlete_id, kind, title, storage_path, uploaded_at) values ($1, 'transcript', 'Expediente 2026', $2, now()) returning id`, [u.adult, `${u.adult}/exp.pdf`])).rows[0].id;
    docMed = (await as(u.adult, `insert into athlete_documents (athlete_id, kind, title, storage_path, uploaded_at) values ($1, 'medical', 'Reconocimiento médico', $2, now()) returning id`, [u.adult, `${u.adult}/med.pdf`])).rows[0].id;
    const sees = async (who, d) => (await as(who, `select count(*)::int n from athlete_documents where id = $1`, [d])).rows[0].n;
    eq(await sees(u.coach2, docT), 0, 'sin concesión');
    // La organización no puede concederse acceso a sí misma.
    await expectError(() => as(u.coach2, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at) values ($1, $2, $3, 'application_review', now() + interval '10 days')`, [docT, u.adult, clubA]), /row-level security|not_allowed/);
    const g = (await as(u.adult, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, context_type, context_id, expires_at) values ($1, $2, $3, 'trial_registration', 'opportunity', $4, now() + interval '10 days') returning id`, [docT, u.adult, clubA, trialU18])).rows[0].id;
    eq(await sees(u.coach2, docT), 1, 'Club A con concesión');
    eq(await sees(v.ownerB, docT), 0, 'Club B con el id');
    eq(await sees(v.viewerA, docT), 0, 'viewer del Club A sin permiso de candidatos');
    // Documento médico: exige destinatario y máximo 30 días; solo lo ve esa persona.
    await expectError(() => as(u.adult, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at) values ($1, $2, $3, 'trial_registration', now() + interval '10 days')`, [docMed, u.adult, clubA]), /grantee_required/);
    await expectError(() => as(u.adult, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at, grantee_user_id) values ($1, $2, $3, 'trial_registration', now() + interval '90 days', $4)`, [docMed, u.adult, clubA, v.directorA]), /sensitive_grant_too_long/);
    await expectError(() => as(u.adult, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at, grantee_user_id) values ($1, $2, $3, 'trial_registration', now() + interval '7 days', $4)`, [docMed, u.adult, clubA, v.ownerB]), /grantee_not_in_org/);
    await as(u.adult, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at, grantee_user_id) values ($1, $2, $3, 'trial_registration', now() + interval '7 days', $4)`, [docMed, u.adult, clubA, v.directorA]);
    eq(await sees(v.directorA, docMed), 1, 'destinatario nominal');
    eq(await sees(u.coach2, docMed), 0, 'resto del staff no');
    // Revocada / caducada → sin acceso. Una concesión revocada no se «desrevoca» ni se alarga.
    await as(u.adult, `update document_access_grants set revoked_at = now() where id = $1`, [g]);
    eq(await sees(u.coach2, docT), 0, 'revocada');
    await expectError(() => as(u.adult, `update document_access_grants set revoked_at = null where id = $1`, [g]), /grant_immutable/);
    const g2 = (await as(u.adult, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at) values ($1, $2, $3, 'application_review', now() + interval '5 days') returning id`, [docT, u.adult, clubA])).rows[0].id;
    eq(await sees(u.coach2, docT), 1);
    await as(u.adult, `update document_access_grants set expires_at = now() - interval '1 minute' where id = $1`, [g2]);
    eq(await sees(u.coach2, docT), 0, 'caducada');
    await expectError(() => as(u.coach2, `update document_access_grants set expires_at = now() + interval '300 days' where id = $1`, [g2]), /grant_immutable|permission denied|row-level/).catch(async () => {
      eq((await as(u.coach2, `update document_access_grants set expires_at = now() + interval '300 days' where id = $1`, [g2])).rowCount, 0, 'el club no alarga');
    });
  });

  await check('11B suspensión y verificación: organización suspendida o sin verificar → sin trial público, invitaciones ni contacto', async () => {
    const unv = (await as(v.unverified, `insert into organizations (name, type, created_by) values ('Club Sin Verificar', 'club', $1) returning id`, [v.unverified])).rows[0].id;
    const oppU = (await as(v.unverified, `insert into opportunities (organization_id, created_by, type, title, description, sport_id) values ($1, $2, 'tryout', 'Trial falso', 'Trial de un club que aún no está verificado.', 'basketball') returning id`, [unv, v.unverified])).rows[0].id;
    await expectError(() => as(v.unverified, `select trial_org_invite($1, $2)`, [oppU, u.minor]), /not_allowed/);
    await expectError(() => as(v.unverified, `insert into contact_requests (organization_id, requested_by, athlete_id, message) values ($1, $2, $3, 'Hola, ven a probar con nosotros.')`, [unv, v.unverified, u.minor]), /row-level security|verified_organization_required/);
    eq((await as(v.unverified, `select minor_contact_mode($1, $2) m`, [u.minor, unv])).rows[0].m, 'contact_blocked');
    eq((await as(u.coach2, `select minor_contact_mode($1, $2) m`, [u.minor, clubA])).rows[0].m, 'guardian_approval_required');
    eq((await as(u.coach2, `select minor_contact_mode($1, $2) m`, [u.adult, clubA])).rows[0].m, 'contact_allowed');
    // Un atleta que no se puede ver: la misma respuesta si es menor, si es adulto o si el identificador es inventado.
    await db.query('begin');
    try {
      await db.query(`set local session_replication_role = replica`);
      await db.query(`update athlete_profiles set profile_visibility = 'private' where user_id = any($1)`, [[u.minor, u.adult]]);
      await db.query(`delete from contact_requests where athlete_id = any($1)`, [[u.minor, u.adult]]);
      const modes = [];
      for (const who of [u.minor, u.adult, randomUUID()]) {
        await db.query(`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: u.coach2, role: 'authenticated' })]);
        const seen = (await db.query(`select public.can_view_athlete($1, 'profile') v`, [who])).rows[0].v;
        modes.push([seen, (await db.query(`select minor_contact_mode($1, $2) m`, [who, clubA])).rows[0].m].join(' '));
        await db.query('reset role');
      }
      eq(modes.join(' | '), 'false contact_blocked | false contact_blocked | false contact_blocked', 'atleta oculto');
    } finally { await db.query('rollback'); }
    // Suspender el Club B: su trial publicado deja de ser público y su staff pierde capacidades.
    const tB = await makeOpp(v.ownerB, clubB, { title: 'Trial Club B' });
    eq((await as(null, `select count(*)::int n from opportunities where id = $1`, [tB])).rows[0].n, 1, 'público antes');
    await as(u.admin, `update organizations set org_status = 'suspended' where id = $1`, [clubB]);
    eq((await as(null, `select count(*)::int n from opportunities where id = $1`, [tB])).rows[0].n, 0, 'anónimo tras suspensión');
    eq((await as(u.adult, `select count(*)::int n from opportunities where id = $1`, [tB])).rows[0].n, 0, 'atleta tras suspensión');
    await expectError(() => as(v.ownerB, `select trial_org_invite($1, $2)`, [tB, u.adult]), /not_allowed/);
    eq((await db.query(`select count(*)::int n from opportunities where id = $1`, [tB])).rows[0].n, 1, 'los datos no se borran');
    await as(u.admin, `update organizations set org_status = 'active' where id = $1`, [clubB]);
  });

  await check('11B familia: un tutor revocado deja de ver y de aprobar; nunca ve resultados internos ni notas', async () => {
    await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [v.exParent, yearsAgo(44)]);
    await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship) values ($1, $2, $1, 'approved', now(), 'parent')`, [v.exParent, u.minor]);
    const t = await makeOpp(u.coach2, clubA, { title: 'Trial menores' });
    const inv = (await as(u.coach2, `select trial_org_invite($1, $2) id`, [t, u.minor])).rows[0].id;
    eq((await as(v.exParent, `select count(*)::int n from opportunity_invitations where id = $1`, [inv])).rows[0].n, 1, 'tutor activo ve la invitación');
    await db.query(`update parent_athlete_links set status = 'revoked' where parent_id = $1`, [v.exParent]);
    eq((await as(v.exParent, `select count(*)::int n from opportunity_invitations where id = $1`, [inv])).rows[0].n, 0, 'revocado no la ve');
    await expectError(() => as(v.exParent, `select invitation_respond($1, 'guardian_approve')`, [inv]), /not_allowed/);
    eq((await as(u.parent, `select count(*)::int n from org_notes`)).rows[0].n, 0, 'notas internas');
    eq((await as(u.minor, `select count(*)::int n from org_shortlists`)).rows[0].n, 0, 'shortlists');
  });

  // ================================================================ 7B · verificación, Discovery y shortlists
  results.push('\nPrompt 7B: verificación, Discovery y shortlists');
  await check('7B dominios: coincidencia exacta o subdominio, nunca por texto parcial', async () => {
    const r = (await db.query(`select domain_matches('university.edu', 'university.edu') a, domain_matches('athletics.university.edu', 'university.edu') b,
      domain_matches('fake-university.edu', 'university.edu') c, domain_matches('university.edu.evil.com', 'university.edu') d, domain_matches('mail.notuniversity.edu', 'university.edu') e`)).rows[0];
    eq(r.a, true); eq(r.b, true); eq(r.c, false); eq(r.d, false); eq(r.e, false);
  });
  let domId;
  await check('7B dominios: la organización propone, solo Gala verifica, y un dominio verificado no se duplica', async () => {
    domId = (await as(u.uni, `insert into organization_domains (organization_id, domain, is_primary, created_by) values ($1, 'teststate.edu', true, $2) returning id`, [uniId, u.uni])).rows[0].id;
    eq((await as(u.uni, `update organization_domains set status = 'verified' where id = $1`, [domId])).rowCount, 0, 'la organización no se autoverifica');
    await as(u.admin, `update organization_domains set status = 'verified', verification_method = 'admin_review' where id = $1`, [domId]);
    await expectError(() => as(u.admin, `insert into organization_domains (organization_id, domain, status, created_by) values ($1, 'teststate.edu', 'verified', $2)`, [uniB, u.admin]));
  });
  await check('7B email institucional: token con hash, solo el servidor lo emite, un solo uso e intentos limitados', async () => {
    const id = (await as(u.coach, `select email_verification_start($1, 'coach@athletics.teststate.edu') id`, [uniId])).rows[0].id;
    await expectError(() => as(u.coach, `select email_verification_issue($1)`, [id]), /permission denied/);
    await db.query('begin'); await db.query('set local role service_role');
    const token = (await db.query(`select email_verification_issue($1) t`, [id])).rows[0].t; await db.query('commit');
    await expectError(() => as(u.coach, `select token_hash from email_verifications where id = $1`, [id]), /permission denied/);
    eq((await as(u.coach, `select email_verification_confirm($1, 'mal') ok`, [id])).rows[0].ok, false);
    eq((await as(u.coach, `select attempts from email_verifications where id = $1`, [id])).rows[0].attempts, 1);
    eq((await as(otherUni, `select email_verification_confirm($1, $2) ok`, [id, token])).rows[0].ok, false, 'otra persona no puede usar el token');
    eq((await as(u.coach, `select email_verification_confirm($1, $2) ok`, [id, token])).rows[0].ok, true);
    eq((await as(u.coach, `select email_verification_confirm($1, $2) ok`, [id, token])).rows[0].ok, false, 'un solo uso');
    eq((await as(u.coach, `select affiliation_verification a from organization_members where organization_id = $1 and user_id = $2`, [uniId, u.coach])).rows[0].a, 'email_verified');
    const sum = (await as(u.coach, `select verification_summary($1) s`, [uniId])).rows[0].s;
    eq(sum.email_verified, true); eq(sum.organization_verified, true); eq(sum.role_verified, false); eq(sum.access_active, true);
    eq((await as(otherUni, `select verification_summary($1, $2) s`, [uniId, u.coach])).rows[0].s, null, 'nadie de fuera consulta el estado de otro');
    await expectError(() => as(u.uni, `update organization_members set role_verification = 'verified' where organization_id = $1 and user_id = $2`, [uniId, u.coach]), /verification_admin_only/);
  });
  let claimOrg; let claimReq;
  await check('7B reclamación: importada ≠ reclamada ≠ verificada; solo Gala decide; la decisión queda y es inmutable', async () => {
    await db.query(`select set_config('request.jwt.claims', '{}', false)`);
    claimOrg = (await db.query(`insert into organizations (name, type, created_by, source, external_id) values ('Imported State', 'university', $1, 'imported', 'SC-1') returning id`, [u.admin])).rows[0].id;
    eq((await db.query(`select claim_status, verification_status from organizations where id = $1`, [claimOrg])).rows[0].claim_status, 'unclaimed');
    claimReq = (await as(u.coach2, `select verification_submit('organization_claim', $1, null, 'Head Coach') id`, [claimOrg])).rows[0].id;
    eq((await db.query(`select claim_status from organizations where id = $1`, [claimOrg])).rows[0].claim_status, 'claim_pending');
    await expectError(() => as(u.coach2, `select verification_submit('organization_claim', $1, null, 'Head Coach')`, [claimOrg]), /duplicate key/);
    await expectError(() => as(u.coach2, `select verification_decide($1, 'approved', 'ok')`, [claimReq]), /reviewer_only/);
    await as(u.admin, `select verification_decide($1, 'approved', 'Directorio oficial', 'head_coach')`, [claimReq]);
    const m = (await as(u.coach2, `select member_role, affiliation_verification, role_verification from organization_members where organization_id = $1 and user_id = $2`, [claimOrg, u.coach2])).rows[0];
    eq(m.member_role, 'head_coach'); eq(m.affiliation_verification, 'verified'); eq(m.role_verification, 'verified');
    eq((await db.query(`select claim_status, verification_status from organizations where id = $1`, [claimOrg])).rows[0].claim_status, 'claimed');
    eq((await db.query(`select verification_status from organizations where id = $1`, [claimOrg])).rows[0].verification_status, 'unverified', 'reclamada no implica verificada');
    eq((await as(u.coach2, `select count(*)::int n from verification_decisions where request_id = $1`, [claimReq])).rows[0].n, 1);
    await expectError(() => db.query(`update verification_decisions set reason = 'x' where request_id = $1`, [claimReq]));
  });
  await check('7B revocación: retira el acceso al instante, deja registro y no borra la historia', async () => {
    await expectError(() => as(u.admin, `select verification_decide($1, 'revoked', '')`, [claimReq]), /reason_required/);
    await as(u.admin, `select verification_decide($1, 'revoked', 'Ya no trabaja en la institución')`, [claimReq]);
    eq((await as(u.coach2, `select count(*)::int n from organization_members where organization_id = $1 and user_id = $2`, [claimOrg, u.coach2])).rows[0].n, 0);
    eq((await as(u.coach2, `select status from organization_membership_records where organization_id = $1 and user_id = $2 order by created_at desc limit 1`, [claimOrg, u.coach2])).rows[0].status, 'revoked');
    eq((await db.query(`select count(*)::int n from verification_decisions where request_id = $1`, [claimReq])).rows[0].n, 2);
    eq((await db.query(`select count(*)::int n from audit_logs where entity_id = $1 and action = 'verification_revoked'`, [claimReq])).rows[0].n, 1);
  });
  await check('7B suspensión: el miembro pierde el acceso al instante y se puede reactivar con su rol', async () => {
    await expectError(() => as(u.uni, `select org_suspend_member($1, $2, '')`, [uniId, u.coach]), /reason_required/);
    await as(u.uni, `select org_suspend_member($1, $2, 'Revisión de cuenta')`, [uniId, u.coach]);
    eq((await as(u.coach, `select org_can($1, 'candidates') ok`, [uniId])).rows[0].ok, false);
    eq((await as(u.coach, `select count(*)::int n from org_candidates where organization_id = $1`, [uniId])).rows[0].n, 0);
    await as(u.uni, `select org_reinstate_member($1, $2)`, [uniId, u.coach]);
    eq((await as(u.coach, `select org_can($1, 'candidates') ok`, [uniId])).rows[0].ok, true);
  });
  let progW; let progM;
  await check('7B programas: acceso solo al programa concedido; revocar nunca abre todos los programas', async () => {
    progW = (await as(u.uni, `insert into org_programs (organization_id, sport_id, gender, name) values ($1, 'tennis', 'women', 'Women''s Tennis') returning id`, [uniId])).rows[0].id;
    progM = (await as(u.uni, `insert into org_programs (organization_id, sport_id, gender, name) values ($1, 'soccer', 'men', 'Men''s Soccer') returning id`, [uniId])).rows[0].id;
    const pm = (await as(u.uni, `insert into program_memberships (organization_id, user_id, program_id, granted_by) values ($1, $2, $3, $4) returning id`, [uniId, u.coach, progW, u.uni])).rows[0].id;
    eq((await as(u.coach, `select org_can($1, 'shortlist', $2) w, org_can($1, 'shortlist', $3) m`, [uniId, progW, progM])).rows[0].m, false);
    eq((await as(u.coach, `select org_can($1, 'shortlist', $2) w`, [uniId, progW])).rows[0].w, true);
    await expectError(() => as(u.uni, `insert into program_memberships (organization_id, user_id, program_id, granted_by) values ($1, $2, $3, $4)`, [uniId, u.coach, progW, u.uni]), /duplicate key/);
    await expectError(() => as(u.uni, `insert into program_memberships (organization_id, user_id, program_id, granted_by) values ($1, $2, $3, $4)`, [uniId, u.brand, progW, u.uni]), /not_an_active_member/);
    await as(u.uni, `update program_memberships set status = 'revoked' where id = $1`, [pm]);
    eq((await as(u.coach, `select org_can($1, 'shortlist', $2) w, org_can($1, 'shortlist', $3) m`, [uniId, progW, progM])).rows[0].w, false, 'sin programas no significa todos');
    // Restablecer el acceso a todos los programas es una decisión explícita del admin.
    await as(u.uni, `update organization_members set program_scope = 'all' where organization_id = $1 and user_id = $2`, [uniId, u.coach]);
    eq((await as(u.coach, `select org_can($1, 'shortlist', $2) m`, [uniId, progM])).rows[0].m, true);
  });
  await check('7B Discovery: solo organizaciones verificadas con permiso; deporte obligatorio; páginas y filtros acotados', async () => {
    const ids = (await as(u.coach, `select user_id from discover_athlete_ids($1, '{"sport":"basketball"}')`, [uniId])).rows.map((r) => r.user_id);
    eq(ids.includes(u.adult), true);
    eq(ids.includes(u.privateAth), false, 'atleta privado');
    await expectError(() => as(u.coach, `select * from discover_athlete_ids($1, '{}')`, [uniId]), /sport_required/);
    await expectError(() => as(u.coach, `select * from discover_athlete_ids($1, '{"sport":"basketball"}', 21)`, [uniId]), /page_limit/);
    await expectError(() => as(u.coach, `select * from discover_athlete_ids($1, '{"sport":"basketball","gpa_raw":"4"}')`, [uniId]), /invalid_filter/);
    const unv = (await as(u.uni, `insert into organizations (name, type, created_by) values ('Unverified U', 'university', $1) returning id`, [u.uni])).rows[0].id;
    await expectError(() => as(u.uni, `select * from discover_athlete_ids($1, '{"sport":"basketball"}')`, [unv]), /not_allowed/);
    await as(u.uni, `insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'viewer')`, [uniId, u.brand]);
    await expectError(() => as(u.brand, `select * from discover_athlete_ids($1, '{"sport":"basketball"}')`, [uniId]), /not_allowed/, 'verificada pero sin permiso de búsqueda');
    eq((await as(u.coach, `select discovery_consume() ok`)).rows[0].ok, true);
  });
  await check('7B Discovery: un campo visible pero no filtrable no sirve para filtrar; para Match se respeta su permiso', async () => {
    // (Un bloqueo anterior del atleta a u.brand, ahora miembro de la universidad, ocultaría al atleta a toda la organización: 11D G-06.)
    await db.query(`delete from user_blocks where blocker_id = $1 and blocked_id = $2`, [u.adult, u.brand]);
    await as(u.adult, `update athlete_profiles set height_cm = 185 where user_id = $1`, [u.adult]);
    let ids = (await as(u.coach, `select user_id from discover_athlete_ids($1, '{"sport":"basketball","min_height":180}')`, [uniId])).rows.map((r) => r.user_id);
    eq(ids.includes(u.adult), true);
    await as(u.adult, `insert into passport_field_policies (athlete_id, field_group, allow_filter, allow_match, allow_compare, allow_export) values ($1, 'physical', false, false, true, false)`, [u.adult]);
    ids = (await as(u.coach, `select user_id from discover_athlete_ids($1, '{"sport":"basketball","min_height":180}')`, [uniId])).rows.map((r) => r.user_id);
    eq(ids.includes(u.adult), false, 'no filtrable');
    eq((await as(u.coach, `select height_cm from athlete_directory where user_id = $1`, [u.adult])).rows[0].height_cm, 185, 'sigue visible');
    const row = (await as(u.coach, `select match_blocked from discover_athlete_ids($1, '{"sport":"basketball"}') where user_id = $2`, [uniId, u.adult])).rows[0];
    eq(row.match_blocked.includes('physical'), true);
    eq((await as(u.coach, `select athlete_field_allows($1, 'physical', 'export') ok`, [u.adult])).rows[0].ok, false, 'exportar requiere permiso explícito');
    await expectError(() => as(u.coach, `insert into passport_field_policies (athlete_id, field_group, allow_filter, allow_match, allow_compare, allow_export) values ($1, 'stats', true, true, true, true)`, [u.adult]));
    await as(u.adult, `delete from passport_field_policies where athlete_id = $1`, [u.adult]);
  });
  await check('7B Discovery: desactivar Discovery o limitar el periodo saca al atleta de los resultados', async () => {
    await as(u.adult, `insert into athlete_discovery_settings (athlete_id, mode) values ($1, 'off')`, [u.adult]);
    let ids = (await as(u.coach, `select user_id from discover_athlete_ids($1, '{"sport":"basketball"}')`, [uniId])).rows.map((r) => r.user_id);
    eq(ids.includes(u.adult), false);
    await as(u.adult, `update athlete_discovery_settings set mode = 'selected_organization_types', organization_types = '{club}' where athlete_id = $1`, [u.adult]);
    ids = (await as(u.coach, `select user_id from discover_athlete_ids($1, '{"sport":"basketball"}')`, [uniId])).rows.map((r) => r.user_id);
    eq(ids.includes(u.adult), false, 'solo clubes');
    await as(u.adult, `delete from athlete_discovery_settings where athlete_id = $1`, [u.adult]);
  });
  await check('7B Discovery: un menor no es filtrable por académico por defecto', async () => {
    eq((await as(u.coach, `select athlete_field_allows($1, 'academics', 'filter') ok`, [u.minor])).rows[0].ok, false);
  });
  await check('7B búsquedas guardadas: filtros validados y privadas por defecto', async () => {
    await expectError(() => as(u.coach, `insert into org_saved_searches (organization_id, created_by, name, filters) values ($1, $2, 'PG', '{"position":1}')`, [uniId, u.coach]));
    await expectError(() => as(u.coach, `insert into org_saved_searches (organization_id, created_by, name, filters) values ($1, $2, 'PG', '{"sport":"basketball","url":"x"}')`, [uniId, u.coach]));
    await as(u.coach, `insert into org_saved_searches (organization_id, created_by, name, filters) values ($1, $2, 'PG 2027', '{"sport":"basketball","grad":2027}')`, [uniId, u.coach]);
    eq((await as(u.uni, `select count(*)::int n from org_saved_searches where name = 'PG 2027'`)).rows[0].n, 0, 'privada');
    eq((await as(otherUni, `select count(*)::int n from org_saved_searches`)).rows[0].n, 0);
  });
  results.push('\nCoach & club pro: filtros nuevos de Discovery, orden y búsquedas guardadas');
  const dids = async (who, org, filters) => (await as(who, `select user_id from discover_athlete_ids($1, $2::jsonb)`, [org, JSON.stringify({ sport: 'basketball', ...filters })])).rows.map((r) => r.user_id);
  await check('CC-1 GPA mínimo: solo si el académico es visible y filtrable; un menor nunca entra por nota', async () => {
    await as(u.adult, `insert into athlete_academics (athlete_id, gpa, gpa_scale, english_test, english_score) values ($1, 8.5, 10, 'toefl', '95')
      on conflict (athlete_id) do update set gpa = 8.5, gpa_scale = 10, english_test = 'toefl', english_score = '95'`, [u.adult]);
    await as(u.adult, `update athlete_profiles set academics_visibility = 'private' where user_id = $1`, [u.adult]);
    eq((await dids(u.coach, uniId, { min_gpa: 3 })).includes(u.adult), false, 'académico privado');
    await as(u.adult, `update athlete_profiles set academics_visibility = 'members' where user_id = $1`, [u.adult]);
    eq((await dids(u.coach, uniId, { min_gpa: 3 })).includes(u.adult), true, '8.5/10 ≈ 3.4');
    eq((await dids(u.coach, uniId, { min_gpa: 3.5 })).includes(u.adult), false);
    eq((await dids(u.coach, uniId, { english_test: true })).includes(u.adult), true, 'TOEFL');
    eq((await dids(u.coach, uniId, { min_gpa: 3 })).includes(u.minor), false, 'menor: académico no filtrable');
    await as(u.adult, `insert into passport_field_policies (athlete_id, field_group, allow_filter, allow_match, allow_compare, allow_export) values ($1, 'academics', false, true, true, false)`, [u.adult]);
    eq((await dids(u.coach, uniId, { min_gpa: 3 })).includes(u.adult), false, 'el atleta no deja filtrar su académico');
    await as(u.adult, `delete from passport_field_policies where athlete_id = $1`, [u.adult]);
    await expectError(() => dids(u.coach, uniId, { min_gpa: 5 }), /invalid_filter/);
  });
  await check('CC-2 inglés, división objetivo, incorporación y «abierto a ofertas»', async () => {
    await as(u.adult, `insert into athlete_languages (athlete_id, language_code, level) values ($1, 'en', 'c1') on conflict do nothing`, [u.adult]);
    eq((await dids(u.coach, uniId, { english: 'b2' })).includes(u.adult), true);
    eq((await dids(u.coach, uniId, { english: 'c2' })).includes(u.adult), false);
    await as(u.adult, `update athlete_profiles set target_divisions = '{ncaa_d2}' where user_id = $1`, [u.adult]);
    await as(u.adult, `insert into athlete_goals (athlete_id, pathways, start_term) values ($1, '{ncaa_d2}', '2027-08')
      on conflict (athlete_id) do update set pathways = '{ncaa_d2}', start_term = '2027-08'`, [u.adult]);
    eq((await dids(u.coach, uniId, { division: 'ncaa_d2' })).includes(u.adult), true);
    eq((await dids(u.coach, uniId, { division: 'ncaa_d1' })).includes(u.adult), false);
    eq((await dids(u.coach, uniId, { start: '2027-fall' })).includes(u.adult), true);
    eq((await dids(u.coach, uniId, { start: '2028-spring' })).includes(u.adult), false);
    eq((await dids(u.coach, uniId, { open: true })).includes(u.adult), true, 'ruta universitaria');
    await as(u.adult, `update athlete_profiles set goals_visibility = 'private' where user_id = $1`, [u.adult]);
    eq((await dids(u.coach, uniId, { division: 'ncaa_d2' })).includes(u.adult), false, 'objetivos privados: no filtrables');
    eq((await dids(u.coach, uniId, { open: true })).includes(u.adult), false);
    await as(u.adult, `update athlete_profiles set goals_visibility = 'verified_orgs' where user_id = $1`, [u.adult]);
    await expectError(() => dids(u.coach, uniId, { start: '2027-08' }), /invalid_filter/);
    await expectError(() => dids(u.coach, uniId, { budget: 10000 }), /invalid_filter/, 'nunca hay filtro de presupuesto');
  });
  await check('CC-3 orden: promoción y encaje (solo con una necesidad de la propia organización)', async () => {
    eq((await dids(u.coach, uniId, { sort: 'grad' })).includes(u.adult), true);
    await expectError(() => dids(u.coach, uniId, { sort: 'fit' }), /invalid_filter/, 'encaje sin necesidad');
    const needId = (await as(u.coach, `insert into recruiting_needs (organization_id, title, sport_id, class_years) values ($1, 'Bases 2027', 'basketball', '{2027}') returning id`, [uniId])).rows[0].id;
    eq((await dids(u.coach, uniId, { sort: 'fit', need: needId }))[0] !== undefined, true);
    const other = (await db.query(`insert into recruiting_needs (organization_id, title, sport_id) values ((select id from organizations where id <> $1 limit 1), 'Ajena', 'basketball') returning id`, [uniId])).rows[0].id;
    await expectError(() => dids(u.coach, uniId, { sort: 'fit', need: other }), /invalid_filter/, 'necesidad de otra organización');
  });
  await check('CC-4 ventana NCAA: «contactable» excluye a quien la universidad D-I aún no puede contactar', async () => {
    eq((await dids(u.coach, uniId, { contactable: true })).includes(u.adult), true, 'promoción 2027: abierta');
    await as(u.adult, `update athlete_profiles set graduation_year = 2030 where user_id = $1`, [u.adult]);
    eq((await dids(u.coach, uniId, { contactable: true })).includes(u.adult), false, 'promoción 2030: cerrada');
    eq((await dids(u.coach, uniId, { grad: 2030 })).includes(u.adult), true, 'sin el filtro sí aparece');
    await as(u.adult, `update athlete_profiles set graduation_year = 2027 where user_id = $1`, [u.adult]);
  });
  await check('CC-5 búsquedas guardadas: claves nuevas sí, desconocidas no; equipo ve las de equipo; otra organización nada', async () => {
    await as(u.coach, `insert into org_saved_searches (organization_id, created_by, name, filters, visibility) values ($1, $2, 'Bases B2+', '{"sport":"basketball","english":"b2","min_gpa":3,"open":true,"sort":"grad"}', 'team')`, [uniId, u.coach]);
    await expectError(() => as(u.coach, `insert into org_saved_searches (organization_id, created_by, name, filters) values ($1, $2, 'X', '{"sport":"basketball","budget":1}')`, [uniId, u.coach]));
    await expectError(() => as(u.coach, `insert into org_saved_searches (organization_id, created_by, name, filters) values ($1, $2, 'X', '{"sport":"basketball"}')`, [uniId, u.uni]), /row-level security/, 'en nombre de otro');
    eq((await as(u.uni, `select count(*)::int n from org_saved_searches where name = 'Bases B2+'`)).rows[0].n, 1, 'de equipo');
    eq((await as(otherUni, `select count(*)::int n from org_saved_searches where name = 'Bases B2+'`)).rows[0].n, 0);
    eq((await as(null, `select count(*)::int n from org_saved_searches`).catch(() => ({ rows: [{ n: 0 }] }))).rows[0].n, 0, 'anónimo');
    eq((await as(u.uni, `update org_saved_searches set name = 'Mía' where name = 'Bases B2+' returning id`)).rowCount, 0, 'solo su autor la edita');
  });
  await check('CC-6 organización pública: verificada y activa, sin abrir org_status a anónimos', async () => {
    eq((await as(null, `select organization_is_public($1) ok`, [uniId])).rows[0].ok, true);
    await expectError(() => as(null, `select org_status from organizations where id = $1`, [uniId]), /permission denied/);
    const unv = (await as(u.uni, `insert into organizations (name, type, created_by) values ('Not Yet U', 'university', $1) returning id`, [u.uni])).rows[0].id;
    eq((await as(null, `select organization_is_public($1) ok`, [unv])).rows[0].ok, false);
  });
  let sl7;
  await check('7B shortlists: compartida con personas concretas; «viewer» lee pero no añade; revocar quita el acceso', async () => {
    sl7 = (await as(u.coach, `insert into org_shortlists (organization_id, name, visibility, owner_id, sport_id, recruiting_class) values ($1, 'Bases 2027', 'shared', $2, 'basketball', 2027) returning id`, [uniId, u.coach])).rows[0].id;
    eq((await as(u.coach2, `select count(*)::int n from org_shortlists where id = $1`, [sl7])).rows[0].n, 0, 'sin acceso');
    await as(u.coach, `insert into shortlist_access (shortlist_id, organization_id, user_id, access_role, granted_by) values ($1, $2, $3, 'viewer', $4)`, [sl7, uniId, u.coach2, u.coach]);
    eq((await as(u.coach2, `select count(*)::int n from org_shortlists where id = $1`, [sl7])).rows[0].n, 1);
    await expectError(() => as(u.coach2, `insert into org_shortlist_members (shortlist_id, organization_id, athlete_id, added_by) values ($1, $2, $3, $4)`, [sl7, uniId, u.adult, u.coach2]));
    await as(u.coach, `insert into org_shortlist_members (shortlist_id, organization_id, athlete_id, added_by, source) values ($1, $2, $3, $4, 'gala_match')`, [sl7, uniId, u.adult, u.coach]);
    await expectError(() => as(u.coach, `insert into org_shortlist_members (shortlist_id, organization_id, athlete_id, added_by) values ($1, $2, $3, $4)`, [sl7, uniId, u.adult, u.coach]), /duplicate key/);
    await expectError(() => as(u.coach, `update org_shortlist_members set review_status = 'offer' where shortlist_id = $1`, [sl7]));
    await expectError(() => as(u.coach, `insert into shortlist_access (shortlist_id, organization_id, user_id, access_role, granted_by) values ($1, $2, $3, 'viewer', $4)`, [sl7, uniId, otherUni, u.coach]), /not_an_authorized_member/);
    await as(u.coach, `update shortlist_access set revoked_at = now() where shortlist_id = $1 and user_id = $2`, [sl7, u.coach2]);
    eq((await as(u.coach2, `select count(*)::int n from org_shortlists where id = $1`, [sl7])).rows[0].n, 0);
    eq((await as(otherUni, `select count(*)::int n from org_shortlist_members where shortlist_id = $1`, [sl7])).rows[0].n, 0, 'otra universidad');
  });
  await check('7B shortlists: quien gestiona siempre puede retirar un acceso, aunque lo diera otra persona o la persona cambie de rol', async () => {
    const sees = async () => (await as(u.coach2, `select count(*)::int n from org_shortlists where id = $1`, [sl7])).rows[0].n;
    const grant = () => as(u.coach, `update shortlist_access set revoked_at = null, granted_by = $3 where shortlist_id = $1 and user_id = $2`, [sl7, u.coach2, u.coach]);
    const revoke = (who) => as(who, `update shortlist_access set revoked_at = now() where shortlist_id = $1 and user_id = $2`, [sl7, u.coach2]);
    await grant();
    eq(await sees(), 1, 'acceso devuelto');
    eq((await revoke(u.uni)).rowCount, 1, 'la admin retira un acceso que dio el coach');
    eq(await sees(), 0);
    const row = async () => (await db.query(`select granted_by, access_role, revoked_at from shortlist_access where shortlist_id = $1 and user_id = $2`, [sl7, u.coach2])).rows[0];
    eq((await row()).granted_by, u.coach, 'revocar no cambia quién lo dio');
    await as(u.uni, `update shortlist_access set revoked_at = now(), granted_by = $3, access_role = 'editor' where shortlist_id = $1 and user_id = $2`, [sl7, u.coach2, u.adult]);
    eq((await row()).granted_by, u.coach, 'ni aunque se intente al revocar');
    eq((await row()).access_role, 'viewer');
    await expectError(() => as(u.uni, `insert into shortlist_access (shortlist_id, organization_id, user_id, access_role, granted_by, revoked_at) values ($1, $2, $3, 'viewer', $4, now())`, [sl7, uniId, u.coach, u.adult]), /invalid_shortlist_access/);
    await grant();
    const prev = (await db.query(`select member_role::text r from organization_members where organization_id = $1 and user_id = $2`, [uniId, u.coach2])).rows[0].r;
    await db.query(`update organization_members set member_role = 'admissions' where organization_id = $1 and user_id = $2`, [uniId, u.coach2]);
    try {
      eq((await revoke(u.coach)).rowCount, 1, 'se retira aunque ya no tenga permiso de shortlists');
      eq(await sees(), 0);
      await expectError(grant, /not_an_authorized_member/);
      await expectError(() => as(u.coach, `update shortlist_access set user_id = $3, revoked_at = now() where shortlist_id = $1 and user_id = $2`, [sl7, u.coach2, otherUni]), /invalid_shortlist_access/);
      eq((await revoke(u.adult)).rowCount, 0, 'quien no gestiona la lista no toca accesos');
    } finally {
      await db.query(`update organization_members set member_role = $3::text::org_member_role where organization_id = $1 and user_id = $2`, [uniId, u.coach2, prev]);
    }
    eq(await sees(), 0, 'al recuperar el rol, el acceso retirado no vuelve');
    // Borrar la cuenta de quien dio un acceso (RGPD) deja granted_by vacío, esté el acceso retirado o activo,
    // aunque la persona ya no tenga permiso de shortlists.
    const gone = randomUUID(); const m2 = randomUUID();
    for (const [id, mail] of [[gone, 'gone-granter@test.dev'], [m2, 'sl-member2@test.dev']]) {
      await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, mail, { display_name: mail }]);
    }
    await db.query(`insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'coach')`, [uniId, m2]);
    await db.query(`insert into shortlist_access (shortlist_id, organization_id, user_id, access_role, granted_by) values ($1, $2, $3, 'viewer', $4), ($1, $2, $5, 'viewer', $4)`, [sl7, uniId, u.uni, gone, m2]);
    await db.query(`update shortlist_access set revoked_at = now() where shortlist_id = $1 and user_id = $2`, [sl7, u.uni]);
    await db.query(`update organization_members set member_role = 'admissions' where organization_id = $1 and user_id = $2`, [uniId, m2]);
    await db.query(`delete from auth.users where id = $1`, [gone]);
    const by = (await db.query(`select count(*)::int n from shortlist_access where shortlist_id = $1 and user_id in ($2, $3) and granted_by is null`, [sl7, u.uni, m2])).rows[0].n;
    eq(by, 2, 'al borrar la cuenta de quien lo dio, sus accesos quedan sin autor');
    await db.query(`delete from shortlist_access where shortlist_id = $1 and user_id in ($2, $3)`, [sl7, u.uni, m2]);
    await db.query(`delete from auth.users where id = $1`, [m2]);
  });
  await check('7B etiquetas, notas y asignaciones: internas, seguras y solo a miembros autorizados', async () => {
    const lab = (await as(u.coach, `insert into org_labels (organization_id, name, created_by) values ($1, 'Video pending', $2) returning id`, [uniId, u.coach])).rows[0].id;
    await as(u.coach, `insert into org_shortlist_member_labels (shortlist_id, athlete_id, label_id, added_by) values ($1, $2, $3, $4)`, [sl7, u.adult, lab, u.coach]);
    eq((await as(u.adult, `select count(*)::int n from org_labels`)).rows[0].n, 0, 'el atleta no ve etiquetas');
    await expectError(() => as(u.coach, `insert into org_notes (organization_id, athlete_id, author_id, body, shortlist_id) values ($1, $2, $3, '<script>alert(1)</script>', $4)`, [uniId, u.adult, u.coach, sl7]), /unsafe_content/);
    const note = (await as(u.coach, `insert into org_notes (organization_id, athlete_id, author_id, body, shortlist_id) values ($1, $2, $3, 'Revisar partido completo', $4) returning id`, [uniId, u.adult, u.coach, sl7])).rows[0].id;
    await as(u.coach, `update org_notes set body = 'Revisar partido completo (pedido)' where id = $1`, [note]);
    eq((await as(u.coach, `select updated_at is not null e from org_notes where id = $1`, [note])).rows[0].e, true, 'marca de editada');
    await expectError(() => as(u.coach, `update org_shortlist_members set assigned_to = $3 where shortlist_id = $1 and athlete_id = $2`, [sl7, u.adult, u.brand]), /assignee_not_authorized/);
    await as(u.coach, `update org_shortlist_members set assigned_to = $3 where shortlist_id = $1 and athlete_id = $2`, [sl7, u.adult, u.uni]);
    eq((await as(u.uni, `select count(*)::int n from org_assignment_log where shortlist_id = $1 and status = 'assigned'`, [sl7])).rows[0].n, 1);
  });
  await check('7B promoción al pipeline: explícita, sin duplicados y conserva el vínculo con la shortlist', async () => {
    await expectError(() => as(u.brand, `select shortlist_promote($1, $2)`, [sl7, u.adult]), /not_allowed/);
    const c1 = (await as(u.coach, `select shortlist_promote($1, $2) id`, [sl7, u.adult])).rows[0].id;
    const c2 = (await as(u.coach, `select shortlist_promote($1, $2) id`, [sl7, u.adult])).rows[0].id;
    eq(c1, c2, 'sin proceso duplicado');
    const m = (await as(u.coach, `select promoted_candidate_id, review_status from org_shortlist_members where shortlist_id = $1 and athlete_id = $2`, [sl7, u.adult])).rows[0];
    eq(m.promoted_candidate_id, c1);
    eq((await as(u.coach, `select count(*)::int n from org_candidates where organization_id = $1 and athlete_id = $2`, [uniId, u.adult])).rows[0].n, 1);
    eq((await as(u.uni, `select count(*)::int n from audit_logs where action = 'athlete_promoted_to_pipeline' and organization_id = $1`, [uniId])).rows[0].n >= 1, true, 'auditado y visible para el admin');
    await as(u.coach, `update org_shortlists set status = 'archived', archived_at = now() where id = $1`, [sl7]);
    eq((await as(u.coach, `select status from org_shortlists where id = $1`, [sl7])).rows[0].status, 'archived');
  });

  await check('7C verificación móvil: aprobar la afiliación pedida para un programa concede solo ese programa', async () => {
    const coachX = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'coachx@test.dev', $2)`, [coachX, { display_name: 'Coach X' }]);
    await as(coachX, `insert into user_roles (user_id, role) values ($1, 'coach')`, [coachX]);
    const req = (await as(coachX, `select verification_submit('organization_affiliation', $1, $2, 'Assistant Coach') id`, [uniId, progW])).rows[0].id;
    eq((await as(coachX, `select count(*)::int n from organization_members where organization_id = $1 and user_id = $2`, [uniId, coachX])).rows[0].n, 0, 'pedir no da acceso');
    await as(u.admin, `select verification_decide($1, 'approved', 'Directorio oficial', 'assistant_coach')`, [req]);
    const r = (await as(coachX, `select org_can($1, 'shortlist', $2) w, org_can($1, 'shortlist', $3) m`, [uniId, progW, progM])).rows[0];
    eq(r.w, true); eq(r.m, false, 'no accede a otro programa');
  });

  await check('RGPD exportación: cada sección de la descarga es legible por su titular (minor, atleta, coach, familia)', async () => {
    const src = readFileSync(join(here, '..', '..', 'src/lib/privacy/export-tables.ts'), 'utf8');
    const sources = [...src.matchAll(/\{ key: '([a-z_]+)', table: '([a-z_]+)'([^}]*)\}/g)].map(([, key, table, rest]) => ({
      key, table,
      column: rest.match(/column: '([a-z_]+)'/)?.[1] ?? 'user_id',
      select: (rest.match(/select: '([^']+)'/)?.[1] ?? '*').replace(/,\s*[a-z_]+\(\*\)/g, ''),
      either: rest.match(/either: \['([a-z_]+)', '([a-z_]+)'\]/)?.slice(1),
    }));
    if (sources.length < 50) throw new Error(`solo ${sources.length} secciones leídas del fichero`);
    const fails = [];
    for (const who of [u.minor, u.adult, u.coach, u.parent]) {
      for (const s of sources) {
        const where = s.either ? `${s.either[0]} = $1 or ${s.either[1]} = $1` : `${s.column} = $1`;
        try { await as(who, `select ${s.select} from ${s.table} where ${where}`, [who]); } catch (e) { fails.push(`${s.key}: ${e.message}`); }
      }
    }
    if (fails.length) throw new Error([...new Set(fails)].join(' | '));
  });
  await check('RGPD exportación: cada sección larga se lee por páginas con una clave única, sin nulos y exportada', async () => {
    const src = readFileSync(join(here, '..', '..', 'src/lib/privacy/export-tables.ts'), 'utf8');
    const sources = [...src.matchAll(/\{ key: '([a-z_]+)', table: '([a-z_]+)'([^}]*)\}/g)]
      .filter(([, , , rest]) => !/rpc: '/.test(rest))
      .map(([, key, table, rest]) => ({
        key, table,
        order: rest.match(/order: \[([^\]]+)\]/)?.[1].match(/[a-z_]+/g) ?? ['id'],
        select: (rest.match(/select: '([^']+)'/)?.[1] ?? '*').replace(/,\s*[a-z_]+\(\*\)/g, ''),
      }));
    if (sources.length < 50) throw new Error(`solo ${sources.length} secciones leídas del fichero`);
    const fails = [];
    for (const s of sources) {
      const cols = (await db.query(`select column_name c, is_nullable n from information_schema.columns where table_schema = 'public' and table_name = $1 and column_name = any($2)`, [s.table, s.order])).rows;
      const { ok, pk } = (await db.query(`select exists (select 1 from pg_index i where i.indrelid = ('public.' || $1)::regclass and i.indisunique and i.indpred is null and i.indexprs is null
          and (select coalesce(array_agg(a.attname::text), '{}') from pg_attribute a where a.attrelid = i.indrelid and a.attnum = any(i.indkey::int2[])) <@ $2::text[]) ok,
        (select string_agg(a.attname::text, ',') from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey::int2[]) where i.indrelid = ('public.' || $1)::regclass and i.indisprimary) pk`, [s.table, s.order])).rows[0];
      const selected = s.select.trim() === '*' ? null : s.select.split(',').map((c) => c.trim());
      if (cols.length !== s.order.length || cols.some((c) => c.n !== 'NO') || !ok || (selected && s.order.some((c) => !selected.includes(c)))) {
        fails.push(`${s.key} (${s.table}): orden [${s.order}] no vale; clave primaria [${pk ?? 'ninguna'}]`);
      }
    }
    if (fails.length) throw new Error(fails.join(' | '));
  });

  // Debe ir la última: borra todas las cuentas y organizaciones de prueba.
  // ---------------------------------------------------------------- 11D · Pentest de Clubs & Academies (ataques como regresión)
  results.push('\nPrompt 11D: ataques controlados (local, datos sintéticos)');
  await check('11D A1 · IDOR de organización: el scout del Club A pidiendo datos del Club B no obtiene nada', async () => {
    const tB = await makeOpp(v.ownerB, clubB, { title: 'Trial B privado' });
    await as(u.adult, `select trial_register($1, $2)`, [tB, u.adult]);
    await as(v.ownerB, `insert into recruiting_needs (organization_id, sport_id, title) values ($1, 'basketball', 'Pívot U18 B')`, [clubB]);
    await as(v.ownerB, `insert into org_notes (organization_id, athlete_id, author_id, body) values ($1, $2, $3, 'Nota interna B')`, [clubB, u.adult, v.ownerB]);
    await as(v.ownerB, `insert into org_tasks (organization_id, athlete_id, title) values ($1, $2, 'Tarea interna B')`, [clubB, u.adult]);
    for (const t of ['recruiting_needs', 'opportunity_registrations', 'opportunity_invitations', 'applications', 'opportunity_attendance', 'org_shortlists', 'org_notes', 'org_tasks', 'org_candidates', 'document_access_grants', 'payment_requirements']) {
      eq((await as(v.scoutU18, `select count(*)::int n from ${t} where organization_id = $1`, [clubB])).rows[0].n, 0, t);
    }
    await expectError(() => as(v.scoutU18, `select * from discover_athlete_ids($1, '{"sport":"basketball"}')`, [clubB]), /not_allowed/);
    await expectError(() => as(v.scoutU18, `select trial_org_invite($1, $2)`, [tB, u.adult]), /not_allowed/);
  });

  await check('11D A2/A3 · escalada de equipo y de rol: ni mover el trial a mi equipo ni subirme el rol ni verificarme', async () => {
    eq((await as(v.scoutU18, `update opportunities set team_id = $1 where id = $2`, [teamU18, trialFirst])).rowCount, 0, 'mover trial ajeno a mi equipo');
    await expectError(() => as(v.scoutU18, `insert into opportunities (organization_id, created_by, type, title, description, sport_id, team_id, program_id) values ($1, $2, 'tryout', 'Colado', 'Intento de crear en el primer equipo.', 'basketball', $3, $4)`, [clubA, v.scoutU18, teamFirst, progFem]), /row-level security/);
    eq((await as(v.scoutU18, `update organization_members set member_role = 'owner', team_scope = 'all' where user_id = $1`, [v.scoutU18])).rowCount, 0, 'subirse el rol');
    await expectError(() => as(v.scoutU18, `insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'owner')`, [clubB, v.scoutU18]), /row-level security/);
    await expectError(() => as(v.scoutU18, `insert into user_roles (user_id, role) values ($1, 'admin')`, [v.scoutU18]), /row-level security|violates|admin/);
    const unvOrg = (await db.query(`select id from organizations where name = 'Club Sin Verificar'`)).rows[0].id;
    await expectError(() => as(v.unverified, `update organizations set verification_status = 'verified' where id = $1`, [unvOrg]), /verification_admin_only/);
    // Metadatos del JWT editables por el usuario no dan privilegios.
    const fake = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'fake-admin@test.dev', '{"role":"admin","is_admin":true}')`, [fake]);
    eq((await as(fake, `select is_admin() a`)).rows[0].a, false, 'metadatos ≠ rol');
    eq((await as(v.scoutU18, `select count(*)::int n from opportunity_registrations where opportunity_id = $1`, [trialFirst])).rows[0].n, 0, 'sigue sin ver el First Team');
  });

  await check('11D A4/A5 · organización sin verificar y atleta oculto: ni Discovery, ni exportar, ni encontrar por id', async () => {
    const unvOrg = (await db.query(`select id from organizations where name = 'Club Sin Verificar'`)).rows[0].id;
    await expectError(() => as(v.unverified, `select * from discover_athlete_ids($1, '{"sport":"basketball"}')`, [unvOrg]), /not_allowed/);
    const caps = (await as(v.unverified, `select org_can($1, 'export') e, org_can($1, 'request_info') r, org_can($1, 'offers') o, org_can($1, 'contact') c`, [unvOrg])).rows[0];
    eq(JSON.stringify(caps), JSON.stringify({ e: false, r: false, o: false, c: false }), 'capacidades sin verificar');
    await expectError(() => as(v.unverified, `insert into info_requests (organization_id, athlete_id, requested_by, kind, message) values ($1, $2, $3, 'transcript', 'Envíanos tu expediente')`, [unvOrg, u.minor, v.unverified]), /row-level security|violates|not_allowed|verified/);
    const ids = (await as(v.directorA, `select user_id from discover_athlete_ids($1, '{"sport":"basketball","q":"privateAth"}')`, [clubA])).rows.map((r) => r.user_id);
    eq(ids.includes(u.privateAth), false, 'por nombre exacto');
    eq((await as(v.directorA, `select count(*)::int n from athlete_directory where user_id = $1`, [u.privateAth])).rows[0].n, 0, 'por id');
    eq((await as(v.directorA, `select can_view_athlete($1, 'profile') c`, [u.privateAth])).rows[0].c, false);
  });

  await check('11D A7/A8/A10 · presupuesto familiar, datos del tutor y contacto privado del menor: denegado en todas las vías', async () => {
    for (const who of [v.scoutU18, v.directorA, v.ownerB, u.coach2]) {
      eq((await as(who, `select count(*)::int n from athlete_finances`)).rows[0].n, 0, 'finanzas');
      eq((await as(who, `select count(*)::int n from parent_athlete_links where athlete_id = $1`, [u.minor])).rows[0].n, 0, 'vínculo familiar');
      eq((await as(who, `select count(*)::int n from private_profile_data where user_id in ($1, $2)`, [u.minor, u.parent])).rows[0].n, 0, 'email/teléfono/fecha');
    }
    const cols = (await db.query(`select string_agg(column_name, ',') c from information_schema.columns where table_name = 'athlete_directory'`)).rows[0].c;
    for (const banned of ['budget', 'email', 'phone', 'date_of_birth', 'address']) eq(cols.includes(banned), false, `directorio sin ${banned}`);
  });

  await check('11D G-04 · «¿es menor?» ya no es un oráculo: solo lo sabe quien ya puede ver al atleta', async () => {
    await expectError(() => as(null, `select is_minor($1)`, [u.adult]), /permission denied/);
    await expectError(() => as(u.brand, `select is_minor($1)`, [u.adult]), /permission denied/);
    eq((await as(u.adult, `select viewer_is_minor($1) m`, [u.adult])).rows[0].m, false, 'uno mismo');
    eq((await as(null, `select viewer_is_minor($1) m`, [u.privateAth])).rows[0].m, true, 'anónimo ante un perfil privado: respuesta constante');
    eq((await as(u.brand, `select viewer_is_minor($1) m`, [u.privateAth])).rows[0].m, true, 'marca ante un perfil privado: respuesta constante');
    eq((await as(u.parent, `select viewer_is_minor($1) m`, [u.minor])).rows[0].m, true, 'familia vinculada');
    for (const fn of ['consent_granted($1, \'contact\', \'organization\', $1)', 'guardian_requirement_satisfied($1, \'contact\', \'organization\', $1)', 'agency_has_active_representation($1, $1)']) {
      await expectError(() => as(u.brand, `select ${fn}`, [u.adult]), /permission denied/);
    }
  });

  await check('11D A11/G-06 · bloqueo: si el atleta bloquea a alguien del club, nadie de ese club le encuentra ni le invita', async () => {
    const before = (await as(v.directorA, `select user_id from discover_athlete_ids($1, '{"sport":"basketball"}')`, [clubA])).rows.map((r) => r.user_id);
    eq(before.includes(u.adult), true, 'visible antes');
    await as(u.adult, `insert into user_blocks (blocker_id, blocked_id) values ($1, $2)`, [u.adult, v.scoutU18]);
    const after = (await as(v.directorA, `select user_id from discover_athlete_ids($1, '{"sport":"basketball"}')`, [clubA])).rows.map((r) => r.user_id);
    eq(after.includes(u.adult), false, 'otro miembro del club tampoco le encuentra');
    await expectError(() => as(v.directorA, `select trial_org_invite($1, $2)`, [trialU18, u.adult]), /blocked|already_registered/);
    eq((await as(v.directorA, `select minor_contact_mode($1, $2) m`, [u.adult, clubA])).rows[0].m, 'contact_blocked');
    await as(u.adult, `delete from user_blocks where blocker_id = $1 and blocked_id = $2`, [u.adult, v.scoutU18]);
  });

  await check('11D A12/A13 · trial ajeno y borradores: ni editar precio, plazas o plazo, ni descubrir que existen', async () => {
    eq((await as(v.ownerB, `update trial_details set capacity = 999, price_status = 'free' where opportunity_id = $1`, [trialU18])).rowCount, 0, 'capacidad/precio');
    eq((await as(v.ownerB, `update opportunity_cost_components set amount = 1 where opportunity_id = $1`, [paidTrial])).rowCount, 0, 'importe');
    eq((await as(v.ownerB, `update opportunities set deadline = current_date + 1, status = 'archived' where id = $1`, [trialU18])).rowCount, 0, 'plazo/cerrar');
    const draftB = (await as(v.ownerB, `insert into opportunities (organization_id, created_by, type, title, description, sport_id) values ($1, $2, 'tryout', 'Borrador secreto B', 'Trial interno todavía sin anunciar.', 'basketball') returning id`, [clubB, v.ownerB])).rows[0].id;
    for (const who of [null, u.adult, v.directorA]) {
      eq((await as(who, `select count(*)::int n from opportunities where id = $1`, [draftB])).rows[0].n, 0, `select ${who}`);
      await expectError(() => as(who, `select opportunity_publish_gaps($1)`, [draftB]), /not_allowed|permission denied/);
    }
    eq((await as(u.adult, `select opportunity_visible_confirmed_count($1) n`, [draftB])).rows[0].n, null, 'recuento de borrador ajeno');
    eq((await as(v.ownerB, `select opportunity_publish_gaps($1) g`, [draftB])).rows[0].g.length > 0, true, 'el dueño sí ve sus huecos');
    await expectError(() => as(u.adult, `select opportunity_confirmed_count($1)`, [trialU18]), /permission denied/);
  });

  await check('11D A14 · el atleta no manipula costes, pagos ni su propia inscripción', async () => {
    eq((await as(u.adult, `update opportunity_cost_components set amount = 0 where opportunity_id = $1`, [paidTrial])).rowCount, 0, 'coste');
    await expectError(() => as(u.adult, `update payment_requirements set amount = 1 where athlete_id = $1`, [u.adult]), /permission denied/);
    await expectError(() => as(u.adult, `update opportunity_registrations set status = 'confirmed', needs_athlete_ok = false where athlete_id = $1`, [u.adult]), /permission denied/);
    await expectError(() => as(u.adult, `insert into opportunity_attendance (registration_id, opportunity_id, organization_id, athlete_id, status) select id, opportunity_id, organization_id, athlete_id, 'attended' from opportunity_registrations where athlete_id = $1 limit 1`, [u.adult]), /permission denied/);
  });

  await check('11D A15+ · sesión tras baja, cuota de Discovery por RPC directa e inyección en notas', async () => {
    // Baja del scout: el acceso se pierde en la siguiente petición (sin esperar a que caduque el token).
    await as(u.coach2, `delete from organization_members where organization_id = $1 and user_id = $2`, [clubA, v.viewerA]);
    eq((await as(v.viewerA, `select count(*)::int n from opportunities where organization_id = $1 and status = 'draft'`, [clubA])).rows[0].n, 0);
    // La cuota diaria se aplica dentro de discover_athlete_ids (antes se podía saltar llamándola directamente).
    await db.query(`insert into discovery_usage (user_id, day, searches) values ($1, current_date, 300) on conflict (user_id, day) do update set searches = 300`, [v.directorA]);
    await expectError(() => as(v.directorA, `select * from discover_athlete_ids($1, '{"sport":"basketball"}')`, [clubA]), /rate_limited/);
    await db.query(`delete from discovery_usage where user_id = $1`, [v.directorA]);
    await expectError(() => as(v.directorA, `insert into org_notes (organization_id, athlete_id, author_id, body) values ($1, $2, $3, '<img src=x onerror=alert(1)>')`, [clubA, u.adult, v.directorA]), /unsafe_content/);
  });

  // ---------------------------------------------------------------- 11E · QA: integridad que la UI no puede garantizar sola
  results.push('\nPrompt 11E: QA de datos');
  await check('11E QA-01 · «Valencia Basket», «VALENCIA BASKET», «Valencia Basket Club» y «ValenciaBasket» son la misma organización', async () => {
    await as(v.unverified, `insert into organizations (name, type, created_by, country) values ('Valencia Basket', 'club', $1, 'ES')`, [v.unverified]);
    for (const n of ['VALENCIA BASKET', 'Valencia Basket Club', 'ValenciaBasket', 'Valencia Basket S.A.D.']) {
      await expectError(() => as(v.unverified, `insert into organizations (name, type, created_by, country) values ($1, 'academy', $2, 'ES')`, [n, v.unverified]), /organization_exists/);
    }
    eq((await db.query(`select count(*)::int n from organizations where name_key = 'valenciabasket'`)).rows[0].n, 1, 'una sola entidad');
    // Otra entidad legítima con nombre parecido sí se crea; las importaciones del sistema (o de otro país) también.
    await as(v.unverified, `insert into organizations (name, type, created_by, country) values ('Valencia CF', 'club', $1, 'ES')`, [v.unverified]);
    await as(v.ownerB, `insert into organizations (name, type, created_by, country) values ('Valencia Basket', 'club', $1, 'IT')`, [v.ownerB]); // otro país
  });

  // ---------------------------------------------------------------- Prompt 10 · Family
  results.push('\nPrompt 10: familia (tutores, otras familias, mayoría de edad, costes, notas, consentimientos)');
  const fam = {};
  {
    const mkUser = async (key, role, dobSql) => {
      const id = randomUUID(); fam[key] = id;
      await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, `${key}@fam.test`, { display_name: key }]);
      await db.query(`insert into user_roles (user_id, role) values ($1, $2)`, [id, role]);
      await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, ${dobSql})`, [id]);
      if (role === 'athlete') await db.query(`insert into athlete_profiles (user_id, sport_id, graduation_year) values ($1, 'basketball', 2028)`, [id]);
    };
    await mkUser('kid', 'athlete', `current_date - interval '16 years'`);
    await mkUser('other', 'athlete', `current_date - interval '17 years'`);
    await mkUser('grown', 'athlete', `current_date - interval '19 years'`);           // mayor hace un año: ventana vencida
    await mkUser('fresh18', 'athlete', `current_date - interval '18 years' - interval '10 days'`); // dentro de la ventana
    await mkUser('mom', 'parent', `current_date - interval '45 years'`);
    await mkUser('dad', 'parent', `current_date - interval '47 years'`);
    await mkUser('otherMom', 'parent', `current_date - interval '44 years'`);
    const link = async (g, a, extra = '') => (await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given, verification_status${extra ? ', ' + extra.split('=')[0] : ''})
      values ($1, $2, $1, 'approved', now() - interval '3 years', 'mother', true, 'athlete_confirmed'${extra ? ', ' + extra.split('=')[1] : ''}) returning id`, [g, a])).rows[0].id;
    fam.momKid = await link(fam.mom, fam.kid);
    fam.dadKid = await link(fam.dad, fam.kid, 'can_view_costs=false');
    fam.otherLink = await link(fam.otherMom, fam.other);
    fam.momGrown = await link(fam.mom, fam.grown);
    fam.momFresh = await link(fam.mom, fam.fresh18);
    for (const a of ['kid', 'other', 'grown', 'fresh18']) {
      await db.query(`insert into athlete_finances (athlete_id, annual_budget_usd, budget_mode) values ($1, 15000, 'hard_limit')`, [fam[a]]);
    }
  }
  const n = async (who, sql, params) => (await as(who, sql, params)).rows[0].n;
  // Pausa hecha por administración (canal de protección): un atleta menor ya no puede pausar a su tutor.
  const pauseLink = (id) => db.query(`update parent_athlete_links set status = 'restricted', restricted_at = now() where id = $1`, [id]);

  await check('P10 otras familias · el tutor de A no ve ni escribe nada de B (aunque cambie el athlete_id)', async () => {
    eq(await n(fam.mom, `select count(*)::int n from athlete_finances where athlete_id = $1`, [fam.other]), 0, 'presupuesto ajeno');
    eq(await n(fam.mom, `select count(*)::int n from parent_athlete_links where athlete_id = $1`, [fam.other]), 0, 'vínculo ajeno');
    await expectError(() => as(fam.mom, `insert into family_cost_scenarios (athlete_id, created_by, label) values ($1, $2, 'Intruso')`, [fam.other, fam.mom]), /row-level security/);
    await expectError(() => as(fam.mom, `insert into family_notes (athlete_id, author_id, body) values ($1, $2, 'Intruso')`, [fam.other, fam.mom]), /row-level security/);
    eq((await as(fam.mom, `select public.guardian_can_view_resource($1, 'costs') v`, [fam.other])).rows[0].v, false);
    eq((await as(fam.mom, `select public.guardian_can_view_resource($1, 'costs') v`, [fam.kid])).rows[0].v, true);
    eq((await as(fam.mom, `select public.guardian_can_view_resource($1, 'private_notes') v`, [fam.kid])).rows[0].v, false, 'notas privadas del atleta: nunca');
  });

  await check('P10 varios tutores · permisos independientes por relación (papá sin costes, mamá con costes)', async () => {
    eq(await n(fam.mom, `select count(*)::int n from athlete_finances where athlete_id = $1`, [fam.kid]), 1, 'mamá');
    eq(await n(fam.dad, `select count(*)::int n from athlete_finances where athlete_id = $1`, [fam.kid]), 1, 'papá: el presupuesto es un permiso propio (10A)');
    await as(fam.mom, `insert into family_cost_scenarios (athlete_id, created_by, label, tuition, housing) values ($1, $2, 'Universidad X', 30000, null)`, [fam.kid, fam.mom]);
    eq(await n(fam.dad, `select count(*)::int n from family_cost_scenarios where athlete_id = $1`, [fam.kid]), 0, 'escenarios: papá no');
    eq(await n(fam.kid, `select count(*)::int n from family_cost_scenarios where athlete_id = $1`, [fam.kid]), 1, 'el atleta sí');
    await expectError(() => as(fam.mom, `update family_cost_scenarios set athlete_id = $1 where athlete_id = $2`, [fam.other, fam.kid]), /scenario_owner_immutable|row-level security/);
  });

  await check('P10 presupuesto privado · ninguna organización, agente ni otra familia lo ve', async () => {
    for (const who of [u.coach2, u.coach, u.agent, u.uni, fam.otherMom, null]) {
      const r = await as(who, `select count(*)::int n from athlete_finances where athlete_id = $1`, [fam.kid]).then((x) => x.rows[0].n, (e) => (/permission denied/.test(e.message) ? 0 : Promise.reject(e)));
      eq(r, 0, `presupuesto visible para ${who}`);
    }
  });

  await check('P10 la relación no se manipula desde el cliente (verificación, restricción, revisión, permisos propios)', async () => {
    await expectError(() => as(fam.mom, `update parent_athlete_links set verification_status = 'admin_verified' where id = $1`, [fam.momKid]), /family_link_fields_immutable/);
    await expectError(() => as(fam.mom, `update parent_athlete_links set last_reviewed_at = now() where id = $1`, [fam.momGrown]), /family_link_fields_immutable/);
    await expectError(() => as(fam.dad, `update parent_athlete_links set can_view_costs = true where id = $1`, [fam.dadKid]), /only_athlete_sets_family_permissions/);
    await expectError(() => as(fam.mom, `update parent_athlete_links set status = 'restricted' where id = $1`, [fam.momKid]), /family_link_can_only_be_revoked/);
    await expectError(() => as(fam.mom, `select family_link_restrict($1, false)`, [fam.momKid]), /not_allowed/);
    await expectError(() => as(fam.mom, `select family_link_admin_verify($1)`, [fam.momKid]), /not_allowed/);
  });

  await check('P10 mayoría de edad · el acceso se suspende al vencer la revisión y vuelve solo si el atleta lo confirma', async () => {
    eq(await n(fam.mom, `select count(*)::int n from athlete_finances where athlete_id = $1`, [fam.grown]), 0, '19 años sin revisión → suspendido');
    eq((await as(fam.mom, `select public.is_active_guardian($1) v`, [fam.grown])).rows[0].v, false);
    eq(await n(fam.mom, `select count(*)::int n from athlete_finances where athlete_id = $1`, [fam.fresh18]), 1, '18 años + 10 días → aún en ventana');
    await expectError(() => as(fam.kid, `select family_link_review($1, true)`, [fam.momKid]), /review_after_majority/);
    await expectError(() => as(fam.mom, `select family_link_review($1, true)`, [fam.momGrown]), /not_allowed/);
    eq((await as(fam.grown, `select family_link_review($1, true) r`, [fam.momGrown])).rows[0].r, 'kept');
    eq(await n(fam.mom, `select count(*)::int n from athlete_finances where athlete_id = $1`, [fam.grown]), 1, 'confirmado por el atleta');
    eq((await as(fam.fresh18, `select family_link_review($1, false) r`, [fam.momFresh])).rows[0].r, 'revoked');
    eq(await n(fam.mom, `select count(*)::int n from athlete_finances where athlete_id = $1`, [fam.fresh18]), 0, 'el atleta decidió no seguir');
    eq((await db.query(`select count(*)::int n from audit_logs where action = 'family_link.reviewed'`)).rows[0].n, 2, 'auditado');
  });

  await check('P10 pausar · el atleta suspende y reanuda; un tutor revocado no ve nada', async () => {
    await as(fam.grown, `select family_link_restrict($1, true, 'Necesito espacio')`, [fam.momGrown]);
    eq(await n(fam.mom, `select count(*)::int n from athlete_finances where athlete_id = $1`, [fam.grown]), 0, 'pausado');
    await as(fam.grown, `select family_link_restrict($1, false)`, [fam.momGrown]);
    eq(await n(fam.mom, `select count(*)::int n from athlete_finances where athlete_id = $1`, [fam.grown]), 1, 'reanudado');
    await as(fam.grown, `update parent_athlete_links set status = 'revoked' where id = $1`, [fam.momGrown]);
    eq(await n(fam.mom, `select count(*)::int n from athlete_finances where athlete_id = $1`, [fam.grown]), 0, 'revocado');
    await expectError(() => as(fam.mom, `insert into family_notes (athlete_id, author_id, body) values ($1, $2, 'Sigo aquí')`, [fam.grown, fam.mom]), /row-level security/);
  });

  // ---------------------------------------------------------------- QA menores (20261223000100)
  {
    const solo = randomUUID(); const aunt = randomUUID();
    for (const [id, key, role, age] of [[solo, 'solo', 'athlete', 15], [aunt, 'aunt', 'parent', 40]]) {
      await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, `${key}@menores.test`, { display_name: key }]);
      await db.query(`insert into user_roles (user_id, role) values ($1, $2)`, [id, role]);
      await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [id, yearsAgo(age)]);
    }
    await db.query(`insert into athlete_profiles (user_id, sport_id, graduation_year, profile_visibility) values ($1, 'basketball', 2029, 'verified_orgs')`, [solo]);
    const sees = async (who) => (await as(who, `select public.can_view_athlete($1) v`, [solo])).rows[0].v;
    let soloLink;

    await check('MEN-3 · un menor sin tutor activo NO es visible para un reclutador verificado (deny by default)', async () => {
      eq((await as(u.coach, `select public.is_verified_recruiter() v`)).rows[0].v, true, 'el coach es reclutador verificado');
      eq(await sees(u.coach), false, 'sin familia');
      eq(await sees(solo), true, 'él mismo sí');
      eq(await sees(u.admin), true, 'admin sí');
      soloLink = (await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given, verification_status)
        values ($1, $2, $2, 'approved', now(), 'legal_guardian', true, 'athlete_confirmed') returning id`, [aunt, solo])).rows[0].id;
      eq(await sees(u.coach), true, 'con tutor activo, como antes');
      eq(await sees(fam.otherMom), false, 'otra familia, no');
    });

    await check('MEN-1 · el menor no puede desvincular ni pausar a su tutor activo (BD, no solo UI)', async () => {
      await expectError(() => as(solo, `update parent_athlete_links set status = 'revoked' where id = $1`, [soloLink]), /guardian_change_requires_guardian/);
      await expectError(() => as(solo, `select family_link_restrict($1, true, 'quiero quitarle')`, [soloLink]), /guardian_change_requires_guardian/);
      eq((await db.query(`select status::text s from parent_athlete_links where id = $1`, [soloLink])).rows[0].s, 'approved');
      eq(await sees(u.coach), true, 'sigue supervisado');
    });

    await check('MEN-1 · el menor sí retira una invitación pendiente (aún no es tutor)', async () => {
      const inv = (await as(solo, `insert into parent_athlete_links (athlete_id, invited_by) values ($1, $1) returning id`, [solo])).rows[0].id;
      eq((await as(solo, `update parent_athlete_links set status = 'revoked' where id = $1`, [inv])).rowCount, 1);
    });

    await check('MEN-1 · soporte (admin) pausa por protección y el menor puede reanudar; pausado = invisible para reclutadores', async () => {
      eq((await as(u.admin, `select family_link_restrict($1, true, 'revisión de soporte') r`, [soloLink])).rows[0].r, 'restricted');
      eq(await sees(u.coach), false, 'sin tutor activo');
      eq((await as(solo, `select family_link_restrict($1, false) r`, [soloLink])).rows[0].r, 'approved');
      eq(await sees(u.coach), true);
    });

    await check('MEN-1 · el tutor sí puede renunciar; el menor vuelve a quedar oculto', async () => {
      eq((await as(aunt, `update parent_athlete_links set status = 'revoked' where id = $1`, [soloLink])).rowCount, 1);
      eq(await sees(u.coach), false);
    });

    await check('MEN-1 · un atleta mayor de edad sí pausa y desvincula a su familia', async () => {
      const adultLink = (await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given, verification_status, last_reviewed_at)
        values ($1, $2, $2, 'approved', now(), 'mother', false, 'athlete_confirmed', now()) returning id`, [aunt, u.adult])).rows[0].id;
      eq((await as(u.adult, `select family_link_restrict($1, true, null) r`, [adultLink])).rows[0].r, 'restricted');
      eq((await as(u.adult, `update parent_athlete_links set status = 'revoked' where id = $1`, [adultLink])).rowCount, 1);
    });
  }

  await check('MEN-4 · el tutor de un menor fija el presupuesto sin «editar perfil»; sin permiso de presupuesto, no', async () => {
    await db.query(`update parent_athlete_links set can_edit_profile = false where id in ($1, $2)`, [fam.momKid, fam.dadKid]);
    eq((await as(fam.mom, `update athlete_finances set annual_budget_usd = 22000 where athlete_id = $1`, [fam.kid])).rowCount, 1, 'mamá (presupuesto sí, editar no)');
    await db.query(`update parent_athlete_links set can_view_budget = false where id = $1`, [fam.dadKid]);
    try {
      eq((await as(fam.dad, `update athlete_finances set annual_budget_usd = 1 where athlete_id = $1`, [fam.kid])).rowCount, 0, 'papá sin permiso de presupuesto');
    } finally { await db.query(`update parent_athlete_links set can_view_budget = true where id = $1`, [fam.dadKid]); }
    for (const who of [u.coach, u.agent, u.brand, u.uni]) {
      eq((await as(who, `update athlete_finances set annual_budget_usd = 1 where athlete_id = $1`, [fam.kid]).catch(() => ({ rowCount: 0 }))).rowCount, 0, 'organización');
    }
    await db.query(`update athlete_finances set annual_budget_usd = 15000 where athlete_id = $1`, [fam.kid]);
  });

  await check('P10 notas familiares · solo tutores o familia; nunca organizaciones; sin HTML activo', async () => {
    await as(fam.mom, `insert into family_notes (athlete_id, author_id, body) values ($1, $2, 'Preguntar el coste real del alojamiento')`, [fam.kid, fam.mom]);
    await as(fam.mom, `insert into family_notes (athlete_id, author_id, body, visibility) values ($1, $2, 'Nos gusta, pero está lejos', 'family')`, [fam.kid, fam.mom]);
    eq(await n(fam.dad, `select count(*)::int n from family_notes where athlete_id = $1`, [fam.kid]), 2, 'otro tutor');
    eq(await n(fam.kid, `select count(*)::int n from family_notes where athlete_id = $1`, [fam.kid]), 1, 'el atleta solo ve las compartidas');
    for (const who of [u.coach2, u.uni, fam.otherMom]) eq(await n(who, `select count(*)::int n from family_notes where athlete_id = $1`, [fam.kid]), 0, `notas visibles para ${who}`);
    await expectError(() => as(fam.kid, `insert into family_notes (athlete_id, author_id, body, visibility) values ($1, $1, 'Secreta', 'guardians')`, [fam.kid]), /row-level security/);
    await expectError(() => as(fam.mom, `insert into family_notes (athlete_id, author_id, body) values ($1, $2, '<img src=x onerror=alert(1)>')`, [fam.kid, fam.mom]), /row-level security/);
  });

  await check('P10 tareas compartidas · la familia crea tareas suyas o conjuntas en el motor central, no del atleta', async () => {
    await as(fam.mom, `insert into pipeline_tasks (athlete_id, title, owner, source, created_by) values ($1, 'Revisar coste de alojamiento', 'both', 'family', $2)`, [fam.kid, fam.mom]);
    await expectError(() => as(fam.mom, `insert into pipeline_tasks (athlete_id, title, owner, source, created_by) values ($1, 'Haz esto', 'athlete', 'family', $2)`, [fam.kid, fam.mom]), /row-level security/);
    await expectError(() => as(fam.otherMom, `insert into pipeline_tasks (athlete_id, title, owner, source, created_by) values ($1, 'Intruso', 'guardian', 'family', $2)`, [fam.kid, fam.otherMom]), /row-level security/);
    eq(await n(fam.kid, `select count(*)::int n from pipeline_tasks where athlete_id = $1 and owner = 'both'`, [fam.kid]), 1, 'el atleta la ve');
  });

  await check('P10 consentimiento revocado · revoca las concesiones del documento y queda auditado; el caducado no vale', async () => {
    await as(u.adult, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at) values ($1, $2, $3, 'application_review', now() + interval '5 days')`, [docT, u.adult, clubA]);
    eq(await n(u.coach2, `select count(*)::int n from athlete_documents where id = $1`, [docT]), 1, 'con concesión');
    await as(u.adult, `insert into consents (user_id, purpose, document_version, granted, target_type, target_id, organization_id) values ($1, 'document_sharing', 'v1', false, 'document', $2, $3)`, [u.adult, docT, clubA]);
    eq(await n(u.coach2, `select count(*)::int n from athlete_documents where id = $1`, [docT]), 0, 'tras revocar el consentimiento');
    eq((await db.query(`select count(*)::int n from audit_logs where action = 'consent.revoked' and details->>'athlete_id' = $1`, [u.adult])).rows[0].n >= 1, true, 'auditado');
    await as(u.adult, `insert into consents (user_id, purpose, document_version, granted, target_type, target_id, organization_id, expires_at) values ($1, 'contact', 'v1', true, 'organization', $2, $2, now() - interval '1 day')`, [u.adult, clubA]);
    eq((await db.query(`select consent_granted($1, 'contact', 'organization', $2) g`, [u.adult, clubA])).rows[0].g, false, 'consentimiento caducado');
  });

  await check('P10 invitaciones · caducan, no se reutilizan y la aceptación deja la relación confirmada', async () => {
    const t = (await as(fam.otherMom, `insert into parent_athlete_links (parent_id, invited_by) values ($1, $1) returning invitation_token`, [fam.otherMom])).rows[0].invitation_token;
    await db.query(`update parent_athlete_links set expires_at = now() - interval '1 hour' where invitation_token = $1`, [t]);
    eq((await db.query(`select expire_family_invitations() n`)).rows[0].n >= 1, true);
    eq((await db.query(`select status::text s from parent_athlete_links where invitation_token = $1`, [t])).rows[0].s, 'expired');
    await expectError(() => as(fam.kid, `select accept_family_invitation($1)`, [t]), /invitation_invalid/);
    const t2 = (await as(fam.otherMom, `insert into parent_athlete_links (parent_id, invited_by, relationship) values ($1, $1, 'legal_guardian') returning invitation_token`, [fam.otherMom])).rows[0].invitation_token;
    await as(fam.kid, `select accept_family_invitation($1)`, [t2]);
    eq((await db.query(`select verification_status v from parent_athlete_links where invitation_token = $1`, [t2])).rows[0].v, 'athlete_confirmed');
    await expectError(() => as(fam.grown, `select accept_family_invitation($1)`, [t2]), /invitation_invalid/);
    await expectError(() => as(null, `select is_active_guardian($1)`, [fam.kid]), /permission denied/);
  });

  // ---------------------------------------------------------------- Prompt 10A · Matriz RLS de familia
  results.push('\nPrompt 10A: matriz RLS de familia (actor × recurso)');
  {
    const stranger = randomUUID(); fam.stranger = stranger;
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'stranger@fam.test', '{"display_name":"stranger"}')`, [stranger]);
    await db.query(`insert into user_roles (user_id, role) values ($1, 'parent')`, [stranger]);
    await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, current_date - interval '50 years')`, [stranger]);
  }
  await check('P10A matriz · atleta, tutor completo, tutor sin costes, otra familia, club y anónimo sobre Passport, documentos, presupuesto, ofertas, notas familiares y notas del club', async () => {
    await db.query(`update athlete_profiles set profile_visibility = 'members' where user_id = $1`, [fam.kid]);
    await db.query(`insert into athlete_documents (athlete_id, kind, title) values ($1, 'transcript', 'Expediente')`, [fam.kid]);
    await db.query(`insert into athlete_offers (athlete_id, university_name, annual_cost_usd, aid_amount_usd) values ($1, 'Universidad X', 40000, 20000)`, [fam.kid]);
    await db.query(`insert into org_notes (organization_id, athlete_id, author_id, body) values ($1, $2, $3, 'Revisar partido completo')`, [clubA, fam.kid, u.coach2]);
    const count = async (who, table) => as(who, `select count(*)::int n from ${table} where ${table === 'athlete_profiles' ? 'user_id' : 'athlete_id'} = $1`, [fam.kid])
      .then((r) => r.rows[0].n, (e) => (/permission denied/.test(e.message) ? 0 : Promise.reject(e)));
    const expected = {
      // recurso:            atleta, mamá, papá(sin costes), otra familia, club A, anónimo
      athlete_documents:   [1, 1, 1, 0, 0, 0],
      athlete_finances:    [1, 1, 1, 0, 0, 0],   // papá: presupuesto es un permiso propio (por defecto sí)
      athlete_offers:      [1, 1, 1, 0, 0, 0],   // papá ve ofertas por «proceso»
      family_notes:        [1, 2, 2, 0, 0, 0],   // el atleta solo ve las compartidas
      org_notes:           [0, 0, 0, 0, 1, 0],   // notas del club: nunca para atleta ni familia
      family_cost_scenarios: [1, 1, 0, 0, 0, 0],
    };
    const actors = [fam.kid, fam.mom, fam.dad, fam.stranger, u.coach2, null];
    for (const [table, row] of Object.entries(expected)) {
      for (let i = 0; i < actors.length; i++) eq(await count(actors[i], table), row[i], `${table} · actor ${i}`);
    }
  });

  await check('P10A presupuesto · permiso propio: sin él, el tutor sigue viendo costes pero no el presupuesto', async () => {
    await as(fam.kid, `update parent_athlete_links set can_view_budget = false where id = $1`, [fam.momKid]);
    eq(await n(fam.mom, `select count(*)::int n from athlete_finances where athlete_id = $1`, [fam.kid]), 0, 'presupuesto');
    eq(await n(fam.mom, `select count(*)::int n from family_cost_scenarios where athlete_id = $1`, [fam.kid]), 1, 'escenarios siguen');
    eq((await as(fam.mom, `select guardian_has_scope($1, 'athlete.family_budget.view') v`, [fam.kid])).rows[0].v, false);
    eq((await as(fam.mom, `select guardian_has_scope($1, 'athlete.*') v`, [fam.kid])).rows[0].v, false, 'scope inventado');
    await as(fam.kid, `update parent_athlete_links set can_view_budget = true where id = $1`, [fam.momKid]);
    eq((await as(fam.mom, `update parent_athlete_links set can_view_budget = true where id = $1`, [fam.dadKid])).rowCount, 0, 'un tutor no toca la relación de otro');
    await expectError(() => as(fam.dad, `update parent_athlete_links set can_view_costs = true where id = $1`, [fam.dadKid]), /only_athlete_sets_family_permissions/);
  });

  await check('P10A contactos de un menor · tutor activo ve y aprueba; pausado no ve ni aprueba', async () => {
    const req = (await as(u.coach2, `insert into contact_requests (organization_id, athlete_id, message) values ($1, $2, 'Nos gustaría invitarte a nuestro trial U18.') returning id, status`, [clubA, fam.kid])).rows[0];
    eq(req.status, 'pending_guardian');
    eq(await n(fam.mom, `select count(*)::int n from contact_requests where id = $1`, [req.id]), 1, 'mamá activa');
    await pauseLink(fam.momKid); // un menor ya no pausa a su tutor: lo hace soporte (admin)
    eq(await n(fam.mom, `select count(*)::int n from contact_requests where id = $1`, [req.id]), 0, 'pausada: no ve');
    eq((await as(fam.mom, `update contact_requests set status = 'pending' where id = $1`, [req.id])).rowCount, 0, 'pausada: no aprueba');
    await as(fam.kid, `select family_link_restrict($1, false)`, [fam.momKid]);
    await as(fam.mom, `update contact_requests set status = 'pending' where id = $1`, [req.id]);
    eq((await db.query(`select guardian_approved_by g from contact_requests where id = $1`, [req.id])).rows[0].g, fam.mom, 'aprobado por mamá');
    eq(await n(fam.stranger, `select count(*)::int n from contact_requests where id = $1`, [req.id]), 0, 'otra familia');
  });

  await check('P10A mensajes de un atleta adulto · la familia solo los lee con permiso explícito y nunca escribe', async () => {
    const adultK = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'adultk@fam.test', '{"display_name":"adultK"}')`, [adultK]);
    await db.query(`insert into user_roles (user_id, role) values ($1, 'athlete')`, [adultK]);
    await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, current_date - interval '21 years')`, [adultK]);
    await db.query(`insert into athlete_profiles (user_id, sport_id, graduation_year, profile_visibility) values ($1, 'basketball', 2025, 'members')`, [adultK]);
    const l = (await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given, can_view_contacts)
      values ($1, $2, $2, 'approved', now(), 'father', false, false) returning id`, [fam.dad, adultK])).rows[0].id;
    const req = (await as(u.coach2, `insert into contact_requests (organization_id, athlete_id, message) values ($1, $2, 'Hola, queremos hablar sobre la temporada 2027.') returning id`, [clubA, adultK])).rows[0].id;
    await as(adultK, `update contact_requests set status = 'accepted' where id = $1`, [req]);
    await as(u.coach2, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Primer mensaje')`, [req, u.coach2]);
    eq(await n(fam.dad, `select count(*)::int n from contact_requests where id = $1`, [req]), 0, 'sin «quién me contacta»');
    eq(await n(fam.dad, `select count(*)::int n from contact_messages where request_id = $1`, [req]), 0, 'sin «mensajes»');
    await as(adultK, `update parent_athlete_links set can_view_contacts = true, can_view_messages = true where id = $1`, [l]);
    eq(await n(fam.dad, `select count(*)::int n from contact_requests where id = $1`, [req]), 1, 'con permiso');
    eq(await n(fam.dad, `select count(*)::int n from contact_messages where request_id = $1`, [req]), 1, 'lee mensajes');
    await expectError(() => as(fam.dad, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Soy su padre')`, [req, fam.dad]), /row-level security/);
    eq((await as(fam.dad, `update contact_requests set status = 'blocked' where id = $1`, [req])).rowCount, 0, 'no decide por el adulto');
  });

  // ---------------------------------------------------------------- Prompt 10B · Policies de familia
  results.push('\nPrompt 10B: policies de familia (proceso, concesiones, consentimientos)');
  await check('P10B proceso · eventos del pipeline con permiso «proceso»; la shortlist con «Passport»', async () => {
    const proc = (await db.query(`insert into saved_items (athlete_id, target_kind, target_id) select $1, 'institution', id from institutions limit 1 returning id`, [fam.kid])).rows[0].id;
    await db.query(`insert into pipeline_events (athlete_id, process_id, kind, source, title) values ($1, $2, 'note', 'user', 'Llamada con el coach')`, [fam.kid, proc]);
    await as(fam.kid, `update parent_athlete_links set can_view_applications = false where id = $1`, [fam.momKid]);
    eq(await n(fam.mom, `select count(*)::int n from pipeline_events where athlete_id = $1`, [fam.kid]), 0, 'sin «proceso»');
    eq(await n(fam.mom, `select count(*)::int n from saved_items where athlete_id = $1`, [fam.kid]), 1, 'shortlist con «Passport»');
    await as(fam.kid, `update parent_athlete_links set can_view_applications = true where id = $1`, [fam.momKid]);
    eq((await n(fam.mom, `select count(*)::int n from pipeline_events where athlete_id = $1`, [fam.kid])) >= 1, true, 'con «proceso» (incluye el evento automático de guardar)');
    for (const who of [fam.stranger, u.coach2]) eq(await n(who, `select count(*)::int n from pipeline_events where athlete_id = $1`, [fam.kid]), 0, `eventos para ${who}`);
  });

  await check('P10B concesiones · verlas exige «documentos»; el tutor activo de un menor puede revocarlas; otro club no', async () => {
    const doc = (await db.query(`insert into athlete_documents (athlete_id, kind, title, storage_path, uploaded_at) values ($1, 'transcript', 'Notas 2026', $2, now()) returning id`, [fam.kid, `${fam.kid}/notas.pdf`])).rows[0].id;
    const g = (await db.query(`insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at) values ($1, $2, $3, 'application_review', now() + interval '10 days') returning id`, [doc, fam.kid, clubA])).rows[0].id;
    await as(fam.kid, `update parent_athlete_links set can_view_documents = false where id = $1`, [fam.dadKid]);
    eq(await n(fam.dad, `select count(*)::int n from document_access_grants where id = $1`, [g]), 0, 'papá sin documentos');
    eq(await n(fam.mom, `select count(*)::int n from document_access_grants where id = $1`, [g]), 1, 'mamá');
    eq(await n(u.coach2, `select count(*)::int n from athlete_documents where id = $1`, [doc]), 1, 'club con concesión');
    eq((await as(v.ownerB, `update document_access_grants set revoked_at = now() where id = $1`, [g])).rowCount, 0, 'otro club no revoca');
    await as(fam.mom, `update document_access_grants set revoked_at = now() where id = $1`, [g]);
    eq(await n(u.coach2, `select count(*)::int n from athlete_documents where id = $1`, [doc]), 0, 'revocada por la madre');
    await as(fam.kid, `update parent_athlete_links set can_view_documents = true where id = $1`, [fam.dadKid]);
  });

  await check('P10B consentimientos · RPC transaccional: atleta o tutor activo de un menor; idempotente; caducado no vale; nunca otro', async () => {
    const doc = (await db.query(`select id from athlete_documents where athlete_id = $1 and title = 'Notas 2026'`, [fam.kid])).rows[0].id;
    const c1 = (await as(fam.mom, `select consent_record($1, 'document_sharing', 'document', $2, $3, true, 'v2026-11') id`, [fam.kid, doc, clubA])).rows[0].id;
    const c2 = (await as(fam.mom, `select consent_record($1, 'document_sharing', 'document', $2, $3, true, 'v2026-11') id`, [fam.kid, doc, clubA])).rows[0].id;
    eq(c1, c2, 'doble toque → un solo consentimiento');
    eq((await db.query(`select guardian_id g from consents where id = $1`, [c1])).rows[0].g, fam.mom, 'quién lo dio');
    await expectError(() => as(fam.stranger, `select consent_record($1, 'document_sharing', 'document', $2, $3, true, 'v1')`, [fam.kid, doc, clubA]), /not_allowed/);
    await expectError(() => as(fam.dad, `select consent_record($1, 'contact', 'organization', $2, $2, true, 'v1')`, [fam.grown, clubA]), /not_allowed/); // adulto: nadie consiente por él
    await expectError(() => as(fam.mom, `select consent_record($1, 'document_sharing', 'document', $2, $3, true, 'v1')`, [fam.kid, docT, clubA]), /document_mismatch/);
    await expectError(() => as(fam.mom, `select consent_record($1, 'contact', 'organization', $2, $2, true, 'v1', now() - interval '1 day')`, [fam.kid, clubA]), /consent_already_expired/);
    await pauseLink(fam.momKid);
    await expectError(() => as(fam.mom, `select consent_record($1, 'contact', 'organization', $2, $2, true, 'v1')`, [fam.kid, clubA]), /not_allowed/);
    await as(fam.kid, `select family_link_restrict($1, false)`, [fam.momKid]);
    await expectError(() => as(fam.mom, `update consents set granted = false where id = $1`, [c1]), /permission denied|immutable|row-level/);
  });

  // ---------------------------------------------------------------- Prompt 10C · Pentest de familia
  // Cada prueba reproduce un ataque real (IDs manipulados, peticiones directas a PostgreSQL/Storage/RPC)
  // con usuarios sintéticos. Los FAM-SEC-00x son los hallazgos corregidos en 20261125000100.
  results.push('\nPrompt 10C: pentest de familia (ataques directos a PostgreSQL, Storage y RPC)');
  const stor = async (who, sql, params) => as(who, sql, params).then((r) => r.rows[0]?.n ?? r.rowCount, (e) => (/row-level security|permission denied/.test(e.message) ? 'denied' : Promise.reject(e)));
  {
    // Datos de la familia B claramente diferenciados para detectar cualquier fuga cruzada.
    await db.query(`insert into athlete_documents (athlete_id, kind, title, storage_path, uploaded_at) values ($1, 'transcript', 'Doc B', $2, now())`, [fam.other, `${fam.other}/b.pdf`]);
    await db.query(`insert into athlete_offers (athlete_id, university_name, annual_cost_usd, aid_amount_usd) values ($1, 'Universidad B', 30000, 10000)`, [fam.other]);
    await db.query(`insert into family_notes (athlete_id, author_id, body) values ($1, $2, 'Nota familia B')`, [fam.other, fam.otherMom]);
    await db.query(`insert into family_cost_scenarios (athlete_id, created_by, label, tuition) values ($1, $2, 'Escenario B', 20000)`, [fam.other, fam.otherMom]);
    await db.query(`insert into pipeline_tasks (athlete_id, title, owner, source, created_by) values ($1, 'Tarea B', 'both', 'family', $2)`, [fam.other, fam.otherMom]);
    await db.query(`insert into storage.objects (bucket_id, name) values ('athlete-documents', $1), ('athlete-documents', $2), ('athlete-documents', $3)`, [`${fam.other}/b.pdf`, `${fam.kid}/notas.pdf`, `${u.adult}/exp.pdf`]);
  }

  await check('P10C IDOR · el tutor A cambia athlete_id por el de B en 9 recursos: siempre 0 filas (B sí tiene datos)', async () => {
    for (const t of ['athlete_documents', 'athlete_offers', 'family_notes', 'family_cost_scenarios', 'pipeline_tasks', 'athlete_finances']) {
      eq((await db.query(`select count(*)::int n from ${t} where athlete_id = $1`, [fam.other])).rows[0].n >= 1, true, `B tiene ${t}`);
      eq(await n(fam.mom, `select count(*)::int n from ${t} where athlete_id = $1`, [fam.other]), 0, `${t} de B para el tutor A`);
    }
    eq(await n(fam.mom, `select count(*)::int n from consents where user_id = $1`, [fam.other]), 0, 'consentimientos de B');
    eq(await n(fam.mom, `select count(*)::int n from storage.objects where name like $1`, [`${fam.other}/%`]), 0, 'archivos de B en Storage');
    await expectError(() => as(fam.mom, `insert into family_notes (athlete_id, author_id, body) values ($1, $2, 'Intruso')`, [fam.other, fam.mom]), /row-level security/);
    await expectError(() => as(fam.mom, `insert into athlete_finances (athlete_id, annual_budget_usd) values ($1, 1)`, [fam.other]), /row-level security|duplicate/);
  });

  await check('FAM-SEC-002 · una invitación no puede venir «verificada», con permisos ampliados ni revisión de mayoría falsa', async () => {
    const r = (await as(fam.stranger, `insert into parent_athlete_links (parent_id, invited_by, status, verification_status, verified_at, last_reviewed_at, expires_at,
        can_edit_profile, can_view_messages, guardian_consent_given, invitation_token)
      values ($1, $1, 'pending', 'admin_verified', now(), now() + interval '20 years', now() + interval '50 years', true, true, true, 'abc')
      returning verification_status, verified_at, last_reviewed_at, expires_at < now() + interval '15 days' as short, can_edit_profile, can_view_messages, guardian_consent_given, length(invitation_token) as tl`, [fam.stranger])).rows[0];
    eq(r.verification_status, 'unverified'); eq(r.verified_at, null); eq(r.last_reviewed_at, null); eq(r.short, true, 'caducidad máx. 14 días');
    eq(r.can_edit_profile, false); eq(r.can_view_messages, false); eq(r.guardian_consent_given, false); eq(r.tl, 64, 'token generado por el servidor');
    await expectError(() => as(fam.stranger, `insert into parent_athlete_links (parent_id, athlete_id, invited_by, status) values ($1, $2, $1, 'approved')`, [fam.stranger, fam.other]), /row-level security/);
  });

  await check('P10C relación · el tutor no se reactiva, ni cambia de atleta, ni se amplía permisos, ni alarga nada', async () => {
    for (const sql of [
      `update parent_athlete_links set status = 'approved', revoked_at = null where id = $1`,
      `update parent_athlete_links set athlete_id = '${fam.other}' where id = $1`,
      `update parent_athlete_links set parent_id = '${fam.stranger}' where id = $1`,
      `update parent_athlete_links set expires_at = now() + interval '10 years' where id = $1`,
    ]) await expectError(() => as(fam.mom, sql, [sql.includes("'approved'") ? fam.momGrown : fam.momKid]), /family_link_|row-level/);
    await expectError(() => as(fam.dad, `update parent_athlete_links set can_view_costs = true, can_view_budget = true where id = $1`, [fam.dadKid]), /only_athlete_sets_family_permissions/);
  });

  await check('FAM-SEC-003 · un menor no se da a sí mismo el consentimiento que corresponde a su tutor', async () => {
    eq((await as(u.coach2, `select minor_contact_mode($1, $2) m`, [fam.kid, clubA])).rows[0].m, 'guardian_approval_required', 'antes');
    for (const p of ['contact', 'document_sharing', 'trial_participation', 'organization_contact']) {
      await expectError(() => as(fam.kid, `insert into consents (user_id, purpose, document_version, granted, target_type, target_id, organization_id) values ($1, $2, 'v1', true, 'organization', $3, $3)`, [fam.kid, p, clubA]), /row-level security/);
    }
    await db.query(`insert into consents (user_id, purpose, document_version, granted, target_type, target_id, organization_id) values ($1, 'contact', 'v1', true, 'organization', $2, $2)`, [fam.kid, clubA]); // fila heredada sin tutor
    eq((await as(u.coach2, `select minor_contact_mode($1, $2) m`, [fam.kid, clubA])).rows[0].m, 'guardian_approval_required', 'una fila sin tutor no cuenta');
    await as(fam.kid, `insert into consents (user_id, purpose, document_version, granted, target_type, target_id, organization_id) values ($1, 'contact', 'v1', false, 'organization', $2, $2)`, [fam.kid, clubA]); // retirar sí puede
    await as(fam.mom, `select consent_record($1, 'contact', 'organization', $2, $2, true, 'v2026-11')`, [fam.kid, clubA]);
    eq((await as(u.coach2, `select minor_contact_mode($1, $2) m`, [fam.kid, clubA])).rows[0].m, 'guardian_visible', 'con el tutor');
    await as(u.adult, `insert into consents (user_id, purpose, document_version, granted, target_type, target_id, organization_id) values ($1, 'contact', 'v1', true, 'organization', $2, $2)`, [u.adult, clubA]); // un adulto sí
  });

  await check('FAM-SEC-004 · un consentimiento del tutor caducado ya no satisface el requisito', async () => {
    const opp = randomUUID();
    await db.query(`insert into consents (user_id, guardian_id, purpose, document_version, granted, target_type, target_id, organization_id, expires_at)
      values ($1, $2, 'trial_participation', 'v1', true, 'opportunity', $3, $4, now() - interval '1 day')`, [fam.kid, fam.mom, opp, clubA]);
    eq((await db.query(`select guardian_requirement_satisfied($1, 'trial_participation', 'opportunity', $2) s`, [fam.kid, opp])).rows[0].s, false);
    await db.query(`insert into consents (user_id, guardian_id, purpose, document_version, granted, target_type, target_id, organization_id, expires_at)
      values ($1, $2, 'trial_participation', 'v1', true, 'opportunity', $3, $4, now() + interval '30 days')`, [fam.kid, fam.mom, opp, clubA]);
    eq((await db.query(`select guardian_requirement_satisfied($1, 'trial_participation', 'opportunity', $2) s`, [fam.kid, opp])).rows[0].s, true);
  });

  await check('FAM-SEC-005 · un menor no comparte documentos sin su tutor; el consentimiento vale solo para ese documento y esa organización', async () => {
    const mk = async (t) => (await db.query(`insert into athlete_documents (athlete_id, kind, title, storage_path, uploaded_at) values ($1, 'transcript', $2, $3, now()) returning id`, [fam.kid, t, `${fam.kid}/${t}.pdf`])).rows[0].id;
    const docX = await mk('boletin'); const docY = await mk('certificado');
    const grant = (doc, org) => as(fam.kid, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at) values ($1, $2, $3, 'application_review', now() + interval '7 days')`, [doc, fam.kid, org]);
    await expectError(() => grant(docX, clubA), /guardian_consent_required/);
    await as(fam.mom, `select consent_record($1, 'document_sharing', 'document', $2, $3, true, 'v2026-11')`, [fam.kid, docX, clubA]);
    await grant(docX, clubA);
    await expectError(() => grant(docX, clubB), /guardian_consent_required/);   // Documento A → otra organización
    await expectError(() => grant(docY, clubA), /guardian_consent_required/);   // otro documento → misma organización
    await as(fam.mom, `select consent_record($1, 'document_sharing', 'document', $2, $3, false, 'v2026-11')`, [fam.kid, docX, clubA]);
    await expectError(() => grant(docX, clubA), /guardian_consent_required/);   // revocado
  });

  await check('FAM-SEC-006 · «editar perfil» no abre presupuesto, ofertas ni proceso si el atleta quitó esos permisos', async () => {
    await db.query(`update parent_athlete_links set can_edit_profile = true, can_view_budget = false, can_view_costs = false, can_view_applications = false where id = $1`, [fam.dadKid]);
    try {
      eq(await n(fam.dad, `select count(*)::int n from athlete_finances where athlete_id = $1`, [fam.kid]), 0, 'presupuesto');
      eq(await n(fam.dad, `select count(*)::int n from athlete_offers where athlete_id = $1`, [fam.kid]), 0, 'ofertas');
      eq(await n(fam.dad, `select count(*)::int n from pipeline_contacts where athlete_id = $1`, [fam.kid]), 0, 'contactos del proceso');
      eq((await as(fam.dad, `update athlete_finances set annual_budget_usd = 1 where athlete_id = $1`, [fam.kid])).rowCount, 0, 'tampoco lo reescribe a ciegas');
      await expectError(() => as(fam.dad, `insert into athlete_offers (athlete_id, university_name) values ($1, 'X')`, [fam.kid]), /row-level security/);
    } finally {
      await db.query(`update parent_athlete_links set can_edit_profile = false, can_view_budget = true, can_view_costs = false, can_view_applications = true where id = $1`, [fam.dadKid]);
    }
    const all = (await db.query(`select string_agg(polrelid::regclass::text, ',') s from pg_policy where polcmd = '*' and pg_get_expr(polqual, polrelid) ilike '%has_family_link%'
      and polrelid::regclass::text in ('athlete_finances', 'athlete_offers', 'pipeline_contacts', 'process_documents')`)).rows[0].s;
    eq(all, null, 'sin policies FOR ALL en tablas con permiso de lectura propio');
  });

  await check('FAM-SEC-007 · un menor no se «hace adulto» cambiando su fecha de nacimiento', async () => {
    await expectError(() => as(fam.kid, `update private_profile_data set date_of_birth = '1990-01-01' where user_id = $1`, [fam.kid]), /date_of_birth_locked/);
    eq((await db.query(`select is_minor($1) m`, [fam.kid])).rows[0].m, true);
    await as(fam.kid, `update private_profile_data set phone = '+34600000000' where user_id = $1`, [fam.kid]); // el teléfono sí
    // Sin fecha registrada y con tutor vinculado: declararla ahora exige revisión (no se usa para escapar del tutor).
    await db.query(`delete from private_profile_data where user_id = $1`, [fam.other]);
    try {
      await expectError(() => as(fam.other, `insert into private_profile_data (user_id, date_of_birth) values ($1, '1990-01-01')`, [fam.other]), /date_of_birth_requires_review/);
    } finally {
      await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, current_date - interval '17 years')`, [fam.other]);
    }
  });

  await check('FAM-SEC-001 · nadie ajeno sabe si un id es menor preguntando a requires_guardian_consent', async () => {
    const ask = async (who, ath) => (await as(who, `select requires_guardian_consent($1, 'organization_contact') r`, [ath])).rows[0].r;
    // Perfiles no visibles para esa persona: la respuesta no puede depender de la edad.
    await db.query(`update athlete_profiles set profile_visibility = 'private' where user_id = any($1)`, [[fam.kid, fam.grown]]);
    try {
      eq(await ask(fam.stranger, fam.kid), await ask(fam.stranger, fam.grown), 'misma respuesta para menor y adulto');
    } finally {
      await db.query(`update athlete_profiles set profile_visibility = 'members' where user_id = $1`, [fam.kid]);
    }
    eq(await ask(fam.mom, fam.kid), true, 'su tutor sí lo sabe');
    eq(await ask(fam.grown, fam.grown), false, 'la propia persona');
    await expectError(() => as(null, `select requires_guardian_consent($1, 'contact')`, [fam.kid]), /permission denied/);
  });

  await check('P10C Storage · ruta adivinada, otra familia, otro club, concesión caducada o revocada, subida a carpeta ajena', async () => {
    const docA = (await db.query(`select id from athlete_documents where athlete_id = $1 and title = 'Notas 2026'`, [fam.kid])).rows[0].id;
    eq(await stor(fam.mom, `select count(*)::int n from storage.objects where name = $1`, [`${fam.kid}/notas.pdf`]), 1, 'tutor A → archivo de A');
    eq(await stor(fam.mom, `select count(*)::int n from storage.objects where name = $1`, [`${fam.other}/b.pdf`]), 0, 'tutor A → ruta de B');
    eq(await stor(fam.stranger, `select count(*)::int n from storage.objects where bucket_id = 'athlete-documents'`), 0, 'sin relación');
    eq(await stor(null, `select count(*)::int n from storage.objects`), 0, 'anónimo');
    const g = (await db.query(`insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at) values ($1, $2, $3, 'application_review', now() + interval '5 days') returning id`, [docA, fam.kid, clubA])).rows[0].id;
    eq(await stor(u.coach2, `select count(*)::int n from storage.objects where name = $1`, [`${fam.kid}/notas.pdf`]), 1, 'club A con concesión');
    eq(await stor(v.ownerB, `select count(*)::int n from storage.objects where name = $1`, [`${fam.kid}/notas.pdf`]), 0, 'club B con la misma ruta');
    await db.query(`update document_access_grants set expires_at = now() - interval '1 minute' where id = $1`, [g]);
    eq(await stor(u.coach2, `select count(*)::int n from storage.objects where name = $1`, [`${fam.kid}/notas.pdf`]), 0, 'concesión caducada');
    await expectError(() => as(u.coach2, `select document_open($1)`, [docA]), /not_found/);
    const g2 = (await db.query(`insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at) values ($1, $2, $3, 'application_review', now() + interval '5 days') returning id`, [docA, fam.kid, clubA])).rows[0].id;
    eq(await stor(u.coach2, `select count(*)::int n from storage.objects where name = $1`, [`${fam.kid}/notas.pdf`]), 1, 'nueva concesión');
    await as(fam.kid, `update document_access_grants set revoked_at = now() where id = $1`, [g2]);
    eq(await stor(u.coach2, `select count(*)::int n from storage.objects where name = $1`, [`${fam.kid}/notas.pdf`]), 0, 'concesión revocada');
    await expectError(() => as(fam.mom, `insert into storage.objects (bucket_id, name) values ('athlete-documents', $1)`, [`${fam.other}/falso.pdf`]), /row-level security/);
    await expectError(() => as(fam.mom, `insert into storage.objects (bucket_id, name) values ('athlete-documents', $1)`, [`../${fam.other}/x.pdf`]), /row-level security/);
    eq((await db.query(`select count(*)::int n from storage.buckets where public`)).rows[0].n, 0, 'ningún bucket público');
  });

  await check('P10C sesión de un tutor revocado · ninguna vía (tablas, Storage, RPC) sigue abierta', async () => {
    for (const t of ['athlete_finances', 'athlete_documents', 'athlete_offers', 'family_notes', 'pipeline_tasks', 'family_cost_scenarios']) {
      eq(await n(fam.mom, `select count(*)::int n from ${t} where athlete_id = $1`, [fam.grown]), 0, `${t} tras revocar`);
    }
    eq(await stor(fam.mom, `select count(*)::int n from storage.objects where name like $1`, [`${fam.grown}/%`]), 0);
    eq((await as(fam.mom, `select guardian_has_scope($1, 'athlete.passport.view') v`, [fam.grown])).rows[0].v, false);
    await expectError(() => as(fam.mom, `select consent_record($1, 'contact', 'organization', $2, $2, true, 'v1')`, [fam.grown, clubA]), /not_allowed/);
    await expectError(() => as(fam.mom, `select family_link_review($1, true)`, [fam.momGrown]), /not_allowed/);
  });

  await check('P10C enumeración · recurso inexistente y recurso ajeno responden igual', async () => {
    const docB = (await db.query(`select id from athlete_documents where athlete_id = $1 limit 1`, [fam.other])).rows[0].id;
    const msg = async (id) => as(fam.mom, `select document_open($1)`, [id]).then(() => 'ok', (e) => e.message);
    eq(await msg(docB), await msg(randomUUID()), 'document_open');
  });

  await check('P10C carrera · dos consentimientos simultáneos del mismo tutor → uno solo', async () => {
    const target = randomUUID();
    const c1 = new pg.Client({ connectionString: url.toString() }); const c2 = new pg.Client({ connectionString: url.toString() });
    await c1.connect(); await c2.connect();
    const run = async (c) => { await c.query('begin'); await c.query('set local role authenticated');
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: fam.mom, role: 'authenticated' })]);
      const r = await c.query(`select consent_record($1, 'trial_participation', 'opportunity', $2, $3, true, 'v1') id`, [fam.kid, target, clubA]); await c.query('commit'); return r.rows[0].id; };
    try {
      const [a, b] = await Promise.all([run(c1), run(c2)]);
      eq(a, b, 'mismo id');
    } finally { await c1.end(); await c2.end(); }
    eq((await db.query(`select count(*)::int n from consents where target_id = $1`, [target])).rows[0].n, 1);
  });

  // ---------------------------------------------------------------- Prompt 10D · Recorrido E2E de la familia
  results.push('\nPrompt 10D: recorrido de la familia de extremo a extremo (solicitud → aprobación → acceso → retirada)');
  await check('P10D · Club A pide el expediente; la madre (sin «editar») lo aprueba; A accede, B no; la madre lo retira; el proceso sigue intacto', async () => {
    const doc = (await db.query(`insert into athlete_documents (athlete_id, kind, title, storage_path, uploaded_at) values ($1, 'transcript', 'Expediente 10D', $2, now()) returning id`, [fam.kid, `${fam.kid}/exp10d.pdf`])).rows[0].id;
    const req = (await as(u.coach2, `insert into info_requests (organization_id, athlete_id, requested_by, kind, message) values ($1, $2, $3, 'transcript', 'Necesitamos el expediente para la candidatura.') returning id`, [clubA, fam.kid, u.coach2])).rows[0].id;
    eq((await db.query(`select can_edit_profile c from parent_athlete_links where id = $1`, [fam.momKid])).rows[0].c, false, 'la madre no edita el perfil');
    const before = (await db.query(`select count(*)::int n from saved_items where athlete_id = $1`, [fam.kid])).rows[0].n;
    await as(fam.mom, `select respond_info_request($1, true, $2, (current_date + 30)::date)`, [req, doc]);
    eq((await as(u.coach2, `select document_open($1) p`, [doc])).rows[0].p, `${fam.kid}/exp10d.pdf`, 'Club A accede');
    await expectError(() => as(v.ownerB, `select document_open($1)`, [doc]), /not_found/);
    eq((await db.query(`select count(*)::int n from audit_logs where action = 'document_opened' and entity_id = $1`, [doc])).rows[0].n, 1, 'acceso registrado');
    await as(fam.mom, `select respond_info_request($1, false, null, null)`, [req]);
    await expectError(() => as(u.coach2, `select document_open($1)`, [doc]), /not_found/);
    eq((await db.query(`select status from info_requests where id = $1`, [req])).rows[0].status, 'revoked');
    eq((await db.query(`select count(*)::int n from saved_items where athlete_id = $1`, [fam.kid])).rows[0].n, before, 'el pipeline no se rompe');
    await expectError(() => as(fam.stranger, `select respond_info_request($1, true, $2, null)`, [req, doc]), /not_open|not_allowed|guardian_required/);
  });

  await check('P10D · la madre también concede y retira un acceso directo; un tutor pausado no puede', async () => {
    const doc = (await db.query(`select id from athlete_documents where athlete_id = $1 and title = 'Expediente 10D'`, [fam.kid])).rows[0].id;
    const g = (await as(fam.mom, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at) values ($1, $2, $3, 'application_review', now() + interval '10 days') returning id`, [doc, fam.kid, clubA])).rows[0].id;
    eq((await as(u.coach2, `select count(*)::int n from athlete_documents where id = $1`, [doc])).rows[0].n, 1);
    eq((await as(fam.mom, `update document_access_grants set revoked_at = now() where id = $1 and revoked_at is null`, [g])).rowCount, 1, 'retirado');
    eq((await as(u.coach2, `select count(*)::int n from athlete_documents where id = $1`, [doc])).rows[0].n, 0);
    await pauseLink(fam.momKid);
    try {
      await expectError(() => as(fam.mom, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at) values ($1, $2, $3, 'application_review', now() + interval '10 days')`, [doc, fam.kid, clubA]), /not_allowed|row-level/);
    } finally { await as(fam.kid, `select family_link_restrict($1, false)`, [fam.momKid]); }
  });

  // ---------------------------------------------------------------- Prompt 12 · Agentes: credenciales
  results.push('\nPrompt 12: agencias y credenciales profesionales');
  await check('P12 credenciales · el agente declara; nunca se autoverifica; la verificación es central y caduca', async () => {
    const c = (await as(u.agent, `insert into professional_credentials (user_id, organization_id, issuing_body, credential_type, credential_number, country, status, verified_at, expires_on)
      values ($1, $2, 'FIBA', 'federation_license', 'AG-123', 'ES', 'verified', now(), current_date + 400) returning id, status, verified_at`, [u.agent, agencyId])).rows[0];
    eq(c.status, 'declared', 'estado forzado'); eq(c.verified_at, null);
    await expectError(() => as(u.agent, `update professional_credentials set status = 'verified' where id = $1`, [c.id]), /credential_status_server_only/);
    eq((await as(null, `select count(*)::int n from verified_credentials($1)`, [u.agent])).rows[0].n, 0, 'declarada no es pública');
    const req = (await as(u.agent, `select credential_submit($1) r`, [c.id])).rows[0].r;
    eq((await as(u.agent, `select credential_submit($1) r`, [c.id])).rows[0].r, req, 'idempotente');
    await as(u.admin, `select verification_decide($1, 'approved', null)`, [req]);
    const pub = (await as(null, `select * from verified_credentials($1)`, [u.agent])).rows;
    eq(pub.length, 1, 'verificada y pública'); eq('credential_number' in pub[0], false, 'sin número');
    await as(u.agent, `update professional_credentials set credential_number = 'AG-999' where id = $1`, [c.id]);
    eq((await db.query(`select status from professional_credentials where id = $1`, [c.id])).rows[0].status, 'declared', 'editar la quita de verificada');
    await db.query(`update professional_credentials set status = 'verified', expires_on = current_date - 1 where id = $1`, [c.id]);
    eq((await db.query(`select expire_professional_credentials() n`)).rows[0].n >= 1, true);
    eq((await db.query(`select status from professional_credentials where id = $1`, [c.id])).rows[0].status, 'expired');
    eq((await as(agent2, `select count(*)::int n from professional_credentials where id = $1`, [c.id])).rows[0].n, 0, 'otra agencia no la ve');
    await expectError(() => as(u.adult, `insert into professional_credentials (user_id, issuing_body, credential_type) values ($1, 'X', 'other')`, [u.adult]), /row-level security/);
  });

  // ---------------------------------------------------------------- Prompt 12A · Modelo de representación
  results.push('\nPrompt 12A: representación (alcance, menores, exclusividad, caducidad, revocación)');
  const mkUser = async (name, role, age, sport = 'basketball') => {
    const id = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, `${name}-${id.slice(0, 6)}@test.dev`, { display_name: name }]);
    await as(id, `insert into user_roles (user_id, role) values ($1, $2)`, [id, role]);
    await as(id, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [id, yearsAgo(age)]);
    if (role === 'athlete') await as(id, `insert into athlete_profiles (user_id, sport_id, graduation_year, profile_visibility, stats_visibility) values ($1, $2, 2027, 'members', 'members')`, [id, sport]);
    return id;
  };
  const can = async (who, ath, perm, sport = null, country = null, cat = null, opp = null) =>
    (await as(who, `select agent_can($1, $2, $3, $4, $5, $6::uuid) ok`, [ath, perm, sport, country, cat, opp])).rows[0].ok;
  await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [agency2]);
  const ra1 = await mkUser('rep-adulto', 'athlete', 22);
  let rep1;
  await check('P12A-1 adulto no exclusivo: acepta → activa, agente asignado, acceso solo dentro del alcance', async () => {
    rep1 = await repRequest(u.agent, agencyId, ra1, { territories: ['US'], categories: ['university'] });
    eq((await as(u.agent, `select agent_can($1, 'pipeline.view') ok`, [ra1])).rows[0].ok, false, 'sin aceptar no hay acceso');
    eq((await as(ra1, `select representation_respond($1, true) s`, [rep1])).rows[0].s, 'active');
    eq((await as(u.agent, `select count(*)::int n from representation_assignments where representation_id = $1 and role = 'primary' and ended_at is null`, [rep1])).rows[0].n, 1, 'primario');
    eq(await can(u.agent, ra1, 'pipeline.view', 'basketball', 'US', 'university'), true, 'dentro del alcance');
    eq(await can(u.agent, ra1, 'pipeline.view', 'basketball', 'ES', 'university'), false, 'otro territorio');
    eq(await can(u.agent, ra1, 'pipeline.view', 'basketball', 'US', 'club'), false, 'otra categoría');
    eq(await can(u.agent, ra1, 'documents.view'), false, 'permiso no concedido');
    eq(await can(agent2, ra1, 'pipeline.view'), false, 'otra agencia');
    eq((await as(u.brand, `select count(*)::int n from representation_coverage where representation_id = $1`, [rep1])).rows[0].n, 0, 'terceros no ven el alcance');
  });
  await check('P12A-9 multideporte: representar baloncesto no da nada en voleibol', async () => {
    eq(await can(u.agent, ra1, 'pipeline.view', 'basketball'), true);
    eq(await can(u.agent, ra1, 'pipeline.view', 'volleyball'), false);
  });
  await check('P12A ser miembro (incluso admin) de la agencia no basta: hace falta asignación', async () => {
    const member = await mkUser('agency-member', 'agent', 30);
    await db.query(`insert into organization_members (organization_id, user_id, member_role, agency_role) values ($1, $2, 'admin', 'admin')`, [agencyId, member]);
    eq(await can(member, ra1, 'pipeline.view'), false, 'sin asignación');
    await as(u.agent, `select representation_assign($1, $2, 'secondary')`, [rep1, member]);
    eq(await can(member, ra1, 'pipeline.view'), true, 'asignado');
    await expectError(() => as(u.agent, `select representation_assign($1, $2, 'secondary')`, [rep1, agent2]), /not_agency_member/);
    await expectError(() => as(agent2, `select representation_assign($1, $2, 'primary')`, [rep1, agent2]), /not_allowed/);
  });
  await check('P12A-2 menor: atleta acepta, la familia aprueba alcance concreto y la agencia recibe solo eso', async () => {
    const teen = await mkUser('rep-menor', 'athlete', 16); const mom = await mkUser('rep-madre', 'parent', 45);
    const tk = (await as(mom, `insert into parent_athlete_links (parent_id, invited_by) values ($1, $1) returning invitation_token`, [mom])).rows[0].invitation_token;
    await as(teen, `select accept_family_invitation($1)`, [tk]);
    await expectError(() => repRequest(u.agent, agencyId, teen), /not_found/); // un menor no es descubrible por agencias
    await expectError(() => as(agent2, `select representation_invite($1, $2)`, [agencyId, teen]), /not_allowed/);
    const inv = (await as(mom, `select representation_invite($1, $2) id`, [agencyId, teen])).rows[0].id;
    eq((await as(mom, `select representation_invite($1, $2) id`, [agencyId, teen])).rows[0].id, inv, 'idempotente');
    await expectError(() => repRequest(agent2, agency2, teen), /not_found/); // la invitación es solo para esa agencia
    const r = await repRequest(u.agent, agencyId, teen, { perms: ['passport.view', 'pipeline.view', 'documents.view'] });
    eq((await as(teen, `select representation_respond($1, true) s`, [r])).rows[0].s, 'pending_guardian');
    eq(await can(u.agent, teen, 'passport.view'), false, 'sin aprobación familiar no hay acceso');
    await expectError(() => as(u.agent, `select representation_guardian_decide($1, true)`, [r]), /not_found/);
    await expectError(() => as(teen, `select representation_guardian_decide($1, true)`, [r]), /not_found/);
    await as(mom, `select representation_set_permissions($1, array['passport.view'])`, [r]);
    eq((await as(mom, `select representation_guardian_decide($1, true) s`, [r])).rows[0].s, 'active');
    eq(await can(u.agent, teen, 'passport.view'), true);
    eq(await can(u.agent, teen, 'pipeline.view'), false, 'la familia lo retiró');
    eq(await can(u.agent, teen, 'documents.view'), false);
    // La agencia de la prueba la revisó un administrador: sin esa revisión, tiene que bastar la representación aprobada por la familia.
    await db.query('begin');
    try {
      await db.query(`set local session_replication_role = replica`);
      await db.query(`update organizations set verified_by = null where id = $1`, [agencyId]);
      eq((await db.query(`select public.org_may_act_on_minor($1, $2) v`, [agencyId, teen])).rows[0].v, true, 'agencia sin revisar con representación vigente');
      eq((await db.query(`select public.org_may_act_on_minor($1, $2) v`, [agencyId, u.minor])).rows[0].v, false, 'esa agencia, con un menor que no representa');
    } finally { await db.query('rollback'); }
    // Un ajeno a la agencia no averigua a quién representa: mismo rechazo para su representado y para un identificador inventado.
    const probe = (who) => as(u.brand, `insert into contact_requests (organization_id, requested_by, athlete_id, message) values ($1, $2, $3, 'Hola, nos interesa tu perfil para la temporada.')`, [agencyId, u.brand, who]).then(() => 'permitido', (e) => e.message);
    const own = await probe(teen);
    if (!/row-level security/.test(own)) throw new Error('ajeno a la agencia: ' + own);
    eq(await probe(randomUUID()), own, 'ajeno a la agencia, mismo error');
    // Tampoco preguntando directamente a la función: misma respuesta para su representado y para un identificador inventado.
    const may = async (who, id) => (await as(who, `select agency_may_message($1, $2) ok`, [agencyId, id])).rows[0].ok;
    eq(await may(u.brand, teen), false, 'ajeno, representado');
    eq(await may(u.brand, randomUUID()), false, 'ajeno, identificador inventado');
    eq(await may(u.agent, randomUUID()), true, 'la propia agencia, sin representación previa');
    // La agencia rival la revisó un administrador: como un club revisado, puede tratar con el menor (siempre a través de la familia).
    eq((await db.query(`select verified_by is not null v from organizations where id = $1`, [agency2])).rows[0].v, true, 'rival revisada por una persona');
    eq((await db.query(`select public.org_may_act_on_minor($1, $2) v`, [agency2, teen])).rows[0].v, true, 'agencia revisada, sin representación');
    const unreviewed = (await db.query(`insert into organizations (name, type, created_by, website, verification_status) values ('Agencia Sin Revisar', 'agency', $1, 'https://sinrevisar.es', 'submitted') returning id`, [agent2])).rows[0].id;
    eq((await db.query(`select public.org_may_act_on_minor($1, $2) v`, [unreviewed, teen])).rows[0].v, false, 'agencia sin revisar y sin representación');
    await db.query(`delete from organizations where id = $1`, [unreviewed]);
    eq((await db.query(`select count(*)::int n from consents where user_id = $1 and guardian_id = $2 and purpose = 'representation' and target_id = $3 and granted`, [teen, mom, r])).rows[0].n, 1, 'consentimiento registrado');
    eq((await db.query(`select status from representation_invitations where id = $1`, [inv])).rows[0].status, 'used');
  });
  await check('P12A-3 reparto territorial: Europa-clubes y EE. UU.-universidades conviven aunque ambas sean exclusivas', async () => {
    const a = await mkUser('rep-split', 'athlete', 20);
    const r1 = await repRequest(u.agent, agencyId, a, { type: 'exclusive', territories: ['EUROPE'], categories: ['club'] });
    const r2 = await repRequest(agent2, agency2, a, { type: 'exclusive', territories: ['US'], categories: ['university'] });
    eq((await as(a, `select representation_respond($1, true) s`, [r1])).rows[0].s, 'active');
    eq((await as(a, `select representation_respond($1, true) s`, [r2])).rows[0].s, 'active');
    eq(await can(u.agent, a, 'pipeline.view', 'basketball', 'ES', 'club'), true);
    eq(await can(u.agent, a, 'pipeline.view', 'basketball', 'US', 'university'), false);
    eq(await can(agent2, a, 'pipeline.view', 'basketball', 'US', 'university'), true);
  });
  await check('P12A-4 conflicto exclusivo: mundo-exclusiva frente a España-exclusiva → revisión, sin activar', async () => {
    const a = await mkUser('rep-conflict', 'athlete', 21);
    const r1 = await repRequest(u.agent, agencyId, a, { type: 'exclusive', territories: ['WORLD'], categories: ['club', 'university'] });
    eq((await as(a, `select representation_respond($1, true) s`, [r1])).rows[0].s, 'active');
    const r2 = await repRequest(agent2, agency2, a, { type: 'exclusive', territories: ['ES'], categories: ['club'] });
    eq((await as(a, `select representation_respond($1, true) s`, [r2])).rows[0].s, 'pending_review');
    eq(await can(agent2, a, 'pipeline.view'), false, 'no se activa');
    const c = (await as(u.admin, `select id from representation_conflicts where representation_id = $1 and status = 'open'`, [r2])).rows;
    eq(c.length, 1, 'conflicto visible para Gala');
    await expectError(() => as(agent2, `select representation_conflict_resolve($1, 'x', $2)`, [c[0].id, r2]), /admin_only/);
  });
  await check('P12A-5 caducada: el agente pierde acceso nuevo; atleta y procesos permanecen; el job es idempotente', async () => {
    const a = await mkUser('rep-expira', 'athlete', 23);
    const r = await repRequest(u.agent, agencyId, a);
    await as(a, `select representation_respond($1, true)`, [r]);
    await db.query(`update agent_representations set start_date = current_date - 400, end_date = current_date - 1 where id = $1`, [r]);
    eq(await can(u.agent, a, 'pipeline.view'), false, 'fuera de fechas ya no es efectiva');
    eq((await db.query(`select representation_expire_due() n`)).rows[0].n >= 1, true);
    eq((await db.query(`select representation_expire_due() n`)).rows[0].n, 0, 'idempotente');
    eq((await db.query(`select status from agent_representations where id = $1`, [r])).rows[0].status, 'expired');
    eq((await db.query(`select count(*)::int n from representation_assignments where representation_id = $1 and ended_at is null`, [r])).rows[0].n, 0);
    eq((await db.query(`select count(*)::int n from athlete_profiles where user_id = $1`, [a])).rows[0].n, 1, 'el atleta sigue');
    await expectError(() => as(a, `select representation_renew($1, current_date + 100)`, [r]), /invalid_renewal/);
  });
  await check('P12A-8 reducción de alcance: sin documents.view pero con pipeline.view', async () => {
    const a = await mkUser('rep-scope', 'athlete', 24);
    const r = await repRequest(u.agent, agencyId, a, { perms: ['pipeline.view', 'documents.view'] });
    await as(a, `select representation_respond($1, true)`, [r]);
    eq(await can(u.agent, a, 'documents.view'), true);
    await expectError(() => as(u.agent, `select representation_set_permissions($1, array['pipeline.view','documents.view','offers.view'])`, [r]), /not_found/);
    await as(a, `select representation_set_permissions($1, array['pipeline.view'])`, [r]);
    eq(await can(u.agent, a, 'documents.view'), false);
    eq(await can(u.agent, a, 'pipeline.view'), true);
    eq((await db.query(`select count(*)::int n from representation_permissions where representation_id = $1 and permission = 'documents.view' and status = 'revoked'`, [r])).rows[0].n, 1, 'historial');
  });
  await check('P12A-7 el agente sale de la agencia: su asignación termina, la representación sigue y se asigna otro primario', async () => {
    const a = await mkUser('rep-leave', 'athlete', 25);
    const leaver = await mkUser('rep-leaver', 'agent', 33);
    await db.query(`insert into organization_members (organization_id, user_id, member_role, agency_role) values ($1, $2, 'recruiter', 'athlete_manager')`, [agencyId, leaver]);
    const r = await repRequest(u.agent, agencyId, a);
    await as(a, `select representation_respond($1, true)`, [r]);
    await as(u.agent, `select representation_assign($1, $2, 'primary')`, [r, leaver]);
    eq(await can(leaver, a, 'pipeline.view'), true);
    eq(await can(u.agent, a, 'pipeline.view'), false, 'el primario anterior ya no está asignado');
    await db.query(`delete from organization_members where organization_id = $1 and user_id = $2`, [agencyId, leaver]);
    eq(await can(leaver, a, 'pipeline.view'), false, 'salió');
    eq((await db.query(`select status from agent_representations where id = $1`, [r])).rows[0].status, 'active', 'sigue activa');
    await as(u.agent, `select representation_assign($1, $2, 'primary')`, [r, u.agent]);
    eq(await can(u.agent, a, 'pipeline.view'), true, 'nuevo primario');
    eq((await db.query(`select count(*)::int n from audit_logs where entity_id = $1 and action in ('primary_agent_assigned')`, [r])).rows[0].n, 2, 'historial');
  });
  await check('P12A-10 oportunidad concreta: el alcance no se extiende a otras organizaciones', async () => {
    const opps = (await db.query(`select id from opportunities order by created_at limit 2`)).rows.map((x) => x.id);
    const a = await mkUser('rep-opp', 'athlete', 22);
    await expectError(() => repRequest(u.agent, agencyId, a, { type: 'opportunity_specific' }), /check constraint|rep_opportunity_specific/);
    const r = await repRequest(u.agent, agencyId, a, { type: 'opportunity_specific', opportunity: opps[0] });
    await as(a, `select representation_respond($1, true)`, [r]);
    eq(await can(u.agent, a, 'pipeline.view', null, null, null, opps[0]), true);
    eq(await can(u.agent, a, 'pipeline.view', null, null, null, opps[1]), false);
  });
  await check('P12A-6 revocada: acceso fuera, asignaciones cerradas, sin pérdida de datos; nadie más puede revocar', async () => {
    await expectError(() => as(agent2, `select representation_end($1)`, [rep1]), /not_allowed/);
    eq((await as(ra1, `select representation_end($1, 'Cambio de agencia') s`, [rep1])).rows[0].s, 'revoked');
    eq(await can(u.agent, ra1, 'pipeline.view'), false);
    eq((await db.query(`select count(*)::int n from representation_assignments where representation_id = $1 and ended_at is null`, [rep1])).rows[0].n, 0);
    eq((await as(ra1, `select representation_end($1) s`, [rep1])).rows[0].s, 'revoked', 'idempotente');
    eq((await as(u.agent, `select status from agent_representations where id = $1`, [rep1])).rows[0].status, 'revoked', 'el historial sigue visible para la agencia');
    eq(await repRequest(u.agent, agencyId, ra1) !== rep1, true, 'una nueva solicitud es una relación nueva');
  });

  // ---------------------------------------------------------------- Prompt 12A.1 · Integridad de la representación
  results.push('\nPrompt 12A.1: integridad, transiciones, fechas, concurrencia y bypass');
  const adultRep = async (agent, agency, o = {}) => {
    const a = await mkUser('i-' + (o.tag || 'a'), 'athlete', 22);
    const r = await repRequest(agent, agency, a, o);
    const s = (await as(a, `select representation_respond($1, true) s`, [r])).rows[0].s;
    return { a, r, s };
  };
  await check('P12A.1 §12-14 menor: tutor ajeno o desvinculado no aprueba; doble aprobación = un consentimiento; si la familia se desvincula, acceso fuera', async () => {
    const teen = await mkUser('i-teen', 'athlete', 16); const dad = await mkUser('i-dad', 'parent', 48); const other = await mkUser('i-otherdad', 'parent', 50);
    const tk = (await as(dad, `insert into parent_athlete_links (parent_id, invited_by) values ($1, $1) returning invitation_token`, [dad])).rows[0].invitation_token;
    await as(teen, `select accept_family_invitation($1)`, [tk]);
    const otherKid = await mkUser('i-otherkid', 'athlete', 15);
    const tk2 = (await as(other, `insert into parent_athlete_links (parent_id, invited_by) values ($1, $1) returning invitation_token`, [other])).rows[0].invitation_token;
    await as(otherKid, `select accept_family_invitation($1)`, [tk2]);
    await as(teen, `select representation_invite($1, $2)`, [agencyId, teen]);
    const r = await repRequest(u.agent, agencyId, teen);
    await as(teen, `select representation_respond($1, true)`, [r]);
    await expectError(() => as(other, `select representation_guardian_decide($1, true)`, [r]), /not_found/);
    eq((await as(dad, `select representation_guardian_decide($1, true) s`, [r])).rows[0].s, 'active');
    eq((await as(dad, `select representation_guardian_decide($1, true) s`, [r])).rows[0].s, 'active', 'repetir no cambia nada');
    eq((await db.query(`select count(*)::int n from consents where target_id = $1 and purpose = 'representation'`, [r])).rows[0].n, 1, 'un único consentimiento');
    eq((await db.query(`select count(*)::int n from audit_logs where entity_id = $1 and action = 'representation_activated'`, [r])).rows[0].n, 1, 'activada una vez');
    eq(await can(u.agent, teen, 'pipeline.view'), true);
    await db.query(`update parent_athlete_links set status = 'revoked', revoked_at = now() where parent_id = $1 and athlete_id = $2`, [dad, teen]);
    eq(await can(u.agent, teen, 'pipeline.view'), false, 'sin familia vinculada no hay acceso');
    await expectError(() => as(dad, `select representation_end($1)`, [r]), /not_allowed/);
  });
  await check('P12A.1 §15-16 y §76 fechas: futura sin acceso hasta su día; fin < inicio rechazado por la base de datos; hoy es inclusivo', async () => {
    const a = await mkUser('i-future', 'athlete', 22);
    const r = await repRequest(u.agent, agencyId, a, { start: new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10), end: new Date(Date.now() + 200 * 864e5).toISOString().slice(0, 10) });
    eq((await as(a, `select representation_respond($1, true) s`, [r])).rows[0].s, 'active');
    eq(await can(u.agent, a, 'pipeline.view'), false, 'antes de empezar no hay acceso');
    const bad = await mkUser('i-bad', 'athlete', 22);
    await expectError(() => repRequest(u.agent, agencyId, bad, { end: '2020-01-01' }), /invalid_dates/);
    await expectError(() => db.query(`update agent_representations set end_date = start_date - 1 where id = $1`, [r]), /rep_dates_valid|check constraint/);
    await db.query(`update agent_representations set start_date = current_date, end_date = current_date where id = $1`, [r]);
    eq(await can(u.agent, a, 'pipeline.view'), true, 'inicio y fin hoy: vigente');
  });
  await check('P12A.1 §21-22 suspensión y reactivación: sin acceso, sin borrar; reactivar revalida la agencia', async () => {
    const { a, r } = await adultRep(u.agent, agencyId, { tag: 'susp' });
    await expectError(() => as(u.agent, `select representation_suspend($1, true, 'motivo')`, [r]), /admin_only/);
    await expectError(() => as(u.admin, `select representation_suspend($1, true, '')`, [r]), /reason_required/);
    eq((await as(u.admin, `select representation_suspend($1, true, 'Denuncia en revisión') s`, [r])).rows[0].s, 'suspended');
    eq(await can(u.agent, a, 'pipeline.view'), false);
    eq((await db.query(`select count(*)::int n from representation_assignments where representation_id = $1 and ended_at is null`, [r])).rows[0].n, 1, 'asignaciones intactas');
    await expectError(() => as(u.agent, `update agent_representations set status = 'active' where id = $1`, [r]), /representation_rpc_only/);
    await as(u.admin, `update organizations set verification_status = 'unverified' where id = $1`, [agencyId]);
    try {
      await expectError(() => as(u.admin, `select representation_suspend($1, false, 'Revisado')`, [r]), /agency_not_verified/);
    } finally { await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [agencyId]); }
    eq((await as(u.admin, `select representation_suspend($1, false, 'Revisado') s`, [r])).rows[0].s, 'active');
    eq(await can(u.agent, a, 'pipeline.view'), true);
  });
  await check('P12A.1 §7 si la agencia pierde la verificación, nadie de ella accede', async () => {
    const { a } = await adultRep(u.agent, agencyId, { tag: 'unv' });
    eq(await can(u.agent, a, 'pipeline.view'), true);
    await db.query(`update organizations set org_status = 'suspended' where id = $1`, [agencyId]).catch(() => null);
    const st = (await db.query(`select org_status from organizations where id = $1`, [agencyId])).rows[0].org_status;
    try { if (st !== 'active') eq(await can(u.agent, a, 'pipeline.view'), false); }
    finally { await db.query(`update organizations set org_status = 'active' where id = $1`, [agencyId]); }
  });
  await check('P12A.1 §24-29 alcance: duplicados se fusionan, permiso caducado no vale, región y mundo cubren lo suyo', async () => {
    const { a, r } = await adultRep(u.agent, agencyId, { tag: 'scope', sports: ['basketball', 'basketball'], territories: ['EUROPE'], perms: ['pipeline.view', 'pipeline.view', 'offers.view'] });
    eq((await db.query(`select count(*)::int n from representation_coverage where representation_id = $1 and dimension = 'sport'`, [r])).rows[0].n, 1);
    eq((await db.query(`select count(*)::int n from representation_permissions where representation_id = $1 and permission = 'pipeline.view'`, [r])).rows[0].n, 1);
    eq(await can(u.agent, a, 'pipeline.view', 'basketball', 'ES'), true, 'España ∈ Europa');
    eq(await can(u.agent, a, 'pipeline.view', 'basketball', 'US'), false);
    await db.query(`update representation_permissions set expires_at = now() - interval '1 minute' where representation_id = $1 and permission = 'offers.view'`, [r]);
    eq(await can(u.agent, a, 'offers.view'), false, 'permiso caducado');
    const w = await adultRep(u.agent, agencyId, { tag: 'world' });
    eq(await can(u.agent, w.a, 'pipeline.view', 'basketball', 'JP'), true, 'WORLD cubre Japón');
  });
  await check('P12A.1 §32-34 exclusivas sin conflicto: distinto tipo de oportunidad, deporte o fechas', async () => {
    const a = await mkUser('i-noconf', 'athlete', 22);
    const r1 = await repRequest(u.agent, agencyId, a, { type: 'exclusive', categories: ['club'] });
    eq((await as(a, `select representation_respond($1, true) s`, [r1])).rows[0].s, 'active');
    const r2 = await repRequest(agent2, agency2, a, { type: 'exclusive', categories: ['university'] });
    eq((await as(a, `select representation_respond($1, true) s`, [r2])).rows[0].s, 'active', 'otro tipo de oportunidad');
    const b = await mkUser('i-noconf2', 'athlete', 22);
    const s1 = await repRequest(u.agent, agencyId, b, { type: 'exclusive', sports: ['basketball'] });
    await as(b, `select representation_respond($1, true)`, [s1]);
    const s2 = await repRequest(agent2, agency2, b, { type: 'exclusive', sports: ['volleyball'] });
    eq((await as(b, `select representation_respond($1, true) s`, [s2])).rows[0].s, 'active', 'otro deporte');
    const c = await mkUser('i-noconf3', 'athlete', 22);
    const t1 = await repRequest(u.agent, agencyId, c, { type: 'exclusive', end: new Date(Date.now() + 100 * 864e5).toISOString().slice(0, 10) });
    await as(c, `select representation_respond($1, true)`, [t1]);
    const t2 = await repRequest(agent2, agency2, c, { type: 'exclusive', start: new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10), end: new Date(Date.now() + 400 * 864e5).toISOString().slice(0, 10) });
    eq((await as(c, `select representation_respond($1, true) s`, [t2])).rows[0].s, 'active', 'fechas sin solape');
  });
  await check('P12A.1 §36 y §75 concurrencia: dos exclusivas aceptadas a la vez → una activa y otra en revisión', async () => {
    const a = await mkUser('i-race', 'athlete', 22);
    const r1 = await repRequest(u.agent, agencyId, a, { type: 'exclusive' });
    const r2 = await repRequest(agent2, agency2, a, { type: 'exclusive' });
    const mk = async () => { const c = new pg.Client({ connectionString: url.toString() }); await c.connect(); await c.query('begin'); await c.query('set local role authenticated');
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: a, role: 'authenticated' })]); return c; };
    const c1 = await mk(); const c2 = await mk();
    try {
      const p1 = c1.query(`select representation_respond($1, true) s`, [r1]).then(async (x) => { await c1.query('commit'); return x.rows[0].s; });
      const p2 = c2.query(`select representation_respond($1, true) s`, [r2]).then(async (x) => { await c2.query('commit'); return x.rows[0].s; });
      const out = (await Promise.all([p1, p2])).sort();
      eq(out.join(','), 'active,pending_review');
    } finally { await c1.end(); await c2.end(); }
    eq((await db.query(`select count(*)::int n from agent_representations where athlete_id = $1 and status = 'active'`, [a])).rows[0].n, 1);
  });
  await check('P12A.1 §37 Gala resuelve el conflicto y activa una sola', async () => {
    const a = await mkUser('i-resolve', 'athlete', 22);
    const r1 = await repRequest(u.agent, agencyId, a, { type: 'exclusive' });
    await as(a, `select representation_respond($1, true)`, [r1]);
    const r2 = await repRequest(agent2, agency2, a, { type: 'exclusive' });
    await as(a, `select representation_respond($1, true)`, [r2]);
    await as(a, `select representation_end($1, 'Me quedo con la segunda')`, [r1]);
    const c = (await db.query(`select id from representation_conflicts where representation_id = $1 and status = 'open'`, [r2])).rows[0].id;
    await as(u.admin, `select representation_conflict_resolve($1, 'La primera fue revocada por el atleta', $2)`, [c, r2]);
    eq((await db.query(`select status from agent_representations where id = $1`, [r2])).rows[0].status, 'active');
    await as(u.admin, `select representation_conflict_resolve($1, 'otra vez', $2)`, [c, r2]);
    eq((await db.query(`select count(*)::int n from audit_logs where entity_id = $1 and action = 'representation_conflict_resolved'`, [c])).rows[0].n, 1, 'idempotente');
  });
  await check('P12A.1 §38-44 asignaciones y roster: un solo primario, varios colaboradores, roster por agencia con «por vencer»', async () => {
    const { a, r } = await adultRep(u.agent, agencyId, { tag: 'roster', end: new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10) });
    const c1 = await mkUser('i-col1', 'agent', 30); const c2 = await mkUser('i-col2', 'agent', 31);
    for (const c of [c1, c2]) await db.query(`insert into organization_members (organization_id, user_id, member_role, agency_role) values ($1, $2, 'recruiter', 'recruiter')`, [agencyId, c]);
    await as(u.agent, `select representation_assign($1, $2, 'collaborator')`, [r, c1]);
    await as(u.agent, `select representation_assign($1, $2, 'viewer')`, [r, c2]);
    eq((await db.query(`select count(*)::int n from representation_assignments where representation_id = $1 and ended_at is null`, [r])).rows[0].n, 3);
    eq(await can(c2, a, 'pipeline.view'), true, 'viewer lee'); eq(await can(c2, a, 'pipeline.manage'), false, 'viewer no gestiona');
    await expectError(() => db.query(`insert into representation_assignments (representation_id, agency_id, user_id, role, assigned_by) values ($1, $2, $3, 'primary', $3)`, [r, agencyId, c1]), /duplicate key|unique/);
    eq((await as(u.agent, `select roster_status from agency_roster where representation_id = $1`, [r])).rows[0].roster_status, 'expiring');
    eq((await as(agent2, `select count(*)::int n from agency_roster where agency_id = $1`, [agencyId])).rows[0].n, 0, 'otra agencia no ve el roster');
  });
  await check('P12A.1 §46-50 acuerdo: documento del atleta correcto, versiones, «documentado» no es «verificado»', async () => {
    const { a, r } = await adultRep(u.agent, agencyId, { tag: 'agree' });
    const doc = (await as(a, `insert into athlete_documents (athlete_id, kind, title, due_date) values ($1, 'other', 'Contrato de representación', current_date + 30) returning id`, [a])).rows[0].id;
    const foreign = (await as(u.adult, `insert into athlete_documents (athlete_id, kind, title, due_date) values ($1, 'other', 'Otro contrato', current_date + 30) returning id`, [u.adult])).rows[0].id;
    await expectError(() => as(a, `select representation_add_agreement($1, $2, current_date, current_date + 300)`, [r, foreign]), /agreement_document_mismatch/);
    const v1 = (await as(a, `select representation_add_agreement($1, $2, current_date, current_date + 300) id`, [r, doc])).rows[0].id;
    const v2 = (await as(u.agent, `select representation_add_agreement($1, null, current_date, current_date + 300) id`, [r])).rows[0].id;
    const rows = (await db.query(`select id, version, evidence_status from representation_agreements where representation_id = $1 order by version`, [r])).rows;
    eq(rows.map((x) => `${x.version}:${x.evidence_status}`).join(','), '1:documented,2:declared');
    await as(u.agent, `update representation_agreements set evidence_status = 'verified' where id = $1`, [v1]).catch(() => null);
    eq((await db.query(`select evidence_status from representation_agreements where id = $1`, [v1])).rows[0].evidence_status, 'documented', 'la agencia no lo verifica');
    eq((await as(u.brand, `select count(*)::int n from representation_agreements where id in ($1, $2)`, [v1, v2])).rows[0].n, 0, 'terceros no lo ven');
  });
  await check('P12A.1 §66-67 notificaciones y auditoría del ciclo completo', async () => {
    const { a, r } = await adultRep(u.agent, agencyId, { tag: 'audit' });
    eq((await as(a, `select count(*)::int n from notifications where kind = 'representation.requested'`)).rows[0].n, 1, 'atleta avisado');
    eq((await as(u.agent, `select count(*)::int n from notifications where kind = 'representation.active' and link = '/app/portfolio'`)).rows[0].n >= 1, true, 'agente avisado');
    const acts = (await db.query(`select action from audit_logs where entity_id = $1 and entity = 'agent_representation' order by created_at`, [r])).rows.map((x) => x.action);
    for (const x of ['representation_requested', 'athlete_approved', 'representation_activated']) eq(acts.includes(x), true, x);
  });
  await check('P12A.1 §70-74 sin huérfanos, todo o nada, idempotencia y transiciones inválidas', async () => {
    eq((await db.query(`select (select count(*) from representation_coverage c where not exists (select 1 from agent_representations r where r.id = c.representation_id))
      + (select count(*) from representation_permissions p where not exists (select 1 from agent_representations r where r.id = p.representation_id))
      + (select count(*) from representation_assignments a where not exists (select 1 from agent_representations r where r.id = a.representation_id)) n`)).rows[0].n, '0');
    const a = await mkUser('i-atomic', 'athlete', 22);
    await expectError(() => repRequest(u.agent, agencyId, a, { perms: ['pipeline.view', 'superpoder.total'] }), /invalid_permission/);
    await expectError(() => repRequest(u.agent, agencyId, a, { sports: ['curling'] }), /invalid|sport/);
    eq((await db.query(`select count(*)::int n from agent_representations where athlete_id = $1`, [a])).rows[0].n, 0, 'nada a medias');
    const r = await repRequest(u.agent, agencyId, a);
    eq((await as(a, `select representation_respond($1, true) s`, [r])).rows[0].s, 'active');
    eq((await as(a, `select representation_respond($1, false) s`, [r])).rows[0].s, 'active', 'responder otra vez no la cambia');
    await expectError(() => as(a, `select representation_guardian_decide($1, true)`, [r]), /not_found/);
    eq((await as(a, `select representation_end($1) s`, [r])).rows[0].s, 'revoked');
    eq((await as(a, `select representation_respond($1, true) s`, [r])).rows[0].s, 'revoked', 'una revocada no revive');
    await expectError(() => as(a, `select representation_renew($1, current_date + 200)`, [r]), /invalid_renewal/);
  });
  await check('P12A.1 §79 bypass: nadie escribe alcance, permisos, asignaciones, conflictos ni acuerdos por fuera de las funciones', async () => {
    const { a, r } = await adultRep(u.agent, agencyId, { tag: 'bypass' });
    await expectError(() => as(u.agent, `insert into representation_coverage (representation_id, dimension, value) values ($1, 'territory', 'WORLD')`, [r]), /row-level|permission denied|rpc_only/);
    await expectError(() => as(u.agent, `insert into representation_permissions (representation_id, permission) values ($1, 'offers.negotiate')`, [r]), /row-level|permission denied/);
    await expectError(() => as(u.agent, `insert into representation_assignments (representation_id, agency_id, user_id, role, assigned_by) values ($1, $2, $3, 'collaborator', $3)`, [r, agencyId, agent2]), /row-level|permission denied/);
    await expectError(() => as(a, `update representation_permissions set status = 'active' where representation_id = $1`, [r]), /row-level|permission denied/).catch(async () => {
      eq((await db.query(`select count(*)::int n from representation_permissions where representation_id = $1 and status = 'active'`, [r])).rows[0].n, 7);
    });
    await expectError(() => as(u.agent, `update agent_representations set end_date = end_date + 365 where id = $1`, [r]), /representation_rpc_only/);
    await expectError(() => as(u.agent, `select representation_activate($1)`, [r]), /permission denied/);
    await expectError(() => as(u.agent, `select representation_expire_due()`), /permission denied/);
    await expectError(() => as(null, `select agent_can($1, 'pipeline.view')`, [a]), /permission denied/);
  });

  // ---------------------------------------------------------------- Prompt 12B · RLS del agente
  results.push('\nPrompt 12B: matriz de acceso del agente (cada recurso, cada actor)');
  const X = await mkUser('b-athlete', 'athlete', 21);
  await as(X, `update athlete_profiles set profile_visibility = 'private', stats_visibility = 'private' where user_id = $1`, [X]);
  const A2 = await mkUser('b-secondary', 'agent', 32); const A3 = await mkUser('b-unassigned', 'agent', 33);
  await db.query(`insert into organization_members (organization_id, user_id, member_role, agency_role) values ($1, $2, 'recruiter', 'recruiter'), ($1, $3, 'recruiter', 'recruiter')`, [agencyId, A2, A3]);
  await as(X, `select representation_invite($1, $2)`, [agencyId, X]); // perfil privado: solo así puede proponer
  const repX = await repRequest(u.agent, agencyId, X, { territories: ['US'], categories: ['university'], perms: ['passport.view', 'pipeline.view', 'pipeline.manage', 'offers.view', 'opportunities.manage', 'financial_context.view'] });
  await as(X, `select representation_respond($1, true)`, [repX]);
  await as(u.agent, `select representation_assign($1, $2, 'secondary')`, [repX, A2]);
  const offerX = (await as(X, `insert into athlete_offers (athlete_id, university_name, source) values ($1, 'State University', 'athlete') returning id`, [X])).rows[0].id;
  const budgetX = (await as(X, `insert into family_cost_scenarios (athlete_id, created_by, label) values ($1, $1, 'Presupuesto 2027') returning id`, [X])).rows[0].id;
  const docX = (await as(X, `insert into athlete_documents (athlete_id, kind, title, due_date) values ($1, 'transcript', 'Notas', current_date + 60) returning id`, [X])).rows[0].id;
  const seeProfile = async (who) => (await as(who, `select count(*)::int n from athlete_profiles where user_id = $1`, [X])).rows[0].n;
  const seeOffer = async (who) => (await as(who, `select count(*)::int n from athlete_offers where id = $1`, [offerX])).rows[0].n;
  let caseX;
  await check('P12B-1/8 primario y secundario dentro del alcance; miembro sin asignar y otra agencia: nada', async () => {
    eq(await seeProfile(u.agent), 1, 'primario ve el Passport privado'); eq(await seeProfile(A2), 1, 'secundario');
    eq(await seeProfile(A3), 0, 'miembro sin asignar'); eq(await seeProfile(agent2), 0, 'otra agencia');
    eq(await seeOffer(u.agent), 1); eq(await seeOffer(A3), 0); eq(await seeOffer(agent2), 0);
    caseX = (await as(A2, `insert into recruiting_cases (agency_id, athlete_id, institution_name, sport_id, cycle) values ($1, $2, 'State University', 'basketball', '2027-28') returning id`, [agencyId, X])).rows[0].id;
    eq((await as(A3, `select count(*)::int n from recruiting_cases where id = $1`, [caseX])).rows[0].n, 0, 'sin asignar no ve el pipeline');
    eq((await as(agent2, `select count(*)::int n from recruiting_cases where id = $1`, [caseX])).rows[0].n, 0);
    await expectError(() => as(A3, `insert into recruiting_cases (agency_id, athlete_id, institution_name, sport_id, cycle) values ($1, $2, 'Otra', 'basketball', '2027-28')`, [agencyId, X]), /row-level/);
  });
  await check('P12B-2 atleta no representado: ni el dueño de la agencia lo ve', async () => {
    const Y = await mkUser('b-unrep', 'athlete', 22);
    await as(Y, `update athlete_profiles set profile_visibility = 'private' where user_id = $1`, [Y]);
    eq((await as(u.agent, `select count(*)::int n from athlete_profiles where user_id = $1`, [Y])).rows[0].n, 0);
    eq((await as(u.agent, `select agent_can($1, 'passport.view') ok`, [Y])).rows[0].ok, false);
  });
  await check('P12B-5/6/7 deporte, territorio y tipo de oportunidad equivocados → denegado', async () => {
    await expectError(() => as(A2, `insert into recruiting_cases (agency_id, athlete_id, institution_name, sport_id, cycle) values ($1, $2, 'State University', 'volleyball', '2027-28')`, [agencyId, X]), /row-level/);
    eq(await can(A2, X, 'pipeline.manage', 'basketball', 'ES'), false, 'territorio');
    eq(await can(A2, X, 'pipeline.manage', 'basketball', 'US', 'club'), false, 'tipo de oportunidad');
    eq(await can(A2, X, 'pipeline.manage', 'basketball', 'US', 'university'), true);
  });
  await check('P12B-9 documentos: sin concesión no; con concesión a la agencia solo quien tiene documents.view', async () => {
    eq((await as(u.agent, `select count(*)::int n from athlete_documents where id = $1`, [docX])).rows[0].n, 0, 'sin concesión');
    await as(X, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at) values ($1, $2, $3, 'application_review', now() + interval '10 days')`, [docX, X, agencyId]);
    eq((await as(u.agent, `select count(*)::int n from athlete_documents where id = $1`, [docX])).rows[0].n, 0, 'concesión sin permiso documents.view');
    await as(X, `select representation_set_permissions($1, array['passport.view','pipeline.view','pipeline.manage','offers.view','opportunities.manage','financial_context.view','documents.view'])`, [repX]);
    eq((await as(u.agent, `select count(*)::int n from athlete_documents where id = $1`, [docX])).rows[0].n, 1, 'concesión + permiso');
    eq((await as(A3, `select count(*)::int n from athlete_documents where id = $1`, [docX])).rows[0].n, 0, 'miembro sin asignar');
    await expectError(() => as(A3, `select document_open($1)`, [docX]), /not_found|not_allowed/);
  });
  await check('P12B-10/11 presupuesto y notas de familia: nunca para la agencia, ni con contexto económico', async () => {
    eq((await as(u.agent, `select count(*)::int n from family_cost_scenarios where id = $1`, [budgetX])).rows[0].n, 0);
    eq((await as(u.agent, `select count(*)::int n from family_notes where athlete_id = $1`, [X])).rows[0].n, 0);
  });
  await check('P12B-12/13 acuerdo solo para las partes; aceptar una oferta es del atleta', async () => {
    const ag = (await as(X, `select representation_add_agreement($1, null, current_date, current_date + 300) id`, [repX])).rows[0].id;
    eq((await as(A2, `select count(*)::int n from representation_agreements where id = $1`, [ag])).rows[0].n, 1, 'asignado');
    eq((await as(A3, `select count(*)::int n from representation_agreements where id = $1`, [ag])).rows[0].n, 0, 'sin asignar');
    eq((await as(u.uni, `select count(*)::int n from representation_agreements where id = $1`, [ag])).rows[0].n, 0, 'universidad');
    eq((await as(u.agent, `update athlete_offers set status = 'accepted' where id = $1`, [offerX])).rowCount, 0, 'el agente no acepta');
    eq((await as(u.agent, `delete from athlete_offers where id = $1`, [offerX])).rowCount, 0);
  });
  await check('P12B-18 enumeración del roster: otra agencia no construye el de la primera', async () => {
    eq((await as(agent2, `select count(*)::int n from agency_roster where agency_id = $1`, [agencyId])).rows[0].n, 0);
    eq((await as(agent2, `select count(*)::int n from agent_representations where agency_id = $1`, [agencyId])).rows[0].n, 0);
    eq((await as(agent2, `select count(*)::int n from representation_assignments where agency_id = $1`, [agencyId])).rows[0].n, 0);
  });
  await check('P12B-20 agencia suspendida: nadie de ella accede', async () => {
    await db.query(`update organizations set org_status = 'suspended' where id = $1`, [agencyId]);
    try { eq(await seeProfile(u.agent), 0); eq(await seeOffer(A2), 0); }
    finally { await db.query(`update organizations set org_status = 'active' where id = $1`, [agencyId]); }
    eq(await seeProfile(u.agent), 1);
  });
  await check('P12B-3 caducada: acceso nuevo fuera; el historial del caso queda para la dirección de la agencia', async () => {
    await db.query(`update agent_representations set start_date = current_date - 300, end_date = current_date - 1 where id = $1`, [repX]);
    try {
      eq(await seeOffer(A2), 0); eq(await seeProfile(A2), 0);
      eq((await as(A2, `select count(*)::int n from recruiting_cases where id = $1`, [caseX])).rows[0].n, 0, 'el agente pierde el pipeline');
      eq((await as(u.agent, `select count(*)::int n from recruiting_cases where id = $1`, [caseX])).rows[0].n, 1, 'la dirección conserva el historial');
      eq((await as(u.agent, `update recruiting_cases set stage = 'closed' where id = $1`, [caseX])).rowCount, 0, 'pero no lo mueve');
    } finally { await db.query(`update agent_representations set start_date = current_date, end_date = current_date + 300 where id = $1`, [repX]); }
  });
  await check('P12B-15 revocación en vivo: la siguiente consulta ya no ve nada; datos del atleta intactos', async () => {
    eq(await seeOffer(A2), 1);
    await as(X, `select representation_end($1, 'Fin')`, [repX]);
    eq(await seeOffer(A2), 0); eq(await seeProfile(u.agent), 0);
    eq((await as(A2, `select count(*)::int n from athlete_documents where id = $1`, [docX])).rows[0].n, 0);
    eq((await db.query(`select (select count(*) from athlete_offers where id = $1) + (select count(*) from athlete_documents where id = $2) + (select count(*) from recruiting_cases where id = $3) n`, [offerX, docX, caseX])).rows[0].n, '3', 'nada se borra');
  });

  // ---------------------------------------------------------------- Prompt 12C · Pentest del workspace
  results.push('\nPrompt 12C: pentest del workspace del agente');
  await check('P12C §37 escalada del dueño: sin asignación no ve ofertas ni Passport privado; asignarse es auditable', async () => {
    const Z = await mkUser('c-athlete', 'athlete', 23);
    await as(Z, `update athlete_profiles set profile_visibility = 'private' where user_id = $1`, [Z]);
    const M = await mkUser('c-manager', 'agent', 34);
    await db.query(`insert into organization_members (organization_id, user_id, member_role, agency_role) values ($1, $2, 'recruiter', 'athlete_manager')`, [agencyId, M]);
    await as(Z, `select representation_invite($1, $2)`, [agencyId, Z]);
    const rz = await repRequest(u.agent, agencyId, Z, { perms: ['passport.view', 'offers.view'] });
    await as(Z, `select representation_respond($1, true)`, [rz]);
    await as(u.agent, `select representation_assign($1, $2, 'primary')`, [rz, M]); // el dueño deja de estar asignado
    const off = (await as(Z, `insert into athlete_offers (athlete_id, university_name, source) values ($1, 'Coastal College', 'athlete') returning id`, [Z])).rows[0].id;
    eq((await as(M, `select count(*)::int n from athlete_offers where id = $1`, [off])).rows[0].n, 1, 'el asignado ve');
    eq((await as(u.agent, `select count(*)::int n from athlete_offers where id = $1`, [off])).rows[0].n, 0, 'el dueño sin asignar no');
    eq((await as(u.agent, `select count(*)::int n from athlete_profiles where user_id = $1`, [Z])).rows[0].n, 0);
    await as(u.agent, `select representation_assign($1, $2, 'collaborator')`, [rz, u.agent]);
    eq((await as(u.agent, `select count(*)::int n from athlete_offers where id = $1`, [off])).rows[0].n, 1, 'tras asignarse');
    eq((await db.query(`select count(*)::int n from audit_logs where entity_id = $1 and action = 'agent_assigned' and actor_id = $2`, [rz, u.agent])).rows[0].n, 1, 'queda auditado');
  });
  await check('P12C §22/§26 un agente no se asigna a representaciones de otra agencia ni amplía su alcance', async () => {
    const W = await mkUser('c-w', 'athlete', 22);
    const rw = await repRequest(agent2, agency2, W);
    await as(W, `select representation_respond($1, true)`, [rw]);
    await expectError(() => as(u.agent, `select representation_assign($1, $2, 'collaborator')`, [rw, u.agent]), /not_allowed/);
    await expectError(() => as(agent2, `select representation_set_permissions($1, array['offers.negotiate'])`, [rw]), /not_found/);
    await expectError(() => as(agent2, `update representation_assignments set role = 'primary' where representation_id = $1`, [rw]), /row-level|permission denied/).catch(async () => {
      eq((await db.query(`select count(*)::int n from representation_assignments where representation_id = $1 and role = 'primary'`, [rw])).rows[0].n, 1);
    });
    await expectError(() => as(agent2, `select representation_conflict_resolve(gen_random_uuid(), 'x', $1)`, [rw]), /admin_only/);
  });

  // ---------------------------------------------------------------- Prompt 13 · Marcas
  results.push('\nPrompt 13: ofertas de marca, entregables, derechos de uso y pago');
  const B = await mkUser('m-athlete', 'athlete', 22);
  const brand3 = (await as(u.brand, `insert into organizations (name, type, created_by) values ('Brand Three', 'brand', $1) returning id`, [u.brand])).rows[0].id;
  await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [brand3]);
  const camp3 = (await as(u.brand, `insert into brand_campaigns (brand_org_id, created_by, title, description, kind, deliverables, compensation_kind, product_description, product_value_usd, usage_months, usage_channels)
    values ($1, $2, 'Zapatillas 2027', 'Buscamos atletas universitarios para probar y enseñar nuestra nueva zapatilla.', 'product_testing', '1 reel y 2 stories', 'product', 'Dos pares de zapatillas', 350, 6, array['instagram']) returning id`, [brand3, u.brand])).rows[0].id;
  await as(u.admin, `update brand_campaigns set status = 'published' where id = $1`, [camp3]);
  const app3 = (await as(B, `insert into campaign_applications (campaign_id, athlete_id, rules_acknowledged) values ($1, $2, true) returning id`, [camp3, B])).rows[0].id;
  const D1 = JSON.stringify([{ kind: 'reel', platform: 'instagram', quantity: 1, description: 'Reel probando la zapatilla en pista', due_date: null }]);
  const PRODUCT = JSON.stringify([{ kind: 'product', amount: 350, currency: 'EUR', description: 'Dos pares de zapatillas' }]);
  const send = (who, app, comps, delivs = D1, o = {}) => as(who, `select campaign_offer_send($1, $2::jsonb, $3::jsonb, $4, $5::text[], $6, $7, $8, $9, $10, $11) id`,
    [app, comps, delivs, o.months ?? 6, o.channels ?? ['instagram'], o.paid ?? false, o.exclCat ?? null, o.exclDays ?? 0, o.expires ?? 14, o.terms ?? null, o.unknown ?? false]);
  let off1; let off2;
  await check('P13 §20-23 solo a un atleta seleccionado, con compensación y entregables explícitos', async () => {
    await expectError(() => send(u.brand, app3, PRODUCT), /athlete_not_selected/);
    await as(u.brand, `update campaign_applications set status = 'selected' where id = $1`, [app3]);
    await expectError(() => send(u.brand, app3, '[]'), /compensation_required/);
    await expectError(() => send(u.brand, app3, PRODUCT, '[]'), /deliverables_required/);
    await expectError(() => send(u.brand, app3, JSON.stringify([{ kind: 'performance_bonus', amount: 100, guaranteed: true, description: 'Bonus por 10k vistas' }])), /component_bonus_conditional/);
    await expectError(() => send(u.brand, app3, PRODUCT, D1, { exclDays: 90 }), /campaign_offer_exclusivity/);
    await expectError(() => send(agent2, app3, PRODUCT), /not_found/);
    off1 = (await send(u.brand, app3, PRODUCT)).rows[0].id;
  });
  await check('P13 §30 «no especificado» antes que inventar un valor', async () => {
    const id = (await send(u.brand, app3, '[]', D1, { unknown: true })).rows[0].id;
    eq((await db.query(`select status from campaign_offers where id = $1`, [off1])).rows[0].status, 'superseded', 'la v1 queda sustituida');
    eq((await db.query(`select count(*)::int n from campaign_offers where application_id = $1 and status = 'sent'`, [app3])).rows[0].n, 1, 'una sola abierta');
    off2 = (await send(u.brand, app3, PRODUCT, D1, { exclCat: 'Calzado deportivo', exclDays: 90 })).rows[0].id;
    eq((await db.query(`select version from campaign_offers where id = $1`, [off2])).rows[0].version, 3);
    eq((await db.query(`select status from campaign_offers where id = $1`, [id])).rows[0].status, 'superseded');
  });
  await check('P13 §51 frontera: atleta y marca sí; otra organización, coach o anónimo no; el agente solo con alcance «marcas»', async () => {
    eq((await as(B, `select count(*)::int n from campaign_offers where id = $1`, [off2])).rows[0].n, 1);
    eq((await as(u.brand, `select count(*)::int n from campaign_offer_components where offer_id = $1`, [off2])).rows[0].n, 1);
    eq((await as(u.coach, `select count(*)::int n from campaign_offers where id = $1`, [off2])).rows[0].n, 0);
    eq((await as(agent2, `select count(*)::int n from campaign_deliverables where offer_id = $1`, [off2])).rows[0].n, 0);
    await expectError(() => as(null, `select count(*) from campaign_offers`), /permission denied/);
    const ru = await repRequest(u.agent, agencyId, B, { categories: ['university'], perms: ['offers.view'] });
    await as(B, `select representation_respond($1, true)`, [ru]);
    eq((await as(u.agent, `select count(*)::int n from campaign_offers where id = $1`, [off2])).rows[0].n, 0, 'alcance solo universidades');
    await as(B, `select representation_end($1)`, [ru]);
    const rb = await repRequest(u.agent, agencyId, B, { categories: ['brand'], perms: ['offers.view'] });
    await as(B, `select representation_respond($1, true)`, [rb]);
    eq((await as(u.agent, `select count(*)::int n from campaign_offers where id = $1`, [off2])).rows[0].n, 1, 'alcance marcas');
  });
  await check('P13 §37/§41 nadie edita una oferta enviada; solo el atleta la acepta', async () => {
    await expectError(() => as(u.brand, `update campaign_offer_components set amount = 999 where offer_id = $1`, [off2]), /brand_rpc_only|row-level|permission denied/).catch(async () => {
      eq((await db.query(`select amount::int a from campaign_offer_components where offer_id = $1`, [off2])).rows[0].a, 350);
    });
    await expectError(() => as(u.brand, `insert into campaign_offers (campaign_id, application_id, brand_org_id, athlete_id, expires_at) values ($1, $2, $3, $4, now() + interval '1 day')`, [camp3, app3, brand3, B]), /brand_rpc_only|row-level|permission denied/);
    await expectError(() => as(u.agent, `select campaign_offer_respond($1, true)`, [off2]), /not_found/);
    await expectError(() => as(u.brand, `select campaign_offer_respond($1, true)`, [off2]), /not_found/);
  });
  await check('P13 §33 entregar antes de aceptar no; después, versiones sin sobrescribir', async () => {
    const dl = (await db.query(`select id from campaign_deliverables where offer_id = $1`, [off2])).rows[0].id;
    await expectError(() => as(B, `select campaign_deliverable_submit($1, 'https://instagram.com/p/1')`, [dl]), /offer_not_accepted/);
    eq((await as(B, `select campaign_offer_respond($1, true) s`, [off2])).rows[0].s, 'accepted');
    eq((await as(B, `select campaign_offer_respond($1, false) s`, [off2])).rows[0].s, 'accepted', 'idempotente');
    eq((await db.query(`select payment_status from campaign_offers where id = $1`, [off2])).rows[0].payment_status, 'not_applicable', 'solo producto: no hay pago en dinero');
    await expectError(() => as(B, `select campaign_deliverable_submit($1, 'http://inseguro.com')`, [dl]), /invalid_url/);
    eq((await as(B, `select campaign_deliverable_submit($1, 'https://instagram.com/p/1') v`, [dl])).rows[0].v, 1);
    await expectError(() => as(u.brand, `select campaign_deliverable_review($1, false, 'no')`, [dl]), /feedback_required/);
    eq((await as(u.brand, `select campaign_deliverable_review($1, false, 'Falta mostrar el logo al final del reel') s`, [dl])).rows[0].s, 'changes_requested');
    eq((await as(B, `select campaign_deliverable_submit($1, 'https://instagram.com/p/2') v`, [dl])).rows[0].v, 2);
    eq((await db.query(`select count(*)::int n from campaign_deliverable_submissions where deliverable_id = $1`, [dl])).rows[0].n, 2, 'la v1 se conserva');
    await expectError(() => as(agent2, `select campaign_deliverable_review($1, true)`, [dl]), /not_found/);
    eq((await as(u.brand, `select campaign_deliverable_review($1, true, null) s`, [dl])).rows[0].s, 'approved');
    await expectError(() => as(B, `select campaign_deliverable_submit($1, 'https://instagram.com/p/3')`, [dl]), /deliverable_closed/);
  });
  await check('P13 §43-44/§64 pago: la marca declara, solo el atleta confirma o disputa', async () => {
    const C = await mkUser('m-cash', 'athlete', 24);
    const ap = (await as(C, `insert into campaign_applications (campaign_id, athlete_id, rules_acknowledged) values ($1, $2, true) returning id`, [camp3, C])).rows[0].id;
    await as(u.brand, `update campaign_applications set status = 'selected' where id = $1`, [ap]);
    const o = (await send(u.brand, ap, JSON.stringify([{ kind: 'cash', amount: 500, currency: 'USD', description: 'Pago fijo' }]))).rows[0].id;
    await expectError(() => as(u.brand, `select campaign_payment_update($1, 'paid_declared')`, [o]), /payment_not_applicable/);
    await as(C, `select campaign_offer_respond($1, true)`, [o]);
    eq((await db.query(`select payment_status from campaign_offers where id = $1`, [o])).rows[0].payment_status, 'pending');
    await expectError(() => as(u.brand, `select campaign_payment_update($1, 'confirmed')`, [o]), /payment_transition_not_allowed/);
    await as(u.brand, `select campaign_payment_update($1, 'paid_declared')`, [o]);
    await expectError(() => as(B, `select campaign_payment_update($1, 'confirmed')`, [o]), /not_found/);
    eq((await as(C, `select campaign_payment_update($1, 'confirmed') s`, [o])).rows[0].s, 'confirmed');
  });
  await check('P13 §60 caducidad: una oferta vencida no se puede aceptar; el job es idempotente', async () => {
    const E = await mkUser('m-exp', 'athlete', 23);
    const ap = (await as(E, `insert into campaign_applications (campaign_id, athlete_id, rules_acknowledged) values ($1, $2, true) returning id`, [camp3, E])).rows[0].id;
    await as(u.brand, `update campaign_applications set status = 'selected' where id = $1`, [ap]);
    const o = (await send(u.brand, ap, PRODUCT)).rows[0].id;
    await db.query(`update campaign_offers set expires_at = now() - interval '1 minute' where id = $1`, [o]);
    eq((await as(E, `select campaign_offer_respond($1, true) s`, [o])).rows[0].s, 'expired');
    eq((await db.query(`select campaign_offers_expire_due() n`)).rows[0].n, 0);
  });
  await check('P13 §25 notas internas de la marca: el atleta y otras organizaciones no las ven', async () => {
    await as(u.brand, `insert into brand_application_notes (application_id, brand_org_id, author_id, body) values ($1, $2, $3, 'Buen encaje con la línea running')`, [app3, brand3, u.brand]);
    eq((await as(B, `select count(*)::int n from brand_application_notes where application_id = $1`, [app3])).rows[0].n, 0);
    eq((await as(u.coach, `select count(*)::int n from brand_application_notes`)).rows[0].n, 0);
    await expectError(() => as(agent2, `insert into brand_application_notes (application_id, brand_org_id, author_id, body) values ($1, $2, $3, 'x')`, [app3, brand3, agent2]), /row-level/);
  });

  // ---------------------------------------------------------------- Prompt 14 · Trust & Safety
  results.push('\nPrompt 14: casos, sanciones proporcionales, apelaciones, roles internos, break glass y límites');
  const mkAdmin = async (name, role) => {
    const id = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, `${name}-${id.slice(0, 6)}@gala.dev`, { display_name: name }]);
    await db.query(`insert into user_roles (user_id, role) values ($1, 'admin')`, [id]);
    await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [id, yearsAgo(35)]);
    if (role) await db.query(`insert into admin_roles (user_id, role) values ($1, $2)`, [id, role]);
    return id;
  };
  const support = await mkAdmin('support', 'support'); const ts = await mkAdmin('ts', 'trust_safety'); const ts2 = await mkAdmin('ts2', 'trust_safety'); const sa = await mkAdmin('sa', 'super_admin');
  const T = await mkUser('t-athlete', 'athlete', 24);
  let tsCase; let actT;
  await check('P14 §48 mínimo privilegio: soporte no abre casos ni ve la cola; Trust & Safety sí', async () => {
    await expectError(() => as(support, `select safety_case_open('Spam', 'messaging', 'low')`), /admin_only/);
    const rep = (await as(u.brand, `insert into content_reports (entity_type, entity_id, reason, details) values ('athlete_profile', $1, 'fake_or_misleading', 'Perfil sospechoso') returning id`, [T])).rows[0].id;
    tsCase = (await as(ts, `select safety_case_open('Perfil sospechoso', 'impersonation', 'high', $1, null, array[$2]::uuid[]) id`, [T, rep])).rows[0].id;
    eq((await as(support, `select count(*)::int n from safety_cases where id = $1`, [tsCase])).rows[0].n, 0, 'soporte no ve casos');
    eq((await as(ts, `select count(*)::int n from safety_case_events where case_id = $1`, [tsCase])).rows[0].n, 2);
    eq((await db.query(`select status from content_reports where id = $1`, [rep])).rows[0].status, 'reviewing');
    eq((await as(T, `select count(*)::int n from safety_cases`)).rows[0].n, 0, 'el afectado no ve el caso interno');
  });
  await check('P14 §31-32 sanción proporcional: restringir solo «candidaturas» 7 días; el resto sigue funcionando', async () => {
    await expectError(() => as(ts, `select moderation_act('user_restricted', 'Candidaturas masivas sin leer las condiciones', $1, null, '{}', 7)`, [T]), /moderation_restriction_scoped/);
    await expectError(() => as(ts, `select moderation_act('warning', 'Corto', $1)`, [T]), /check constraint|reason/);
    actT = (await as(ts, `select moderation_act('user_restricted', 'Candidaturas masivas sin leer las condiciones', $1, null, array['applications'], 7, $2) id`, [T, tsCase])).rows[0].id;
    await expectError(() => as(T, `insert into campaign_applications (campaign_id, athlete_id, rules_acknowledged) values ($1, $2, true)`, [camp3, T]), /account_restricted/);
    eq((await as(T, `update athlete_profiles set headline = 'Sigo pudiendo editar mi perfil' where user_id = $1`, [T])).rowCount, 1, 'lo demás funciona');
    eq((await as(T, `select count(*)::int n from moderation_actions where id = $1`, [actT])).rows[0].n, 1, 'el afectado ve su sanción');
    eq((await as(u.coach, `select count(*)::int n from moderation_actions where id = $1`, [actT])).rows[0].n, 0);
    eq((await as(T, `select count(*)::int n from notifications where kind = 'moderation.action'`)).rows[0].n, 1, 'avisado');
    await expectError(() => as(ts, `select moderation_act('warning', 'Me sanciono a mí mismo', $1)`, [ts]), /cannot_moderate_self/);
  });
  await check('P14 §92 apelación: solo el afectado, una abierta; quien sancionó no la resuelve si hay otro revisor', async () => {
    await expectError(() => as(u.coach, `select moderation_appeal($1, 'No estoy de acuerdo con esta sanción porque…')`, [actT]), /not_found/);
    const ap = (await as(T, `select moderation_appeal($1, 'Envié varias candidaturas porque todas encajaban con mi deporte.') id`, [actT])).rows[0].id;
    eq((await as(T, `select moderation_appeal($1, 'Otra vez la misma apelación con el mismo motivo.') id`, [actT])).rows[0].id, ap, 'idempotente');
    await expectError(() => as(ts, `select moderation_appeal_decide($1, true, 'Revisado')`, [ap]), /second_reviewer_required/);
    await as(ts2, `select moderation_appeal_decide($1, true, 'Las candidaturas eran pertinentes')`, [ap]);
    eq((await db.query(`select reverted_at is not null r from moderation_actions where id = $1`, [actT])).rows[0].r, true, 'sanción retirada');
    await as(T, `insert into campaign_applications (campaign_id, athlete_id, rules_acknowledged) values ($1, $2, true)`, [camp3, T]);
  });
  await check('P14 §31 organización restringida para representar; suspendida → sin acceso de sus agentes; revertir lo devuelve', async () => {
    const r1 = (await as(ts, `select moderation_act('organization_restricted', 'Propuestas de representación engañosas', null, $1, array['representation'], 30) id`, [agency2])).rows[0].id;
    const V = await mkUser('t-v', 'athlete', 22);
    await expectError(() => repRequest(agent2, agency2, V), /account_restricted/);
    await as(ts, `select moderation_revert($1, 'Revisado con la agencia')`, [r1]);
    const rv = await repRequest(agent2, agency2, V);
    await as(V, `select representation_respond($1, true)`, [rv]);
    eq(await can(agent2, V, 'pipeline.view'), true);
    const s1 = (await as(ts, `select moderation_act('suspended', 'Suplantación de una agencia real', null, $1) id`, [agency2])).rows[0].id;
    eq((await db.query(`select org_status from organizations where id = $1`, [agency2])).rows[0].org_status, 'suspended');
    eq(await can(agent2, V, 'pipeline.view'), false, 'suspendida: sin acceso');
    await as(ts, `select moderation_revert($1, 'Identidad confirmada')`, [s1]);
    eq(await can(agent2, V, 'pipeline.view'), true);
  });
  await check('P14 §49 break glass: motivo, máximo 4 horas, auditado y revisado por otra persona', async () => {
    const doc = (await as(T, `insert into athlete_documents (athlete_id, kind, title, due_date) values ($1, 'other', 'Documento privado', current_date + 10) returning id`, [T])).rows[0].id;
    eq((await as(ts, `select count(*)::int n from athlete_documents where id = $1`, [doc])).rows[0].n, 0, 'sin break glass no');
    await expectError(() => as(support, `select break_glass_open($1, 'Necesito revisar la documentación por una denuncia grave', 1)`, [T]), /admin_only/);
    await expectError(() => as(ts, `select break_glass_open($1, 'Revisión urgente de una denuncia grave de suplantación', 5)`, [T]), /invalid_duration/);
    const g = (await as(ts, `select break_glass_open($1, 'Revisión urgente de una denuncia grave de suplantación', 1, $2) id`, [T, tsCase])).rows[0].id;
    eq((await as(ts, `select count(*)::int n from athlete_documents where id = $1`, [doc])).rows[0].n, 1, 'con break glass sí');
    eq((await as(ts2, `select count(*)::int n from athlete_documents where id = $1`, [doc])).rows[0].n, 0, 'solo quien lo abrió');
    eq((await db.query(`select count(*)::int n from audit_logs where action = 'break_glass_opened' and entity_id = $1`, [g])).rows[0].n, 1);
    await expectError(() => as(ts, `select break_glass_review($1)`, [g]), /admin_only/);
    await as(sa, `select break_glass_review($1)`, [g]);
    await db.query(`update break_glass_grants set expires_at = now() - interval '1 second' where id = $1`, [g]).catch(() => null);
  });
  await check('P14 §56-57 límites anti-spam en la base de datos (denuncias)', async () => {
    const spam = await mkUser('t-spam', 'athlete', 25);
    for (let i = 0; i < 20; i++) await as(spam, `insert into content_reports (entity_type, entity_id, reason) values ('athlete_profile', $1, 'spam')`, [randomUUID()]);
    await expectError(() => as(spam, `insert into content_reports (entity_type, entity_id, reason) values ('athlete_profile', $1, 'spam')`, [randomUUID()]), /rate_limited/);
    await expectError(() => as(spam, `select count(*) from rate_limit_events`), /permission denied|row-level/).catch(async () => {
      eq((await as(spam, `select count(*)::int n from rate_limit_events`)).rows[0].n, 0);
    });
  });

  // ---------------------------------------------------------------- Prompt 15 · Facturación
  results.push('\nPrompt 15: catálogo, derechos, cuotas atómicas, asientos, webhook idempotente y libro contable');
  const svc = async (sql, params = []) => {
    await db.query('begin'); try { await db.query('set local role service_role'); const r = await db.query(sql, params); await db.query('commit'); return r; } catch (e) { await db.query('rollback'); throw e; }
  };
  const ev = (id, type, created, object) => JSON.stringify({ id, type, created, data: { object } });
  const T0 = Math.floor(Date.now() / 1000);
  let acct; let subId;
  await check('P15 §7/§17 el catálogo es público y los límites salen de él (no del código)', async () => {
    eq((await as(null, `select count(*)::int n from plan_catalog where code = 'agent_team'`)).rows[0].n, 1);
    eq((await as(u.agent, `select feature_limit('represented_athletes', $1) n`, [agencyId])).rows[0].n, 100, 'lanzamiento: plan de agencia gratis hasta la fecha anunciada');
    const fr = await mkUser('s-free', 'athlete', 19);
    eq((await as(fr, `select feature_limit('ai_questions_day') n`)).rows[0].n, 30, 'gratis');
    await expectError(() => as(u.adult, `select effective_features($1)`, [u.agent]), /permission denied/);
  });
  await check('P15 §30-32/§66-67 webhook: solo el servidor; idempotente; un evento atrasado no pisa uno más reciente', async () => {
    acct = (await as(u.agent, `select billing_account_ensure($1) id`, [agencyId])).rows[0].id;
    await expectError(() => as(A3, `select billing_account_ensure($1)`, [agencyId]), /billing_owner_required/);
    await expectError(() => as(u.agent, `select billing_set_customer($1, 'cus_hack')`, [acct]), /permission denied/);
    await svc(`select billing_set_customer($1, 'cus_test_1')`, [acct]);
    const sub = { id: 'sub_1', customer: 'cus_test_1', status: 'active', metadata: { plan_code: 'agent_team' }, items: { data: [{ quantity: 3, price: { id: 'price_x' } }] }, current_period_start: T0, current_period_end: T0 + 2592000, cancel_at_period_end: false };
    await expectError(() => as(u.agent, `select billing_apply_event($1::jsonb)`, [ev('evt_1', 'customer.subscription.created', T0, sub)]), /permission denied/);
    eq((await svc(`select billing_apply_event($1::jsonb) r`, [ev('evt_1', 'customer.subscription.created', T0, sub)])).rows[0].r, 'subscription_active');
    eq((await svc(`select billing_apply_event($1::jsonb) r`, [ev('evt_1', 'customer.subscription.created', T0, sub)])).rows[0].r, 'duplicate');
    eq((await svc(`select billing_apply_event($1::jsonb) r`, [ev('evt_2', 'customer.subscription.updated', T0 + 100, { ...sub, status: 'past_due' })])).rows[0].r, 'subscription_past_due');
    eq((await svc(`select billing_apply_event($1::jsonb) r`, [ev('evt_3', 'customer.subscription.updated', T0 + 50, { ...sub, status: 'active' })])).rows[0].r, 'stale_event');
    const row = (await db.query(`select id, status, seats from subscriptions where stripe_subscription_id = 'sub_1'`)).rows[0];
    eq(row.status, 'past_due', 'el atrasado no lo pisa'); eq(row.seats, 3); subId = row.id;
    eq((await svc(`select billing_apply_event($1::jsonb) r`, [ev('evt_4', 'customer.subscription.updated', T0 + 200, { ...sub, customer: 'cus_desconocido' })])).rows[0].r, 'unknown_customer_or_plan');
    await expectError(() => as(u.agent, `insert into subscriptions (billing_account_id, plan_code, status) values ($1, 'agent_scale', 'active')`, [acct]), /permission denied|row-level/);
  });
  await check('P15 §43-44 la facturación de la organización la ve quien la dirige; un miembro cualquiera u otra agencia no', async () => {
    eq((await as(u.agent, `select count(*)::int n from subscriptions where id = $1`, [subId])).rows[0].n, 1);
    eq((await as(A3, `select count(*)::int n from subscriptions where id = $1`, [subId])).rows[0].n, 0);
    eq((await as(agent2, `select count(*)::int n from billing_accounts where id = $1`, [acct])).rows[0].n, 0);
  });
  await check('P15 §40-42 asientos: nunca más de lo contratado; solo miembros; salir de la organización libera el asiento', async () => {
    const extra = await mkUser('s-extra', 'agent', 30);
    await db.query(`insert into organization_members (organization_id, user_id, member_role, agency_role) values ($1, $2, 'recruiter', 'recruiter')`, [agencyId, extra]);
    await expectError(() => as(u.agent, `select seat_assign($1, $2, true)`, [subId, agent2]), /not_org_member/);
    for (const x of [u.agent, A2, extra]) await as(u.agent, `select seat_assign($1, $2, true)`, [subId, x]);
    await expectError(() => as(u.agent, `select seat_assign($1, $2, true)`, [subId, A3]), /no_seats_left/);
    await expectError(() => as(A3, `select seat_assign($1, $2, true)`, [subId, A3]), /not_allowed/);
    await db.query(`delete from organization_members where organization_id = $1 and user_id = $2`, [agencyId, extra]);
    await as(u.agent, `select seat_assign($1, $2, true)`, [subId, A3]);
    eq((await db.query(`select count(*)::int n from seat_assignments where subscription_id = $1`, [subId])).rows[0].n, 3);
  });
  await check('P15 §19/§23 cuotas atómicas: el límite se respeta incluso con peticiones simultáneas; sin plan, no incluido', async () => {
    const q = await mkUser('s-quota', 'athlete', 20);
    for (let i = 0; i < 29; i++) await as(q, `select consume_usage('ai_questions_day')`);
    const mk = async () => { const c = new pg.Client({ connectionString: url.toString() }); await c.connect(); await c.query('begin'); await c.query('set local role authenticated');
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: q, role: 'authenticated' })]); return c; };
    const c1 = await mk(); const c2 = await mk();
    try {
      const run = (c) => c.query(`select consume_usage('ai_questions_day') n`).then(async () => { await c.query('commit'); return 'ok'; }, async (e) => { await c.query('rollback'); return /quota_exceeded/.test(e.message) ? 'quota' : e.message; });
      eq((await Promise.all([run(c1), run(c2)])).sort().join(','), 'ok,quota');
    } finally { await c1.end(); await c2.end(); }
    await expectError(() => as(q, `select consume_usage('offer_compare')`), /feature_not_included/);
    await db.query(`insert into entitlements (user_id, plan_code, source, reference) values ($1, 'family_elite', 'stripe', $2)`, [q, `cs_test_${q}`]);
    eq((await as(q, `select feature_limit('offer_compare') n`)).rows[0].n, 5, 'el pago único concede su cuota');
    await expectError(() => as(q, `select consume_usage('ai_questions_day', 1, $1)`, [agencyId]), /not_allowed/);
  });
  await check('P15 §63 libro contable: cobro, reembolso y disputa; nunca se edita ni se borra', async () => {
    eq((await svc(`select billing_apply_event($1::jsonb) r`, [ev('evt_5', 'invoice.paid', T0 + 300, { id: 'in_1', customer: 'cus_test_1', amount_paid: 9900, currency: 'eur' })])).rows[0].r, 'ledger_charge');
    eq((await svc(`select billing_apply_event($1::jsonb) r`, [ev('evt_6', 'charge.refunded', T0 + 400, { id: 'ch_1', customer: 'cus_test_1', amount_refunded: 9900, currency: 'eur' })])).rows[0].r, 'ledger_refund');
    const rows = (await as(u.agent, `select kind, amount_cents::int a from billing_ledger where billing_account_id = $1 order by occurred_at`, [acct])).rows;
    eq(rows.map((r) => `${r.kind}:${r.a}`).join(','), 'charge:9900,refund:-9900');
    await expectError(() => db.query(`update billing_ledger set amount_cents = 0 where billing_account_id = $1`, [acct]), /ledger_append_only/);
    await expectError(() => db.query(`delete from billing_ledger where billing_account_id = $1`, [acct]), /ledger_append_only/);
    eq((await svc(`select billing_apply_event($1::jsonb) r`, [ev('evt_7', 'invoice.payment_failed', T0 + 500, { id: 'in_2', customer: 'cus_test_1' })])).rows[0].r, 'payment_failed_notified');
    eq((await as(u.agent, `select count(*)::int n from notifications where kind = 'billing.payment_failed'`)).rows[0].n, 1, 'aviso al dueño');
  });

  // ---------------------------------------------------------------- Prompt 16 · Operaciones de administración
  results.push('\nPrompt 16: interruptores, búsqueda minimizada, soporte, doble aprobación y conflictos');
  const fin = await mkAdmin('finance', 'finance');
  await check('P16 §62-63 interruptor de emergencia: solo super admin, con motivo; se aplica en la base de datos', async () => {
    await expectError(() => as(support, `select flag_set('brand_offers', false, 'Investigando un fraude')`), /admin_only/);
    await expectError(() => as(sa, `select flag_set('brand_offers', false, 'x')`), /reason_required/);
    await as(sa, `select flag_set('brand_offers', false, 'Investigando un patrón de fraude en ofertas')`);
    eq((await as(null, `select flag_enabled('brand_offers') e`)).rows[0].e, false);
    const Z2 = await mkUser('f-ath', 'athlete', 23);
    const ap = (await as(Z2, `insert into campaign_applications (campaign_id, athlete_id, rules_acknowledged) values ($1, $2, true) returning id`, [camp3, Z2])).rows[0].id;
    await as(u.brand, `update campaign_applications set status = 'selected' where id = $1`, [ap]);
    await expectError(() => send(u.brand, ap, PRODUCT), /feature_disabled/);
    await as(sa, `select flag_set('brand_offers', true, 'Investigación cerrada sin incidencias')`);
    await send(u.brand, ap, PRODUCT);
    eq((await db.query(`select count(*)::int n from audit_logs where action in ('flag_disabled', 'flag_enabled')`)).rows[0].n, 2, 'auditado');
  });
  await check('P16 §7-8 búsqueda global: solo roles internos y con datos mínimos', async () => {
    await expectError(() => as(u.coach, `select * from admin_search('Agency')`), /admin_only/);
    await expectError(() => as(support, `select * from admin_search('ab')`), /query_too_short/);
    const rows = (await as(support, `select * from admin_search('Top Agency')`)).rows;
    eq(rows.some((r) => r.kind === 'organization'), true);
    eq(Object.keys(rows[0]).sort().join(','), 'detail,id,kind,label', 'sin campos sensibles');
  });
  await check('P16 §38-41 soporte: la persona ve su caso y las respuestas públicas; nunca las notas internas', async () => {
    const sc = (await as(u.adult, `insert into support_cases (requester_id, subject, body, category, status) values ($1, 'No veo mi documento', 'Subí el expediente y no aparece en la lista.', 'data', 'resolved') returning id, status`, [u.adult])).rows[0];
    eq(sc.status, 'open', 'el estado lo pone Gala');
    eq((await as(u.coach, `select count(*)::int n from support_cases where id = $1`, [sc.id])).rows[0].n, 0);
    await expectError(() => as(u.adult, `select support_case_update($1, 'resolved')`, [sc.id]), /admin_only/);
    await as(support, `select support_case_update($1, 'in_progress', 'Posible fallo de subida en móvil', false)`, [sc.id]);
    await as(support, `select support_case_update($1, 'waiting_user', '¿Puedes probar desde el ordenador?', true)`, [sc.id]);
    eq((await as(u.adult, `select count(*)::int n from support_case_notes where case_id = $1`, [sc.id])).rows[0].n, 1, 'solo la pública');
    eq((await as(support, `select count(*)::int n from support_case_notes where case_id = $1`, [sc.id])).rows[0].n, 2);
  });
  await check('P16 §47/§70 conceder un plan a mano exige dos personas; escribir en la tabla directamente, no', async () => {
    const W2 = await mkUser('f-w', 'athlete', 21);
    await expectError(() => as(sa, `insert into entitlements (user_id, plan_code, source, reference) values ($1, 'family_core', 'admin', 'manual-1')`, [W2]), /row-level/);
    await expectError(() => as(support, `select admin_request('entitlement_grant', $1::jsonb, 'Compensación por un fallo del servicio')`, [JSON.stringify({ user_id: W2, plan_code: 'family_core' })]), /admin_only/);
    const req = (await as(fin, `select admin_request('entitlement_grant', $1::jsonb, 'Compensación por un fallo del servicio') id`, [JSON.stringify({ user_id: W2, plan_code: 'family_core' })])).rows[0].id;
    await expectError(() => as(fin, `select admin_approve($1, true)`, [req]), /second_approver_required/);
    eq((await as(sa, `select admin_approve($1, true) s`, [req])).rows[0].s, 'approved');
    eq((await as(W2, `select feature_limit('cv') n`)).rows[0].n, 1, 'plan concedido');
    eq((await as(sa, `select admin_approve($1, true) s`, [req])).rows[0].s, 'approved', 'idempotente');
  });
  await check('P16 §30 conflictos de representación: Gala los ve con su contexto; terceros no', async () => {
    eq((await as(ts, `select count(*)::int n from admin_representation_conflicts`)).rows[0].n >= 1, true);
    eq((await as(u.brand, `select count(*)::int n from admin_representation_conflicts`)).rows[0].n, 0);
  });
  await check('P16 §64 estado de jobs: solo admin', async () => {
    await expectError(() => as(u.coach, `select * from admin_jobs()`), /admin_only/);
    await as(sa, `select * from admin_jobs()`);
  });

  // ---------------------------------------------------------------- Prompt 17 · Analítica
  results.push('\nPrompt 17: eventos, privacidad de menores y métricas agregadas');
  await check('P17 §12 los eventos de un menor no llevan propiedades; los de un adulto sí; dedupe idempotente', async () => {
    await as(u.minor, `select log_event('trust_center_viewed', '{"from":"menu"}'::jsonb)`);
    await as(u.adult, `select log_event('trust_center_viewed', '{"from":"menu"}'::jsonb)`);
    eq(JSON.stringify((await db.query(`select props from product_events where user_id = $1 and event = 'trust_center_viewed'`, [u.minor])).rows[0].props), '{}', 'menor sin props');
    eq((await db.query(`select props->>'from' f from product_events where user_id = $1 and event = 'trust_center_viewed'`, [u.adult])).rows[0].f, 'menu');
    await as(u.adult, `select log_event('subscription_started', '{}'::jsonb, 'cs_123')`);
    await as(u.adult, `select log_event('subscription_started', '{}'::jsonb, 'cs_123')`);
    eq((await db.query(`select count(*)::int n from product_events where user_id = $1 and event = 'subscription_started'`, [u.adult])).rows[0].n, 1, 'idempotente');
    await expectError(() => as(u.adult, `select log_event('evento_inventado', '{}'::jsonb)`), /check constraint/);
  });
  await check('P17 §35/§41 métricas: solo admin, agregadas, grupos pequeños ocultos y sin ranking de personas', async () => {
    await expectError(() => as(u.coach, `select admin_marketplace_metrics(30)`), /admin_only/);
    const m = (await as(u.admin, `select admin_marketplace_metrics(30) m`)).rows[0].m;
    for (const k of ['active', 'athlete_activation', 'liquidity', 'supply_demand', 'retention', 'agents', 'brands', 'revenue', 'trust', 'top_events']) eq(k in m, true, k);
    eq(m.supply_demand.every((s) => s.athletes >= 5), true, 'k-anonimato');
    eq(JSON.stringify(m).includes(u.adult), false, 'ningún id de persona');
    eq((await as(u.admin, `select count(*)::int n from metric_definitions`)).rows[0].n >= 10, true);
    eq((await as(u.coach, `select count(*)::int n from metric_definitions`)).rows[0].n, 0);
  });

  // ---------------------------------------------------------------- Prompt 18 · Rendimiento
  results.push('\nPrompt 18: RLS de evaluación única, índices sin redundancias y búsqueda indexada');
  await check('P18 §16 ninguna policy llama a auth.uid() por fila', async () => {
    const bad = (await db.query(`select tablename || '.' || policyname p from pg_policies where schemaname = 'public'
      and regexp_replace(coalesce(qual, '') || ' ' || coalesce(with_check, ''), '\\( SELECT auth\\.uid\\(\\) AS uid\\)', '', 'g') ~ 'auth\\.uid\\(\\)'`)).rows.map((r) => r.p);
    eq(bad.join(', '), '', 'policies con auth.uid() por fila');
  });
  await check('P18 §13 sin índices duplicados ni prefijos redundantes', async () => {
    const dup = (await db.query(`with idx as (
        select i.indexrelid, i.indrelid, c.relname n, i.indkey::text cols, i.indisunique u, i.indisprimary pk, i.indpred is null np, pg_get_indexdef(i.indexrelid) d
          from pg_index i join pg_class c on c.oid = i.indexrelid join pg_class t on t.oid = i.indrelid join pg_namespace s on s.oid = t.relnamespace where s.nspname = 'public')
      select a.n from idx a join idx b on a.indrelid = b.indrelid and a.indexrelid <> b.indexrelid
       where not a.u and not a.pk and a.np and b.np and a.d like '%USING btree%' and b.d like '%USING btree%' and (b.cols = a.cols or b.cols like a.cols || ' %')`)).rows.map((r) => r.n);
    eq(dup.join(', '), '');
  });
  await check('P18 §31 la búsqueda por nombre usa el índice de trigramas', async () => {
    await db.query(`set enable_seqscan = off`);
    try {
      const plan = (await db.query(`explain select id from organizations where name ilike '%agency%'`)).rows.map((r) => r['QUERY PLAN']).join('\n');
      eq(/organizations_name_trgm/.test(plan), true, plan);
    } finally { await db.query(`set enable_seqscan = on`); }
  });
  await check('P18 §19 revocación en vivo sigue siendo inmediata tras optimizar (sin caché de permisos)', async () => {
    const L = await mkUser('p-live', 'athlete', 22);
    const r = await repRequest(u.agent, agencyId, L, { perms: ['offers.view', 'passport.view'] });
    await as(L, `select representation_respond($1, true)`, [r]);
    eq(await can(u.agent, L, 'offers.view'), true);
    await as(L, `select representation_set_permissions($1, array['passport.view'])`, [r]);
    eq(await can(u.agent, L, 'offers.view'), false);
  });

  // ---------------------------------------------------------------- Prompt 19 · Observabilidad
  results.push('\nPrompt 19: salud de la plataforma');
  await check('P19 salud de la plataforma: solo admin, solo agregados', async () => {
    await expectError(() => as(u.coach, `select admin_platform_health()`), /admin_only/);
    const h = (await as(u.admin, `select admin_platform_health() h`)).rows[0].h;
    for (const k of ['child_safety_open', 'stripe_unprocessed', 'verifications_pending', 'kill_switches_off', 'break_glass_unreviewed']) eq(k in h, true, k);
    eq(JSON.stringify(h).match(/[0-9a-f]{8}-[0-9a-f]{4}-/), null, 'sin identificadores');
  });

  // ---------------------------------------------------------------- Prompt 20 · Crecimiento
  results.push('\nPrompt 20: invitaciones con atribución honesta');
  await check('P20 invitar: código propio; una atribución por persona, nunca a uno mismo; sin bucles para menores; quién se unió no se expone', async () => {
    const inviter = await mkUser('g-inviter', 'coach', 40);
    const code = (await as(inviter, `select my_referral_code() c`)).rows[0].c;
    eq(/^[a-z0-9]{8}$/.test(code), true);
    eq((await as(inviter, `select my_referral_code() c`)).rows[0].c, code, 'estable');
    eq((await as(u.minor, `select my_referral_code() c`)).rows[0].c, null, 'menores sin código');
    eq((await as(inviter, `select referral_claim($1) ok`, [code])).rows[0].ok, false, 'a uno mismo no');
    const n1 = await mkUser('g-new', 'athlete', 20);
    eq((await as(n1, `select referral_claim($1) ok`, [code])).rows[0].ok, true);
    eq((await as(n1, `select referral_claim($1) ok`, [code])).rows[0].ok, false, 'una sola vez');
    eq((await as(inviter, `select my_referral_count() n`)).rows[0].n, 1);
    eq((await as(inviter, `select count(*)::int n from referrals`)).rows[0].n, 0, 'no ve quién');
    // Descarga RGPD: la persona invitada recibe su propia atribución (código y fecha), y nadie más la ve.
    const mine = (await as(n1, `select * from my_referral_attribution()`)).rows;
    eq(mine.length, 1, 'la invitada ve su atribución');
    eq(mine[0].code, code);
    eq(Object.keys(mine[0]).sort().join(','), 'code,created_at', 'sin el id de quien invita');
    eq((await as(inviter, `select count(*)::int n from my_referral_attribution()`)).rows[0].n, 0, 'quien invita no ve a nadie');
    await expectError(() => as(null, `select * from my_referral_attribution()`), /permission denied/);
    await db.query(`update profiles set created_at = now() - interval '30 days' where id = $1`, [u.adult]);
    eq((await as(u.adult, `select referral_claim($1) ok`, [code])).rows[0].ok, false, 'solo recién registrados');
  });

  // ---------------------------------------------------------------- Prompt 9 · Supabase & PostgreSQL
  results.push('\nPrompt 9: integridad, documentos, concurrencia y catálogo');
  await check('P9 S9-01 · un documento, la foto o una evidencia no pueden apuntar a la carpeta de otra persona', async () => {
    await expectError(() => as(u.adult, `update athlete_documents set storage_path = $2 where id = $1`, [docT, `${u.privateAth}/exp.pdf`]), /path_belongs_to_athlete/);
    await expectError(() => as(u.adult, `update athlete_profiles set photo_path = $2 where user_id = $1`, [u.adult, `${u.privateAth}/foto.jpg`]), /photo_belongs_to_athlete/);
    const vr = (await db.query(`insert into verification_requests (subject_user, verification_type, status) values ($1, 'role', 'submitted') returning id`, [u.coach])).rows[0].id;
    await expectError(() => as(u.coach, `insert into verification_evidence (request_id, evidence_type, storage_path, submitted_by) values ($1, 'official_letter', $2, $3)`, [vr, `${u.coach2}/carta.pdf`, u.coach]), /verification_evidence_path_owner/);
    await as(u.coach, `insert into verification_evidence (request_id, evidence_type, storage_path, submitted_by) values ($1, 'official_letter', $2, $3)`, [vr, `${u.coach}/carta.pdf`, u.coach]);
    await expectError(() => as(u.adult, `update athlete_documents set content_sha256 = 'nohash' where id = $1`, [docT]), /check constraint/);
  });

  await check('P9 S9-02 · abrir un documento: dueño sin registro; organización con concesión → registrado; otra organización → no', async () => {
    await as(u.adult, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at) values ($1, $2, $3, 'application_review', now() + interval '5 days')`, [docT, u.adult, clubA]);
    const before = (await db.query(`select count(*)::int n from audit_logs where action = 'document_opened' and entity_id = $1`, [docT])).rows[0].n;
    eq((await as(u.adult, `select document_open($1) p`, [docT])).rows[0].p, `${u.adult}/exp.pdf`, 'dueño');
    eq((await as(u.coach2, `select document_open($1) p`, [docT])).rows[0].p, `${u.adult}/exp.pdf`, 'club con concesión');
    const logs = (await db.query(`select actor_id, organization_id, classification from audit_logs where action = 'document_opened' and entity_id = $1`, [docT])).rows;
    eq(logs.length, before + 1, 'solo el acceso de terceros queda registrado');
    eq(logs.at(-1).actor_id, u.coach2); eq(logs.at(-1).organization_id, clubA); eq(logs.at(-1).classification, 'sensitive');
    await expectError(() => as(v.ownerB, `select document_open($1)`, [docT]), /not_found/); // 10C: igual que si no existiera
    await expectError(() => as(null, `select document_open($1)`, [docT]), /permission denied|not_allowed/);
  });

  await check('P9 concurrencia · dos candidaturas simultáneas a la misma oportunidad → exactamente una', async () => {
    const opp = (await db.query(`select o.id from opportunities o where o.status = 'published'
      and not exists (select 1 from applications a where a.opportunity_id = o.id and a.athlete_id = $1) limit 1`, [u.adult])).rows[0]?.id;
    if (!opp) throw new Error('no hay oportunidad libre para la prueba');
    const c1 = new pg.Client({ connectionString: url.toString() }); const c2 = new pg.Client({ connectionString: url.toString() });
    await c1.connect(); await c2.connect();
    const start = async (c) => { await c.query('begin'); await c.query('set local role authenticated'); await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: u.adult, role: 'authenticated' })]); };
    try {
      await start(c1); await start(c2);
      await c1.query(`insert into applications (opportunity_id, athlete_id) values ($1, $2)`, [opp, u.adult]);
      const second = c2.query(`insert into applications (opportunity_id, athlete_id) values ($1, $2)`, [opp, u.adult]).then(() => 'ok', (e) => e.message);
      await new Promise((r) => setTimeout(r, 150)); // c2 queda bloqueada por el índice único
      await c1.query('commit');
      const r2 = await second; await c2.query('rollback');
      if (r2 === 'ok') throw new Error('la segunda candidatura simultánea se aceptó');
      if (!/duplicate key|unique/.test(r2)) throw new Error(`error inesperado: ${r2}`);
    } finally { await c1.end(); await c2.end(); }
    eq((await db.query(`select count(*)::int n from applications where opportunity_id = $1 and athlete_id = $2`, [opp, u.adult])).rows[0].n, 1);
  });

  results.push('\nLista de difusión');
  await check('Difusión: solo administradores leen o crean contactos; anónimos y otros roles no ven nada', async () => {
    await as(u.admin, `insert into outreach_contacts (segment, organization_name, channel, email, source_url) values ('agency', 'Agencia Prueba', 'email', 'hola@agencia-prueba.test', 'https://agencia-prueba.test')`);
    eq((await as(u.admin, `select count(*)::int n from outreach_contacts`)).rows[0].n > 0, true, 'admin');
    for (const who of [u.agent, u.adult, u.uni]) {
      eq((await as(who, `select count(*)::int n from outreach_contacts`)).rows[0].n, 0, String(who));
    }
    await expectError(() => as(null, `select count(*) from outreach_contacts`), /permission denied/);
    await expectError(() => as(u.agent, `insert into outreach_contacts (segment, organization_name, channel, email, source_url) values ('agency', 'Intruso', 'email', 'x@y.test', 'https://y.test')`), /row-level security|permission/);
    await expectError(() => as(u.admin, `insert into outreach_contacts (segment, organization_name, channel, source_url) values ('agency', 'Sin correo', 'email', 'https://z.test')`), /outreach_email_channel/);
  });
  await check('Difusión: el estado y el token los pone el servidor, no el panel', async () => {
    const id = (await as(u.admin, `insert into outreach_contacts (segment, organization_name, channel, email, source_url, status) values ('university', 'Uni Prueba', 'email', 'coach@uni-prueba.test', 'https://uni-prueba.test', 'accepted') returning id, status`)).rows[0];
    eq(id.status, 'new', 'el estado inicial lo fija el servidor');
    await expectError(() => as(u.admin, `update outreach_contacts set status = 'accepted' where id = $1`, [id.id]), /bad_transition/);
    await expectError(() => as(u.agent, `select outreach_issue_invite($1)`, [id.id]), /forbidden/);
  });
  await check('Difusión: invitación de un solo uso; aceptar avisa a los admins; la baja es definitiva y bloquea reinsertar', async () => {
    const c = (await as(u.admin, `select id from outreach_contacts where email = 'hola@agencia-prueba.test'`)).rows[0].id;
    const token = (await as(u.admin, `select outreach_issue_invite($1) t`, [c])).rows[0].t;
    eq(/^[a-f0-9]{64}$/.test(token), true, 'token');
    await expectError(() => as(u.admin, `select outreach_issue_invite($1)`, [c]), /not_invitable/);
    eq((await as(null, `select valid from outreach_preview($1)`, [token])).rows[0].valid, true, 'preview anónimo');
    eq((await as(null, `select count(*)::int n from outreach_preview($1)`, ['0'.repeat(64)])).rows[0].n, 0, 'token falso');
    eq((await as(null, `select outreach_respond($1, 'accept') r`, [token])).rows[0].r, 'accepted');
    eq((await as(null, `select outreach_respond($1, 'decline') r`, [token])).rows[0].r, 'expired', 'un solo uso');
    eq((await as(u.admin, `select count(*)::int n from notifications where user_id = $1 and kind = 'outreach_accepted'`, [u.admin])).rows[0].n, 1, 'aviso a Gala');
    eq((await as(null, `select outreach_respond($1, 'unsubscribe') r`, [token])).rows[0].r, 'unsubscribed', 'baja siempre');
    await as(u.admin, `delete from outreach_contacts where id = $1`, [c]);
    await expectError(() => as(u.admin, `insert into outreach_contacts (segment, organization_name, channel, email, source_url) values ('agency', 'Agencia Prueba 2', 'email', 'HOLA@agencia-prueba.test', 'https://agencia-prueba.test')`), /suppressed/);
    eq((await as(u.admin, `select count(*)::int n from outreach_suppressions`).catch(() => ({ rows: [{ n: -1 }] }))).rows[0].n, -1, 'la supresión no se lee desde la API');
  });

  await check('P9 catálogo · RLS en todas las tablas, FKs indexadas, search_path fijo y triggers fuera de la API', async () => {
    const one = async (sql) => (await db.query(sql)).rows.map((r) => Object.values(r)[0]);
    const noRls = await one(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`);
    eq(noRls.join(','), '', 'tablas sin RLS');
    const fk = await one(`select conrelid::regclass::text from pg_constraint c where contype = 'f' and connamespace = 'public'::regnamespace
      and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1])`);
    eq(fk.join(','), '', 'FKs sin índice');
    const sp = await one(`select proname from pg_proc p where pronamespace = 'public'::regnamespace and prokind = 'f'
      and (proconfig is null or not exists (select 1 from unnest(proconfig) x where x like 'search_path=%'))`);
    eq(sp.join(','), '', 'funciones sin search_path');
    const trg = await one(`select proname from pg_proc where pronamespace = 'public'::regnamespace and prorettype = 'trigger'::regtype
      and (has_function_privilege('anon', oid, 'execute') or has_function_privilege('authenticated', oid, 'execute'))`);
    eq(trg.join(','), '', 'funciones trigger ejecutables por la API');
    const views = await one(`select relname from pg_class c where relnamespace = 'public'::regnamespace and relkind = 'v'
      and not coalesce((select bool_or(o in ('security_invoker=true', 'security_invoker=on')) from unnest(c.reloptions) o), false)`);
    eq(views.join(','), '', 'vistas sin security_invoker');
  });

  await check('P9 revisión · sin sesión no se puede preguntar si un perfil es de adulto; con sesión el perfil adulto sigue visible', async () => {
    const adultUser = (await db.query(`select p.id from public.profiles p where not exists (select 1 from public.athlete_profiles a where a.user_id = p.id) limit 1`)).rows[0]?.id;
    await expectError(() => as(null, `select public.is_listed_adult_profile($1)`, [adultUser]), /permission denied/);
    eq((await as(null, `select count(*)::int n from public.profiles where id = $1`, [adultUser])).rows[0].n, 0, 'anon no ve el perfil');
    const other = (await db.query(`select id from public.profiles where id <> $1 limit 1`, [adultUser])).rows[0].id;
    eq((await as(other, `select count(*)::int n from public.profiles where id = $1`, [adultUser])).rows[0].n, 1, "con sesión ve al adulto");
    const anonDefiner = (await db.query(`select proname from pg_proc where pronamespace = 'public'::regnamespace and prosecdef
      and has_function_privilege('anon', oid, 'execute') order by 1`)).rows.map((r) => r.proname);
    eq(anonDefiner.includes('is_listed_adult_profile'), false, 'is_listed_adult_profile ejecutable por anon');
    console.log(`  (info) SECURITY DEFINER ejecutables por anon: ${anonDefiner.length} → ${anonDefiner.join(', ')}`);
  });

  await check('P9 revisión · el alta con una fecha imposible no falla y el perfil se recupera de forma idempotente', async () => {
    const u = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'bad-dob@test.dev', $2)`,
      [u, { date_of_birth: '2003-02-30', display_name: 'bad dob' }]);
    eq((await db.query(`select count(*)::int n from profiles where id = $1`, [u])).rows[0].n, 1, 'perfil creado');
    eq((await db.query(`select count(*)::int n from private_profile_data where user_id = $1`, [u])).rows[0].n, 0, 'sin fecha imposible');
    eq((await as(u, `select public.ensure_my_profile() ok`)).rows[0].ok, false, 'ya existía');
    await db.query(`delete from profiles where id = $1`, [u]);
    eq((await db.query(`select count(*)::int n from profiles where id = $1`, [u])).rows[0].n, 0, 'perfil borrado para la prueba');
    eq((await as(u, `select public.ensure_my_profile() ok`)).rows[0].ok, true, 'recreado');
    eq((await as(u, `select public.ensure_my_profile() ok`)).rows[0].ok, false, 'idempotente');
    await expectError(() => as(null, `select public.ensure_my_profile()`), /permission denied/);
  });

  await check('P10 revisión · avisos familiares: oferta y proceso a tutores activos con permiso; silenciables; sin datos sensibles', async () => {
    const famN = async (who, kind) => (await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = $2`, [who, kind])).rows[0].n;
    // Tutora de otra familia, sin vínculo con «kid» (otherMom sí lo tiene por una prueba de invitación anterior).
    const stranger = randomUUID();
    await db.query(`insert into auth.users (id, email) values ($1, 'stranger-guardian@fam.test')`, [stranger]);
    await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, current_date - interval '40 years')`, [stranger]);
    await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given, verification_status)
      values ($1, $2, $1, 'approved', now(), 'mother', true, 'athlete_confirmed')`, [stranger, fam.other]);
    const before = { mom: await famN(fam.mom, 'family.offer'), dad: await famN(fam.dad, 'family.offer'), other: await famN(stranger, 'family.offer') };
    await as(fam.kid, `insert into athlete_offers (athlete_id, university_name, annual_cost_usd, aid_amount_usd, created_by) values ($1, 'Secret University', 40000, 25000, $1)`, [fam.kid]);
    eq(await famN(fam.mom, 'family.offer'), before.mom + 1, 'mamá avisada');
    eq(await famN(fam.dad, 'family.offer'), before.dad + 1, 'papá (permiso de proceso) avisado');
    eq(await famN(stranger, 'family.offer'), before.other, 'otra familia no');
    const last = (await db.query(`select title, body from notifications where user_id = $1 and kind = 'family.offer' order by created_at desc limit 1`, [fam.mom])).rows[0];
    eq(/Secret|40000|25000|40\.000/.test(last.title + last.body), false, 'sin universidad ni importes en el aviso');
    // Mayoría de edad vencida sin confirmar: el vínculo de mamá con «grown» no avisa.
    const grownBefore = await famN(fam.mom, 'family.offer');
    await as(fam.grown, `insert into athlete_offers (athlete_id, university_name, created_by) values ($1, 'Otra Universidad', $1)`, [fam.grown]);
    eq(await famN(fam.mom, 'family.offer'), grownBefore, 'vínculo caducado por mayoría de edad: sin aviso');
    // Silenciar ofertas familiares: mamá deja de recibirlas; papá no.
    await as(fam.mom, `insert into notification_preferences (user_id, category, in_app) values ($1, 'family_offers', false)`, [fam.mom]);
    const m2 = await famN(fam.mom, 'family.offer'); const d2 = await famN(fam.dad, 'family.offer');
    await as(fam.kid, `insert into athlete_offers (athlete_id, university_name, created_by) values ($1, 'Tercera Universidad', $1)`, [fam.kid]);
    eq(await famN(fam.mom, 'family.offer'), m2, 'mamá silenció');
    eq(await famN(fam.dad, 'family.offer'), d2 + 1, 'papá sigue');
    // Lo esencial no se silencia.
    eq((await db.query(`select public.notification_category('family.info_request') c`)).rows[0].c, 'essential');
    eq((await db.query(`select public.notification_category('contact.guardian_review') c`)).rows[0].c, 'essential');
    // Proceso: cambio de estado de una candidatura de otro atleta al que vinculamos temporalmente a papá.
    const app = (await db.query(`select id, athlete_id, status::text s from applications limit 1`)).rows[0];
    if (!app) throw new Error('no hay candidaturas de prueba');
    const next = (await db.query(`select v::text from unnest(enum_range(null::application_status)) v where v::text <> $1 limit 1`, [app.s])).rows[0].v;
    const tmp = (await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given, verification_status)
      values ($1, $2, $1, 'approved', now(), 'father', false, 'athlete_confirmed') returning id`, [fam.dad, app.athlete_id])).rows[0].id;
    const p1 = await famN(fam.dad, 'family.process');
    await db.query(`update applications set status = $2::application_status where id = $1`, [app.id, next]);
    eq(await famN(fam.dad, 'family.process'), p1 + 1, 'papá avisado del cambio');
    await db.query(`update parent_athlete_links set status = 'revoked', revoked_at = now() where id = $1`, [tmp]);
    await db.query(`update applications set status = $2::application_status where id = $1`, [app.id, app.s]);
    eq(await famN(fam.dad, 'family.process'), p1 + 1, 'tutor revocado: sin aviso');
    await expectError(() => as(fam.mom, `select * from public.active_guardians_with($1, 'offers')`, [fam.kid]), /permission denied/);
  });

  await check('P12 revisión · notas internas de agencia: viewer y scout no las leen por la API; asignado como primary/secondary sí', async () => {
    const mk = async (email) => { const id = randomUUID(); await db.query(`insert into auth.users (id, email) values ($1, $2)`, [id, email]); return id; };
    const viewer = await mk('agency-viewer@test.dev'); const scout = await mk('agency-scout@test.dev'); const mgr = await mk('agency-manager@test.dev');
    await db.query(`insert into organization_members (organization_id, user_id, agency_role) values ($1, $2, 'viewer'), ($1, $3, 'scout'), ($1, $4, 'manager')`, [agencyId, viewer, scout, mgr]);
    const total = (await db.query(`select count(*)::int n from agency_athlete_notes where agency_id = $1`, [agencyId])).rows[0].n;
    if (!total) throw new Error('sin notas de prueba');
    eq((await as(viewer, `select count(*)::int n from agency_athlete_notes where agency_id = $1`, [agencyId])).rows[0].n, 0, 'viewer');
    eq((await as(scout, `select count(*)::int n from agency_athlete_notes where agency_id = $1`, [agencyId])).rows[0].n, 0, 'scout');
    eq((await as(mgr, `select count(*)::int n from agency_athlete_notes where agency_id = $1`, [agencyId])).rows[0].n, total, 'manager');
    // Asignado al atleta como secondary: lee las notas de ESE atleta, no las de otros.
    const rep = (await db.query(`select id, athlete_id from agent_representations where agency_id = $1 and status = 'active' limit 1`, [agencyId])).rows[0];
    if (!rep) throw new Error('sin representación activa de prueba');
    await db.query(`insert into representation_assignments (representation_id, agency_id, user_id, role) values ($1, $2, $3, 'secondary')`, [rep.id, agencyId, viewer]);
    const forAthlete = (await db.query(`select count(*)::int n from agency_athlete_notes where agency_id = $1 and athlete_id = $2`, [agencyId, rep.athlete_id])).rows[0].n;
    eq((await as(viewer, `select count(*)::int n from agency_athlete_notes where agency_id = $1`, [agencyId])).rows[0].n, forAthlete, 'viewer asignado: solo su atleta');
    // Al terminar la asignación, deja de verlas en la siguiente consulta.
    await db.query(`update representation_assignments set ended_at = now() where user_id = $1`, [viewer]);
    eq((await as(viewer, `select count(*)::int n from agency_athlete_notes where agency_id = $1`, [agencyId])).rows[0].n, 0, 'asignación terminada');
    // Fuera de la agencia, la función no da nada aunque se llame directamente.
    eq((await as(agent2, `select public.agency_can_read_notes($1, $2) ok`, [agencyId, rep.athlete_id])).rows[0].ok, false, 'otra agencia');
  });

  await check('P12 revisión · denunciar a una agencia por representación no autorizada o pago sospechoso entra con prioridad alta', async () => {
    const r = (await as(u.adult, `insert into content_reports (entity_type, entity_id, reason) values ('organization', $1, 'payment_request') returning priority`, [agencyId])).rows[0];
    eq(r.priority, 1, 'pago sospechoso');
    const r2 = (await as(u.adult, `insert into content_reports (entity_type, entity_id, reason) values ('organization', $1, 'misleading_fees') returning priority`, [agencyId])).rows[0];
    eq(r2.priority, 2, 'honorarios: prioridad normal');
    await expectError(() => as(u.adult, `insert into content_reports (entity_type, entity_id, reason) values ('organization', $1, 'invented_reason')`, [agencyId]), /check constraint/);
  });

  await check('P10B revisión · mayoría de edad: se abre la revisión con aviso a atleta y tutor, auditoría e idempotencia', async () => {
    const ath = randomUUID(); const g = randomUUID();
    await db.query(`insert into auth.users (id, email) values ($1, 'just18@fam.test'), ($2, 'just18-mom@fam.test')`, [ath, g]);
    await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, current_date - interval '40 years')`, [g]);
    await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, current_date - interval '18 years' - interval '5 days')`, [ath]);
    await db.query(`insert into athlete_profiles (user_id, sport_id, graduation_year) values ($1, 'basketball', 2026)`, [ath]);
    const link = (await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given, verification_status)
      values ($1, $2, $1, 'approved', now() - interval '2 years', 'mother', true, 'athlete_confirmed') returning id`, [g, ath])).rows[0].id;
    const cnt = async (who) => (await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = 'family.review'`, [who])).rows[0].n;
    const kidLinks = (await db.query(`select count(*)::int n from audit_logs where action = 'family_link.majority_review_opened' and entity_id = $1`, [fam.momKid])).rows[0].n;
    const opened = (await db.query(`select public.family_open_majority_reviews() n`)).rows[0].n;
    if (opened < 1) throw new Error('no abrió ninguna revisión');
    eq(await cnt(ath), 1, 'aviso al atleta'); eq(await cnt(g), 1, 'aviso al tutor');
    eq((await db.query(`select count(*)::int n from audit_logs where action = 'family_link.majority_review_opened' and entity_id = $1`, [link])).rows[0].n, 1, 'auditado');
    eq((await db.query(`select public.notification_category('family.review') c`)).rows[0].c, 'essential', 'no silenciable');
    await db.query(`select public.family_open_majority_reviews()`);
    eq(await cnt(ath), 1, 'idempotente: sin aviso repetido');
    eq((await db.query(`select count(*)::int n from audit_logs where action = 'family_link.majority_review_opened' and entity_id = $1`, [fam.momKid])).rows[0].n, kidLinks, 'un menor no entra en revisión');
    eq((await as(ath, `select public.has_family_link($1, 'view_profile') x`, [ath])).rows[0].x, false, 'sanity');
    eq((await as(g, `select public.has_family_link($1, 'view_profile') x`, [ath])).rows[0].x, true, 'dentro de la ventana el tutor sigue');
    await expectError(() => as(g, `select public.family_open_majority_reviews()`), /permission denied/);
  });

  await check('P10C bis · ataques a las superficies nuevas (avisos, preferencias, denuncias, notas de agencia, revisión de mayoría)', async () => {
    const mk = async (email) => { const id = randomUUID(); await db.query(`insert into auth.users (id, email) values ($1, $2)`, [id, email]); await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, current_date - interval '40 years')`, [id]); return id; };
    const ins = (g, status, apps, costs) => db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given, verification_status, can_view_applications, can_view_costs)
      values ($1, $2, $1, $3, now(), 'other_family', true, 'athlete_confirmed', $4, $5)`, [g, fam.kid, status, apps, costs]);
    const restricted = await mk('pentest-restricted@fam.test'); await ins(restricted, 'approved', false, false);
    const paused = await mk('pentest-paused@fam.test'); await ins(paused, 'restricted', true, true);
    const kinds = async (who) => (await db.query(`select count(*)::int n from notifications where user_id = $1 and kind like 'family.%'`, [who])).rows[0].n;
    await as(fam.kid, `insert into athlete_offers (athlete_id, university_name, created_by) values ($1, 'Pentest University', $1)`, [fam.kid]);
    eq(await kinds(restricted), 0, 'tutor sin permiso de proceso ni costes: sin aviso de oferta');
    eq(await kinds(paused), 0, 'tutor en pausa: sin avisos');
    // Avisos ajenos y llamadas directas a las funciones internas.
    eq((await as(fam.dad, `select count(*)::int n from notifications where user_id = $1`, [fam.mom])).rows[0].n, 0, 'papá no lee los avisos de mamá');
    await expectError(() => as(fam.mom, `select public.notify($1, 'family.offer', 'x', 'x', '/')`, [fam.dad]), /permission denied/);
    await expectError(() => as(fam.mom, `select public.family_notify_offer()`), /permission denied|trigger/);
    await expectError(() => as(fam.mom, `select * from public.athlete_first_name($1)`, [fam.other]), /permission denied/);
    // Preferencias: ni para otro usuario ni con categorías inventadas.
    await expectError(() => as(fam.mom, `insert into notification_preferences (user_id, category, in_app) values ($1, 'family_offers', false)`, [fam.dad]), /row-level security/);
    await expectError(() => as(fam.mom, `insert into notification_preferences (user_id, category, in_app) values ($1, 'essential', false)`, [fam.mom]), /check constraint/);
    // Denuncias: asignación masiva (autor, estado, prioridad) se ignora.
    const rep = (await as(fam.mom, `insert into content_reports (entity_type, entity_id, reason, reporter_id, status, priority) values ('organization', $1, 'other', $2, 'actioned', 0) returning reporter_id, status, priority`, [agencyId, fam.dad])).rows[0];
    eq(rep.reporter_id, fam.mom, 'autor forzado a quien denuncia'); eq(rep.status, 'open', 'estado'); eq(rep.priority, 2, 'prioridad');
    eq((await as(fam.dad, `select count(*)::int n from content_reports where reporter_id = $1`, [fam.mom])).rows[0].n, 0, 'otro no ve la denuncia');
    // Notas de agencia y auditoría: fuera del alcance de una familia.
    eq((await as(fam.mom, `select public.agency_can_read_notes($1, $2) ok`, [agencyId, fam.kid])).rows[0].ok, false, 'familia ≠ agencia');
    eq((await as(fam.mom, `select count(*)::int n from agency_athlete_notes`)).rows[0].n, 0, 'notas de agencia');
    eq((await as(fam.mom, `select count(*)::int n from audit_logs where action like 'family_link.%'`)).rows[0].n, 0, 'auditoría solo admin');
    await expectError(() => as(fam.mom, `select public.family_open_majority_reviews()`), /permission denied/);
    await expectError(() => as(fam.mom, `select public.active_guardians_with($1, 'offers')`, [fam.other]), /permission denied/);
  });

  await check('P11B revisión · lista de espera, asistencia, resultados, shortlist y recuentos: sin atajos desde el cliente', async () => {
    const one = async (sql, p = []) => (await db.query(sql, p)).rows[0];
    // Shortlist: el dueño no puede cambiar el atleta de un miembro para sustituirlo por otro.
    const m = await one(`select m.shortlist_id, m.athlete_id, l.owner_id from org_shortlist_members m join org_shortlists l on l.id = m.shortlist_id limit 1`);
    if (!m) throw new Error('sin miembros de shortlist de prueba');
    const swapTo = (await one(`select user_id from athlete_profiles a where user_id <> $1 and not exists (select 1 from org_shortlist_members x where x.shortlist_id = $2 and x.athlete_id = a.user_id) limit 1`, [m.athlete_id, m.shortlist_id])).user_id;
    await expectError(() => as(m.owner_id, `update org_shortlist_members set athlete_id = $3 where shortlist_id = $1 and athlete_id = $2`, [m.shortlist_id, m.athlete_id, swapTo]), /identity_fields_immutable/);
    await expectError(() => as(m.owner_id, `update org_shortlist_members set organization_id = gen_random_uuid() where shortlist_id = $1 and athlete_id = $2`, [m.shortlist_id, m.athlete_id]), /identity_fields_immutable|foreign key|row-level/);
    // Lo legítimo sigue funcionando: revisar o priorizar.
    await as(m.owner_id, `update org_shortlist_members set priority = not priority where shortlist_id = $1 and athlete_id = $2`, [m.shortlist_id, m.athlete_id]);
    // Candidatos: tampoco se cambia el atleta ni la organización.
    const c = await one(`select c.id, c.athlete_id, m2.user_id from org_candidates c join organization_members m2 on m2.organization_id = c.organization_id and m2.member_role in ('owner', 'admin') limit 1`);
    if (c) await expectError(() => as(c.user_id, `update org_candidates set athlete_id = $2 where id = $1`, [c.id, swapTo]), /identity_fields_immutable|row-level|duplicate/);
    // Notas de agencia: el autor no las mueve a otro atleta (con el que la agencia quizá no tiene relación).
    const note = await one(`select id, author_id from agency_athlete_notes limit 1`);
    if (note) await expectError(() => as(note.author_id, `update agency_athlete_notes set athlete_id = $2 where id = $1`, [note.id, swapTo]), /note_immutable/);
    // Lista heredada: tampoco se cambia el atleta guardado.
    const sa = await one(`select owner_id, athlete_id, list_name from saved_athletes limit 1`);
    if (sa) await expectError(() => as(sa.owner_id, `update saved_athletes set athlete_id = $2 where owner_id = $1 and athlete_id = $3 and list_name = $4`, [sa.owner_id, swapTo, sa.athlete_id, sa.list_name]), /identity_fields_immutable|duplicate/);
    eq((await one(`select count(*)::int n from org_shortlist_members where shortlist_id = $1 and athlete_id = $2`, [m.shortlist_id, m.athlete_id])).n, 1, 'el miembro original sigue');
    eq((await one(`select count(*)::int n from org_shortlist_members where shortlist_id = $1 and athlete_id = $2`, [m.shortlist_id, swapTo])).n, 0, 'no se sustituyó por otro atleta');
    // Asistencia, resultados, inscripciones y matrículas: el atleta y su familia no escriben.
    const att = await one(`select registration_id, athlete_id, opportunity_id from opportunity_attendance limit 1`);
    if (!att) throw new Error('sin asistencia de prueba');
    await expectError(() => as(att.athlete_id, `update opportunity_attendance set status = 'attended' where registration_id = $1`, [att.registration_id]), /permission denied/);
    await expectError(() => as(att.athlete_id, `insert into opportunity_attendance (registration_id, opportunity_id, organization_id, athlete_id, status, source) select registration_id, opportunity_id, organization_id, athlete_id, 'attended', 'athlete' from opportunity_attendance where registration_id = $1`, [att.registration_id]), /permission denied/);
    await expectError(() => as(att.athlete_id, `update opportunity_registrations set status = 'confirmed' where athlete_id = $1`, [att.athlete_id]), /permission denied/);
    await expectError(() => as(att.athlete_id, `insert into program_enrollments (athlete_id) values ($1)`, [att.athlete_id]), /permission denied|null value|violates/);
    // Nadie ve la asistencia, las inscripciones ni la lista de espera de otros atletas del mismo evento.
    eq((await as(att.athlete_id, `select count(*)::int n from opportunity_attendance where athlete_id <> $1`, [att.athlete_id])).rows[0].n, 0, 'asistencia ajena');
    eq((await as(att.athlete_id, `select count(*)::int n from opportunity_registrations where athlete_id <> $1`, [att.athlete_id])).rows[0].n, 0, 'inscripciones ajenas (incluida la lista de espera)');
    // Resultados internos: ni el atleta ni su familia.
    eq((await as(att.athlete_id, `select count(*)::int n from opportunity_outcomes`)).rows[0].n, 0, 'resultados internos');
    // Recuentos: ninguna función que cuente candidaturas o inscripciones es ejecutable sin sesión.
    const anonCounts = (await db.query(`select proname from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')
      and prosrc ~* 'count\\(' and prosrc ~* '(opportunity_registrations|applications|program_enrollments)'`)).rows.map((r) => r.proname);
    eq(anonCounts.join(','), '', 'funciones de recuento abiertas a anon');
    await expectError(() => as(null, `select count(*)::int n from opportunity_registrations`), /permission denied/);
  });

  await check('P11 revisión · internacionales «con condiciones» exige explicarlas; denunciar una garantía falsa entra con prioridad alta', async () => {
    const o = (await db.query(`select o.id, o.created_by from opportunities o where o.created_by is not null and o.status = 'draft' limit 1`)).rows[0]
      ?? (await db.query(`select id, created_by from opportunities where created_by is not null limit 1`)).rows[0];
    await expectError(() => db.query(`update opportunities set international_eligible = 'conditional', international_conditions = null where id = $1`, [o.id]), /international_conditions_when_conditional/);
    await db.query(`update opportunities set international_eligible = 'conditional', international_conditions = 'Visado a cargo del atleta; alojamiento no incluido.' where id = $1`, [o.id]);
    await db.query(`update opportunities set international_eligible = 'unknown', international_conditions = null where id = $1`, [o.id]);
    const r = (await as(u.adult, `insert into content_reports (entity_type, entity_id, reason) values ('opportunity', $1, 'false_guarantee') returning priority`, [o.id])).rows[0];
    eq(r.priority, 1, 'garantía falsa');
    const r2 = (await as(u.adult, `insert into content_reports (entity_type, entity_id, reason) values ('opportunity', $1, 'incorrect_cost') returning priority`, [o.id])).rows[0];
    eq(r2.priority, 2, 'coste incorrecto');
  });

  // ---------------------------------------------------------------- Fase 8 · Buscador de oportunidades del agente
  results.push('\nFase 8: buscador de oportunidades del agente (contexto mínimo, UUID ajenos, búsquedas guardadas)');
  const d8 = await mkUser('disc-adulta', 'athlete', 19);
  await db.query(`update profiles set country = 'ES' where id = $1`, [d8]);
  await db.query(`insert into athlete_finances (athlete_id, annual_budget_usd) values ($1, 12345)`, [d8]);
  await db.query(`insert into athlete_academics (athlete_id, gpa, gpa_scale) values ($1, 8.7, 10) on conflict (athlete_id) do update set gpa = 8.7, gpa_scale = 10`, [d8]);
  const repD8 = await repRequest(u.agent, agencyId, d8);
  await as(d8, `select representation_respond($1, true)`, [repD8]);
  const ctxKeys = ['sport_id', 'primary_position_id', 'secondary_position_id', 'graduation_year', 'country', 'pathways', 'countries', 'regions', 'intended_majors',
    'school_size', 'sport_level', 'campus_setting', 'scholarship_need', 'gpa', 'gpa_scale', 'education_system', 'has_english_certificate', 'has_highlight', 'has_full_game', 'verified_stats'];
  await check('F8-1 el agente con passport.view recibe SOLO el contexto mínimo (sin presupuesto, nacimiento ni familia)', async () => {
    const v = (await as(u.agent, `select agent_discovery_athlete($1) v`, [d8])).rows[0].v;
    eq(JSON.stringify(Object.keys(v).sort()), JSON.stringify([...ctxKeys].sort()), 'claves:');
    eq(v.sport_id, 'basketball'); eq(v.country, 'ES');
    const raw = JSON.stringify(v);
    eq(raw.includes('12345'), false, 'el presupuesto no sale');
    eq(/birth|budget|guardian|note/i.test(raw), false, 'ningún campo protegido');
  });
  await check('F8-2 un UUID ajeno no devuelve nada: otra agencia, atleta no representado, anónimo', async () => {
    await expectError(() => as(agent2, `select agent_discovery_athlete($1)`, [d8]), /not_authorized/);
    const stranger = await mkUser('disc-ajena', 'athlete', 22);
    await expectError(() => as(u.agent, `select agent_discovery_athlete($1)`, [stranger]), /not_authorized/);
    await expectError(() => as(u.agent, `select agent_discovery_athlete($1)`, [randomUUID()]), /not_authorized/);
    await expectError(() => as(null, `select agent_discovery_athlete($1)`, [d8]), /permission denied/);
    await expectError(() => as(d8, `select agent_discovery_athlete($1)`, [d8]), /not_authorized/);
  });
  await check('F8-3 sin el permiso passport.view, o con un menor sin aprobación del tutor, tampoco', async () => {
    const a = await mkUser('disc-sinperm', 'athlete', 21);
    const r = await repRequest(u.agent, agencyId, a, { perms: ['pipeline.view'] });
    await as(a, `select representation_respond($1, true)`, [r]);
    await expectError(() => as(u.agent, `select agent_discovery_athlete($1)`, [a]), /not_authorized/);
    // Menor: la atleta acepta, pero hasta que la familia aprueba, el agente no recibe nada.
    const teen = await mkUser('disc-menor', 'athlete', 16); const mom = await mkUser('disc-madre', 'parent', 44);
    const tk = (await as(mom, `insert into parent_athlete_links (parent_id, invited_by) values ($1, $1) returning invitation_token`, [mom])).rows[0].invitation_token;
    await as(teen, `select accept_family_invitation($1)`, [tk]);
    await as(mom, `select representation_invite($1, $2)`, [agencyId, teen]);
    const rt = await repRequest(u.agent, agencyId, teen, { perms: ['passport.view', 'pipeline.view'] });
    eq((await as(teen, `select representation_respond($1, true) s`, [rt])).rows[0].s, 'pending_guardian');
    await expectError(() => as(u.agent, `select agent_discovery_athlete($1)`, [teen]), /not_authorized/);
    eq((await as(mom, `select representation_guardian_decide($1, true) s`, [rt])).rows[0].s, 'active');
    eq((await as(u.agent, `select (agent_discovery_athlete($1)->>'sport_id') s`, [teen])).rows[0].s, 'basketball', 'con aprobación del tutor sí');
  });
  await check('F8-4 la representación revocada corta el acceso al momento', async () => {
    const a = await mkUser('disc-revoca', 'athlete', 24);
    const r = await repRequest(u.agent, agencyId, a);
    await as(a, `select representation_respond($1, true)`, [r]);
    eq((await as(u.agent, `select (agent_discovery_athlete($1)->>'sport_id') s`, [a])).rows[0].s, 'basketball');
    await as(a, `select representation_end($1, 'Cambio de agencia')`, [r]);
    await expectError(() => as(u.agent, `select agent_discovery_athlete($1)`, [a]), /not_authorized/);
  });
  await check('F8-5 una oportunidad oculta (borrador de otra organización) no se lee por UUID', async () => {
    const hidden = (await as(u.coach, `insert into opportunities (organization_id, created_by, type, title, description, sport_id)
      values ($1, $2, 'tryout', 'Prueba interna F8', 'Prueba interna aún no anunciada a nadie.', 'basketball') returning id`, [uniId, u.coach])).rows[0].id;
    eq((await as(u.agent, `select count(*)::int n from opportunities where id = $1`, [hidden])).rows[0].n, 0);
    eq((await as(u.agent, `select count(*)::int n from opportunities where id = $1`, [oppId])).rows[0].n, 1, 'la publicada sí');
  });
  let searchD8;
  await check('F8-6 búsquedas guardadas de oportunidades: solo para atletas representados y con claves permitidas', async () => {
    searchD8 = (await as(u.agent, `insert into saved_searches (owner_id, label, filters, scope, subject_id) values ($1, 'NCAA D2 con beca', $2, 'opportunities', $3) returning id`,
      [u.agent, { sport: 'basketball', level: 'ncaa_d2', aid: 'partial' }, d8])).rows[0].id;
    const stranger = await mkUser('disc-ajena2', 'athlete', 22);
    await expectError(() => as(u.agent, `insert into saved_searches (owner_id, label, filters, scope, subject_id) values ($1, 'Ajena', '{}', 'opportunities', $2)`, [u.agent, stranger]), /not_authorized/);
    await expectError(() => as(agent2, `insert into saved_searches (owner_id, label, filters, scope, subject_id) values ($1, 'Robada', '{}', 'opportunities', $2)`, [agent2, d8]), /not_authorized/);
    await expectError(() => as(u.agent, `insert into saved_searches (owner_id, label, filters, scope, subject_id) values ($1, 'Clave rara', $2, 'opportunities', $3)`, [u.agent, { budget: '1000' }, d8]), /saved_searches_filters_check|check constraint/);
    await expectError(() => as(u.agent, `insert into saved_searches (owner_id, label, filters, scope) values ($1, 'Sin atleta', '{}', 'opportunities')`, [u.agent]), /saved_searches_scope_subject|check constraint|not_authorized/);
    await expectError(() => as(u.brand, `insert into saved_searches (owner_id, label, filters, scope, subject_id) values ($1, 'Marca', '{}', 'opportunities', $2)`, [u.brand, d8]), /not_authorized/);
  });
  await check('F8-7 la búsqueda es privada y su atleta no se puede cambiar; las búsquedas de talento siguen igual', async () => {
    eq((await as(agent2, `select count(*)::int n from saved_searches where id = $1`, [searchD8])).rows[0].n, 0, 'otro agente');
    eq((await as(d8, `select count(*)::int n from saved_searches where id = $1`, [searchD8])).rows[0].n, 0, 'ni el propio atleta');
    const other = await mkUser('disc-otra', 'athlete', 20);
    await expectError(() => as(u.agent, `update saved_searches set subject_id = $2 where id = $1`, [searchD8, other]), /owner_immutable/);
    await expectError(() => as(u.agent, `update saved_searches set scope = 'talent', subject_id = null where id = $1`, [searchD8]), /owner_immutable|check constraint/);
    eq((await as(u.agent, `update saved_searches set last_seen_at = now() where id = $1`, [searchD8])).rowCount, 1, 'marcar como visto');
    const t = (await as(u.agent, `insert into saved_searches (owner_id, label, filters) values ($1, 'Talento F8', $2) returning scope, subject_id`, [u.agent, { sport: 'basketball' }])).rows[0];
    eq(t.scope, 'talent'); eq(t.subject_id, null);
  });

  // ---------------------------------------------------------------- Fase 9 · Autoridad para comunicarse y datos privados
  results.push('\nFase 9: mensajes con autoridad vigente, menores y datos internos de la agencia');
  await check('F9-1 con representación activa el agente escribe; revocada, ya no puede escribir ni abrir otra conversación (el atleta sí contesta)', async () => {
    const a = await mkUser('msg-adulta', 'athlete', 21);
    const r = await repRequest(u.agent, agencyId, a);
    await as(a, `select representation_respond($1, true)`, [r]);
    const req = (await as(u.agent, `insert into contact_requests (organization_id, requested_by, athlete_id, message) values ($1, $2, $3, 'Hola, preparamos tu calendario de pruebas') returning id`, [agencyId, u.agent, a])).rows[0].id;
    await as(a, `update contact_requests set status = 'accepted' where id = $1`, [req]);
    await as(u.agent, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Primer paso: el vídeo')`, [req, u.agent]);
    await as(a, `select representation_end($1, 'Cambio de agencia')`, [r]);
    await expectError(() => as(u.agent, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, '¿Seguimos?')`, [req, u.agent]), /row-level security/);
    await as(a, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Gracias, cierro aquí')`, [req, a]);
    await expectError(() => as(u.agent, `insert into contact_requests (organization_id, requested_by, athlete_id, message) values ($1, $2, $3, 'Otra vez nosotros')`, [agencyId, u.agent, a]), /representation_inactive/);
  });
  await check('F9-2 sin el permiso messages.participate tampoco se escribe, aunque la representación esté activa', async () => {
    const a = await mkUser('msg-sinperm', 'athlete', 22);
    const r = await repRequest(u.agent, agencyId, a, { perms: ['passport.view', 'pipeline.view'] });
    await as(a, `select representation_respond($1, true)`, [r]);
    await expectError(() => as(u.agent, `insert into contact_requests (organization_id, requested_by, athlete_id, message) values ($1, $2, $3, 'Hola')`, [agencyId, u.agent, a]), /representation_inactive/);
    eq((await as(u.agent, `select agency_may_message($1, $2) ok`, [agencyId, a])).rows[0].ok, false);
  });
  await check('F9-3 menor: la conversación de la agencia empieza esperando a la familia y no se escribe hasta que se abre', async () => {
    const teen = await mkUser('msg-menor', 'athlete', 16); const dad = await mkUser('msg-padre', 'parent', 47);
    const tk = (await as(dad, `insert into parent_athlete_links (parent_id, invited_by) values ($1, $1) returning invitation_token`, [dad])).rows[0].invitation_token;
    await as(teen, `select accept_family_invitation($1)`, [tk]);
    await as(dad, `select representation_invite($1, $2)`, [agencyId, teen]);
    const r = await repRequest(u.agent, agencyId, teen);
    await as(teen, `select representation_respond($1, true)`, [r]);
    await as(dad, `select representation_guardian_decide($1, true)`, [r]);
    const req = (await as(u.agent, `insert into contact_requests (organization_id, requested_by, athlete_id, message) values ($1, $2, $3, 'Plan de la temporada') returning id, status`, [agencyId, u.agent, teen])).rows[0];
    eq(req.status, 'pending_guardian', 'la familia primero');
    await expectError(() => as(u.agent, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Hola')`, [req.id, u.agent]), /conversation_not_open|row-level security/);
    eq((await as(dad, `select count(*)::int n from contact_requests where id = $1`, [req.id])).rows[0].n, 1, 'la familia ve la conversación');
  });
  await check('F9-4 lo interno de la agencia no llega al atleta, a la familia ni a otra agencia', async () => {
    eq((await as(u.adult, `select count(*)::int n from agency_athlete_notes`)).rows[0].n, 0, 'atleta');
    eq((await as(agent2, `select count(*)::int n from agency_athlete_notes where agency_id = $1`, [agencyId])).rows[0].n, 0, 'otra agencia');
    eq((await as(u.adult, `select count(*)::int n from recruiting_case_activities a join recruiting_cases c on c.id = a.case_id where c.shared_with_athlete = false`)).rows[0].n, 0, 'actividad no compartida');
  });
  await check('F9-5 el documento sigue siendo del atleta: la agencia no puede crearlo ni cambiarlo por su cuenta', async () => {
    await expectError(() => as(u.agent, `insert into athlete_documents (athlete_id, kind, title, storage_path) values ($1, 'transcript', 'Notas', $2)`, [u.adult, `${u.adult}/x.pdf`]), /row-level security|permission denied/);
    eq((await as(u.agent, `update athlete_documents set title = 'cambiado' where athlete_id = $1`, [u.adult])).rowCount, 0);
  });

  // ---------------------------------------------------------------- Ciclo 1 · Importar cartera e invitar a reclamarla
  results.push('\nCiclo 1: la agencia importa su cartera y cada atleta la reclama con un enlace');
  await check('C1-1 la agencia crea invitaciones; solo guarda el hash; otra agencia y el atleta no las ven', async () => {
    const inv = (await as(u.agent, `select * from agency_invite_create($1, 'Lucía Marín', 'lucia@example.com', 'Baloncesto', 2027)`, [agencyId])).rows[0];
    eq(inv.token.length, 64, 'token de 64 hex');
    const row = (await as(u.agent, `select token_hash, status from agency_athlete_invites where id = $1`, [inv.id])).rows[0];
    eq(row.status, 'sent'); eq(row.token_hash === inv.token, false, 'no guarda el token en claro');
    eq((await as(agent2, `select count(*)::int n from agency_athlete_invites where agency_id = $1`, [agencyId])).rows[0].n, 0, 'otra agencia');
    eq((await as(u.adult, `select count(*)::int n from agency_athlete_invites`)).rows[0].n, 0, 'atleta');
    eq((await as(null, `select count(*)::int n from agency_athlete_invites`).catch(() => ({ rows: [{ n: 0 }] }))).rows[0].n, 0, 'anónimo');
  });
  await check('C1-2 nadie escribe la tabla directamente ni crea invitaciones de otra agencia', async () => {
    await expectError(() => as(u.agent, `insert into agency_athlete_invites (agency_id, invited_by, full_name, token_hash) values ($1, $2, 'X', 'h')`, [agencyId, u.agent]), /permission denied|row-level security/);
    await expectError(() => as(agent2, `select * from agency_invite_create($1, 'Intruso')`, [agencyId]), /not_allowed/);
    await expectError(() => as(u.adult, `select * from agency_invite_create($1, 'Atleta')`, [agencyId]), /not_allowed/);
  });
  await check('C1-3 el atleta reclama: se abre la invitación de representación y la agencia ya puede proponer', async () => {
    const a = await mkUser('claim-adulta', 'athlete', 20);
    const inv = (await as(u.agent, `select * from agency_invite_create($1, 'Claim Adulta')`, [agencyId])).rows[0];
    const pv = (await as(null, `select * from agency_invite_preview($1)`, [inv.token])).rows[0];
    eq(pv.valid, true); eq(pv.agency_name, 'Top Agency');
    await as(a, `select * from agency_invite_preview($1)`, [inv.token]);
    eq((await as(u.agent, `select status from agency_athlete_invites where id = $1`, [inv.id])).rows[0].status, 'opened', 'vista');
    await as(a, `select agency_invite_claim($1)`, [inv.token]);
    eq((await as(u.agent, `select status from agency_athlete_invites where id = $1`, [inv.id])).rows[0].status, 'claimed');
    eq((await as(a, `select count(*)::int n from representation_invitations where agency_id = $1 and athlete_id = $2 and status = 'open'`, [agencyId, a])).rows[0].n, 1);
    const r = await repRequest(u.agent, agencyId, a);
    eq(typeof r, 'string', 'propuesta creada');
    await expectError(() => as(a, `select agency_invite_claim($1)`, [inv.token]), /invitation_invalid/);
  });
  await check('C1-4 solo una cuenta de atleta reclama; un enlace revocado o reemitido deja de valer', async () => {
    const inv = (await as(u.agent, `select * from agency_invite_create($1, 'Revocable')`, [agencyId])).rows[0];
    await expectError(() => as(u.parent, `select agency_invite_claim($1)`, [inv.token]), /athlete_role_required/);
    const fresh = (await as(u.agent, `select agency_invite_reissue($1) t`, [inv.id])).rows[0].t;
    const a = await mkUser('claim-viejo', 'athlete', 22);
    await expectError(() => as(a, `select agency_invite_claim($1)`, [inv.token]), /invitation_invalid/);
    await as(u.agent, `select agency_invite_revoke($1)`, [inv.id]);
    await expectError(() => as(a, `select agency_invite_claim($1)`, [fresh]), /invitation_invalid/);
    eq((await as(null, `select valid from agency_invite_preview($1)`, [fresh])).rows[0].valid, false);
  });

  // ---------------------------------------------------------------- Ciclo 2 · Escribir a coaches y saber quién responde
  results.push('\nCiclo 2: la agencia escribe al coach desde el proceso y registra la respuesta');
  const OUT_PERMS = [...BASIC_PERMS, 'organization.contact'];
  const C2 = await mkUser('c2-adulta', 'athlete', 20);
  await as(C2, `select representation_invite($1, $2)`, [agencyId, C2]);
  const repC2 = await repRequest(u.agent, agencyId, C2, { perms: OUT_PERMS });
  await as(C2, `select representation_respond($1, true)`, [repC2]);
  const caseC2 = (await as(u.agent, `insert into recruiting_cases (agency_id, athlete_id, institution_name, sport_id, cycle, stage) values ($1, $2, 'Coach State University', 'basketball', '2027-28', 'approved_to_contact') returning id`, [agencyId, C2])).rows[0].id;
  const outCreate = (who, c, email = 'coach@state.edu') => as(who, `select * from case_outreach_create($1, null, $2, 'Prospect: guard, class of 2027', 'Hi Coach, sharing a profile for your review.')`, [c, email]);
  let outId; let outToken;
  await check('C2-1 la agencia prepara el email con enlace al Passport; el atleta ve el enlace en su lista', async () => {
    const r = (await outCreate(u.agent, caseC2)).rows[0];
    outId = r.id; outToken = r.token;
    eq(outToken.length, 64, 'token');
    eq((await as(C2, `select count(*)::int n from recruiting_links where athlete_id = $1 and label = 'Coach · Coach State University'`, [C2])).rows[0].n, 1, 'el atleta lo ve');
    eq((await as(u.agent, `select status from case_outreach where id = $1`, [outId])).rows[0].status, 'draft');
  });
  await check('C2-2 otra agencia, el atleta y nadie directamente: ni ven ni escriben', async () => {
    eq((await as(agent2, `select count(*)::int n from case_outreach`)).rows[0].n, 0, 'otra agencia');
    eq((await as(C2, `select count(*)::int n from case_outreach`)).rows[0].n, 0, 'atleta');
    eq((await as(agent2, `select count(*)::int n from case_outreach_list($1)`, [caseC2])).rows[0].n, 0, 'lista ajena');
    await expectError(() => outCreate(agent2, caseC2), /not_allowed/);
    await expectError(() => as(agent2, `select case_outreach_mark($1, 'sent')`, [outId]), /not_allowed/);
    await expectError(() => as(u.agent, `insert into case_outreach (case_id, agency_id, to_email, subject, body) values ($1, $2, 'a@b.co', 'Hola', 'Cuerpo de prueba')`, [caseC2, agencyId]), /permission denied|row-level security/);
    await expectError(() => as(u.agent, `update case_outreach set status = 'replied' where id = $1`, [outId]).then((r) => { if (r.rowCount) throw new Error('actualizó'); throw new Error('row-level security'); }), /permission denied|row-level security/);
  });
  await check('C2-3 enviado → contactado; abre el coach; respuesta → respuesta recibida; todo en el historial', async () => {
    eq((await as(u.agent, `select case_outreach_mark($1, 'sent') s`, [outId])).rows[0].s, 'sent');
    eq((await as(u.agent, `select stage from recruiting_cases where id = $1`, [caseC2])).rows[0].stage, 'contacted');
    await as(null, `select * from get_recruiting_card($1)`, [outToken]);
    const l = (await as(u.agent, `select * from case_outreach_list($1)`, [caseC2])).rows[0];
    eq(l.views, 1, 'aperturas'); eq(l.link_active, true);
    await expectError(() => as(u.agent, `select case_outreach_mark($1, 'sent')`, [outId]), /invalid_transition/);
    await as(u.agent, `select case_outreach_mark($1, 'replied', 'Quiere ver un partido completo')`, [outId]);
    eq((await as(u.agent, `select stage from recruiting_cases where id = $1`, [caseC2])).rows[0].stage, 'response_received');
    eq((await as(u.agent, `select count(*)::int n from recruiting_case_activities where case_id = $1 and kind = 'email'`, [caseC2])).rows[0].n, 2, 'dos emails en el historial');
  });
  await check('C2-3b interés de los programas: la agencia ve las aperturas de todos sus envíos; otra agencia, el atleta y anónimo, nada', async () => {
    const mine = (await as(u.agent, `select * from agency_outreach_interest()`)).rows.find((r) => r.id === outId);
    eq(Boolean(mine), true, 'mi envío aparece');
    eq(mine.views, 1, 'aperturas'); eq(mine.case_id, caseC2, 'proceso'); eq(mine.athlete_id, C2, 'atleta');
    eq(mine.institution_name, 'Coach State University', 'programa'); eq(mine.status, 'replied', 'estado'); eq(mine.link_active, true, 'enlace activo');
    eq(Boolean(mine.last_viewed_at), true, 'última apertura');
    eq((await as(agent2, `select count(*)::int n from agency_outreach_interest() where id = $1`, [outId])).rows[0].n, 0, 'otra agencia');
    eq((await as(C2, `select count(*)::int n from agency_outreach_interest()`)).rows[0].n, 0, 'el atleta no es miembro de la agencia');
    await expectError(() => as(null, `select * from agency_outreach_interest()`), /permission denied/);
    // Misma frontera que la ficha del proceso: cada persona ve aquí exactamente los envíos que case_outreach_list le da
    // (miembros de la agencia sin acceso al proceso, otra agencia, el atleta).
    for (const who of [u.agent, agent2, u.coach2, C2]) {
      const here = (await as(who, `select count(*)::int n from agency_outreach_interest() where case_id = $1`, [caseC2])).rows[0].n;
      const there = (await as(who, `select count(*)::int n from case_outreach_list($1)`, [caseC2])).rows[0].n;
      eq(here, there, `paridad con case_outreach_list (${who === u.agent ? 'agencia' : who === agent2 ? 'otra agencia' : who === u.coach2 ? 'miembro de la agencia' : 'atleta'})`);
    }
  });
  await check('C2-4 sin permiso de contacto, sin aprobar o sin representación: no se prepara', async () => {
    const D = await mkUser('c2-sinperm', 'athlete', 21);
    await as(D, `select representation_invite($1, $2)`, [agencyId, D]);
    await as(D, `select representation_respond($1, true)`, [await repRequest(u.agent, agencyId, D)]);
    const cD = (await as(u.agent, `insert into recruiting_cases (agency_id, athlete_id, institution_name, sport_id, cycle, stage) values ($1, $2, 'Otra State', 'basketball', '2027-28', 'approved_to_contact') returning id`, [agencyId, D])).rows[0].id;
    await expectError(() => outCreate(u.agent, cD), /contact_permission_required/);
    const cR = (await as(u.agent, `insert into recruiting_cases (agency_id, athlete_id, institution_name, sport_id, cycle) values ($1, $2, 'Research U', 'basketball', '2027-28') returning id`, [agencyId, C2])).rows[0].id;
    await expectError(() => outCreate(u.agent, cR), /not_approved_to_contact/);
    await expectError(() => outCreate(u.agent, caseC2, 'no-es-un-email'), /email_invalid/);
    const draft = (await outCreate(u.agent, caseC2)).rows[0].id;
    await as(C2, `select representation_end($1, 'Fin de la prueba')`, [repC2]);
    await expectError(() => as(u.agent, `select case_outreach_mark($1, 'sent')`, [draft]), /representation_required|not_allowed|contact_permission_required/);
  });

  // ---------------------------------------------------------------- Ciclo 3 · Declaración de tarifas y cupo fundador
  results.push('\nCiclo 3: declaración de tarifas auditable y cupo fundador de 15 agencias');
  await check('C3-1 la agencia declara sus tarifas; el atleta lo ve; nadie lo edita; otra agencia y el atleta no declaran', async () => {
    const F = await mkUser('c3-adulta', 'athlete', 22);
    await as(F, `select representation_invite($1, $2)`, [agencyId, F]);
    const rep = await repRequest(u.agent, agencyId, F);
    const id = (await as(u.agent, `select representation_attest_fees($1) id`, [rep])).rows[0].id;
    eq((await as(u.agent, `select representation_attest_fees($1) id`, [rep])).rows[0].id, id, 'idempotente');
    const row = (await as(F, `select statement, statement_version from representation_fee_attestations where representation_id = $1`, [rep])).rows[0];
    eq(row.statement_version, '2026-11'); eq(/no dependen de que el atleta consiga una beca/.test(row.statement), true, 'texto canónico');
    eq((await as(agent2, `select count(*)::int n from representation_fee_attestations where id = $1`, [id])).rows[0].n, 0, 'otra agencia');
    await expectError(() => as(agent2, `select representation_attest_fees($1)`, [rep]), /not_allowed/);
    await expectError(() => as(F, `select representation_attest_fees($1)`, [rep]), /not_allowed/);
    await expectError(() => as(u.agent, `select representation_attest_fees($1, '1999-01')`, [rep]), /unknown_statement/);
    await expectError(() => as(u.agent, `insert into representation_fee_attestations (representation_id, agency_id, athlete_id, statement_version, statement) values ($1, $2, $3, '2026-11', 'Texto inventado por la agencia')`, [rep, agencyId, F]), /permission denied|row-level security/);
    await expectError(() => db.query(`update representation_fee_attestations set statement = 'Cambiado después de firmar' where id = $1`, [id]), /attestation_append_only/);
  });
  await check('C3-2 cupo fundador: contador público; la versión fundadora solo si el pago la pide; «subscription_started» una vez', async () => {
    const before = (await as(null, `select * from agency_founder_status()`)).rows[0];
    eq(before.cap, 15);
    eq((await as(u.agent, `select price_cents, founder from checkout_plan('agent_solo')`)).rows[0].price_cents, before.remaining > 0 ? 4700 : 7900, 'precio según cupo');
    eq((await as(u.agent, `select price_cents from checkout_plan('agent_scale')`)).rows[0].price_cents, 44900, 'sin programa fundador');
    await expectError(() => as(null, `select * from checkout_plan('agent_solo')`), /permission denied/);
    const ag = await mkUser('c3-agencia', 'agent', 40);
    const org = (await as(ag, `insert into organizations (name, type, created_by) values ('Founder Agency', 'agency', $1) returning id`, [ag])).rows[0].id;
    const a = (await as(ag, `select billing_account_ensure($1) id`, [org])).rows[0].id;
    await svc(`select billing_set_customer($1, 'cus_founder_1')`, [a]);
    const evs0 = (await db.query(`select count(*)::int n from product_events where event = 'subscription_started'`)).rows[0].n;
    const sub = { id: 'sub_founder_1', customer: 'cus_founder_1', status: 'trialing', metadata: { plan_code: 'agent_solo', plan_version: '3' }, items: { data: [{ quantity: 1 }] }, current_period_start: T0, current_period_end: T0 + 2592000 };
    await svc(`select billing_apply_event($1::jsonb)`, [ev('evt_c3_1', 'customer.subscription.created', T0, sub)]);
    await svc(`select billing_apply_event($1::jsonb)`, [ev('evt_c3_2', 'customer.subscription.updated', T0 + 10, { ...sub, status: 'active', metadata: { plan_code: 'agent_solo' } })]);
    eq((await db.query(`select plan_version from subscriptions where stripe_subscription_id = 'sub_founder_1'`)).rows[0].plan_version, 3, 'conserva la versión fundadora');
    eq((await as(null, `select taken from agency_founder_status()`)).rows[0].taken, before.taken + 1);
    eq((await db.query(`select count(*)::int n from product_events where event = 'subscription_started'`)).rows[0].n, evs0 + 1, 'un solo evento');
    const sub2 = { id: 'sub_std_1', customer: 'cus_founder_1', status: 'active', metadata: { plan_code: 'agent_team' }, items: { data: [{ quantity: 1 }] }, current_period_start: T0, current_period_end: T0 + 2592000 };
    await svc(`select billing_apply_event($1::jsonb)`, [ev('evt_c3_3', 'customer.subscription.created', T0, sub2)]);
    const std = (await db.query(`select s.plan_version, c.price_cents from subscriptions s join plan_catalog c on c.code = s.plan_code and c.version = s.plan_version where s.stripe_subscription_id = 'sub_std_1'`)).rows[0];
    eq(std.plan_version, 4); eq(std.price_cents, 19900, 'tarifa sin cupo');
    await svc(`select billing_apply_event($1::jsonb)`, [ev('evt_c3_4', 'customer.subscription.deleted', T0 + 20, { ...sub, status: 'canceled' })]);
    eq((await as(null, `select taken from agency_founder_status()`)).rows[0].taken, before.taken, 'una baja libera la plaza');
  });

  // ---------------------------------------------------------------- Fase 1 · Confianza para el piloto
  results.push('\nFase 1: un menor no puede ser tutor ni tener roles de adulto');
  const mkAged = async (name, age) => {
    const id = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, `${name}-${id.slice(0, 6)}@f1.test`, { display_name: name }]);
    await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [id, yearsAgo(age)]);
    return id;
  };
  await check('F1-1 un menor no se da roles de adulto por la API; un adulto sí', async () => {
    const teen = await mkAged('f1-teen', 16);
    for (const role of ['parent', 'agent', 'brand', 'coach']) {
      await expectError(() => as(teen, `insert into user_roles (user_id, role) values ($1, $2)`, [teen, role]), /adult_role_required/);
    }
    await as(teen, `insert into user_roles (user_id, role) values ($1, 'athlete')`, [teen]);
    const adult = await mkAged('f1-adult', 40);
    await as(adult, `insert into user_roles (user_id, role) values ($1, 'parent')`, [adult]);
  });
  await check('F1-2 una segunda cuenta menor no puede aceptar ser tutora (ni con el rol puesto a mano)', async () => {
    const kid = await mkAged('f1-kid', 15);
    await db.query(`insert into user_roles (user_id, role) values ($1, 'athlete')`, [kid]);
    await db.query(`insert into athlete_profiles (user_id, sport_id, graduation_year) values ($1, 'basketball', 2029)`, [kid]);
    const fakeParent = await mkAged('f1-fake', 16);
    await db.query(`insert into user_roles (user_id, role) values ($1, 'parent')`, [fakeParent]); // rol heredado de antes del cambio
    const tok = (await as(kid, `select invitation_token t from parent_athlete_links where id = (select create_family_invitation('legal_guardian'))`).catch(() => ({ rows: [] }))).rows[0]?.t
      ?? (await db.query(`insert into parent_athlete_links (athlete_id, invited_by, status, relationship, invitation_token, expires_at)
            values ($1, $1, 'pending', 'legal_guardian', md5(random()::text) || md5(random()::text), now() + interval '7 days') returning invitation_token t`, [kid])).rows[0].t;
    await expectError(() => as(fakeParent, `select accept_family_invitation($1)`, [tok]), /guardian_must_be_adult/);
    await expectError(() => db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given)
      values ($1, $1, $1, 'approved', now(), 'legal_guardian', true)`, [kid]), /guardian_cannot_be_self/);
  });
  await check('F1-3 un vínculo antiguo con tutor menor ya no da permisos', async () => {
    const kid = await mkAged('f1-kid2', 15);
    const teenG = await mkAged('f1-teen-guardian', 17);
    await db.query(`set session_replication_role = replica`); // simula un vínculo creado antes del cambio
    await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given, verification_status)
      values ($1, $2, $1, 'approved', now(), 'legal_guardian', true, 'athlete_confirmed')`, [teenG, kid]);
    await db.query(`set session_replication_role = origin`);
    eq((await as(teenG, `select is_guardian_of($1) g`, [kid])).rows[0].g, false, 'no es tutor');
    eq((await as(teenG, `select has_family_link($1, 'active') g`, [kid])).rows[0].g, false, 'sin permisos de familia');
    eq((await db.query(`select minor_has_active_family($1) g`, [kid])).rows[0].g, false, 'el menor sigue sin familia activa');
  });

  results.push('\nFase 2: los límites de plan se cumplen y no hay periodo gratis general');
  // Inserta con sesión (auth.uid()) pero sin RLS, para probar los triggers de límite aislados de las políticas.
  const withSession = async (userId, sql, params = []) => {
    await db.query('begin');
    try {
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: userId, role: 'authenticated' })]);
      const r = await db.query(sql, params); await db.query('commit'); return r;
    } catch (e) { await db.query('rollback'); throw e; }
  };
  const mkAgency = async (name) => {
    const owner = await mkAged(`${name}-owner`, 40);
    await as(owner, `insert into user_roles (user_id, role) values ($1, 'agent')`, [owner]);
    const org = (await as(owner, `insert into organizations (name, type, created_by) values ($1, 'agency', $2) returning id`, [name, owner])).rows[0].id;
    return { owner, org };
  };
  const addInvites = (org, by, n) => db.query(`insert into agency_athlete_invites (agency_id, invited_by, full_name, token_hash)
    select $1, $2, 'Atleta ' || g, md5(random()::text || g) from generate_series(1, $3) g`, [org, by, n]);
  const expireTrial = (org) => db.query(`insert into agency_trials (organization_id, ends_at) values ($1, now() - interval '1 day')
    on conflict (organization_id) do update set ends_at = excluded.ends_at`, [org]);
  await check('P2-1 sin «gratis hasta 2027»: una agencia nueva tiene 30 días de prueba con el plan Agencia; solo sus miembros ven el estado', async () => {
    eq((await db.query(`select count(*)::int n from plan_catalog where free_until is not null`)).rows[0].n, 0, 'free_until');
    const { owner, org } = await mkAgency('P2 Trial Agency');
    const st = (await as(owner, `select * from agency_plan_status($1)`, [org])).rows[0];
    eq(st.source, 'trial'); eq(st.athletes_limit, 100); eq(st.seats_limit, 5); eq(st.seats_used, 1);
    const days = Math.round((new Date(st.trial_ends_at) - Date.now()) / 86400000);
    eq(days >= 29 && days <= 30, true, `prueba de 30 días (${days})`);
    const outsider = await mkAged('p2-outsider', 40);
    await expectError(() => as(outsider, `select * from agency_plan_status($1)`, [org]), /not_allowed/);
    await expectError(() => as(null, `select * from agency_plan_status($1)`, [org]), /permission denied/);
    await expectError(() => as(owner, `select agency_plan_features($1)`, [org]), /permission denied/);
    await expectError(() => as(owner, `insert into agency_trials (organization_id, ends_at) values ($1, now() + interval '5 years')`, [org]), /permission denied|row-level security/);
  });
  await check('P2-2 atletas: al llegar al límite no se añade ninguno más (propuestas + invitaciones); sin plan, nada nuevo; nada se borra', async () => {
    const { owner, org } = await mkAgency('P2 Athletes Agency');
    await addInvites(org, owner, 99);
    await withSession(owner, `insert into agency_athlete_invites (agency_id, invited_by, full_name, token_hash) values ($1, $2, 'Número 100', md5(random()::text))`, [org, owner]);
    await expectError(() => withSession(owner, `insert into agency_athlete_invites (agency_id, invited_by, full_name, token_hash) values ($1, $2, 'Número 101', md5(random()::text))`, [org, owner]), /plan_athlete_limit/);
    const ath = await mkAged('p2-ath', 22);
    await db.query(`insert into user_roles (user_id, role) values ($1, 'athlete')`, [ath]);
    await db.query(`insert into athlete_profiles (user_id, sport_id, graduation_year) values ($1, 'basketball', 2027)`, [ath]);
    await expectError(() => withSession(owner, `insert into agent_representations (agency_id, agent_id, athlete_id) values ($1, $2, $3)`, [org, owner, ath]), /plan_athlete_limit/);
    const { owner: o2, org: org2 } = await mkAgency('P2 Expired Agency');
    await expireTrial(org2);
    eq((await as(o2, `select source from agency_plan_status($1)`, [org2])).rows[0].source, 'none');
    await expectError(() => withSession(o2, `insert into agency_athlete_invites (agency_id, invited_by, full_name, token_hash) values ($1, $2, 'Nuevo', md5(random()::text))`, [org2, o2]), /plan_athlete_limit/);
    eq((await db.query(`select count(*)::int n from agency_athlete_invites where agency_id = $1`, [org])).rows[0].n, 100, 'lo existente se conserva');
  });
  await check('P2-3 puestos: la agencia no pasa de los puestos de su plan; quien la crea siempre entra; una suscripción manda sobre la prueba', async () => {
    const { owner, org } = await mkAgency('P2 Seats Agency');
    for (let i = 0; i < 4; i++) {
      const m = await mkAged(`p2-member-${i}`, 30);
      await withSession(owner, `insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'recruiter')`, [org, m]);
    }
    const sixth = await mkAged('p2-member-6', 30);
    await expectError(() => withSession(owner, `insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'recruiter')`, [org, sixth]), /plan_seat_limit/);
    // Con el plan Agente (1 puesto) contratado y la prueba acabada, ni siquiera cabe un segundo.
    const { owner: o2, org: org2 } = await mkAgency('P2 Solo Agency');
    await expireTrial(org2);
    const acct = (await db.query(`insert into billing_accounts (organization_id) values ($1) returning id`, [org2])).rows[0].id;
    await db.query(`insert into subscriptions (billing_account_id, plan_code, plan_version, status) values ($1, 'agent_solo', 4, 'active')`, [acct]);
    const st = (await as(o2, `select * from agency_plan_status($1)`, [org2])).rows[0];
    eq(st.source, 'subscription'); eq(st.plan_code, 'agent_solo'); eq(st.athletes_limit, 25); eq(st.seats_limit, 1);
    const second = await mkAged('p2-solo-2', 30);
    await expectError(() => withSession(o2, `insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'recruiter')`, [org2, second]), /plan_seat_limit/);
    // Una agencia cuya prueba ya acabó al crearse sigue pudiendo tener a su creador.
    const { owner: o3 } = await mkAgency('P2 Founder Always In');
    eq(typeof o3, 'string');
  });
  await check('P2-4 ampliar la prueba: solo administración, con motivo y tope de 90 días; queda auditado', async () => {
    const { owner, org } = await mkAgency('P2 Extend Agency');
    await expireTrial(org);
    await expectError(() => as(owner, `select admin_agency_trial_extend($1, 30, 'Piloto ampliado')`, [org]), /not_allowed/);
    await expectError(() => as(u.admin, `select admin_agency_trial_extend($1, 120, 'Demasiado tiempo')`, [org]), /invalid_days/);
    await expectError(() => as(u.admin, `select admin_agency_trial_extend($1, 30, '')`, [org]), /reason_required/);
    await as(u.admin, `select admin_agency_trial_extend($1, 30, 'Piloto ampliado hasta tener Stripe live')`, [org]);
    eq((await as(owner, `select source from agency_plan_status($1)`, [org])).rows[0].source, 'trial');
    eq((await db.query(`select count(*)::int n from audit_logs where action = 'agency_trial_extended' and entity_id = $1`, [org])).rows[0].n, 1, 'auditado');
  });

  results.push('\nFase 5: solo un tutor verificado decide por un menor');
  {
    // Vuelve el comportamiento real: sin declaración automática, comprobaciones de verdad y revisión humana (piloto).
    await db.query(`alter table public.parent_athlete_links disable trigger test_autoverify_guardian`);
    const mig = readFileSync(join(migDir, '20261220000100_phase5_guardian_verification.sql'), 'utf8');
    await db.query(mig.match(/create or replace function public\.guardian_auto_checks[\s\S]*?\$\$;/)[0]);
    await db.query(`update public.feature_flags set enabled = false where key = 'guardian_auto_verify'`);

    const person = async (name, age, { confirmed = true } = {}) => {
      const id = randomUUID();
      await db.query(`insert into auth.users (id, email, raw_user_meta_data${confirmed ? ', email_confirmed_at' : ''}) values ($1, $2, $3${confirmed ? ', now()' : ''})`,
        [id, `${name}-${id.slice(0, 6)}@p5.test`, { display_name: name }]);
      await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, current_date - make_interval(years => $2))`, [id, age]);
      return id;
    };
    const kid = await person('p5-kid', 15);
    await db.query(`insert into user_roles (user_id, role) values ($1, 'athlete')`, [kid]);
    await db.query(`insert into athlete_profiles (user_id, sport_id, graduation_year, profile_visibility) values ($1, 'basketball', 2029, 'members')`, [kid]);
    const mum = await person('p5-mum', 44);
    await db.query(`insert into user_roles (user_id, role) values ($1, 'parent')`, [mum]);
    const mumLink = (await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given)
      values ($1, $2, $2, 'approved', now(), 'mother', true) returning id`, [mum, kid])).rows[0].id;
    const clubOwner = await person('p5-club', 40);
    const club = (await db.query(`insert into organizations (name, type, created_by, verification_status, verified_by) values ('P5 Club', 'club', $1, 'verified', $2) returning id`, [clubOwner, u.admin])).rows[0].id;
    await db.query(`insert into user_roles (user_id, role) values ($1, 'coach') on conflict do nothing`, [clubOwner]);
    await db.query(`insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'admin') on conflict do nothing`, [club, clubOwner]);
    const contact = async () => {
      await db.query('begin');
      try {
        await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: clubOwner, role: 'authenticated' })]);
        const r = await db.query(`insert into contact_requests (organization_id, athlete_id, message) values ($1, $2, 'Queremos invitarte a una prueba de la temporada que viene.') returning id, status`, [club, kid]);
        await db.query('commit');
        eq(r.rows[0].status, 'pending_guardian', 'con un menor empieza esperando a la familia');
        return r;
      } catch (e) { await db.query('rollback'); throw e; }
    };
    const sessionInsertConsent = async (actor, granted) => {
      await db.query('begin');
      try {
        await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: actor, role: 'authenticated' })]);
        await db.query(`insert into consents (user_id, guardian_id, purpose, document_version, granted) values ($1, $2, 'trial_participation', 'p5', $3)`, [kid, actor, granted]);
        await db.query('commit');
      } catch (e) { await db.query('rollback'); throw e; }
    };

    await check('P5-1 vínculo aprobado sin verificar: ve lo compartido, pero no decide por el menor (rechazar sí)', async () => {
      eq((await as(mum, `select guardian_verification_state($1) s`, [mumLink])).rows[0].s, 'needs_attestation');
      eq((await as(mum, `select is_guardian_of($1) g`, [kid])).rows[0].g, false, 'no actúa por el menor');
      eq((await as(mum, `select has_family_link($1, 'view_profile') v`, [kid])).rows[0].v, true, 'sigue viendo');
      const r1 = (await contact()).rows[0].id;
      await expectError(() => as(mum, `update contact_requests set status = 'pending' where id = $1`, [r1]), /guardian_verification_required/);
      await as(mum, `update contact_requests set status = 'declined' where id = $1`, [r1]);
      eq((await db.query(`select status from contact_requests where id = $1`, [r1])).rows[0].status, 'declined', 'rechazar siempre se puede');
      await expectError(() => sessionInsertConsent(mum, true), /guardian_verification_required/);
      await sessionInsertConsent(mum, false);
    });

    await check('P5-2 declaración: solo el tutor del vínculo, versión vigente y parentesco de tutor; nadie la escribe a mano', async () => {
      const stranger = await person('p5-stranger', 45);
      await expectError(() => as(stranger, `select guardian_attest($1, guardian_statement_version())`, [mumLink]), /not_found/);
      await expectError(() => as(mum, `select guardian_attest($1, 'guardian-2020-01')`, [mumLink]), /statement_outdated/);
      const aunt = await person('p5-aunt', 50);
      const auntLink = (await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship)
        values ($1, $2, $2, 'approved', now(), 'other_family') returning id`, [aunt, kid])).rows[0].id;
      await expectError(() => as(aunt, `select guardian_attest($1, guardian_statement_version())`, [auntLink]), /relationship_not_guardian/);
      await expectError(() => as(mum, `insert into guardian_attestations (link_id, parent_id, athlete_id, statement_version, relationship) values ($1, $2, $3, 'guardian-2026-11', 'mother')`, [mumLink, mum, kid]), /permission denied/);
      eq((await as(mum, `select guardian_attest($1, guardian_statement_version()) s`, [mumLink])).rows[0].s, 'pending_review', 'piloto: revisión humana');
      eq((await as(kid, `select count(*)::int n from guardian_attestations where link_id = $1`, [mumLink])).rows[0].n, 1, 'el menor la ve');
      eq((await as(stranger, `select count(*)::int n from guardian_attestations where link_id = $1`, [mumLink])).rows[0].n, 0, 'nadie más');
      eq((await as(mum, `select is_guardian_of($1) g`, [kid])).rows[0].g, false, 'declarar no basta en el piloto');
    });

    await check('P5-3 revisión: solo administración, con motivo; al aprobar, el tutor decide y queda auditado', async () => {
      await expectError(() => as(mum, `select * from guardian_review_queue()`), /not_allowed/);
      const q = (await as(u.admin, `select * from guardian_review_queue()`)).rows.find((r) => r.link_id === mumLink);
      eq(Boolean(q), true, 'en la cola');
      eq(Object.keys(q).includes('date_of_birth'), false, 'sin edades');
      await expectError(() => as(mum, `select guardian_review($1, true, 'Me apruebo a mí misma')`, [mumLink]), /not_allowed/);
      await expectError(() => as(u.admin, `select guardian_review($1, true, 'corto')`, [mumLink]), /reason_required/);
      eq((await as(u.admin, `select guardian_review($1, true, 'Videollamada con la madre y el club: confirmado') s`, [mumLink])).rows[0].s, 'verified');
      eq((await as(mum, `select guardian_verification_state($1) s`, [mumLink])).rows[0].s, 'verified');
      eq((await as(mum, `select is_guardian_of($1) g`, [kid])).rows[0].g, true);
      const r2 = (await contact()).rows[0].id;
      await as(mum, `update contact_requests set status = 'pending' where id = $1`, [r2]);
      await sessionInsertConsent(mum, true);
      eq((await db.query(`select count(*)::int n from audit_logs where action = 'guardian_verified' and entity_id = $1`, [mumLink])).rows[0].n, 1, 'auditado');
    });

    await check('P5-4 verificación automática (flag): solo con email confirmado, tutor ≥ 25 años y ≥ 16 años mayor; si no, a revisión', async () => {
      await db.query(`update public.feature_flags set enabled = true where key = 'guardian_auto_verify'`);
      try {
        const mk = async (age, opts) => {
          const g = await person('p5-g', age, opts);
          const l = (await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship)
            values ($1, $2, $2, 'approved', now(), 'father') returning id`, [g, kid])).rows[0].id;
          return (await as(g, `select guardian_attest($1, guardian_statement_version()) s`, [l])).rows[0].s;
        };
        eq(await mk(45), 'verified', 'pasa las comprobaciones');
        eq(await mk(23), 'pending_review', 'demasiado joven para ser tutor sin revisión');
        eq(await mk(45, { confirmed: false }), 'pending_review', 'email sin confirmar');
      } finally {
        await db.query(`update public.feature_flags set enabled = false where key = 'guardian_auto_verify'`);
      }
    });

    await check('P5-5 rechazo: restringe el vínculo (deja de ver y de decidir); con un atleta adulto no hace falta verificación', async () => {
      const dad = await person('p5-dad', 47);
      const dadLink = (await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship)
        values ($1, $2, $2, 'approved', now(), 'father') returning id`, [dad, kid])).rows[0].id;
      await as(dad, `select guardian_attest($1, guardian_statement_version())`, [dadLink]);
      eq((await as(u.admin, `select guardian_review($1, false, 'No coincide con los datos del club') s`, [dadLink])).rows[0].s, 'restricted');
      eq((await as(dad, `select has_family_link($1, 'view_profile') v`, [kid])).rows[0].v, false, 'deja de ver');
      eq((await as(dad, `select is_guardian_of($1) g`, [kid])).rows[0].g, false, 'no decide');
      eq((await db.query(`select count(*)::int n from audit_logs where action = 'guardian_rejected' and entity_id = $1`, [dadLink])).rows[0].n, 1, 'auditado');
      const adultAth = await person('p5-adult', 20);
      const pa = await person('p5-pa', 50);
      const adultLink = (await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship)
        values ($1, $2, $2, 'approved', now(), 'mother') returning id`, [pa, adultAth])).rows[0].id;
      eq((await as(pa, `select guardian_verification_state($1) s`, [adultLink])).rows[0].s, 'not_required');
      await expectError(() => as(pa, `select guardian_attest($1, guardian_statement_version())`, [adultLink]), /not_required/);
    });
    await db.query(`alter table public.parent_athlete_links enable trigger test_autoverify_guardian`);
  }

  results.push('\nFase 6: privacidad fina');
  {
    const mk = async (name, age) => {
      const id = randomUUID();
      await db.query(`insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3, now())`, [id, `${name}-${id.slice(0, 6)}@p6.test`, { display_name: `${name} Test` }]);
      await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, current_date - make_interval(years => $2))`, [id, age]);
      await db.query(`insert into user_roles (user_id, role) values ($1, 'athlete')`, [id]);
      return id;
    };
    await check('F6-1 bloques privados: altura, objetivos y vídeo no se leen de la tabla; la función los da solo a quien puede', async () => {
      const a = await mk('p6-adult', 22);
      await db.query(`insert into athlete_profiles (user_id, sport_id, graduation_year, height_cm, weight_kg, league, target_divisions, intended_major, highlight_video_url,
          profile_visibility, sport_visibility, goals_visibility, videos_visibility)
        values ($1, 'basketball', 2026, 198, 92, 'EBA', '{ncaa_d1}', 'Business', 'https://youtu.be/abcdefgh', 'public', 'private', 'private', 'members')`, [a]);
      for (const who of [null, u.brand]) {
        await expectError(() => as(who, `select height_cm from athlete_profiles where user_id = $1`, [a]), /permission denied/);
        await expectError(() => as(who, `select target_divisions from athlete_profiles where user_id = $1`, [a]), /permission denied/);
        await expectError(() => as(who, `select * from athlete_profiles where user_id = $1`, [a]), /permission denied/);
        eq((await as(who, `select count(*)::int n from athlete_profiles where user_id = $1`, [a])).rows[0].n, 1, 'el perfil sí se ve');
      }
      const anon = (await as(null, `select * from athlete_block_fields($1)`, [a])).rows[0];
      eq(anon.height_cm, null, 'deportivo privado'); eq(anon.weight_kg, null); eq(anon.league, null);
      eq(Array.isArray(anon.target_divisions) ? anon.target_divisions.length : String(anon.target_divisions), Array.isArray(anon.target_divisions) ? 0 : '{}', 'objetivos privados');
      eq(anon.highlight_video_url, null, 'vídeo solo para miembros');
      const member = (await as(u.brand, `select * from athlete_block_fields($1)`, [a])).rows[0];
      eq(member.highlight_video_url, 'https://youtu.be/abcdefgh', 'un miembro ve el vídeo'); eq(member.height_cm, null);
      const own = (await as(a, `select * from athlete_block_fields($1)`, [a])).rows[0];
      eq(own.height_cm, 198, 'el titular lo ve todo'); eq(own.intended_major, 'Business');
      const dir = (await as(u.brand, `select height_cm, weight_kg, target_divisions, has_video from athlete_directory where user_id = $1`, [a])).rows[0];
      eq(dir.height_cm, null, 'el directorio aplica el bloque'); eq(dir.has_video, true);
      eq((await as(u.brand, `select count(*)::int n from athlete_directory where user_id = $1 and height_cm >= 190`, [a])).rows[0].n, 0, 'filtrar no revela el dato');
      await as(a, `update athlete_profiles set height_cm = 199 where user_id = $1`, [a]);
      eq((await db.query(`select height_cm from athlete_profiles where user_id = $1`, [a])).rows[0].height_cm, 199, 'el titular sigue editando');
    });
    await check('F6-2 con menores no pasan datos de contacto disfrazados («arroba», espacios, redes); los años sí', async () => {
      const hit = async (t) => (await as(u.adult, `select has_contact_data($1) h`, [t])).rows[0].h;
      for (const t of ['escríbeme a pepe arroba gmail punto com', 'pepe (at) gmail (dot) com', 'pepe @ gmail.com', 'llámame al 6 5 7 2 1 6 1 3 7',
                       'mi número: 657-21-61-37', '+34 657 216 137', 'búscame en insta', 'hablamos por wasap', 'PEPE[AT]GMAIL[DOT]COM']) {
        eq(await hit(t), true, t);
      }
      for (const t of ['Temporadas 2023 2024 2025 2026 en el mismo club', 'Nos vemos at home. Bien', 'Medía 1,98 y pesaba 92', 'El partido es el 12/10 a las 18:30',
                       'Promedió 15 puntos y 8 rebotes en 30 partidos']) {
        eq(await hit(t), false, t);
      }
    });
    await check('F6-3 la ficha /r/… de un menor no enseña académicos aunque sean «miembros»; la de un adulto sí', async () => {
      const kid = await mk('p6-kid', 15);
      const adult = await mk('p6-ad', 19);
      for (const x of [kid, adult]) {
        await db.query(`insert into athlete_profiles (user_id, sport_id, graduation_year, profile_visibility, academics_visibility) values ($1, 'basketball', 2028, 'members', 'members')`, [x]);
        await db.query(`insert into athlete_academics (athlete_id, gpa, gpa_scale, sat_score) values ($1, 3.6, 4.0, 1300)`, [x]);
      }
      const tok = async (x) => (await db.query(`insert into recruiting_links (athlete_id, label) values ($1, 'F6') returning token`, [x])).rows[0].token;
      const k = (await as(null, `select is_minor, gpa_4, sat_score from get_recruiting_card($1)`, [await tok(kid)])).rows[0];
      eq(k.is_minor, true); eq(k.gpa_4, null, 'menor sin GPA'); eq(k.sat_score, null, 'menor sin SAT');
      const ad = (await as(null, `select gpa_4, sat_score from get_recruiting_card($1)`, [await tok(adult)])).rows[0];
      eq(ad.sat_score, 1300, 'adulto con académicos compartidos');
    });
  }

  // ---------------------------------------------------------------- Embudo de lanzamiento · lista de espera de agencias
  results.push('\nEmbudo: lista de espera de agencias (doble opt-in, baja y RLS)');
  {
    const IP = (n) => n.toString(16).padStart(64, 'a');
    const submit = (email, ip = IP(1), consent = true, extra = {}) => as(null,
      `select waitlist_submit($1, 'Ana Pérez', 'Agencia Test', 'ES', '6-15', array['basketball','tennis'], 'es', $2, '2026-11', $3, $4) id`,
      [email, consent, ip, extra.analytics ?? false]).then((r) => r.rows[0].id);
    /** Lo que hace el servidor con la clave secreta (service_role, sin usuario). */
    const asService = async (sql, params = []) => {
      await db.query('begin');
      try {
        await db.query('set local role service_role');
        await db.query(`select set_config('request.jwt.claims', '{"role":"service_role"}', true)`);
        const r = await db.query(sql, params); await db.query('commit'); return r;
      } catch (e) { await db.query('rollback'); throw e; }
    };
    const issue = (lead) => asService(`select * from waitlist_issue_tokens($1)`, [lead]).then((r) => r.rows[0]);

    await check('WL-1 alta pública: sin consentimiento no entra; validación y límite por IP en la BD; no se guarda la IP', async () => {
      await expectError(() => submit('sin-consent@agencia.dev', IP(2), false), /consent_required/);
      await expectError(() => as(null, `select waitlist_submit('x@agencia.dev','Ana','Agencia','ES','6-15',array['golf'],'es',true,'2026-11',$1)`, [IP(2)]), /invalid_input/);
      await expectError(() => as(null, `select waitlist_submit('x@agencia.dev','Ana','Agencia','ES','6-15',array['tennis'],'es',true,'2026-11','127.0.0.1')`), /invalid_input/);
      const id = await submit('Lead@Agencia.dev', IP(3));
      eq(await submit('lead@agencia.dev', IP(3)), id, 'mismo correo, mismo lead (sin duplicados)');
      const row = (await db.query(`select status, email, email_status from waitlist_leads where id = $1`, [id])).rows[0];
      eq(row.status, 'pending'); eq(row.email, 'lead@agencia.dev'); eq(row.email_status, 'not_sent', 'nunca se finge un envío');
      for (let i = 0; i < 3; i++) await submit(`rl${i}@agencia.dev`, IP(4));
      await submit('rl3@agencia.dev', IP(4)); await submit('rl4@agencia.dev', IP(4));
      await expectError(() => submit('rl5@agencia.dev', IP(4)), /rate_limited/);
      const cols = (await db.query(`select column_name from information_schema.columns where table_name in ('waitlist_leads','waitlist_tokens') and column_name ~ 'ip'`)).rows;
      eq(cols.length, 0, 'sin columnas de IP en los leads');
    });

    await check('WL-2 deny-by-default: anon y usuarios no leen ni escriben; solo admin lee; tokens ilegibles para todos', async () => {
      await expectError(() => as(null, `select * from waitlist_leads`), /permission denied/);
      for (const who of [u.coach, u.agent]) eq((await as(who, `select count(*)::int n from waitlist_leads`)).rows[0].n, 0, 'usuario no admin: 0 filas');
      for (const who of [null, u.coach, u.agent]) {
        await expectError(() => as(who, `select * from waitlist_tokens`), /permission denied/);
        await expectError(() => as(who, `insert into waitlist_leads (email, email_hash, consent_version) values ('a@b.co', repeat('a',64), 'x')`), /permission denied/);
      }
      eq((await as(u.admin, `select count(*)::int n from waitlist_leads`)).rows[0].n > 0, true, 'admin lee');
      await expectError(() => as(u.admin, `select * from waitlist_tokens`), /permission denied/);
      await expectError(() => as(u.admin, `update waitlist_leads set status = 'confirmed'`), /permission denied/);
      eq((await db.query(`select has_function_privilege('anon', 'public.waitlist_issue_tokens(uuid)', 'execute') p`)).rows[0].p, false, 'anon no emite tokens');
      eq((await db.query(`select has_function_privilege('anon', 'public.waitlist_mark_email(uuid,text)', 'execute') p`)).rows[0].p, false, 'anon no marca envíos');
      await expectError(() => as(u.coach, `select * from waitlist_issue_tokens(gen_random_uuid())`), /forbidden/);
      eq((await as(u.coach, `select pending from waitlist_admin_counts()`)).rows[0].pending, '0', 'contadores vacíos para no admin');
    });

    await check('WL-3 doble opt-in: no se confirma sin token; token válido una sola vez; caducado y reutilizado fallan', async () => {
      const id = await submit('doi@agencia.dev', IP(5));
      eq((await as(null, `select status from waitlist_confirm('nada')`)).rows[0].status, 'invalid');
      eq((await as(null, `select status from waitlist_confirm(repeat('0', 64))`)).rows[0].status, 'invalid');
      const t = await issue(id);
      eq(/^[a-f0-9]{64}$/.test(t.confirm_token), true); eq(t.email, 'doi@agencia.dev');
      await expectError(() => issue(id), /too_soon/);
      eq((await as(null, `select waitlist_token_status($1) s`, [t.confirm_token])).rows[0].s, 'valid');
      eq((await db.query(`select status from waitlist_leads where id = $1`, [id])).rows[0].status, 'pending', 'ver el enlace no confirma');
      const c = (await as(null, `select * from waitlist_confirm($1)`, [t.confirm_token])).rows[0];
      eq(c.status, 'confirmed'); eq(/^[a-f0-9]{64}$/.test(c.guide_token), true);
      eq((await as(null, `select status from waitlist_confirm($1)`, [t.confirm_token])).rows[0].status, 'used', 'un solo uso');
      eq((await as(null, `select waitlist_guide_access($1) ok`, [c.guide_token])).rows[0].ok, true, 'guía con token confirmado');
      eq((await as(null, `select waitlist_guide_access($1) ok`, [t.confirm_token])).rows[0].ok, false, 'el token de confirmar no abre la guía');
      eq((await submit('doi@agencia.dev', IP(5))), id, 'reenviar el formulario no despublica un confirmado');
      eq((await db.query(`select status from waitlist_leads where id = $1`, [id])).rows[0].status, 'confirmed');
      // Caducado (48 h).
      const id2 = await submit('caduca@agencia.dev', IP(6));
      const t2 = await issue(id2);
      await db.query(`update waitlist_tokens set expires_at = now() - interval '1 minute' where lead_id = $1 and purpose = 'confirm'`, [id2]);
      eq((await as(null, `select waitlist_token_status($1) s`, [t2.confirm_token])).rows[0].s, 'expired');
      eq((await as(null, `select status from waitlist_confirm($1)`, [t2.confirm_token])).rows[0].status, 'expired');
      eq((await db.query(`select status from waitlist_leads where id = $1`, [id2])).rows[0].status, 'pending');
      // Reenvío de admin: anula el enlace anterior.
      const t3 = (await as(u.admin, `select * from waitlist_issue_tokens($1)`, [id2])).rows[0];
      eq((await as(null, `select status from waitlist_confirm($1)`, [t2.confirm_token])).rows[0].status, 'invalid', 'enlace anterior anulado');
      eq((await as(null, `select status from waitlist_confirm($1)`, [t3.confirm_token])).rows[0].status, 'confirmed');
      // Estado real del envío.
      await asService(`select waitlist_mark_email($1, 'not_configured')`, [await submit('nocfg@agencia.dev', IP(7))]);
      eq((await db.query(`select email_status from waitlist_leads where email = 'nocfg@agencia.dev'`)).rows[0].email_status, 'not_configured');
      await expectError(() => as(u.coach, `select waitlist_mark_email(gen_random_uuid(), 'sent')`), /forbidden/);
    });

    await check('WL-4 baja de un clic sin sesión: borra los datos no necesarios, deja el hash y excluye de la difusión', async () => {
      const id = await submit('baja@agencia.dev', IP(8));
      const t = await issue(id);
      eq((await as(null, `select waitlist_unsubscribe('x') r`)).rows[0].r, 'invalid');
      eq((await as(null, `select waitlist_unsubscribe($1) r`, [t.unsubscribe_token])).rows[0].r, 'unsubscribed');
      const row = (await db.query(`select * from waitlist_leads where id = $1`, [id])).rows[0];
      eq(row.status, 'unsubscribed');
      for (const k of ['email', 'full_name', 'agency_name', 'country', 'athletes_band', 'sports']) eq(row[k], null, k);
      eq(/^[a-f0-9]{64}$/.test(row.email_hash), true, 'queda el hash');
      eq((await db.query(`select count(*)::int n from outreach_suppressions where email_hash = $1`, [row.email_hash])).rows[0].n, 1, 'exclusión');
      eq((await as(null, `select waitlist_unsubscribe($1) r`, [t.unsubscribe_token])).rows[0].r, 'already');
      eq((await as(null, `select status from waitlist_confirm($1)`, [t.confirm_token])).rows[0].status, 'invalid', 'tras la baja no se confirma');
      eq((await asService(`select count(*)::int n from waitlist_issue_tokens($1)`, [id])).rows[0].n, 0, 'tras la baja no se envía');
      // La baja también funciona con el enlace de la guía.
      const id2 = await submit('baja2@agencia.dev', IP(9));
      const g = (await as(null, `select * from waitlist_confirm($1)`, [(await issue(id2)).confirm_token])).rows[0].guide_token;
      eq((await as(null, `select waitlist_unsubscribe($1) r`, [g])).rows[0].r, 'unsubscribed');
      eq((await as(null, `select waitlist_guide_access($1) ok`, [g])).rows[0].ok, false, 'sin guía tras la baja');
    });

    await check('WL-5 retención: pendientes 30 días, confirmados 12 meses sin actividad, bajas 30 días; eventos sin PII', async () => {
      const p = await submit('viejo@agencia.dev', IP(10), true, { analytics: true });
      await db.query(`update waitlist_leads set created_at = now() - interval '31 days' where id = $1`, [p]);
      const c = await submit('inactivo@agencia.dev', IP(10));
      await as(null, `select * from waitlist_confirm($1, true)`, [(await issue(c)).confirm_token]);
      await db.query(`update waitlist_leads set last_activity_at = now() - interval '13 months' where id = $1`, [c]);
      await expectError(() => as(u.coach, `select run_retention()`), /admin_only/);
      const r = (await as(u.admin, `select run_retention() r`)).rows[0].r;
      eq(r.waitlist_pending >= 1 && r.waitlist_inactive >= 1, true, JSON.stringify(r));
      eq((await db.query(`select count(*)::int n from waitlist_leads where id in ($1, $2)`, [p, c])).rows[0].n, 0);
      const ev = (await db.query(`select event, user_id, props from product_events where event in ('lead_created','lead_confirmed')`)).rows;
      eq(ev.length >= 2 && ev.every((e) => e.user_id === null && Object.keys(e.props).length === 0), true, 'eventos sin PII');
    });
  }

  results.push('\nFamilia: avisos del vínculo, conversaciones congeladas, «Esto me incomoda» y tipo de cambio');
  {
    const mk = async (name, role, age) => {
      const id = randomUUID();
      await db.query(`insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3, now())`, [id, `${name}-${id.slice(0, 6)}@ft.test`, { display_name: `${name} Test` }]);
      await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, current_date - make_interval(years => $2))`, [id, age]);
      await db.query(`insert into user_roles (user_id, role) values ($1, $2)`, [id, role]);
      if (role === 'athlete') await db.query(`insert into athlete_profiles (user_id, sport_id, graduation_year, profile_visibility) values ($1, 'basketball', 2028, 'members')`, [id]);
      return id;
    };
    const link = async (parent, kid) => {
      const tk = (await as(parent, `insert into parent_athlete_links (parent_id, invited_by) values ($1, $1) returning invitation_token`, [parent])).rows[0].invitation_token;
      await as(kid, `select accept_family_invitation($1)`, [tk]);
      const id = (await db.query(`select id from parent_athlete_links where parent_id = $1 and athlete_id = $2`, [parent, kid])).rows[0].id;
      await db.query(`update parent_athlete_links set relationship = 'mother' where id = $1 and relationship not in ('parent', 'mother', 'father', 'legal_guardian')`, [id]);
      const st = (await as(parent, `select guardian_attest($1, guardian_statement_version()) s`, [id]).catch(() => ({ rows: [{ s: null }] }))).rows[0].s;
      if (st !== 'verified') await as(u.admin, `select guardian_review($1, true, 'Comprobado en las pruebas FT')`, [id]).catch(() => null);
      return id;
    };
    const openThread = async (kid, parent) => {
      const id = (await as(u.coach, `insert into contact_requests (organization_id, requested_by, athlete_id, message)
        values ($1, $2, $3, 'Hola, nos interesa tu perfil para la temporada 2028.') returning id`, [uniId, u.coach, kid])).rows[0].id;
      await as(parent, `update contact_requests set status = 'pending' where id = $1`, [id]);
      await as(kid, `update contact_requests set status = 'accepted' where id = $1`, [id]);
      return id;
    };
    const notes = async (who, kind) => (await db.query(`select title, body, link from notifications where user_id = $1 and kind = $2 order by id`, [who, kind])).rows;
    const kid = await mk('ft-kid', 'athlete', 16);
    const mom = await mk('ft-mom', 'parent', 45);
    const momLink = await link(mom, kid);
    const thread = await openThread(kid, mom);
    await as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Te mandamos el calendario de visitas')`, [thread, u.coach]);

    await check('FT-1 el tutor renuncia: avisan al menor y a la organización (sin datos de la familia); no al que actúa', async () => {
      await as(mom, `update parent_athlete_links set status = 'revoked' where id = $1`, [momLink]);
      const k = await notes(kid, 'family.link_changed');
      eq(k.length, 1, 'aviso al menor');
      if (!/ya no tiene acceso/.test(k[0].body) || !/conversaciones con organizaciones quedan en pausa/.test(k[0].body)) throw new Error(k[0].body);
      eq((await notes(mom, 'family.link_changed')).length, 0, 'quien renuncia no recibe aviso');
      const org = await notes(u.coach, 'contact.paused');
      eq(org.filter((n) => n.link === `/app/inbox/${thread}`).length, 1, 'aviso a la organización');
      if (/familia de|mamá|ft-mom/i.test(org[0].body.replace('la familia del atleta', ''))) throw new Error('el aviso a la organización no da datos de la familia');
    });
    await check('FT-2 menor sin tutor activo: la conversación queda congelada para la organización y el menor (deny by default)', async () => {
      await expectError(() => as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, '¿Seguimos hablando?')`, [thread, u.coach]), /conversation_frozen_no_guardian/);
      await expectError(() => as(kid, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Hola')`, [thread, kid]), /conversation_frozen_no_guardian/);
      eq((await as(u.coach, `select contact_thread_frozen($1) f`, [thread])).rows[0].f, true, 'la organización lo sabe (para explicarlo)');
      eq((await as(kid, `select contact_thread_frozen($1) f`, [thread])).rows[0].f, true, 'el menor también');
      eq((await as(await mk('ft-otra', 'athlete', 17), `select contact_thread_frozen($1) f`, [thread])).rows[0].f, false, 'un tercero no averigua nada');
      eq((await as(u.coach, `select count(*)::int n from contact_messages where request_id = $1`, [thread])).rows[0].n, 1, 'el historial sigue legible');
      // Aunque se saltara el trigger, la policy también lo deniega.
      await db.query(`alter table public.contact_messages disable trigger guard_contact_frozen`);
      try {
        await expectError(() => as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Probando la policy')`, [thread, u.coach]), /row-level security/);
      } finally { await db.query(`alter table public.contact_messages enable trigger guard_contact_frozen`); }
    });
    let dadLink; const dad = await mk('ft-dad', 'parent', 48);
    await check('FT-3 vuelve a haber tutor activo: la conversación se reanuda y se avisa a la organización', async () => {
      dadLink = await link(dad, kid);
      eq((await as(u.coach, `select contact_thread_frozen($1) f`, [thread])).rows[0].f, false);
      await as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Gracias, seguimos por aquí')`, [thread, u.coach]);
      eq((await notes(u.coach, 'contact.resumed')).filter((n) => n.link === `/app/inbox/${thread}`).length, 1, 'aviso de reanudación');
    });
    await check('FT-4 soporte pausa y reanuda: avisan al tutor y al menor; la conversación se congela mientras', async () => {
      await as(u.admin, `select family_link_restrict($1, true, 'revisión')`, [dadLink]);
      const d = await notes(dad, 'family.link_changed');
      eq(d.length, 1); eq(d[0].title, 'Tu acceso familiar está en pausa'); eq(d[0].link, '/app/support');
      eq((await notes(kid, 'family.link_changed')).filter((n) => n.title === 'El acceso de un familiar está en pausa').length, 1, 'aviso al menor');
      await expectError(() => as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Hola')`, [thread, u.coach]), /conversation_frozen_no_guardian/);
      await as(u.admin, `select family_link_restrict($1, false)`, [dadLink]);
      eq((await notes(dad, 'family.link_changed')).filter((n) => n.title === 'Tu acceso familiar vuelve a estar activo').length, 1, 'reanudado: tutor');
      eq((await notes(kid, 'family.link_changed')).filter((n) => /vuelve a acompañar tu cuenta\. Tus conversaciones/.test(n.body)).length, 1, 'reanudado: menor');
      await as(u.coach, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, 'Seguimos')`, [thread, u.coach]);
    });
    // Mensajes: por la organización escribe quien podría iniciar ese contacto hoy (org_may_message).
    const say = (who, req, body = 'Seguimos por aquí') => as(who, `insert into contact_messages (request_id, sender_id, body) values ($1, $2, $3)`, [req, who, body]);
    const may = async (who, req) => (await as(who, `select org_may_message($1) ok`, [req])).rows[0].ok;
    const grown = await mk('ft-adulta', 'athlete', 20);
    const adultThread = (await as(u.coach, `insert into contact_requests (organization_id, requested_by, athlete_id, message)
      values ($1, $2, $3, 'Hola, nos interesa tu perfil para la temporada 2028.') returning id`, [uniId, u.coach, grown])).rows[0].id;
    await as(grown, `update contact_requests set status = 'accepted' where id = $1`, [adultThread]);
    await check('FT-4a mensajes: en una conversación aceptada solo escriben los roles con permiso de contacto (los 13, con menor y con adulto)', async () => {
      const mate = await mk('ft-equipo', 'coach', 30);
      const roles = (await db.query(`select e.enumlabel r, 'contact' = any (org_role_caps(e.enumlabel)) c from pg_enum e join pg_type y on y.oid = e.enumtypid where y.typname = 'org_member_role' order by e.enumsortorder`)).rows;
      eq(roles.length, 13, 'roles');
      const yes = [], no = [];
      for (const { r, c } of roles) {
        await db.query(`delete from organization_members where organization_id = $1 and user_id = $2`, [uniId, mate]);
        await db.query(`insert into organization_members (organization_id, user_id, member_role) values ($1, $2, $3)`, [uniId, mate, r]);
        for (const req of [thread, adultThread]) {
          eq(await may(mate, req), c, `org_may_message ${r}`);
          eq((await as(mate, `select count(*)::int > 0 v from contact_requests where id = $1`, [req])).rows[0].v, true, `${r} sigue leyendo`);
          if (c) await say(mate, req, `Mensaje de ${r}`); else await expectError(() => say(mate, req), /row-level security/);
        }
        (c ? yes : no).push(r);
      }
      eq(no.sort().join(' '), 'admissions analyst compliance staff viewer', 'sin permiso de contacto');
      eq(yes.length, 8, 'con permiso de contacto');
      await db.query(`delete from organization_members where organization_id = $1 and user_id = $2`, [uniId, mate]);
      await expectError(() => say(mate, thread), /row-level security/);
    });
    await check('FT-4b mensajes: una organización suspendida, sin verificar o (con un menor) sin revisar por una persona no escribe; la familia y el atleta sí', async () => {
      const before = (await db.query(`select org_status, verification_status, verified_by from organizations where id = $1`, [uniId])).rows[0];
      // Estado puesto a mano (sin disparadores): aquí se prueba la regla de los mensajes, no el circuito de verificación.
      const set = async (s, v, by) => {
        await db.query('begin');
        try {
          await db.query(`set local session_replication_role = replica`);
          await db.query(`update organizations set org_status = $2, verification_status = $3, verified_by = $4 where id = $1`, [uniId, s, v, by]);
          await db.query('commit');
        } catch (e) { await db.query('rollback'); throw e; }
      };
      try {
        await set('active', 'verified', u.admin);
        eq([await may(u.coach, thread), await may(u.coach, adultThread)].join(), 'true,true', 'activa y revisada');
        await set('suspended', 'verified', u.admin);
        for (const req of [thread, adultThread]) { eq(await may(u.coach, req), false, 'suspendida'); await expectError(() => say(u.coach, req), /row-level security/); }
        await say(kid, thread, 'Hola, soy yo'); await say(dad, thread, 'Soy su padre'); await say(grown, adultThread, 'Hola');
        await set('active', 'submitted', u.admin);
        for (const req of [thread, adultThread]) await expectError(() => say(u.coach, req), /row-level security/);
        await set('active', 'verified', null);
        await expectError(() => say(u.coach, thread), /row-level security/);
        await say(u.coach, adultThread, 'Con un adulto basta con estar verificada');
      } finally { await set(before.org_status, before.verification_status, before.verified_by); }
      await say(u.coach, thread, 'De vuelta');
    });
    await check('FT-4b2 mensajes: hacerse «familiar» del atleta no sirve para escribir desde la organización', async () => {
      const both = await mk('ft-doble', 'coach', 40);
      await db.query(`insert into user_roles (user_id, role) values ($1, 'parent') on conflict do nothing`, [both]);
      await db.query(`insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'viewer')`, [uniId, both]);
      const kid2 = await mk('ft-kid2', 'athlete', 16); const mom2 = await mk('ft-mom2', 'parent', 44); await link(mom2, kid2);
      const thread2 = await openThread(kid2, mom2);
      // Familiar aceptado por el menor, pero sin verificar.
      const tk2 = (await as(both, `insert into parent_athlete_links (parent_id, invited_by) values ($1, $1) returning invitation_token`, [both])).rows[0].invitation_token;
      await as(kid2, `select accept_family_invitation($1)`, [tk2]);
      const g = (await as(both, `select is_active_guardian($1) act, is_guardian_of($1) ver`, [kid2])).rows[0];
      eq([g.act, g.ver].join(), 'true,false', 'familiar activo, sin verificar');
      await expectError(() => say(both, thread2), /row-level security/);
      await say(mom2, thread2, 'Soy su madre'); await say(kid2, thread2, 'Hola'); await say(u.coach, thread2, 'Hola');
      // Con permiso de contacto escribe por la organización; fuera de ella, como cualquier otro tutor.
      await db.query(`update organization_members set member_role = 'recruiter' where organization_id = $1 and user_id = $2`, [uniId, both]);
      await say(both, thread2, 'Como reclutador');
      await db.query(`delete from organization_members where organization_id = $1 and user_id = $2`, [uniId, both]);
      await say(both, thread2, 'Como familiar');
      // Al revés: la organización añade a la madre verificada como miembro sin preguntarle, y ella no pierde la voz.
      // Con un adulto, ser familia no da permiso para escribir.
      await db.query(`insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'viewer')`, [uniId, mom2]);
      eq((await as(mom2, `select family_may_message($1) f, org_may_message($1) o`, [thread2])).rows[0].f, true, 'madre verificada');
      await say(mom2, thread2, 'Sigo aquí');
      await db.query(`delete from organization_members where organization_id = $1 and user_id = $2`, [uniId, mom2]);
      const aunt = await mk('ft-tia', 'parent', 50); await link(aunt, grown);
      for (const inOrg of [false, true]) {
        if (inOrg) await db.query(`insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'viewer')`, [uniId, aunt]);
        eq((await as(aunt, `select family_may_message($1) f`, [adultThread])).rows[0].f, false, 'familia de un adulto');
        await expectError(() => say(aunt, adultThread), /row-level security/);
      }
      await db.query(`delete from organization_members where organization_id = $1 and user_id = $2`, [uniId, aunt]);
      for (const who of [u.brand, u.coach]) for (const req of [thread2, randomUUID()]) eq((await as(who, `select family_may_message($1) f`, [req])).rows[0].f, false, 'quien no es familia');
    });
    await check('FT-4c org_may_message no dice nada a un ajeno: misma respuesta para una conversación real y para un identificador inventado', async () => {
      for (const who of [u.brand, kid, dad]) for (const req of [thread, adultThread, randomUUID()]) eq(await may(who, req), false);
      await expectError(() => as(null, `select org_may_message($1)`, [thread]), /permission denied/);
    });
    await check('FT-4d Showcase Day: a un menor lo inscribe su tutor verificado y activo; él no puede solo, pero sí retirarse', async () => {
      const day = (await as(u.admin, `insert into showcase_events (title, sport_id, starts_at, ends_at) values ('Showcase de menores', 'basketball', now() + interval '7 days', now() + interval '8 days') returning id`)).rows[0].id;
      const past = (await db.query(`insert into showcase_events (title, starts_at, ends_at) values ('Showcase pasado', now() - interval '3 days', now() - interval '2 days') returning id`)).rows[0].id;
      const enter = (who, athlete, ev = day) => as(who, `insert into showcase_entries (event_id, athlete_id) values ($1, $2)`, [ev, athlete]);
      const can = async (who, athlete) => (await as(who, `select showcase_can_enter($1) ok`, [athlete])).rows[0].ok;
      const alone = await mk('ft-solo', 'athlete', 16); const nodob = await mk('ft-sinfecha', 'athlete', 25);
      await db.query(`delete from private_profile_data where user_id = $1`, [nodob]);
      for (const minor of [kid, alone, nodob]) { eq(await can(minor, minor), false); await expectError(() => enter(minor, minor), /row-level security/); }
      // El upsert de la app (on conflict do nothing) tampoco se salta la regla.
      await expectError(() => as(kid, `insert into showcase_entries (event_id, athlete_id) values ($1, $2) on conflict (event_id, athlete_id) do nothing`, [day, kid]), /row-level security/);
      for (const other of [mom, u.coach, u.brand, grown]) await expectError(() => enter(other, kid), /row-level security/);
      // Tutor en pausa, y tutor sin confirmar: tampoco.
      await as(u.admin, `select family_link_restrict($1, true, 'revisión')`, [dadLink]);
      await expectError(() => enter(dad, kid), /row-level security/);
      await as(u.admin, `select family_link_restrict($1, false)`, [dadLink]);
      const st = (await db.query(`select verification_status v from parent_athlete_links where id = $1`, [dadLink])).rows[0].v;
      const auto = (await db.query(`select flag_enabled('guardian_auto_verify') f`)).rows[0].f;
      if (!auto) {
        await db.query(`update parent_athlete_links set verification_status = 'unverified' where id = $1`, [dadLink]);
        await expectError(() => enter(dad, kid), /row-level security/);
        await db.query(`update parent_athlete_links set verification_status = $2 where id = $1`, [dadLink, st]);
      }
      await expectError(() => enter(dad, kid, past), /row-level security/);
      eq(await can(dad, kid), true); await enter(dad, kid);
      eq((await as(kid, `select count(*)::int n from showcase_entries where event_id = $1`, [day])).rows[0].n, 1, 'el menor lo ve');
      await as(kid, `delete from showcase_entries where event_id = $1 and athlete_id = $2`, [day, kid]);
      eq((await db.query(`select count(*)::int n from showcase_entries where event_id = $1`, [day])).rows[0].n, 0, 'el menor se retira');
      await enter(grown, grown);
      await as(grown, `delete from showcase_entries where event_id = $1 and athlete_id = $2`, [day, grown]);
      const tia = await mk('ft-familia-adulta', 'parent', 50); await link(tia, grown);
      await enter(tia, grown); // con un adulto, su familia vinculada sigue pudiendo (sin cambios)
      // Quien no es familia no averigua nada: menor, adulto o identificador inventado responden igual.
      for (const id of [kid, grown, randomUUID()]) eq(await can(u.coach, id), false);
      await db.query(`delete from showcase_events where id = any($1)`, [[day, past]]);
    });
    await check('FT-5 «Esto me incomoda»: solo el atleta; denuncia de seguridad infantil y aviso a la familia, sin desvincular a nadie', async () => {
      await expectError(() => as(u.coach, `select contact_flag_discomfort($1)`, [thread]), /not_allowed/);
      await expectError(() => as(dad, `select contact_flag_discomfort($1)`, [thread]), /not_allowed/);
      eq((await as(kid, `select contact_flag_discomfort($1, 'Me pide fotos') n`, [thread])).rows[0].n, 1, 'una familiar avisada');
      const rep = (await db.query(`select reason, priority, reporter_id, status from content_reports where entity_type = 'contact_request' and entity_id = $1`, [thread])).rows;
      eq(rep.length, 1); eq(rep[0].reason, 'child_safety'); eq(rep[0].priority, 0, 'primera de la cola'); eq(rep[0].reporter_id, kid);
      const f = await notes(dad, 'family.safety');
      eq(f.length, 1); eq(f[0].link, `/app/inbox/${thread}`);
      eq((await db.query(`select status from parent_athlete_links where id = $1`, [dadLink])).rows[0].status, 'approved', 'nadie se desvincula');
      eq((await as(kid, `select contact_flag_discomfort($1) n`, [thread])).rows[0].n, -1, 'pulsar otra vez no duplica');
      eq((await notes(dad, 'family.safety')).length, 1);
      eq((await as(u.coach, `select count(*)::int n from content_reports where entity_id = $1`, [thread])).rows[0].n, 0, 'la organización no ve la denuncia');
    });
    await check('FT-6 mayor de edad: confirmar el acceso avisa al tutor; la revisión vencida avisa una sola vez', async () => {
      const grown = await mk('ft-grown', 'athlete', 18);
      const pa = await mk('ft-pa', 'parent', 50);
      const l = (await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given)
        values ($1, $2, $2, 'approved', now() - interval '2 years', 'mother', true) returning id`, [pa, grown])).rows[0].id;
      await as(grown, `select family_link_review($1, true)`, [l]);
      eq((await notes(pa, 'family.link_changed')).filter((n) => n.title === 'Tu acceso familiar sigue activo').length, 1);
      const late = await mk('ft-late', 'athlete', 19);
      const pb = await mk('ft-pb', 'parent', 52);
      await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given)
        values ($1, $2, $2, 'approved', now() - interval '3 years', 'father', true)`, [pb, late]);
      const n1 = (await db.query(`select family_notify_lapsed_access() n`)).rows[0].n;
      if (n1 < 1) throw new Error('sin avisos de revisión vencida');
      eq((await notes(pb, 'family.link_changed')).filter((n) => n.title === 'Tu acceso familiar está en pausa').length, 1, 'tutor');
      eq((await notes(late, 'family.link_changed')).length, 1, 'atleta');
      await db.query(`select family_notify_lapsed_access()`);
      eq((await notes(pb, 'family.link_changed')).length, 1, 'idempotente');
    });
    await check('FT-7 tipo de cambio: atleta y familia con costes; nunca clubes, universidades, agentes ni marcas; sin tipo a medias', async () => {
      await as(kid, `update parent_athlete_links set can_view_costs = true where id = $1`, [dadLink]);
      await expectError(() => as(kid, `insert into family_cost_settings (athlete_id, eur_per_usd, rate_date) values ($1, 0.92, current_date)`, [kid]), /family_fx_complete/);
      await expectError(() => as(kid, `insert into family_cost_settings (athlete_id, eur_per_usd, rate_date, rate_source) values ($1, 0.92, current_date + 3, 'BCE')`, [kid]), /fx_date_in_future/);
      await as(kid, `insert into family_cost_settings (athlete_id, eur_per_usd, rate_date, rate_source) values ($1, 0.92, current_date, 'BCE, tipo de referencia')`, [kid]);
      eq((await as(dad, `select count(*)::int n from family_cost_settings where athlete_id = $1`, [kid])).rows[0].n, 1, 'familia con costes');
      eq((await as(dad, `update family_cost_settings set eur_per_usd = 0.93 where athlete_id = $1`, [kid])).rowCount, 1, 'la familia lo actualiza');
      eq((await db.query(`select updated_by from family_cost_settings where athlete_id = $1`, [kid])).rows[0].updated_by, dad, 'queda quién');
      for (const who of [u.coach, u.coach2, u.agent, u.brand, u.uni, null]) {
        const r = await as(who, `select count(*)::int n from family_cost_settings`).then((x) => x.rows[0].n, (e) => (/permission denied/.test(e.message) ? 0 : Promise.reject(e)));
        eq(r, 0, `ajeno ${who}`);
      }
      await expectError(() => as(u.coach, `insert into family_cost_settings (athlete_id) values ($1)`, [u.adult]), /row-level security/);
      await as(kid, `update parent_athlete_links set can_view_costs = false where id = $1`, [dadLink]);
      eq((await as(dad, `select count(*)::int n from family_cost_settings where athlete_id = $1`, [kid])).rows[0].n, 0, 'sin permiso de costes, no');
    });
  }

  // ---------------------------------------------------------------- Addendum §5 · Motor de automatizaciones
  results.push('\nAutomatizaciones: avisos solo a quien tiene acceso, idempotencia y ajustes por agencia');
  {
    const run = async () => (await db.query(`select automation_run() r`)).rows[0].r;
    const nts = async (who, kind) => (await db.query(`select title, body, link from notifications where user_id = $1 and kind = $2 order by id`, [who, kind])).rows;
    const AO = await mkUser('au-owner', 'agent', 40); const AR = await mkUser('au-recruiter', 'agent', 30);
    const AU = await mkUser('au-unassigned', 'agent', 31);
    const T = await mkUser('au-athlete', 'athlete', 22); const M = await mkUser('au-minor', 'athlete', 16);
    const P = await mkUser('au-parent', 'parent', 45); const Q = await mkUser('au-parent-nope', 'parent', 47);
    const AG = (await as(AO, `insert into organizations (name, type, created_by) values ('Agencia Automática', 'agency', $1) returning id`, [AO])).rows[0].id;
    await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [AG]);
    await db.query(`insert into organization_members (organization_id, user_id, member_role, agency_role) values ($1, $2, 'recruiter', 'recruiter'), ($1, $3, 'recruiter', 'recruiter')`, [AG, AR, AU]);
    const repT = await repRequest(AO, AG, T, { categories: ['university'], perms: ['passport.view', 'offers.view', 'pipeline.view', 'pipeline.manage', 'deadlines.manage'] });
    await as(T, `select representation_respond($1, true)`, [repT]);
    await as(AO, `select representation_assign($1, $2, 'secondary')`, [repT, AR]);
    await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given, can_view_applications)
      values ($1, $3, $3, 'approved', now(), 'mother', true, true), ($2, $3, $3, 'approved', now(), 'father', true, false)`, [P, Q, M]);
    await db.query(`update parent_athlete_links set can_view_costs = false where parent_id = $1`, [Q]);
    const caseT = (await as(AR, `insert into recruiting_cases (agency_id, athlete_id, institution_name, sport_id, cycle) values ($1, $2, 'State U', 'basketball', '2027-28') returning id`, [AG, T])).rows[0].id;
    await as(T, `insert into athlete_offers (athlete_id, university_name, deadline) values ($1, 'State U', current_date + 7)`, [T]);
    await as(M, `insert into athlete_offers (athlete_id, university_name, deadline) values ($1, 'Minor College', current_date + 2)`, [M]);
    const docT = (await as(T, `insert into athlete_documents (athlete_id, kind, title, storage_path, uploaded_at, expires_on) values ($1, 'passport', 'Pasaporte', $2, now(), current_date + 10) returning id`, [T, `${T}/pasaporte.pdf`])).rows[0].id;
    await db.query(`update athlete_profiles set created_at = now() - interval '8 days' where user_id = $1`, [T]);
    await run();

    await check('AU-1 plazo a 7 días: atleta y agentes asignados con permiso; ni el miembro sin asignar ni otra agencia', async () => {
      eq((await nts(T, 'offer.deadline')).length, 1, 'atleta');
      eq((await nts(AO, 'offer.deadline')).length, 1, 'agente primario');
      eq((await nts(AR, 'offer.deadline')).length, 1, 'agente secundario');
      eq((await nts(AU, 'offer.deadline')).length, 0, 'miembro sin asignar');
      eq((await nts(agent2, 'offer.deadline')).length, 0, 'otra agencia');
      eq((await nts(AO, 'offer.deadline'))[0].link, `/app/portfolio/${T}`);
    });
    await check('AU-2 menor: aviso al tutor con permiso de ofertas, sin universidad; nunca al tutor sin permiso', async () => {
      const p = (await nts(P, 'family.offer')).filter((n) => n.title === 'Una oferta vence en 2 días');
      eq(p.length, 1, 'tutor con permiso');
      if (/Minor College/.test(p[0].body)) throw new Error('el aviso a la familia no lleva la universidad');
      eq((await nts(Q, 'family.offer')).length, 0, 'tutor sin permiso');
    });
    await check('AU-3 oferta registrada: agentes avisados y tarea de revisión en el proceso; el atleta que la registra no', async () => {
      eq((await nts(AO, 'offer.recorded')).length, 1); eq((await nts(AR, 'offer.recorded')).length, 1);
      eq((await nts(AU, 'offer.recorded')).length, 0, 'sin asignar');
      eq((await nts(T, 'offer.recorded')).length, 0, 'la registró el propio atleta');
      eq((await db.query(`select count(*)::int n from recruiting_case_tasks where case_id = $1 and title = 'Revisar la oferta de State U'`, [caseT])).rows[0].n, 1, 'tarea');
      eq((await as(AU, `select count(*)::int n from recruiting_case_tasks where case_id = $1`, [caseT])).rows[0].n, 0, 'la tarea sigue la RLS del caso');
    });
    await check('AU-4 documento a 30 días: se marca, se pide versión nueva y se conserva el anterior; solo atleta (no agentes)', async () => {
      eq((await db.query(`select expiry_state from athlete_documents where id = $1`, [docT])).rows[0].expiry_state, 'expiring');
      eq((await db.query(`select count(*)::int n from athlete_documents where replaces_id = $1 and storage_path is null`, [docT])).rows[0].n, 1, 'versión nueva pedida');
      eq((await nts(T, 'document.expiring')).length, 1);
      eq((await db.query(`select count(*)::int n from notifications where kind like 'document.%' and user_id in ($1, $2)`, [AO, AR])).rows[0].n, 0);
      await as(T, `update athlete_documents set expiry_state = null where id = $1`, [docT]);
      eq((await db.query(`select expiry_state from athlete_documents where id = $1`, [docT])).rows[0].expiry_state, 'expiring', 'la marca no la quita el usuario');
      await expectError(() => as(T, `update athlete_documents set storage_path = $2 where id = $1`, [docT, `${T}/otro.pdf`]), /document_superseded/);
      eq((await as(T, `update athlete_documents set storage_path = null, uploaded_at = null, mime_type = null where id = $1`, [docT])).rowCount, 1, 'borrar sí se puede');
      await as(T, `update athlete_documents set storage_path = $2, uploaded_at = now() where id = $1`, [docT, `${T}/pasaporte.pdf`]).catch(() => {});
    });
    await check('AU-5 Passport incompleto a los 7 días: un aviso con lo que falta', async () => {
      const n = await nts(T, 'passport.incomplete');
      eq(n.length, 1); if (!/Te falta: .*posición/.test(n[0].body)) throw new Error(n[0].body);
    });
    await check('AU-6 idempotencia: ejecutar otra vez (y borrar los avisos) no duplica avisos, tareas ni versiones', async () => {
      const total = async () => (await db.query(`select count(*)::int n from notifications where user_id = any($1)`, [[T, M, P, Q, AO, AR, AU]])).rows[0].n;
      const before = await total();
      const ledger = (await db.query(`select count(*)::int n from automation_dispatches`)).rows[0].n;
      const r2 = await run();
      eq(await total(), before, 'avisos');
      eq((await db.query(`select count(*)::int n from automation_dispatches`)).rows[0].n, ledger, 'libro');
      eq(r2.offer_recorded.tasks, 0, 'tareas');
      eq((await db.query(`select count(*)::int n from athlete_documents where replaces_id = $1`, [docT])).rows[0].n, 1, 'versiones');
      await as(AO, `delete from notifications where user_id = $1`, [AO]);
      await run();
      eq((await nts(AO, 'offer.deadline')).length, 0, 'borrar un aviso no hace que vuelva');
    });
    await check('AU-7 ajustes: solo owner/admin de ESA agencia los cambia; el equipo los lee; queda auditado', async () => {
      await expectError(() => as(AR, `insert into automation_settings (agency_id, offer_review) values ($1, false)`, [AG]), /row-level/);
      await expectError(() => as(agent2, `insert into automation_settings (agency_id, offer_review) values ($1, false)`, [AG]), /row-level/);
      await expectError(() => as(T, `insert into automation_settings (agency_id, offer_review) values ($1, false)`, [AG]), /row-level/);
      await as(AO, `insert into automation_settings (agency_id, deadline_alerts, offer_review) values ($1, false, false)`, [AG]);
      eq((await as(AR, `update automation_settings set offer_review = true where agency_id = $1`, [AG])).rowCount, 0, 'recruiter no actualiza');
      eq((await as(AR, `select count(*)::int n from automation_settings where agency_id = $1`, [AG])).rows[0].n, 1, 'el equipo lo ve');
      eq((await as(agent2, `select count(*)::int n from automation_settings where agency_id = $1`, [AG])).rows[0].n, 0, 'otra agencia no');
      eq((await db.query(`select updated_by from automation_settings where agency_id = $1`, [AG])).rows[0].updated_by, AO);
      eq((await db.query(`select count(*)::int n from audit_logs where action = 'automation_settings.updated' and organization_id = $1 and actor_id = $2`, [AG, AO])).rows[0].n, 1, 'auditoría');
    });
    await check('AU-8 regla desactivada por la agencia: sin avisos ni tarea para su equipo; el atleta sigue avisado', async () => {
      const o2 = (await as(T, `insert into athlete_offers (athlete_id, university_name, deadline) values ($1, 'State U', current_date + 2) returning id`, [T])).rows[0].id;
      await run();
      eq((await nts(AR, 'offer.recorded')).length, 1, 'sin aviso nuevo de oferta');
      eq((await nts(AR, 'offer.deadline')).length, 1, 'sin aviso nuevo de plazo');
      eq((await db.query(`select count(*)::int n from recruiting_case_tasks where case_id = $1`, [caseT])).rows[0].n, 1, 'sin tarea');
      eq((await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = 'offer.deadline' and title like '%en 2 días'`, [T])).rows[0].n, 1, 'atleta');
      eq((await db.query(`select count(*)::int n from automation_dispatches where object_id = $1 and recipient_id = $2`, [o2, AR])).rows[0].n, 0);
    });
    await check('AU-9 sin permiso offers.view (revocado) no hay aviso aunque la regla esté activa', async () => {
      await as(AO, `update automation_settings set deadline_alerts = true, offer_review = true where agency_id = $1`, [AG]);
      await db.query(`update representation_permissions set status = 'revoked', revoked_at = now() where representation_id = $1 and permission = 'offers.view'`, [repT]);
      await as(T, `insert into athlete_offers (athlete_id, university_name) values ($1, 'Otra U')`, [T]);
      await run();
      eq((await nts(AR, 'offer.recorded')).length, 1, 'nada nuevo');
    });
    await check('AU-10 registro de ejecuciones y libro: solo admins; el motor no se llama desde la API', async () => {
      if ((await as(u.admin, `select count(*)::int n from automation_runs where status = 'ok'`)).rows[0].n < 4) throw new Error('el admin no ve ejecuciones');
      eq((await as(AO, `select count(*)::int n from automation_runs`)).rows[0].n, 0);
      eq((await as(T, `select count(*)::int n from automation_dispatches`)).rows[0].n, 0);
      for (const fn of ['automation_run()', `automation_user_can('${T}', 'agent', '${T}', 'offers.view')`, `automation_rule_documents(1)`]) {
        await expectError(() => as(AO, `select ${fn}`), /permission denied/);
      }
    });
  }
  // ---------------------------------------------------------------- §9 Soporte · §1 Moderación (feat/support-moderation)
  results.push('\n§9 Soporte y §1 cola de moderación única');
  {
    const SA = await mkUser('sup-a', 'athlete', 22); const SB = await mkUser('sup-b', 'coach', 40);
    const fin = await mkAdmin('fin-sup', 'finance');
    let tA;
    await check('SUP-1 cada persona solo ve sus tickets; «urgente» lo decide Gala; no se puede responder ni cambiar uno ajeno', async () => {
      tA = (await as(SA, `insert into support_cases (requester_id, subject, body, category, priority) values ($1, 'Ayuda para empezar', 'Somos una agencia y queremos una sesión guiada.', 'onboarding', 'urgent') returning id, status, priority`, [SA])).rows[0];
      eq(tA.status, 'open'); eq(tA.priority, 'high', 'urgente solo lo pone Gala');
      eq((await as(SB, `select count(*)::int n from support_cases where id = $1`, [tA.id])).rows[0].n, 0, 'B no ve el ticket de A');
      eq((await as(SB, `select count(*)::int n from support_cases`)).rows[0].n, 0, 'B no ve ninguno');
      await expectError(() => as(SB, `select support_case_reply($1, 'Hola, me cuelo')`, [tA.id]), /not_found/);
      await expectError(() => as(SA, `update support_cases set status = 'resolved' where id = $1`, [tA.id]), /permission denied/);
      await expectError(() => as(SB, `insert into support_cases (requester_id, subject, body) values ($1, 'Suplanto', 'Abro un caso a nombre de otra persona')`, [SA]), /row-level/);
      await expectError(() => as(SA, `insert into support_cases (requester_id, subject, body, category) values ($1, 'Tema raro', 'Categoría que no existe en la lista', 'hacking')`, [SA]), /check constraint/);
    });
    await check('SUP-2 notas internas invisibles para la persona; su respuesta entra en el hilo y devuelve el caso a la cola', async () => {
      await as(support, `select support_case_update($1, 'in_progress', 'Agencia nueva: revisar plan antes de llamar', false)`, [tA.id]);
      await as(support, `select support_case_update($1, 'waiting_user', '¿Qué día os viene bien para la sesión?', true)`, [tA.id]);
      eq((await as(SA, `select count(*)::int n from support_case_notes where case_id = $1 and internal`, [tA.id])).rows[0].n, 0, 'interna oculta');
      eq((await as(SA, `select count(*)::int n from support_case_notes where case_id = $1`, [tA.id])).rows[0].n, 1, 'solo la pública');
      eq((await as(SB, `select count(*)::int n from support_case_notes where case_id = $1`, [tA.id])).rows[0].n, 0, 'B no ve nada');
      await as(SA, `select support_case_reply($1, 'El martes por la tarde')`, [tA.id]);
      const t = (await as(SA, `select status from support_cases where id = $1`, [tA.id])).rows[0];
      eq(t.status, 'in_progress', 'esperando al usuario → en curso');
      eq((await as(SA, `select author_kind from support_case_notes where case_id = $1 order by created_at desc limit 1`, [tA.id])).rows[0].author_kind, 'requester');
      await expectError(() => as(SA, `insert into support_case_notes (case_id, author_id, body, internal) values ($1, $2, 'nota', false)`, [tA.id, SA]), /permission denied/);
      await expectError(() => db.query(`insert into support_case_notes (case_id, author_id, body, internal, author_kind) values ($1, $2, 'x', true, 'requester')`, [tA.id, SA]), /support_note_requester_public/);
    });
    await check('SUP-3 solo el rol de soporte cambia estado, prioridad y escala (con motivo y auditoría)', async () => {
      await expectError(() => as(SA, `select support_case_update($1, 'resolved')`, [tA.id]), /admin_only/);
      await expectError(() => as(SA, `select support_case_set_priority($1, 'low')`, [tA.id]), /admin_only/);
      await expectError(() => as(SA, `select support_case_escalate($1, 'Quiero que me atiendan ya mismo')`, [tA.id]), /admin_only/);
      await expectError(() => as(fin, `select support_case_update($1, 'resolved')`, [tA.id]), /admin_only/);
      await expectError(() => as(fin, `select support_case_escalate($1, 'Finanzas no gestiona soporte')`, [tA.id]), /admin_only/);
      await expectError(() => as(support, `select support_case_escalate($1, 'corto')`, [tA.id]), /reason_required/);
      await as(support, `select support_case_set_priority($1, 'low')`, [tA.id]);
      await as(support, `select support_case_escalate($1, 'Agencia con 40 atletas: lo lleva customer success')`, [tA.id]);
      const c = (await as(support, `select priority, escalated_at, escalated_by from support_cases where id = $1`, [tA.id])).rows[0];
      eq(c.priority, 'high', 'escalar sube la prioridad'); eq(c.escalated_by, support); eq(c.escalated_at !== null, true);
      eq((await as(SA, `select count(*)::int n from support_case_notes where case_id = $1 and body like 'Escalado%'`, [tA.id])).rows[0].n, 0, 'el motivo del escalado es interno');
      eq((await as(SA, `select row_to_json(c)::text j from support_cases c where id = $1`, [tA.id])).rows[0].j.includes('40 atletas'), false, 'ni en la fila del caso');
      eq((await db.query(`select count(*)::int n from audit_logs where entity_id = $1 and action in ('support_case_escalated', 'support_case_priority', 'support_case_replied')`, [tA.id])).rows[0].n, 3);
      await as(support, `select support_case_update($1, 'closed', 'Sesión hecha', true)`, [tA.id]);
      await expectError(() => as(SA, `select support_case_reply($1, 'Una cosa más')`, [tA.id]), /case_closed/);
    });
    await check('SUP-4 límite anti-abuso: máximo 10 tickets al día por persona', async () => {
      const spam = await mkUser('sup-spam', 'athlete', 30);
      for (let i = 0; i < 10; i++) await as(spam, `insert into support_cases (requester_id, subject, body) values ($1, 'Ticket ' || $2, 'Texto de prueba del ticket')`, [spam, String(i)]);
      await expectError(() => as(spam, `insert into support_cases (requester_id, subject, body) values ($1, 'Uno más', 'Texto de prueba del ticket')`, [spam]), /rate_limited/);
    });

    let repMinor; let repOpp;
    await check('MOD-1 cola única solo para Trust & Safety: menores primero, con historial e indicador de menor calculado en BD', async () => {
      repMinor = (await as(SA, `insert into content_reports (entity_type, entity_id, reason, details) values ('athlete_profile', $1, 'fake_or_misleading', 'Perfil de un menor con datos falsos') returning id`, [u.minor])).rows[0].id;
      repOpp = (await as(SA, `insert into content_reports (entity_type, entity_id, reason, details) values ('opportunity', $1, 'incorrect_cost', 'La beca anunciada no coincide con la web oficial') returning id`, [randomUUID()])).rows[0].id;
      await expectError(() => as(support, `select * from moderation_queue()`), /admin_only/);
      await expectError(() => as(SA, `select * from moderation_queue()`), /admin_only/);
      await expectError(() => as(fin, `select * from moderation_queue()`), /admin_only/);
      const q = (await as(ts, `select * from moderation_queue()`)).rows;
      const firstAdult = q.findIndex((r) => !r.involves_minor);
      eq(q.slice(firstAdult).some((r) => r.involves_minor), false, 'ningún menor detrás de un adulto');
      const m = q.find((r) => r.id === repMinor);
      eq(m.involves_minor, true, 'perfil de menor'); eq(q.find((r) => r.id === repOpp).involves_minor, false);
      eq(m.events.length, 1); eq(m.events[0].kind, 'created');
      eq(Object.keys(q[0]).includes('reporter_id'), false, 'la cola no expone a quien denuncia');
      eq((await as(support, `select count(*)::int n from content_report_events where report_id = $1`, [repMinor])).rows[0].n, 0, 'soporte no ve el historial');
      eq((await as(SA, `select count(*)::int n from content_report_events`)).rows[0].n, 0, 'la persona tampoco');
      await expectError(() => as(ts, `insert into content_report_events (report_id, kind, body) values ($1, 'note', 'x')`, [repMinor]), /permission denied/);
    });
    await check('MOD-2 toda decisión exige motivo, queda en el historial y en la auditoría; no se decide dos veces', async () => {
      await expectError(() => as(support, `select content_report_decide($1, 'dismissed', 'Soporte no decide denuncias')`, [repOpp]), /admin_only/);
      await as(support, `update content_reports set status = 'reviewing' where id = $1`, [repOpp]);
      eq((await db.query(`select status from content_reports where id = $1`, [repOpp])).rows[0].status, 'open', 'soporte no cambia denuncias ni por la tabla');
      await as(ts, `select content_report_decide($1, 'reviewing')`, [repOpp]);
      await as(ts, `select content_report_note($1, 'evidence', 'Captura de la web oficial: beca de 12.000 USD, no 30.000')`, [repOpp]);
      await expectError(() => as(ts, `select content_report_decide($1, 'actioned', 'corto')`, [repOpp]), /decision_reason_required/);
      await as(ts, `select content_report_decide($1, 'actioned', 'Cifra corregida con la organización y aviso enviado')`, [repOpp]);
      await expectError(() => as(ts, `select content_report_decide($1, 'dismissed', 'Cambio de opinión sin motivo nuevo')`, [repOpp]), /already_decided/);
      const ev = (await as(ts, `select kind from content_report_events where report_id = $1 order by created_at, kind`, [repOpp])).rows.map((r) => r.kind);
      eq(['created', 'status', 'evidence', 'decision'].every((k) => ev.includes(k)), true, `historial: ${ev.join(',')}`);
      const audits = (await db.query(`select action from audit_logs where entity_id = $1`, [repOpp])).rows.map((r) => r.action);
      eq(['content_report_reviewing', 'content_report_evidence', 'content_report_actioned'].every((a) => audits.includes(a)), true, `auditoría: ${audits.join(',')}`);
      const caseId = (await as(ts, `select safety_case_open('Menor: perfil falso', 'minor', 'critical', $1, null, array[$2]::uuid[])`, [u.minor, repMinor])).rows[0].safety_case_open;
      const mq = (await as(ts, `select case_id, case_status, events from moderation_queue() where id = $1`, [repMinor])).rows[0];
      eq(mq.case_id, caseId); eq(mq.case_status, 'open'); eq(mq.events.some((e) => e.kind === 'escalated'), true, 'escalado en el historial');
    });
  }
  results.push('\nEmpieza aquí: primeros pasos (estado propio) e invitaciones al equipo de la agencia');
  await check('ONB-1 cada persona solo ve y cambia su propio estado de la lista; anon nada', async () => {
    await as(u.agent, `insert into onboarding_checklist_state (user_id, kind, logged_steps) values ($1, 'agency', '{profile}')`, [u.agent]);
    await as(u.agent, `update onboarding_checklist_state set hidden_at = now() where user_id = $1 and kind = 'agency'`, [u.agent]);
    eq((await as(u.agent, `select count(*)::int n from onboarding_checklist_state where hidden_at is not null`)).rows[0].n, 1, 'propio');
    eq((await as(u.coach, `select count(*)::int n from onboarding_checklist_state`)).rows[0].n, 0, 'ajeno visible');
    eq((await as(u.coach, `update onboarding_checklist_state set hidden_at = null where user_id = $1 returning 1`, [u.agent])).rowCount, 0, 'ajeno editable');
    eq((await as(u.coach, `delete from onboarding_checklist_state where user_id = $1 returning 1`, [u.agent])).rowCount, 0, 'ajeno borrable');
    await expectError(() => as(u.coach, `insert into onboarding_checklist_state (user_id, kind) values ($1, 'recruit')`, [u.agent]), /row-level/);
    await expectError(() => as(u.agent, `update onboarding_checklist_state set user_id = $2 where user_id = $1`, [u.agent, u.coach]), /row-level|foreign key/);
    await expectError(() => as(u.agent, `insert into onboarding_checklist_state (user_id, kind) values ($1, 'otro')`, [u.agent]), /check/);
    await expectError(() => as(u.agent, `update onboarding_checklist_state set logged_steps = '{"<script>"}' where user_id = $1`, [u.agent]), /check/);
    await expectError(() => as(null, `select * from onboarding_checklist_state`), /permission denied/);
  });
  await check('ONB-2 evento onboarding_step_completed admitido y deduplicado por clave', async () => {
    await as(u.agent, `select log_event('onboarding_step_completed', '{"kind":"agency","step":"profile"}', 'onb:agency:profile')`);
    await as(u.agent, `select log_event('onboarding_step_completed', '{"kind":"agency","step":"profile"}', 'onb:agency:profile')`);
    await as(u.agent, `select log_event('onboarding_completed', '{"kind":"agency","source":"checklist"}', 'onb:agency:completed')`);
    eq((await db.query(`select count(*)::int n from product_events where user_id = $1 and dedupe_key like 'onb:agency:%'`, [u.agent])).rows[0].n, 2, 'sin duplicados');
  });
  await check('ONB-3 la agencia invita a su equipo: solo agentes adultos aceptan; un coach no', async () => {
    const agent3 = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'agent3@test.dev', $2)`, [agent3, { display_name: 'agent3' }]);
    await as(agent3, `insert into user_roles (user_id, role) values ($1, 'agent')`, [agent3]);
    await as(agent3, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [agent3, yearsAgo(30)]);
    // Agencia nueva (la de las pruebas anteriores ya tiene ocupados los puestos de su plan).
    const owner = randomUUID();
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'owner-onb@test.dev', $2)`, [owner, { display_name: 'owner-onb' }]);
    await as(owner, `insert into user_roles (user_id, role) values ($1, 'agent')`, [owner]);
    await as(owner, `insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [owner, yearsAgo(40)]);
    const onbAgency = (await as(owner, `insert into organizations (name, type, created_by) values ('Onb Agency', 'agency', $1) returning id`, [owner])).rows[0].id;
    const tk = (await as(owner, `insert into organization_invitations (organization_id, invited_by, member_role) values ($1, $2, 'recruiter') returning token`, [onbAgency, owner])).rows[0].token;
    await expectError(() => as(u.coach2, `select accept_organization_invitation($1)`, [tk]), /agent_role_required/);
    await expectError(() => as(agent3, `insert into organization_invitations (organization_id, invited_by) values ($1, $2)`, [onbAgency, agent3]), /row-level/);
    await as(agent3, `select accept_organization_invitation($1)`, [tk]);
    eq((await as(agent3, `select count(*)::int n from organization_members where organization_id = $1 and user_id = $2`, [onbAgency, agent3])).rows[0].n, 1, 'miembro');
    await expectError(() => as(agent3, `select accept_organization_invitation($1)`, [tk]), /invitation_invalid/);
  });

  // ---------------------------------------------------------------- Addendum §1/§3 · Super Admin global y BI de la fundadora
  results.push('\nSuper Admin global: panel agregado, ingresos del webhook y gestión de cuentas');
  await check('SA-1 panel global: solo super admin; nadie más (ni anónimo, ni usuarios, ni soporte, ni finanzas)', async () => {
    for (const who of [u.coach, u.adult, u.agent, support, fin, ts]) {
      await expectError(() => as(who, `select admin_global_overview()`), /admin_only/);
    }
    await expectError(() => as(null, `select admin_global_overview()`), /permission denied/);
    for (const who of [sa, u.admin]) {
      const m = (await as(who, `select admin_global_overview(current_date - 30, current_date) m`)).rows[0].m;
      for (const k of ['users', 'by_role', 'organizations', 'opportunities', 'processes', 'messages', 'reports', 'by_country', 'by_sport']) eq(k in m, true, k);
      eq(m.segmented, false);
      eq(typeof m.users.total, 'number', 'sin filtros: total exacto');
      eq(m.by_country.rows.every((r) => r.users >= 5), true, 'k-anonimato por país');
      eq(m.by_sport.every((r) => r.athletes === null || r.athletes >= 5), true, 'k-anonimato por deporte');
      eq(JSON.stringify(m).includes(u.adult) || JSON.stringify(m).includes(T), false, 'ningún id de persona');
    }
  });
  await check('SA-2 panel global: filtros validados y segmentos pequeños ocultos (<5)', async () => {
    const few = [];
    for (let i = 0; i < 3; i++) few.push(await mkUser(`is-ath-${i}`, 'athlete', 22));
    await db.query(`update profiles set country = 'IS' where id = any($1::uuid[])`, [few]);
    const m = (await as(sa, `select admin_global_overview(null, null, 'is', null, 'athlete') m`)).rows[0].m;
    eq(m.segmented, true);
    eq(m.filters.country, 'IS');
    eq(m.users.total, null, '3 personas: oculto');
    eq(m.by_role.athlete, null, 'rol con 3: oculto');
    eq(m.by_role.coach, 0, 'cero no identifica');
    eq(m.by_country.rows.length, 0, 'país con <5 no se lista');
    eq(m.by_country.hidden_groups, 1);
    for (let i = 3; i < 6; i++) few.push(await mkUser(`is-ath-${i}`, 'athlete', 22));
    await db.query(`update profiles set country = 'IS' where id = any($1::uuid[])`, [few]);
    eq((await as(sa, `select admin_global_overview(null, null, 'IS', null, 'athlete') m`)).rows[0].m.users.total, 6, '6 personas: visible');
    await expectError(() => as(sa, `select admin_global_overview(null, null, 'España')`), /invalid_country/);
    await expectError(() => as(sa, `select admin_global_overview(null, null, null, 'quidditch')`), /invalid_sport/);
    await expectError(() => as(sa, `select admin_global_overview(null, null, null, null, 'admin')`), /invalid_role/);
    await expectError(() => as(sa, `select admin_global_overview(current_date, current_date - 1)`), /invalid_range/);
    await expectError(() => as(sa, `select admin_global_overview(current_date - 1000, current_date)`), /range_too_long/);
  });
  await check('SA-3 ingresos: finanzas o super admin; sale solo de lo que escribió el webhook de Stripe', async () => {
    for (const who of [u.coach, u.agent, support, ts]) await expectError(() => as(who, `select admin_revenue_overview()`), /admin_only/);
    await expectError(() => as(null, `select admin_revenue_overview()`), /permission denied/);
    const r = (await as(fin, `select admin_revenue_overview(current_date - 30, current_date) r`)).rows[0].r;
    for (const k of ['source', 'subscriptions', 'paying_agencies', 'trials', 'canceled_in_range', 'past_due_now', 'payment_failed_in_range', 'ledger']) eq(k in r, true, k);
    eq(r.source.events_total >= 1, true, 'eventos del webhook');
    eq(r.payment_failed_in_range >= 1, true, 'pago fallido del webhook (P15)');
    eq(r.subscriptions.every((s) => Object.keys(s).sort().join(',') === 'agency,audience,count,currency,interval,name,plan,price_cents,quantity,status'), true, 'solo agregados');
    eq(JSON.stringify(r).includes('cus_'), false, 'sin ids de cliente');
    await as(sa, `select admin_revenue_overview()`);
  });
  await check('SA-4 buscar persona: soporte o T&S; datos mínimos; menor sin país; email solo exacto; auditado sin el email', async () => {
    for (const who of [u.coach, u.adult, fin]) await expectError(() => as(who, `select * from admin_user_lookup('adult')`), /admin_only/);
    await expectError(() => as(null, `select * from admin_user_lookup('adult')`), /permission denied/);
    await expectError(() => as(support, `select * from admin_user_lookup('ad')`), /query_too_short/);
    await db.query(`update profiles set country = 'ES' where id = $1`, [u.minor]);
    const byName = (await as(support, `select * from admin_user_lookup('minor')`)).rows;
    const mrow = byName.find((r) => r.user_id === u.minor);
    eq(!!mrow, true, 'encuentra por nombre');
    eq(mrow.is_minor, true);
    eq(mrow.country, null, 'del menor no se enseña el país');
    eq(Object.keys(mrow).some((k) => /email$|phone|birth/.test(k)), false, 'sin email, teléfono ni nacimiento');
    eq((await as(support, `select * from admin_user_lookup('adult@test.dev')`)).rows[0]?.user_id, u.adult, 'email exacto');
    eq((await as(support, `select * from admin_user_lookup('@test.dev')`)).rows.length, 0, 'trozo de email: nada');
    const audit = (await db.query(`select details from audit_logs where action = 'admin_user_lookup' and actor_id = $1 order by id`, [support])).rows;
    eq(audit.length >= 3, true, 'cada búsqueda auditada');
    eq(audit.some((a) => JSON.stringify(a.details).includes('adult@test.dev')), false, 'el email buscado no se guarda');
  });
  await check('SA-5 suspender/reactivar: solo T&S, motivo obligatorio, bloquea en la base de datos y deja auditoría', async () => {
    const V = await mkUser('sa-victim', 'athlete', 27);
    await expectError(() => as(support, `select admin_set_user_suspension($1, true, 'Suplantación confirmada por documentos')`, [V]), /admin_only/);
    await expectError(() => as(u.coach, `select admin_set_user_suspension($1, true, 'Suplantación confirmada por documentos')`, [V]), /admin_only/);
    await expectError(() => as(null, `select admin_set_user_suspension($1, true, 'Suplantación confirmada por documentos')`, [V]), /permission denied/);
    await expectError(() => as(ts, `select admin_set_user_suspension($1, true, 'corto')`, [V]), /reason_required/);
    await expectError(() => as(ts, `select admin_set_user_suspension($1, true, 'Me suspendo para probar')`, [ts]), /cannot_moderate_self/);
    await expectError(() => as(ts, `select admin_set_user_suspension($1, true, 'Suspender a otra admin no vale')`, [sa]), /cannot_suspend_admin/);
    eq((await as(ts, `select admin_set_user_suspension($1, true, 'Suplantación confirmada por documentos') s`, [V])).rows[0].s, 'suspended');
    eq((await as(ts, `select admin_set_user_suspension($1, true, 'Suplantación confirmada por documentos') s`, [V])).rows[0].s, 'already_suspended', 'idempotente');
    eq((await as(V, `select is_restricted($1, null, 'messaging') r`, [V])).rows[0].r, true, 'bloqueada en la BD');
    eq((await as(support, `select suspended from admin_user_lookup($1::text)`, [V])).rows[0].suspended, true, 'el estado se ve');
    const s1 = (await db.query(`select reason from audit_logs where action = 'admin_user_suspended' and entity_id = $1 and actor_id = $2`, [V, ts])).rows;
    eq(s1.length, 1, 'auditada'); eq(s1[0].reason, 'Suplantación confirmada por documentos');
    eq((await db.query(`select count(*)::int n from audit_logs where action = 'moderation_suspended' and actor_id = $1`, [ts])).rows[0].n >= 1, true, 'y en moderación');
    eq((await db.query(`select count(*)::int n from notifications where user_id = $1 and kind = 'moderation.action'`, [V])).rows[0].n, 1, 'la persona recibe aviso y puede apelar');
    await expectError(() => as(ts, `select admin_set_user_suspension($1, false, 'ok')`, [V]), /reason_required/);
    eq((await as(ts2, `select admin_set_user_suspension($1, false, 'Documentación verificada: era la titular') s`, [V])).rows[0].s, 'reactivated');
    eq((await as(V, `select is_restricted($1, null, 'messaging') r`, [V])).rows[0].r, false, 'reactivada');
    eq((await db.query(`select count(*)::int n from audit_logs where action = 'admin_user_reactivated' and entity_id = $1 and actor_id = $2`, [V, ts2])).rows[0].n, 1);
    eq((await as(ts, `select admin_set_user_suspension($1, false, 'Nada que reactivar aquí') s`, [V])).rows[0].s, 'not_suspended');
    await expectError(() => as(u.coach, `insert into moderation_actions (subject_user, action, reason) values ($1, 'suspended', 'Atajo sin función ni rol')`, [V]), /permission denied|row-level/);
  });

  // ---------------------------------------------------------------- Matriz rol × dato (auditoría Spec v3, slice 1)
  results.push('\nMatriz rol × dato (H1 notas, H2 visibilidad de atletas, H3 compliance)');
  {
    const dean = randomUUID(); const probe = randomUUID(); const teen = randomUUID(); const mom = randomUUID(); const grown = randomUUID();
    for (const [id, key, role, age] of [[dean, 'dean', 'university', 45], [probe, 'probe', 'coach', 35], [teen, 'teen', 'athlete', 15], [mom, 'mom', 'parent', 42], [grown, 'grown', 'athlete', 20]]) {
      await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, `${key}@matriz.test`, { display_name: key }]);
      await db.query(`insert into user_roles (user_id, role) values ($1, $2)`, [id, role]);
      await db.query(`insert into private_profile_data (user_id, date_of_birth) values ($1, $2)`, [id, yearsAgo(age)]);
    }
    for (const id of [teen, grown]) {
      await db.query(`insert into athlete_profiles (user_id, sport_id, graduation_year, profile_visibility) values ($1, 'basketball', 2028, 'verified_orgs')`, [id]);
    }
    await db.query(`insert into parent_athlete_links (parent_id, athlete_id, invited_by, status, approved_at, relationship, guardian_consent_given, verification_status)
      values ($1, $2, $2, 'approved', now(), 'legal_guardian', true, 'athlete_confirmed')`, [mom, teen]);
    const org = (await as(dean, `insert into organizations (name, type, created_by) values ('Matriz University', 'university', $1) returning id`, [dean])).rows[0].id;
    await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [org]);
    await as(dean, `insert into organization_members (organization_id, user_id, member_role) values ($1, $2, 'coach')`, [org, probe]);
    await as(dean, `insert into org_notes (organization_id, athlete_id, author_id, body) values ($1, $2, $3, 'Nota privada de scouting')`, [org, grown, dean]);
    await as(dean, `insert into recruiting_needs (organization_id, title, sport_id) values ($1, 'Bases 2028', 'basketball')`, [org]);
    await as(dean, `insert into org_candidates (organization_id, athlete_id) values ($1, $2)`, [org, grown]);
    const setRole = (role) => as(dean, `update organization_members set member_role = $3 where organization_id = $1 and user_id = $2`, [org, probe, role]);
    const n = async (sql) => (await as(probe, sql, [org])).rows[0].n;
    const view = async (athlete) => (await as(probe, `select public.can_view_athlete($1) v`, [athlete])).rows[0].v;

    await check('MATRIZ-0 · control positivo: un coach ve notas, candidatos, necesidades, el perfil «verified_orgs» y el menor con tutor', async () => {
      await setRole('coach');
      eq(await n(`select count(*)::int n from org_notes where organization_id = $1`), 1, 'notas');
      eq(await n(`select count(*)::int n from org_candidates where organization_id = $1`), 1, 'candidatos');
      eq(await n(`select count(*)::int n from recruiting_needs where organization_id = $1`), 1, 'necesidades');
      eq((await as(probe, `select public.is_verified_recruiter() v`)).rows[0].v, true, 'reclutador verificado');
      eq(await view(grown), true, 'adulto verified_orgs');
      eq(await view(teen), true, 'menor con tutor activo');
    });

    await check('MATRIZ-H1 · admissions no lee ni escribe notas privadas de scouting (sí ve lo académico)', async () => {
      await setRole('admissions');
      eq(await n(`select count(*)::int n from org_notes where organization_id = $1`), 0, 'notas visibles');
      await expectError(() => as(probe, `insert into org_notes (organization_id, athlete_id, author_id, body) values ($1, $2, $3, 'intento')`, [org, grown, probe]), /row-level security|violates/);
      eq((await as(probe, `select org_can($1, 'notes') x, org_can($1, 'academic') y`, [org])).rows[0].x, false);
      eq((await as(probe, `select org_can($1, 'academic') y`, [org])).rows[0].y, true, 'académico');
    });

    await check('MATRIZ-H3 · compliance no ve candidatos ni necesidades fuera de su cola (conserva la auditoría)', async () => {
      await setRole('compliance');
      eq(await n(`select count(*)::int n from org_candidates where organization_id = $1`), 0, 'candidatos');
      eq(await n(`select count(*)::int n from recruiting_needs where organization_id = $1`), 0, 'necesidades');
      eq(await n(`select count(*)::int n from org_notes where organization_id = $1`), 0, 'notas');
      eq((await as(probe, `select org_can($1, 'audit') a`, [org])).rows[0].a, true, 'auditoría');
      eq(await n(`select count(*)::int n from org_activity where organization_id = $1 and athlete_id is not null`), 0, 'actividad ligada a atletas');
      eq(await n(`select count(*)::int n from org_activity where organization_id = $1 and athlete_id is null`) > 0, true, 'actividad de la organización (miembros)');
      await setRole('coach');
      eq(await n(`select count(*)::int n from org_activity where organization_id = $1 and athlete_id is not null`) > 0, true, 'control: el coach sí ve la actividad del candidato');
    });

    await check('MATRIZ-H2 · viewer, staff, compliance y admissions no ven perfiles «verified_orgs» ni menores', async () => {
      for (const role of ['viewer', 'staff', 'compliance', 'admissions']) {
        await setRole(role);
        eq((await as(probe, `select public.is_verified_recruiter() v`)).rows[0].v, false, `${role}: reclutador verificado`);
        eq(await view(grown), false, `${role}: adulto verified_orgs`);
        eq(await view(teen), false, `${role}: menor`);
        eq((await as(probe, `select count(*)::int n from athlete_profiles where user_id = $1`, [teen])).rows[0].n, 0, `${role}: fila del menor`);
      }
    });

    await check('MATRIZ-H2 · los roles que descubren atletas siguen viéndolos (sin regresión)', async () => {
      for (const role of ['head_coach', 'assistant_coach', 'recruiting_coordinator', 'analyst', 'admin']) {
        await setRole(role);
        eq(await view(grown), true, `${role}: adulto verified_orgs`);
        eq(await view(teen), true, `${role}: menor con tutor`);
      }
    });

    await check('MATRIZ-H2 · organización suspendida: nadie ve perfiles «verified_orgs» ni menores; al reactivarla vuelve', async () => {
      await setRole('coach');
      await as(u.admin, `update organizations set org_status = 'suspended' where id = $1`, [org]);
      eq((await as(probe, `select public.is_verified_recruiter() v`)).rows[0].v, false, 'suspendida');
      eq(await view(grown), false, 'adulto con org suspendida');
      eq(await view(teen), false, 'menor con org suspendida');
      await as(u.admin, `update organizations set org_status = 'active' where id = $1`, [org]);
      eq(await view(teen), true, 'reactivada');
    });

    await check('MATRIZ · la versión del catálogo de permisos cambia con la matriz', async () => {
      eq((await as(probe, `select org_policy_version() v`)).rows[0].v, 'org-policy-2027-01-04');
    });

    // ---------------------------------------------------------------- Exportaciones (auditoría Spec v3, slice 2 · H4)
    results.push('\nExportaciones auditadas y con consentimiento del atleta (H4)');
    const list = (await as(dean, `insert into org_shortlists (organization_id, name, visibility, owner_id) values ($1, 'Export 2028', 'team', $2) returning id`, [org, dean])).rows[0].id;
    await as(dean, `insert into org_shortlist_members (shortlist_id, organization_id, athlete_id) values ($1, $2, $3)`, [list, org, grown]);
    const audits = async () => (await db.query(`select count(*)::int n from audit_logs where action = 'data.export' and entity_id = $1`, [list])).rows[0].n;

    await check('EXP-1 · sin la capacidad «export» no se registra ni se exporta (y no queda fila de auditoría)', async () => {
      await setRole('coach');
      await expectError(() => as(probe, `select log_export('recruit_shortlist', 1, $1, $2)`, [org, list]), /export_forbidden/);
      eq(await audits(), 0, 'filas de auditoría');
    });

    await check('EXP-2 · exportar registra quién, alcance, filas y clasificación, y deja actividad de la organización', async () => {
      await setRole('head_coach');
      await as(probe, `select log_export('recruit_shortlist', 1, $1, $2)`, [org, list]);
      const r = (await db.query(`select actor_id, entity, organization_id, details->>'rows' rows, classification from audit_logs where action = 'data.export' and entity_id = $1`, [list])).rows;
      eq(r.length, 1, 'una fila');
      eq(r[0].actor_id, probe, 'actor'); eq(r[0].entity, 'recruit_shortlist', 'tipo'); eq(r[0].organization_id, org, 'organización');
      eq(r[0].rows, '1', 'filas'); eq(r[0].classification, 'sensitive', 'clasificación');
      eq((await as(dean, `select count(*)::int n from org_activity where organization_id = $1 and kind = 'export'`, [org])).rows[0].n, 1, 'actividad');
    });

    await check('EXP-3 · otra organización no exporta ni registra una lista ajena; el id de la lista debe ser de esa organización', async () => {
      await expectError(() => as(u.uni, `select log_export('recruit_shortlist', 1, $1, $2)`, [org, list]), /export_forbidden/);
      await expectError(() => as(probe, `select log_export('recruit_shortlist', 1, $1, $2)`, [org, randomUUID()]), /export_scope_mismatch/);
      await expectError(() => as(probe, `select log_export('recruit_shortlist', 1, $1)`, [org]), /export_scope_mismatch/);
      eq(await audits(), 1, 'sin filas nuevas');
    });

    await check('EXP-4 · log_export: anónimo, tipo inválido, lista de espera sin admin y alcance falso se rechazan', async () => {
      await expectError(() => as(null, `select log_export('saved_list', 1)`), /permission denied|auth_required/);
      await expectError(() => as(probe, `select log_export('todo', 1)`), /invalid_export_kind/);
      await expectError(() => as(probe, `select log_export('saved_list', -1)`), /invalid_export_rows/);
      await expectError(() => as(probe, `select log_export('waitlist', 1)`), /export_forbidden/);
      await expectError(() => as(probe, `select log_export('personal_data', 1, $1)`, [org]), /export_forbidden/);
      await expectError(() => as(u.uni, `select log_export('agency_cases', 1, $1)`, [org]), /export_forbidden/);
      eq((await as(grown, `select log_export('personal_data', 4) is not null ok`)).rows[0].ok, true, 'el titular registra su propia descarga');
      eq((await as(u.admin, `select log_export('waitlist', 2) is not null ok`)).rows[0].ok, true, 'admin exporta la lista de espera');
      await expectError(() => as(probe, `insert into audit_logs (actor_id, action, entity) values ($1, 'data.export', 'fake')`, [probe]), /permission denied|row-level/);
    });

    await check('EXP-5 · allow_export: sin preferencia no se exporta; el atleta decide bloque a bloque; quien no ve el perfil nunca obtiene permiso', async () => {
      const flags = async (who = probe) => (await as(who, `select allow_physical p, allow_videos v, allow_stats s from athlete_export_flags($1::uuid[])`, [[grown]])).rows;
      eq((await flags()).length, 1, 'una fila');
      eq((await flags())[0].p, false, 'físico por defecto');
      eq((await flags())[0].v, false, 'vídeo por defecto');
      eq((await flags())[0].s, false, 'stats por defecto');
      await as(grown, `insert into passport_field_policies (athlete_id, field_group, allow_filter, allow_match, allow_compare, allow_export) values ($1, 'physical', true, true, true, true)`, [grown]);
      eq((await flags())[0].p, true, 'físico permitido');
      eq((await flags())[0].v, false, 'vídeo sigue sin permiso');
      await as(grown, `insert into passport_field_policies (athlete_id, field_group, allow_filter, allow_match, allow_compare, allow_export) values ($1, 'videos', true, true, true, true)`, [grown]);
      eq((await flags())[0].v, true, 'vídeo permitido');
      eq((await flags())[0].s, false, 'stats sigue sin permiso');
      await as(grown, `insert into passport_field_policies (athlete_id, field_group, allow_filter, allow_match, allow_compare, allow_export) values ($1, 'stats', true, true, true, true)`, [grown]);
      eq((await flags())[0].s, true, 'stats permitidas');
      const brand = (await flags(u.brand))[0];
      eq(brand.p || brand.v || brand.s, false, 'una marca que no ve el perfil «verified_orgs» no obtiene permiso');
      await expectError(() => as(null, `select * from athlete_export_flags($1::uuid[])`, [[grown]]), /permission denied/);
    });

    await check('EXP-6 · freno: como mucho 120 exportaciones por persona y hora', async () => {
      const before = (await db.query(`select count(*)::int n from audit_logs where actor_id = $1 and action = 'data.export'`, [grown])).rows[0].n;
      for (let i = before; i < 120; i++) await as(grown, `select log_export('saved_list', 1)`);
      await expectError(() => as(grown, `select log_export('saved_list', 1)`), /export_rate_limited/);
    });
  }

  // ---------------------------------------------------------------- Aislamiento y Storage (auditoría Spec v3, slice 3)
  // Solo pruebas: no cambia el producto. Cierra 14 #12 y 32 #7/#12 de docs/product/AUDITORIA_SPEC_V3.md.
  results.push('\nAislamiento entre agencias, universidad ↔ agencia y Storage (slice 3)');
  {
    const agA = await mkUser('s3-agente-a', 'agent', 38); const agA2 = await mkUser('s3-agente-a2', 'agent', 30);
    const agB = await mkUser('s3-agente-b', 'agent', 41); const deanU = await mkUser('s3-dean', 'university', 50);
    const Z = await mkUser('s3-atleta', 'athlete', 20);
    const AgA = (await as(agA, `insert into organizations (name, type, created_by) values ('Agencia S3 A', 'agency', $1) returning id`, [agA])).rows[0].id;
    const AgB = (await as(agB, `insert into organizations (name, type, created_by) values ('Agencia S3 B', 'agency', $1) returning id`, [agB])).rows[0].id;
    const Uni = (await as(deanU, `insert into organizations (name, type, created_by) values ('S3 State University', 'university', $1) returning id`, [deanU])).rows[0].id;
    for (const o of [AgA, AgB, Uni]) await as(u.admin, `update organizations set verification_status = 'verified' where id = $1`, [o]);
    await db.query(`insert into organization_members (organization_id, user_id, member_role, agency_role) values ($1, $2, 'recruiter', 'recruiter')`, [AgA, agA2]);
    const PERMS_Z = [...BASIC_PERMS, 'organization.contact', 'documents.view'];
    const repZ = await repRequest(agA, AgA, Z, { perms: PERMS_Z });
    await as(Z, `select representation_respond($1, true)`, [repZ]);
    // Datos privados de la agencia A sobre su atleta.
    const contactA = (await as(agA, `insert into agency_contacts (agency_id, institution_name, sport_id, name, role_title, email)
      values ($1, 'S3 State University', 'basketball', 'Coach Lee', 'Head Coach', 'lee@s3.edu') returning id`, [AgA])).rows[0].id;
    const caseA = (await as(agA, `insert into recruiting_cases (agency_id, athlete_id, institution_name, sport_id, cycle, contact_id, stage)
      values ($1, $2, 'S3 State University', 'basketball', '2027-28', $3, 'approved_to_contact') returning id`, [AgA, Z, contactA])).rows[0].id;
    await as(agA, `insert into recruiting_case_activities (case_id, kind, body) values ($1, 'note', 'Nota interna de la agencia A')`, [caseA]);
    await as(agA, `insert into recruiting_case_tasks (case_id, title, assignee_id, due_date) values ($1, 'Llamar al coach', $2, current_date + 3)`, [caseA, agA]);
    const outA = (await as(agA, `select * from case_outreach_create($1, null, 'lee@s3.edu', 'Prospect: guard, class of 2027', 'Hi Coach, sharing a profile for your review.')`, [caseA])).rows[0].id;
    // Datos privados de la universidad.
    await as(deanU, `insert into org_notes (organization_id, athlete_id, author_id, body) values ($1, $2, $3, 'Scouting privado S3')`, [Uni, Z, deanU]);
    await as(deanU, `insert into recruiting_needs (organization_id, title, sport_id) values ($1, 'Bases 2028', 'basketball')`, [Uni]);
    await as(deanU, `insert into org_candidates (organization_id, athlete_id) values ($1, $2)`, [Uni, Z]);
    // Un documento del atleta con su archivo en Storage.
    const path = `${Z}/s3-expediente.pdf`;
    const docZ = (await as(Z, `insert into athlete_documents (athlete_id, kind, title, storage_path, uploaded_at) values ($1, 'transcript', 'Expediente S3', $2, now()) returning id`, [Z, path])).rows[0].id;
    await db.query(`insert into storage.objects (bucket_id, name) values ('athlete-documents', $1)`, [path]);
    const cnt = async (who, sql, params = []) => (await as(who, sql, params)).rows[0].n;
    const see = (who) => stor(who, `select count(*)::int n from storage.objects where name = $1`, [path]);
    const grant = async (org) => (await as(Z, `insert into document_access_grants (document_id, athlete_id, organization_id, purpose, expires_at)
      values ($1, $2, $3, 'application_review', now() + interval '5 days') returning id`, [docZ, Z, org])).rows[0].id;

    await check('AISL-0 · control positivo: la agencia A ve su proceso, contacto, historial, tareas y envío; la universidad, sus notas, necesidades y candidatos', async () => {
      eq(await cnt(agA, `select count(*)::int n from recruiting_cases where id = $1`, [caseA]), 1, 'proceso');
      eq(await cnt(agA, `select count(*)::int n from agency_contacts where id = $1`, [contactA]), 1, 'contacto');
      eq(await cnt(agA, `select count(*)::int n from recruiting_case_activities where case_id = $1 and kind = 'note'`, [caseA]), 1, 'nota interna');
      eq(await cnt(agA, `select count(*)::int n from recruiting_case_tasks where case_id = $1`, [caseA]), 1, 'tarea');
      eq(await cnt(agA, `select count(*)::int n from case_outreach where id = $1`, [outA]), 1, 'envío');
      for (const t of ['org_notes', 'recruiting_needs', 'org_candidates']) eq(await cnt(deanU, `select count(*)::int n from ${t} where organization_id = $1`, [Uni]), 1, t);
    });

    await check('AISL-1 · una segunda agencia (no una marca) no ve procesos, historial, tareas, contactos ni envíos de la primera', async () => {
      for (const t of ['recruiting_cases', 'agency_contacts', 'case_outreach']) eq(await cnt(agB, `select count(*)::int n from ${t} where agency_id = $1`, [AgA]), 0, t);
      for (const t of ['recruiting_case_activities', 'recruiting_case_tasks']) eq(await cnt(agB, `select count(*)::int n from ${t} where case_id = $1`, [caseA]), 0, t);
      eq(await cnt(agB, `select count(*)::int n from case_outreach_list($1)`, [caseA]), 0, 'lista de envíos ajena');
    });

    await check('AISL-2 · la segunda agencia tampoco escribe: ni historial, ni tareas, ni mover, borrar o crear procesos, ni contactos, ni envíos', async () => {
      await expectError(() => as(agB, `insert into recruiting_case_activities (case_id, kind, body) values ($1, 'note', 'intrusión')`, [caseA]), /row-level security|not_allowed|permission denied/);
      await expectError(() => as(agB, `insert into recruiting_case_tasks (case_id, title) values ($1, 'intrusión')`, [caseA]), /row-level security|not_allowed|permission denied/);
      // Sin efecto: o la fila no es visible (0 filas) o la tabla ni siquiera admite esa orden (permission denied).
      // `delete` en recruiting_cases no se concede a authenticated (agency_core.sql:246): ahí se prueba el GRANT, no la RLS.
      const noEffect = (label, sql, params) => as(agB, sql, params).then((r) => eq(r.rowCount, 0, label),
        (e) => { if (!/permission denied|row-level security/.test(e.message)) throw e; });
      await noEffect('mover el proceso', `update recruiting_cases set stage = 'closed' where id = $1`, [caseA]);
      await noEffect('borrar el proceso', `delete from recruiting_cases where id = $1`, [caseA]);
      await noEffect('editar el contacto', `update agency_contacts set email = 'x@intruso.test' where id = $1`, [contactA]);
      await noEffect('borrar el contacto', `delete from agency_contacts where id = $1`, [contactA]);
      await noEffect('borrar la tarea', `delete from recruiting_case_tasks where case_id = $1`, [caseA]);
      await expectError(() => as(agB, `insert into recruiting_cases (agency_id, athlete_id, institution_name, sport_id, cycle) values ($1, $2, 'X', 'basketball', '2027-28')`, [AgA, Z]), /owner_not_member/);
      await expectError(() => as(agB, `insert into recruiting_cases (agency_id, athlete_id, institution_name, sport_id, cycle) values ($1, $2, 'X', 'basketball', '2027-28')`, [AgB, Z]), /row-level security|representation_required/);
      await expectError(() => as(agB, `select * from case_outreach_create($1, null, 'a@b.co', 'Hola', 'Cuerpo de prueba')`, [caseA]), /not_allowed|row-level security|representation_required/);
      await expectError(() => as(agB, `select case_outreach_mark($1, 'sent')`, [outA]), /not_allowed/);
      const after = (await db.query(`select c.stage, k.email from recruiting_cases c join agency_contacts k on k.id = c.contact_id where c.id = $1`, [caseA])).rows[0];
      eq(after.stage, 'approved_to_contact', 'el proceso sigue igual'); eq(after.email, 'lee@s3.edu', 'el contacto sigue igual');
    });

    await check('AISL-3 · universidad → procesos de agencia = 0; agencia → candidatos, notas y necesidades de la universidad = 0', async () => {
      for (const t of ['recruiting_cases', 'agency_contacts', 'case_outreach']) eq(await cnt(deanU, `select count(*)::int n from ${t} where agency_id = $1`, [AgA]), 0, `universidad → ${t}`);
      eq(await cnt(deanU, `select count(*)::int n from recruiting_case_activities where case_id = $1`, [caseA]), 0, 'universidad → historial');
      for (const t of ['org_candidates', 'org_notes', 'recruiting_needs']) eq(await cnt(agA, `select count(*)::int n from ${t} where organization_id = $1`, [Uni]), 0, `agencia → ${t}`);
      await expectError(() => as(agA, `insert into org_notes (organization_id, athlete_id, author_id, body) values ($1, $2, $3, 'intrusión')`, [Uni, Z, agA]), /row-level security/);
    });

    await check('AISL-4 · Storage con agencia: sin concesión no; con concesión y documents.view sí; caducada, sin permiso o revocada, no', async () => {
      eq(await see(agA), 0, 'agencia sin concesión');
      const g1 = await grant(AgA);
      eq(await see(agA), 1, 'agencia con concesión y documents.view');
      eq(await see(agA2), 0, 'miembro de la agencia sin asignación');
      await as(agA, `select representation_assign($1, $2, 'secondary')`, [repZ, agA2]);
      eq(await see(agA2), 1, 'el mismo miembro, ya asignado (control positivo)');
      eq(await see(agB), 0, 'otra agencia');
      eq(await see(deanU), 0, 'universidad sin concesión');
      await db.query(`update document_access_grants set expires_at = now() - interval '1 minute' where id = $1`, [g1]);
      eq(await see(agA), 0, 'concesión caducada');
      const g2 = await grant(AgA);
      eq(await see(agA), 1, 'nueva concesión');
      await as(Z, `select representation_set_permissions($1, $2::text[])`, [repZ, PERMS_Z.filter((p) => p !== 'documents.view')]);
      eq(await see(agA), 0, 'concesión sin documents.view');
      await as(Z, `select representation_set_permissions($1, $2::text[])`, [repZ, PERMS_Z]);
      eq(await see(agA), 1, 'permiso devuelto');
      await as(Z, `update document_access_grants set revoked_at = now() where id = $1`, [g2]);
      eq(await see(agA), 0, 'concesión revocada');
    });

    await check('AISL-5 · ruta adivinada desde otra agencia: ni con una concesión a su nombre sin representar al atleta; tampoco sube a su carpeta', async () => {
      const g3 = await grant(AgB);
      eq(await see(agB), 0, 'otra agencia con una concesión a su nombre');
      eq(await stor(agB, `select count(*)::int n from storage.objects where name like $1`, [`${Z}/%`]), 0, 'carpeta del atleta');
      eq(await stor(agB, `select count(*)::int n from storage.objects where bucket_id = 'athlete-documents'`), 0, 'todo el bucket');
      await expectError(() => as(agB, `select document_open($1)`, [docZ]), /not_found|not_allowed/);
      for (const who of [agA, agB]) {
        await expectError(() => as(who, `insert into storage.objects (bucket_id, name) values ('athlete-documents', $1)`, [`${Z}/falso.pdf`]), /row-level security/);
        await expectError(() => as(who, `insert into storage.objects (bucket_id, name) values ('athlete-documents', $1)`, [`../${Z}/falso.pdf`]), /row-level security/);
      }
      await as(Z, `update document_access_grants set revoked_at = now() where id = $1`, [g3]);
      eq((await db.query(`select count(*)::int n from storage.objects where name like $1`, [`%${Z}/falso.pdf`])).rows[0].n, 0, 'nada subido');
    });
  }

  results.push('\nFase 8: mínimo privilegio (con los privilegios por defecto de Supabase)');
  await check('MP-1 la API no hereda privilegios por defecto: tablas nuevas cerradas, token_hash y registros de cookies ilegibles', async () => {
    await db.query(`create table public.f8_probe (id int primary key)`);
    try {
      for (const role of ['anon', 'authenticated']) {
        eq((await db.query(`select has_table_privilege($1, 'public.f8_probe', 'select') p`, [role])).rows[0].p, false, `${role} lee una tabla nueva`);
      }
    } finally { await db.query(`drop table public.f8_probe`); }
    await db.query(`create function public.f8_probe_fn() returns int language sql set search_path = public as $$ select 1 $$`);
    try {
      eq((await db.query(`select has_function_privilege('anon', 'public.f8_probe_fn()', 'execute') p`)).rows[0].p, true, 'PUBLIC sigue (como en Postgres)');
      eq((await db.query(`select count(*)::int n from pg_proc p cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
        where p.proname = 'f8_probe_fn' and a.grantee in ('anon'::regrole, 'authenticated'::regrole)`)).rows[0].n, 0, 'sin concesión explícita a anon/authenticated');
    } finally { await db.query(`drop function public.f8_probe_fn()`); }
    await expectError(() => as(null, `select * from cookie_consent_logs`), /permission denied/);
    eq((await db.query(`select has_column_privilege('authenticated', 'public.email_verifications', 'token_hash', 'select') p`)).rows[0].p, false, 'token_hash');
    eq((await db.query(`select has_table_privilege('authenticated', 'public.payment_requirements', 'update') p`)).rows[0].p, false, 'pagos solo por funciones');
  });

  await check('MP-2 ninguna función SECURITY DEFINER queda abierta a PUBLIC; anon solo llama a las que tiene concedidas (D1 de S1)', async () => {
    // MP-1 fija que una función nueva nace con EXECUTE para PUBLIC. Una SECURITY DEFINER corre con los permisos de su dueño,
    // así que, si la API puede llamarla sin sesión, hay que retirarle PUBLIC al crearla y conceder EXECUTE a quien la necesite.
    const abiertas = (await db.query(`select p.oid::regprocedure::text f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where p.prosecdef and n.nspname not in ('pg_catalog', 'information_schema', 'auth', 'storage', 'extensions')
        and has_function_privilege('public', p.oid, 'execute') order by 1`)).rows.map((r) => r.f);
    eq(abiertas.join(', '), '', 'SECURITY DEFINER con EXECUTE para PUBLIC:');
    const anon = { 'public.flag_enabled(text)': true, 'public.opportunity_is_public(uuid)': true,
      'public.can_edit_shortlist(uuid)': false, 'public.can_see_shortlist(uuid)': false, 'public.org_can(uuid, text, uuid)': false,
      'public.org_has_document_grant(uuid)': false, 'public.program_in_org(uuid, uuid)': false, 'public.team_in_org(uuid, uuid, uuid)': false };
    for (const [fn, esperado] of Object.entries(anon)) {
      eq((await db.query(`select has_function_privilege('anon', $1, 'execute') p`, [fn])).rows[0].p, esperado, `anon ${fn}`);
      eq((await db.query(`select has_function_privilege('authenticated', $1, 'execute') p`, [fn])).rows[0].p, true, `authenticated ${fn}`);
    }
  });

  if (!process.env.SKIP_ERASURE) await check('RGPD: toda cuenta y toda organización se puede borrar (anonimiza auditoría, no bloquea)', async () => {
    await db.query(`select set_config('request.jwt.claims', '{}', false)`);
    const fails = [];
    for (const { id } of (await db.query(`select id from auth.users`)).rows) {
      try { await db.query(`delete from auth.users where id = $1`, [id]); } catch (e) { fails.push(`usuario: ${e.message} ${e.detail ?? ""} @ ${(e.where ?? "").split("\n").slice(0,3).join(" < ")}`); }
    }
    for (const { id } of (await db.query(`select id from public.organizations`)).rows) {
      try { await db.query(`delete from public.organizations where id = $1`, [id]); } catch (e) { fails.push(`organización: ${e.message} @ ${(e.where ?? "").split("\n")[0]}`); }
    }
    if (fails.length) throw new Error([...new Set(fails)].join(' | '));
    eq((await db.query(`select count(*)::int n from public.audit_logs where actor_id is not null`)).rows[0].n, 0, 'auditoría anonimizada');
  });

} finally {
  console.log(results.join('\n'));
  console.log(`\n${passed} pruebas OK · ${failed} fallidas`);
  await db.end();
  if (process.env.KEEP_DB) console.log(`(base conservada: ${dbName})`); else await admin.query(`drop database ${dbName}`);
  await admin.end();
  process.exitCode = failed ? 1 : 0;
}
