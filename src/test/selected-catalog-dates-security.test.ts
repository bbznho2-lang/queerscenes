import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Execute the shipped migration in isolated PostgreSQL. No live accounts or
// submissions are created; these fixtures model the pre-existing policies.
const db = new PGlite();
beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '11111111-1111-4111-8111-111111111111'::uuid $$;
    CREATE FUNCTION public.has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(current_setting('test.admin',true),'off')='on' $$;
    CREATE FUNCTION public.admin_pin_verified() RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(current_setting('test.pin',true),'off')='on' $$;
    GRANT USAGE ON SCHEMA public,auth TO anon,authenticated;
    CREATE TABLE contents(id integer PRIMARY KEY, section text NOT NULL, is_archived boolean NOT NULL);
    CREATE TABLE episodes(id integer PRIMARY KEY,content_id integer);
    CREATE TABLE featured_episodes(id integer PRIMARY KEY,content_id integer,episode_id integer);
    CREATE TABLE paywall_customizations(id integer PRIMARY KEY,content_id integer);
    CREATE TABLE site_notes(id integer PRIMARY KEY,body text,is_active boolean DEFAULT true);
    CREATE TABLE content_comments(id integer,created_at timestamptz DEFAULT now());
    CREATE TABLE title_requests(id integer,created_at timestamptz DEFAULT now());
    CREATE TABLE partnership_requests(id integer,created_at timestamptz DEFAULT now());
    CREATE TABLE profiles(id integer,created_at timestamptz DEFAULT now(),first_name text,is_premium boolean DEFAULT false);
    INSERT INTO profiles VALUES(1,'2020-01-01T00:00:00Z','Original',true);
    INSERT INTO contents VALUES(1,'series',false),(2,'gl',false),(3,' BL ',false),(4,'series',true),(5,'animation-anime',false);
    INSERT INTO episodes SELECT id,id FROM contents;
    INSERT INTO featured_episodes SELECT id,id,NULL FROM contents UNION ALL SELECT id+10,NULL,id FROM contents;
    INSERT INTO paywall_customizations SELECT id,id FROM contents;
    INSERT INTO site_notes VALUES(1,'Original',true);
    GRANT SELECT ON contents,episodes,featured_episodes,paywall_customizations TO anon,authenticated;
    GRANT SELECT,INSERT,UPDATE,DELETE ON site_notes TO authenticated;
    GRANT SELECT ON site_notes TO anon;
    ALTER TABLE contents ENABLE ROW LEVEL SECURITY;
    ALTER TABLE featured_episodes ENABLE ROW LEVEL SECURITY;
    ALTER TABLE paywall_customizations ENABLE ROW LEVEL SECURITY;
    ALTER TABLE site_notes ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Public can view active contents" ON contents FOR SELECT TO anon,authenticated USING(NOT is_archived);
    CREATE POLICY "Admins can view all contents" ON contents FOR SELECT TO authenticated USING(has_role(auth.uid(),'admin'));
    CREATE POLICY "Anyone can view featured episodes" ON featured_episodes FOR SELECT TO anon,authenticated USING(true);
    CREATE POLICY "Admins can view all featured episodes" ON featured_episodes FOR SELECT TO authenticated USING(has_role(auth.uid(),'admin'));
    CREATE POLICY "Public can read active paywall customizations" ON paywall_customizations FOR SELECT TO anon,authenticated USING(true);
    CREATE POLICY "Admins can manage paywall customizations" ON paywall_customizations FOR ALL TO authenticated USING(has_role(auth.uid(),'admin')) WITH CHECK(has_role(auth.uid(),'admin'));
    CREATE POLICY "Anyone can view active site notes" ON site_notes FOR SELECT TO anon,authenticated USING(is_active);
    CREATE POLICY "Admins can insert site notes" ON site_notes FOR INSERT TO authenticated WITH CHECK(has_role(auth.uid(),'admin'));
    CREATE POLICY "Admins can update site notes" ON site_notes FOR UPDATE TO authenticated USING(has_role(auth.uid(),'admin'));
    CREATE POLICY "Admins can delete site notes" ON site_notes FOR DELETE TO authenticated USING(has_role(auth.uid(),'admin'));
  `);
  await db.exec(readFileSync('drizzle/migrations/0038_protect_retired_catalog_announcements_and_submission_dates.sql','utf8'));
}, 20000);
beforeEach(async () => { await db.exec("RESET ROLE; SET test.admin='off'; SET test.pin='off';"); });
afterAll(async () => { await db.close(); });

describe('selected retired-catalog read rules', () => {
  it.each(['anon','authenticated'])('%s cannot read retired or archived titles', async (role) => {
    await db.exec(`SET ROLE ${role}`);
    expect((await db.query('SELECT id FROM contents ORDER BY id')).rows).toEqual([{id:1},{id:5}]);
  });
  it.each(['anon','authenticated'])('%s cannot read direct or episode releases for hidden titles', async (role) => {
    await db.exec(`SET ROLE ${role}`);
    expect((await db.query('SELECT id FROM featured_episodes ORDER BY id')).rows).toEqual([{id:1},{id:5},{id:11},{id:15}]);
  });
  it.each(['anon','authenticated'])('%s cannot read hidden-title paywall details', async (role) => {
    await db.exec(`SET ROLE ${role}`);
    expect((await db.query('SELECT id FROM paywall_customizations ORDER BY id')).rows).toEqual([{id:1},{id:5}]);
  });
  it('preserves administrative history reads', async () => {
    await db.exec("SET test.admin='on'; SET ROLE authenticated;");
    for (const [table,total] of [['contents',5],['featured_episodes',10],['paywall_customizations',5]] as const) {
      expect((await db.query(`SELECT * FROM ${table}`)).rows).toHaveLength(total);
    }
  });
});

describe('announcement writes require role and PIN', () => {
  it.each([['administrator without PIN','on','off'],['ordinary user with PIN','off','on'],['ordinary user','off','off']])('%s cannot create, edit or delete', async (_label,admin,pin) => {
    await db.exec(`SET test.admin='${admin}'; SET test.pin='${pin}'; SET ROLE authenticated;`);
    await expect(db.query("INSERT INTO site_notes VALUES(2,'Forged',true)")).rejects.toThrow(/row-level security/);
    expect((await db.query("UPDATE site_notes SET body='Forged' WHERE id=1 RETURNING id")).rows).toEqual([]);
    expect((await db.query('DELETE FROM site_notes WHERE id=1 RETURNING id')).rows).toEqual([]);
    expect((await db.query('SELECT body FROM site_notes WHERE id=1')).rows).toEqual([{body:'Original'}]);
  });
  it('verified administrator can create, edit and delete', async () => {
    await db.exec("SET test.admin='on'; SET test.pin='on'; SET ROLE authenticated;");
    expect((await db.query("INSERT INTO site_notes VALUES(2,'New',true) RETURNING id")).rows).toEqual([{id:2}]);
    expect((await db.query("UPDATE site_notes SET body='Updated' WHERE id=2 RETURNING body")).rows).toEqual([{body:'Updated'}]);
    expect((await db.query('DELETE FROM site_notes WHERE id=2 RETURNING id')).rows).toEqual([{id:2}]);
  });
  it('visitors can still read active announcements', async () => {
    await db.exec('SET ROLE anon');
    expect((await db.query('SELECT body FROM site_notes')).rows).toEqual([{body:'Original'}]);
  });
});

describe('server-owned creation dates', () => {
  it.each(['content_comments','title_requests','partnership_requests','profiles'])('%s ignores past and future dates', async (table) => {
    for (const [id,date] of [[2,'1900-01-01'],[3,'2100-01-01']] as const) {
      const result = await db.query<{actual:boolean}>(`INSERT INTO ${table}(id,created_at) VALUES($1,$2) RETURNING created_at = statement_timestamp() AS actual`,[id,date]);
      expect(result.rows).toEqual([{actual:true}]);
    }
  });
  it('profile edits preserve the original date and existing membership', async () => {
    const result=await db.query("UPDATE profiles SET created_at='2100-01-01',first_name='Updated' WHERE id=1 RETURNING created_at='2020-01-01T00:00:00Z' AS preserved,first_name,is_premium");
    expect(result.rows).toEqual([{preserved:true,first_name:'Updated',is_premium:true}]);
  });
});