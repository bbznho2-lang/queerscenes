import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
const db = new PGlite();
const title = '11111111-1111-4111-8111-111111111111';
const genre = '22222222-2222-4222-8222-222222222222';
beforeAll(async()=>{
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${title}'::uuid $$;
 CREATE FUNCTION has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('test.admin',true)='on' $$;
 CREATE FUNCTION admin_pin_verified() RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('test.pin',true)='on' $$;
 CREATE TABLE contents(id uuid PRIMARY KEY,synopsis text,cast_members jsonb);
 CREATE TABLE people(id uuid PRIMARY KEY);
 CREATE TABLE title_cast(title_id uuid,person_id uuid);
 CREATE TABLE title_genres(title_id uuid,genre_id uuid,principal boolean);
 GRANT ALL ON people,title_cast TO anon,authenticated;
 INSERT INTO contents VALUES('${title}','Saved synopsis','[]');`);
 await db.exec(readFileSync('drizzle/migrations/0039_retire_actor_feature.sql','utf8'));
},20000);
beforeEach(async()=>{await db.exec("SET test.admin='on'; SET test.pin='on'; DELETE FROM title_genres;");});
afterAll(async()=>{await db.close();});
describe('retired actor feature',()=>{
 it('rejects actor payloads instead of saving them',async()=>{
 await expect(db.query(`SELECT admin_save_title_metadata($1,NULL,$2::jsonb,true)`,[title,JSON.stringify([{nome:'Removed actor'}])])).rejects.toThrow('Actor feature has been removed');
 expect((await db.query('SELECT * FROM people')).rows).toEqual([]);
 });
 it('keeps reviewed genre saving and preserves the synopsis',async()=>{
 await db.query('SELECT admin_save_title_metadata($1,$2::jsonb,NULL,true)',[title,JSON.stringify([{genre_id:genre,principal:true}])]);
 expect((await db.query('SELECT genre_id,principal FROM title_genres')).rows).toEqual([{genre_id:genre,principal:true}]);
 expect((await db.query('SELECT synopsis FROM contents')).rows).toEqual([{synopsis:'Saved synopsis'}]);
 });
 it('clears legacy cast on writes so old screens cannot restore it',async()=>{
 await db.query('UPDATE contents SET cast_members=$1::jsonb WHERE id=$2',[JSON.stringify([{name:'Removed actor'}]),title]);
 expect((await db.query('SELECT cast_members FROM contents')).rows).toEqual([{cast_members:[]}]);
 });
 it('removes application access to actor tables',async()=>{
 expect((await db.query("SELECT has_table_privilege('anon','people','SELECT') AS public_read,has_table_privilege('authenticated','title_cast','INSERT') AS actor_write")).rows).toEqual([{public_read:false,actor_write:false}]);
 });
 it('still requires the administrator PIN for genre updates',async()=>{
 await db.exec("SET test.pin='off'");
 await expect(db.query('SELECT admin_save_title_metadata($1,$2::jsonb)',[title,'[]'])).rejects.toThrow('Administrator and valid PIN required');
 });
});
