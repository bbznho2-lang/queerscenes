import { fetchJson } from './http.ts';
import { plainText, translatedGenres } from './rules.ts';
const WD = 'https://www.wikidata.org/w/api.php';
async function wiki(params: Record<string,string>, endpoint=WD) { return fetchJson(`${endpoint}?${new URLSearchParams({format:'json',origin:'*',...params})}`); }
export async function entities(ids: string[]) {
  if (!ids.length) return [];
  const data = await wiki({action:'wbgetentities',ids:ids.join('|'),props:'labels|descriptions|claims',languages:'pt|en',languagefallback:'1'});
  return Object.values(data.entities || {}) as any[];
}
const values = (e:any,property:string) => (e.claims?.[property] || []).filter((c:any)=>c.rank !== 'deprecated').map((c:any)=>c.mainsnak?.datavalue?.value).filter(Boolean);
const label = (e:any) => e.labels?.pt?.value || e.labels?.en?.value || e.id;
const description = (e:any) => e.descriptions?.pt?.value || e.descriptions?.en?.value || '';
export async function searchWiki(nome:string) {
  const data = await wiki({action:'wbsearchentities',search:nome,language:'en',uselang:'pt',limit:'8',type:'item'});
  const pt = await wiki({action:'wbsearchentities',search:nome,language:'pt',uselang:'pt',limit:'8',type:'item'});
  return entities([...new Set([...(data.search||[]),...(pt.search||[])].map((r:any)=>r.id))].slice(0,10) as string[]);
}
export async function titleSearch(nome:string,series:boolean) {
 const candidates:any[]=[];const warnings:string[]=[];
 try { for(const e of await searchWiki(nome)) { if (!values(e,'P161').length && !values(e,'P57').length && !/film|filme|série|series|television|televis/i.test(description(e))) continue; candidates.push({id:e.id,nome:label(e),descricao:description(e),ano:String(values(e,'P577')[0]?.time || '').slice(1,5),fonte:'wikidata'}); } } catch(e){warnings.push((e as Error).message);}
 if (series) { try { const rows=await fetchJson(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(nome)}`); for(const r of rows.slice(0,5)) candidates.push({id:String(r.show.id),nome:r.show.name,descricao:plainText(r.show.summary || ''),ano:r.show.premiered?.slice(0,4),fonte:'tvmaze'}); }catch(e){warnings.push((e as Error).message);} }
 return {candidatos:candidates.slice(0,8),avisos:warnings};
}
export async function titleDetails(id:string,source:string) {
 if(source==='tvmaze') {
  const show=await fetchJson(`https://api.tvmaze.com/shows/${id}`);
  return {nome:show.name,sinopse:plainText(show.summary || ''),genres:translatedGenres(show.genres || []),fonte:show.url,avisos:['Sinopse da TVmaze pode estar em inglês.']};
 }
 const e=(await entities([id]))[0]; if(!e || e.missing !== undefined) throw new Error('Título não encontrado.');
 const ids=values(e,'P136').map((v:any)=>v.id); const genres=translatedGenres((await entities(ids)).map(label));
 return {nome:label(e),sinopse:'',descricao:description(e),genres,fonte:`https://www.wikidata.org/wiki/${e.id}`,avisos:['Wikidata não fornece sinopse narrativa. A sinopse existente permanece intacta.']};
}
