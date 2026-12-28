import { supabase } from '@/integrations/supabase/client';
export const GENRE_NAMES = ['Drama','Romance','Comédia','Suspense','Terror','Ação','Aventura','Fantasia','Ficção científica','Documentário','Animação','Anime','Musical','Histórico','Crime','Coming of age','Família'] as const;
export type Genre = {id:string;nome_pt:string};
export type GenreDraft = {genre_id:string;principal:boolean};
export type Suggestion = {genres:string[];principal:string;encontrado:boolean};
export type OldTitle = {id:string;title:string;year:number;type:string;synopsis:string|null;banner_url:string|null;title_genres:GenreDraft[]};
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
 const genres=await readAllMetadata<GenreDraft>((f,t)=>supabase.from('title_genres').select('genre_id,principal').eq('title_id',id).order('genre_id').range(f,t));
 return {genres};
}
export async function saveTitleMetadata(id:string,genres:GenreDraft[]|null,replace=false,synopsis?:string) {
 const {data,error}=await supabase.rpc('admin_save_title_metadata',{_title_id:id,_genres:genres as any,_replace:replace,_synopsis:synopsis ?? null});
 if(error)throw new Error(error.message);return data as {genres_saved:number};
}
export async function loadOldTitles():Promise<OldTitle[]> {
 const titles=await readAllMetadata<OldTitle>((f,t)=>supabase.from('contents').select('id,title,year,tag,type,section,position,is_premium,is_archived,preview_video_url,synopsis,banner_url,title_genres(genre_id,principal)').order('title').order('id').range(f,t) as any);
 return titles.filter(t=>!t.title_genres.length);
}
export function genresForSuggestion(s:Suggestion,genres:Genre[]):GenreDraft[] {return s.genres.map(name=>{const g=genres.find(g=>g.nome_pt===name);if(!g)throw new Error(`Gênero desconhecido: ${name}`);return {genre_id:g.id,principal:name===s.principal};});}
export function reviewStatus(s:Suggestion):ReviewRow['status'] {return !s.encontrado || !s.genres.length ? 'sem resultado' : 'revisar';}
export function shouldReplaceExisting(existingCount:number,replace:boolean) {return replace || existingCount===0;}
export function reviewSummary(rows:ReviewRow[]) {return {updated:rows.filter(r=>r.updated).length,review:rows.filter(r=>!r.updated && (r.status==='revisar'||r.status==='encontrado')).length,noResult:rows.filter(r=>r.status==='sem resultado').length,pending:rows.filter(r=>r.status==='pendente').length};}
export async function runGenreBatches<T>(items:T[],request:(batch:T[])=>Promise<void>,progress:(done:number)=>void,stopped:()=>boolean,pause:()=>Promise<void>=()=>new Promise(resolve=>setTimeout(resolve,1500))) {
 let done=0;for(let i=0;i<items.length;i+=10){if(stopped())break;const batch=items.slice(i,i+10);await request(batch);done+=batch.length;progress(done);if(i+10<items.length && !stopped())await pause();}return done;
}
