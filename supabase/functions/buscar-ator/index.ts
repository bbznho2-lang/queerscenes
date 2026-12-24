import { z } from 'npm:zod@3';
import { administrator,corsHeaders,json } from '../_shared/title-intelligence/http.ts';
import { actorSearch } from '../_shared/title-intelligence/sources.ts';
const schema=z.object({nome:z.string().trim().min(2).max(200),serie:z.boolean().default(false)}).strict();
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Método não permitido'},405);
 if(!await administrator(req))return json({error:'Conta administradora e PIN válido necessários.'},403);
 try{const p=schema.safeParse(await req.json());if(!p.success)return json({error:'Nome inválido.'},400);return json(await actorSearch(p.data.nome,p.data.serie));}catch(e){return json({error:'Não foi possível buscar o ator. Use o cadastro manual.'},502);}
});
