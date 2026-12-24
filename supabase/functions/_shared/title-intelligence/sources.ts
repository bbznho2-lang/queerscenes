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
export async function commonsPhoto(filename?:string) {
  if (!filename) return {foto_url:null,foto_autor:null,foto_licenca:null,foto_fonte:null};
  const data = await wiki({action:'query',titles:`File:${filename}`,prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'240'},'https://commons.wikimedia.org/w/api.php');
  const image = (Object.values(data.query?.pages || {}) as any[])[0]?.imageinfo?.[0];
  const meta = image?.extmetadata || {};
  // Never imply an image is licensed when Commons provides no license record.
  const license = plainText(meta.LicenseShortName?.value || meta.UsageTerms?.value || '');
  return {foto_url:license ? image?.thumburl || image?.url || null : null,foto_autor:plainText(meta.Artist?.value || '') || null,foto_licenca:license || null,foto_fonte:image?.descriptionurl || null};
}
export async function wikiPerson(e:any) { return {nome:label(e),descricao:description(e),wikidata_id:e.id,tvmaze_id:null,fonte:`https://www.wikidata.org/wiki/${e.id}`,...await commonsPhoto(values(e,'P18')[0])}; }
export async function actorSearch(nome:string,series:boolean) {
  const candidates:any[]=[]; const warnings:string[]=[];
  try { const people=(await searchWiki(nome)).filter(e=>values(e,'P31').some((v:any)=>v.id==='Q5')).slice(0,5); for (const e of people) { try { candidates.push(await wikiPerson(e)); } catch { candidates.push({nome:label(e),descricao:description(e),wikidata_id:e.id,foto_url:null,fonte:`https://www.wikidata.org/wiki/${e.id}`}); warnings.push('Não foi possível consultar a foto na Wikimedia Commons.'); } } } catch(e) { warnings.push((e as Error).message); }
  if (series && candidates.length<5) {
    try { const data=await fetchJson(`https://api.tvmaze.com/search/people?q=${encodeURIComponent(nome)}`); for(const row of data.slice(0,5-candidates.length)) { const p=row.person; candidates.push({nome:p.name,descricao:[p.country?.name,p.birthday].filter(Boolean).join(' · '),tvmaze_id:p.id,wikidata_id:null,foto_url:null,foto_autor:null,foto_licenca:null,foto_fonte:p.url,fonte:p.url,observacao:'TVmaze não fornece licença e autor específicos da foto. Use sem foto ou envie uma foto autorizada.'}); } } catch(e){warnings.push((e as Error).message);}
  }
  return {candidatos:candidates.slice(0,5),avisos:[...new Set(warnings)]};
}
export async function titleSearch(nome:string,series:boolean) {
 const candidates:any[]=[];const warnings:string[]=[];
 try { for(const e of await searchWiki(nome)) { if (!values(e,'P161').length && !values(e,'P57').length && !/film|filme|série|series|television|televis/i.test(description(e))) continue; candidates.push({id:e.id,nome:label(e),descricao:description(e),ano:String(values(e,'P577')[0]?.time || '').slice(1,5),fonte:'wikidata'}); } } catch(e){warnings.push((e as Error).message);}
 if (series) { try { const rows=await fetchJson(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(nome)}`); for(const r of rows.slice(0,5)) candidates.push({id:String(r.show.id),nome:r.show.name,descricao:plainText(r.show.summary || ''),ano:r.show.premiered?.slice(0,4),fonte:'tvmaze'}); }catch(e){warnings.push((e as Error).message);} }
 return {candidatos:candidates.slice(0,8),avisos:warnings};
}
export async function titleDetails(id:string,source:string) {
 if(source==='tvmaze') {
  const show=await fetchJson(`https://api.tvmaze.com/shows/${id}?embed=cast`);
  return {nome:show.name,sinopse:plainText(show.summary || ''),genres:translatedGenres(show.genres || []),elenco:(show._embedded?.cast || []).slice(0,12).map((c:any,index:number)=>({nome:c.person.name,tvmaze_id:c.person.id,wikidata_id:null,personagem:c.character?.name || '',ordem:index,foto_url:null,foto_fonte:c.person.url,foto_autor:null,foto_licenca:null})),fonte:show.url,avisos:['Sinopse da TVmaze pode estar em inglês. Fotos da TVmaze não têm licença individual informada; envie uma foto autorizada se necessário.']};
 }
 const e=(await entities([id]))[0]; if(!e || e.missing !== undefined) throw new Error('Título não encontrado.');
 const ids=values(e,'P136').map((v:any)=>v.id); const genres=translatedGenres((await entities(ids)).map(label));
 const castEntities=await entities(values(e,'P161').slice(0,12).map((v:any)=>v.id));
 const elenco=[];
 for(const actor of castEntities) {
   let p:any;try{p=await wikiPerson(actor);}catch{p={nome:label(actor),wikidata_id:actor.id,foto_url:null};}
   const claim=(e.claims?.P161||[]).find((c:any)=>c.mainsnak?.datavalue?.value?.id===actor.id);
   const role=claim?.qualifiers?.P4633?.[0]?.datavalue?.value || '';
   elenco.push({...p,personagem:typeof role==='string'?role:'',ordem:elenco.length});
 }
 return {nome:label(e),sinopse:'',descricao:description(e),genres,elenco,fonte:`https://www.wikidata.org/wiki/${e.id}`,avisos:['Wikidata não fornece sinopse narrativa. A sinopse existente permanece intacta.']};
}
