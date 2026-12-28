import { beforeEach,describe,expect,it,vi } from 'vitest';
import { callIntelligence,IntelligenceAccessError } from './title-metadata';
const invoke=vi.hoisted(()=>vi.fn());
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke}}}));
beforeEach(()=>vi.clearAllMocks());
describe('research access recovery',()=>{
 it.each([401,403])('requests PIN recovery after HTTP %s',async status=>{
  invoke.mockResolvedValue({data:null,error:{context:new Response(JSON.stringify({error:'Conta administradora e PIN válido necessários.'}),{status})}});
  await expect(callIntelligence('buscar-dados-titulo',{nome:'Title'})).rejects.toBeInstanceOf(IntelligenceAccessError);
 });
 it('does not request PIN recovery for provider failures',async()=>{
  invoke.mockResolvedValue({data:null,error:{context:new Response(JSON.stringify({error:'Fonte indisponível'}),{status:502})}});
  const error=await callIntelligence('buscar-dados-titulo',{nome:'Title'}).catch(e=>e);
  expect(error).not.toBeInstanceOf(IntelligenceAccessError);expect(error).toBeInstanceOf(Error);expect((error as Error).message).toBe('Fonte indisponível');
 });
 it('still requests confirmation when an access error has no readable body',async()=>{
  invoke.mockResolvedValue({data:null,error:{context:new Response('',{status:403})}});
  await expect(callIntelligence('classificar-generos',{titulo:'Title'})).rejects.toBeInstanceOf(IntelligenceAccessError);
 });
});