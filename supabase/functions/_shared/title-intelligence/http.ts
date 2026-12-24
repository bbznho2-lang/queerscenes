import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { canUseTitleIntelligence } from './authorization.ts';
export { corsHeaders };
export function json(data: unknown, status = 200) { return new Response(JSON.stringify(data), {status,headers:{...corsHeaders,'Content-Type':'application/json'}}); }
export async function administrator(req: Request) {
  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return false;
  const client = createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error} = await client.auth.getUser(authorization.slice(7));
  if (error || !data.user) return false;
  return canUseTitleIntelligence(client,data.user.id);
}
export async function fetchJson(url: string, options: RequestInit = {}) {
  const response = await fetch(url,{...options,signal:AbortSignal.timeout(15000),headers:{'User-Agent':'QueerScenes/1.0 (catalog metadata; queerscenes.lovable.app)',...options.headers}});
  if (!response.ok) { const e = new Error(response.status === 429 ? 'A fonte atingiu o limite de consultas. Tente novamente mais tarde.' : 'A fonte não respondeu. O cadastro manual continua disponível.'); (e as any).status = response.status === 429 ? 429 : 502; throw e; }
  return response.json();
}
