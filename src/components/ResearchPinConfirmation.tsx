import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';

export default function ResearchPinConfirmation({onVerified}:{onVerified:()=>Promise<void>}) {
 const [pin,setPin]=useState('');const [checking,setChecking]=useState(false);const [error,setError]=useState('');
 async function confirm(){setChecking(true);setError('');try{const {data,error}=await supabase.functions.invoke('verify-admin-pin',{body:{pin}});if(error)throw new Error('Não foi possível confirmar o acesso. Entre novamente com sua conta administradora e tente de novo.');if(data?.verified!==true)throw new Error('PIN não confirmado. Confira e tente novamente.');setPin('');await onVerified();}catch(e){setError((e as Error).message);}finally{setChecking(false);}}
 return <div className="rounded-lg border border-primary/30 p-3 space-y-2" aria-label="Confirmar acesso à pesquisa"><p className="text-sm">Confirme seu PIN de administrador para pesquisar aqui. Sua edição será preservada.</p><Input type="password" autoComplete="off" aria-label="PIN de administrador" maxLength={256} value={pin} disabled={checking} onChange={e=>setPin(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(pin&&!checking)void confirm();}}}/>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<Button type="button" size="sm" disabled={!pin||checking} onClick={()=>void confirm()}>{checking?'Confirmando…':'Confirmar PIN e pesquisar'}</Button></div>;
}