import { z } from 'npm:zod@3';
import { administrator,corsHeaders,json } from '../_shared/title-intelligence/http.ts';
import { titleSearch,titleDetails } from '../_shared/title-intelligence/sources.ts';
const schema=z.union([z.object({nome:z.string().trim().min(1).max(300),serie:z.boolean().default(false)}).strict(),z.object({id:z.string().max(30),fonte:z.enum(['wikidata','tvmaze'])}).strict().refine(x=>x.fonte==='wikidata'?/^Q\d+$/.test(x.id):/^\d+$/.test(x.id))]);
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Método não permitido'},405);
 if(!await administrator(req))return json({error:'Conta administradora e PIN válido necessários.'},403);
 try{const p=schema.safeParse(await req.json());if(!p.success)return json({error:'Busca inválida.'},400);return json('nome' in p.data?await titleSearch(p.data.nome,p.data.serie):await titleDetails(p.data.id,p.data.fonte));}catch(e){return json({error:(e as Error).message || 'Use o cadastro manual.'},502);}
});
