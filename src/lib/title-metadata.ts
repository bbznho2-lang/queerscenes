import { supabase } from '@/integrations/supabase/client';
export const GENRE_NAMES = ['Drama','Romance','Comédia','Suspense','Terror','Ação','Aventura','Fantasia','Ficção científica','Documentário','Animação','Anime','Musical','Histórico','Crime','Coming of age','Família'] as const;
export type Genre = {id:string;nome_pt:string};
export type PersonDraft = {id?:string;substituir_foto?:boolean;nome:string;personagem?:string;ordem?:number;foto_url?:string|null;foto_autor?:string|null;foto_licenca?:string|null;foto_fonte?:string|null;wikidata_id?:string|null;tvmaze_id?:number|null;descricao?:string;fonte?:string;observacao?:string};
export type GenreDraft = {genre_id:string;principal:boolean};
export type Suggestion = {genres:string[];principal:string;encontrado:boolean};
export type OldTitle = {id:string;title:string;year:number;type:string;synopsis:string|null;banner_url:string|null;cast_members:unknown;title_genres:GenreDraft[];title_cast:{person_id:string}[]};
export type ReviewRow = {title:OldTitle;status:'pendente'|'encontrado'|'revisar'|'sem resultado';suggestion?:Suggestion;selected:boolean;error?:string;updated?:boolean};
export class IntelligenceAccessError extends Error {}
export async function callIntelligence<T>(name:string,body:unknown):Promise<T> {
  const {data,error}=await supabase.functions.invoke(name,{body});
  if(error){ let message='Não foi possível consultar a fonte. O cadastro manual continua disponível.'; const context=(error as any).context; try{const response=await context?.json();if(response?.error)message=response.error;}catch{} if(context?.status===401||context?.status===403)throw new IntelligenceAccessError('Confirme seu PIN de administrador para pesquisar. Se sua sessão terminou, entre novamente com sua conta administradora.');throw new Error(message); }
  if(data?.error)throw new Error(data.error);
  return data as T;
}
export async function readAllMetadata<T>(fetchPage:(from:number,to:number)=>PromiseLike<{data:T[]|null;error:{message:string}|null}>):Promise<T[]> {
  const result:T[]=[];
  for(let offset=0;;){const {data,error}=await fetchPage(offset,offset+499);if(error)throw new Error(error.message);if(!data?.length)return result;result.push(...data);offset+=data.length;}
}
export async function loadGenres():Promise<Genre[]> {
 const {data,error}=await supabase.from('genres').select('id,nome_pt').order('nome_pt');if(error)throw error;return data||[];
}
export async function loadTitleMetadata(id:string) {
 const [genres,cast,legacy]=await Promise.all([
 readAllMetadata<GenreDraft>((f,t)=>supabase.from('title_genres').select('genre_id,principal').eq('title_id',id).order('genre_id').range(f,t)),
 readAllMetadata<any>((f,t)=>supabase.from('title_cast').select('personagem,ordem,people(*)').eq('title_id',id).order('ordem').order('person_id').range(f,t)),
 supabase.from('contents').select('cast_members').eq('id',id).single()]);
 if(legacy.error)throw new Error(legacy.error.message);
 return {genres,cast:cast.length?cast.map(c=>({...c.people,personagem:c.personagem,ordem:c.ordem})) as PersonDraft[]:legacyCastDraft(legacy.data?.cast_members)};
}
export async function saveTitleMetadata(id:string,genres:GenreDraft[]|null,cast:PersonDraft[]|null,replace=false,synopsis?:string) {
 const {data,error}=await supabase.rpc('admin_save_title_metadata',{_title_id:id,_genres:genres as any,_cast:cast?.map((person,ordem)=>({...person,ordem})) as any,_replace:replace,_synopsis:synopsis ?? null});
 if(error)throw new Error(error.message);return data as {genres_saved:number;cast_saved:number};
}
export async function loadOldTitles():Promise<OldTitle[]> {
 const titles=await readAllMetadata<OldTitle>((f,t)=>supabase.from('contents').select('id,title,year,tag,type,section,position,is_premium,is_archived,preview_video_url,synopsis,banner_url,cast_members,title_genres(genre_id,principal),title_cast(person_id)').order('title').order('id').range(f,t) as any);
 return titles.filter(t=>!t.title_genres.length || (!t.title_cast.length && !(Array.isArray(t.cast_members)&&t.cast_members.length)));
}
export function genresForSuggestion(s:Suggestion,genres:Genre[]):GenreDraft[] {return s.genres.map(name=>{const g=genres.find(g=>g.nome_pt===name);if(!g)throw new Error(`Gênero desconhecido: ${name}`);return {genre_id:g.id,principal:name===s.principal};});}
export function legacyCastDraft(raw:unknown):PersonDraft[] {
 if(!Array.isArray(raw))return [];
 return raw.filter(p=>p&&typeof p.name==='string'&&p.name.trim()).map((p,ordem)=>({nome:p.name.trim(),personagem:p.role||'',foto_url:p.photo_url||null,ordem}));
}
export function parseCastLines(text:string):PersonDraft[]{return text.split('\n').map(line=>{const [nome,...role]=line.split('|');return {nome:nome.trim(),personagem:role.join('|').trim()};}).filter(p=>p.nome).map((p,ordem)=>({...p,ordem}));}
export function reviewStatus(s:Suggestion):ReviewRow['status'] {return !s.encontrado || !s.genres.length ? 'sem resultado' : 'revisar';}
export function shouldReplaceExisting(existingCount:number,replace:boolean) {return replace || existingCount===0;}
export function reviewSummary(rows:ReviewRow[]) {return {updated:rows.filter(r=>r.updated).length,review:rows.filter(r=>!r.updated && (r.status==='revisar'||r.status==='encontrado')).length,noResult:rows.filter(r=>r.status==='sem resultado').length,pending:rows.filter(r=>r.status==='pendente').length};}
export async function runGenreBatches<T>(items:T[],request:(batch:T[])=>Promise<void>,progress:(done:number)=>void,stopped:()=>boolean,pause:()=>Promise<void>=()=>new Promise(resolve=>setTimeout(resolve,1500))) {
 let done=0;for(let i=0;i<items.length;i+=10){if(stopped())break;const batch=items.slice(i,i+10);await request(batch);done+=batch.length;progress(done);if(i+10<items.length && !stopped())await pause();}return done;
}
