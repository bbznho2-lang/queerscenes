import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const db = new PGlite();
const user = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${user}'::uuid $$;
    CREATE FUNCTION current_user_can_play_premium() RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('test.supporter',true)='on' $$;
    CREATE FUNCTION system_notification_sender() RETURNS uuid LANGUAGE sql AS $$ SELECT '${other}'::uuid $$;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,email text);
    CREATE TABLE profiles(user_id uuid PRIMARY KEY,email text,first_name text,is_premium boolean,premium_plan text,premium_expires_at timestamptz);
    INSERT INTO auth.users VALUES('${user}','Owner@Example.com'),('${other}','payer@example.com');
    INSERT INTO profiles VALUES('${user}','payer@example.com','Original',true,'monthly','2100-01-01');
    CREATE TABLE contents(id integer PRIMARY KEY,section text,is_archived boolean);
    INSERT INTO contents VALUES(1,'series',false),(2,'series',true),(3,' GL ',false),(4,'bl',false),(5,'realities',false),(6,' Reality ',false),(7,'animation-anime',false);
    CREATE TABLE content_comments(id integer PRIMARY KEY,content_id integer,user_id uuid,body text);
    INSERT INTO content_comments SELECT id,id,'${user}','Historical' FROM contents;
    CREATE TABLE content_clicks(id integer PRIMARY KEY,clicked_at timestamptz,user_id uuid);
    INSERT INTO content_clicks VALUES(1,'2020-01-01','${user}');
    CREATE TABLE title_requests(id integer PRIMARY KEY,title_name text,status text,user_id uuid,updated_at timestamptz DEFAULT now());
    CREATE TABLE direct_messages(sender_id uuid,recipient_id uuid,body text,notification_title text,notification_link text,created_at timestamptz DEFAULT now());
    INSERT INTO title_requests VALUES(1,'Already added','added','${user}','2020-01-01'),(2,'Earlier notice','pending','${user}','2020-01-01');
    INSERT INTO direct_messages(sender_id,recipient_id,body,notification_title) VALUES('${other}','${user}','Good news! "Earlier notice" is now available on Queer Scenes. Watch it now.','Your wishlist title is here');
    CREATE FUNCTION notify_title_request_added() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
    CREATE TRIGGER trg_notify_title_request_added AFTER UPDATE OF status ON title_requests FOR EACH ROW EXECUTE FUNCTION notify_title_request_added();
    GRANT USAGE ON SCHEMA public,auth TO anon,authenticated;
    GRANT SELECT ON contents,content_comments TO anon,authenticated;
    GRANT SELECT,INSERT,UPDATE ON profiles,content_clicks,title_requests TO authenticated;
    GRANT INSERT ON content_comments TO authenticated;
    ALTER TABLE content_comments ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Authenticated can insert own comments" ON content_comments FOR INSERT TO authenticated WITH CHECK(auth.uid()=user_id AND current_user_can_play_premium());
    CREATE POLICY "Public can view comments on active contents" ON content_comments FOR SELECT TO anon,authenticated USING(true);
  `);
  await db.exec(readFileSync('drizzle/migrations/0040_protect_account_identity_comments_notifications_and_click_dates.sql','utf8'));
}, 20000);
beforeEach(async () => { await db.exec("RESET ROLE; SET test.supporter='on';"); });
afterAll(async () => { await db.close(); });

describe('account-owned profile email', () => {
  it('repairs legacy email mismatches without changing membership', async () => {
    expect((await db.query('SELECT email,is_premium,premium_plan,premium_expires_at > now() AS active FROM profiles')).rows)
      .toEqual([{email:'owner@example.com',is_premium:true,premium_plan:'monthly',active:true}]);
  });
  it('ignores forged email updates while preserving name editing', async () => {
    await db.exec('SET ROLE authenticated');
    expect((await db.query("UPDATE profiles SET email='payer@example.com',first_name='Updated' RETURNING email,first_name")).rows)
      .toEqual([{email:'owner@example.com',first_name:'Updated'}]);
  });
  it('cannot reassign the profile to a payer account', async () => {
    await db.exec('SET ROLE authenticated');
    await expect(db.query(`UPDATE profiles SET user_id='${other}'`)).rejects.toThrow('Profile account cannot be changed');
  });
  it('ignores a forged email on profile creation', async () => {
    await db.exec('SET ROLE authenticated');
    expect((await db.query(`INSERT INTO profiles(user_id,email) VALUES('${other}','owner@example.com') RETURNING email`)).rows)
      .toEqual([{email:'payer@example.com'}]);
  });
  it('synchronizes legitimate account email changes', async () => {
    await db.query(`UPDATE auth.users SET email='New@Example.com' WHERE id='${user}'`);
    expect((await db.query(`SELECT email FROM profiles WHERE user_id='${user}'`)).rows).toEqual([{email:'new@example.com'}]);
  });
});

describe('public-title comment access', () => {
  it.each([2,3,4,5,6])('rejects new comments for hidden title %s', async (id) => {
    await db.exec('SET ROLE authenticated');
    await expect(db.query(`INSERT INTO content_comments VALUES($1,$2,'${user}','Forged')`,[100+id,id])).rejects.toThrow(/row-level security/);
  });
  it.each([1,7])('allows a supporter comment for available title %s', async (id) => {
    await db.exec('SET ROLE authenticated');
    await db.query(`INSERT INTO content_comments VALUES($1,$2,'${user}','Allowed')`,[100+id,id]);
    expect((await db.query('SELECT id FROM content_comments WHERE id=$1',[100+id])).rows).toEqual([{id:100+id}]);
  });
  it('keeps the active membership requirement', async () => {
    await db.exec("SET test.supporter='off'; SET ROLE authenticated");
    await expect(db.query(`INSERT INTO content_comments VALUES(200,1,'${user}','Denied')`)).rejects.toThrow(/row-level security/);
  });
  it.each(['anon','authenticated'])('%s cannot read hidden-title historical comments', async (role) => {
    await db.exec(`SET ROLE ${role}`);
    expect((await db.query('SELECT id FROM content_comments WHERE id < 100 ORDER BY id')).rows).toEqual([{id:1},{id:7}]);
  });
  it('preserves historical comments rather than deleting them', async () => {
    expect((await db.query('SELECT id FROM content_comments WHERE id < 100 ORDER BY id')).rows).toHaveLength(7);
  });
});

describe('durable availability notification', () => {
  it('sends one notice despite status toggles and attempts to clear its marker', async () => {
    await db.query(`INSERT INTO title_requests(id,title_name,status,user_id,added_notified_at) VALUES(3,'New title','pending','${user}','1900-01-01')`);
    expect((await db.query('SELECT added_notified_at FROM title_requests WHERE id=3')).rows).toEqual([{added_notified_at:null}]);
    await db.exec("UPDATE title_requests SET status='added' WHERE id=3; UPDATE title_requests SET status='pending',added_notified_at=NULL WHERE id=3; UPDATE title_requests SET status='added',added_notified_at=NULL WHERE id=3;");
    expect((await db.query("SELECT count(*)::int AS total FROM direct_messages WHERE body LIKE '%New title%'")).rows).toEqual([{total:1}]);
    expect((await db.query('SELECT added_notified_at IS NOT NULL AS marked FROM title_requests WHERE id=3')).rows).toEqual([{marked:true}]);
  });
  it.each([1,2])('does not resend historical notification for request %s', async (id) => {
    const before = (await db.query('SELECT count(*)::int AS total FROM direct_messages')).rows;
    await db.query("UPDATE title_requests SET status='pending',added_notified_at=NULL WHERE id=$1",[id]);
    await db.query("UPDATE title_requests SET status='added' WHERE id=$1",[id]);
    expect((await db.query('SELECT count(*)::int AS total FROM direct_messages')).rows).toEqual(before);
  });
  it('does not message an anonymous request', async () => {
    const before = (await db.query('SELECT count(*)::int AS total FROM direct_messages')).rows;
    await db.exec("INSERT INTO title_requests(id,title_name,status) VALUES(4,'Anonymous','pending'); UPDATE title_requests SET status='added' WHERE id=4;");
    expect((await db.query('SELECT count(*)::int AS total FROM direct_messages')).rows).toEqual(before);
  });
});

describe('server-owned analytics dates', () => {
  it.each([[2,'1900-01-01'],[3,'2100-01-01']])('stamps click %s with server time', async (id,date) => {
    await db.exec('SET ROLE authenticated');
    expect((await db.query(`INSERT INTO content_clicks VALUES($1,$2,'${user}') RETURNING clicked_at = statement_timestamp() AS actual`,[id,date])).rows)
      .toEqual([{actual:true}]);
  });
  it('retains the date of historical clicks during edits', async () => {
    expect((await db.query("UPDATE content_clicks SET clicked_at='2100-01-01' WHERE id=1 RETURNING clicked_at='2020-01-01'::timestamptz AS preserved")).rows)
      .toEqual([{preserved:true}]);
  });
});