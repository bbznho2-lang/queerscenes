import { useEffect,useRef,useState } from 'react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { Link,useSearchParams } from 'react-router-dom';
import { ArrowLeft,Sparkles,CheckCheck,Search,UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Card,CardContent } from '@/components/ui/card';
import EditContentDialog from '@/components/EditContentDialog';
import ResearchPinConfirmation from '@/components/ResearchPinConfirmation';
import { toast } from 'sonner';
import { IntelligenceAccessError,callIntelligence,genresForSuggestion,loadGenres,loadOldTitles,reviewStatus,reviewSummary,runGenreBatches,saveTitleMetadata,type ReviewRow,type Suggestion } from '@/lib/title-metadata';
export default function OldTitlesAdmin(){
 const [params,setParams]=useSearchParams();const queryClient=useQueryClient();
 const titlesQuery=useQuery({queryKey:['old-titles-metadata'],queryFn:loadOldTitles});const genresQuery=useQuery({queryKey:['metadata-genres'],queryFn:loadGenres});
 const [rows,setRows]=useState<ReviewRow[]>([]);const [busy,setBusy]=useState(false);const [progress,setProgress]=useState({done:0,total:0});const [replace,setReplace]=useState(false);const [editing,setEditing]=useState<any>(null);const [summaryVisible,setSummaryVisible]=useState(false);
 const stopped=useRef(false);const alive=useRef(true);
 const [accessRequired,setAccessRequired]=useState(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;stopped.current=true;};},[]);
 useEffect(()=>{if(titlesQuery.data)setRows(old=>titlesQuery.data.map(title=>{const previous=old.find(r=>r.title.id===title.id);return previous?{...previous,title}:{title,status:'pendente',selected:false};}));},[titlesQuery.data]);
 function change(id:string,patch:Partial<ReviewRow>){setRows(old=>old.map(r=>r.title.id===id?{...r,...patch}:r));}
 const filter=params.get('status')||'todos';const search=params.get('q')||'';const visible=rows.filter(r=>(filter==='todos'||r.status===filter)&&r.title.title.toLowerCase().includes(search.toLowerCase()));
 function setParam(name:string,value:string){setParams(old=>{const next=new URLSearchParams(old);next.set(name,value);return next;},{replace:true});}
 async function suggest(){
  const pending=rows.filter(r=>r.status==='pendente'||r.status==='sem resultado');if(!pending.length)return;
  stopped.current=false;setBusy(true);setSummaryVisible(false);setProgress({done:0,total:pending.length});
  try{await runGenreBatches(pending,async batch=>{const response=await callIntelligence<{resultados:(Suggestion&{id:string})[]}>('classificar-generos',{titulos:batch.map(r=>({id:r.title.id,titulo:r.title.title,sinopse:r.title.synopsis||''}))});if(!alive.current)return;for(const r of batch){const suggestion=response.resultados.find(s=>s.id===r.title.id);if(!suggestion)throw new Error('Lote incompleto; os títulos não foram gravados.');change(r.title.id,{suggestion,status:reviewStatus(suggestion),selected:false,error:undefined});}},done=>{if(alive.current)setProgress(p=>({...p,done}));},()=>stopped.current||!alive.current);}catch(e){if(e instanceof IntelligenceAccessError)setAccessRequired(true);else toast.error((e as Error).message);}finally{if(alive.current){setBusy(false);setSummaryVisible(true);}}
 }
 async function apply(){
  const selected=rows.filter(r=>r.selected&&r.suggestion?.encontrado&&!r.updated);if(!selected.length)return;
  stopped.current=false;setBusy(true);setProgress({done:0,total:selected.length});
  try{let done=0;for(const row of selected){if(stopped.current||!alive.current)break;try{const result=await saveTitleMetadata(row.title.id,genresForSuggestion(row.suggestion!,genresQuery.data||[]),null,replace);if(!alive.current)break;if(result.genres_saved>0)change(row.title.id,{updated:true,selected:false,status:'encontrado',error:undefined});else change(row.title.id,{selected:false,error:'Gêneros existentes preservados. Use Revisar título para completar o elenco.'});}catch(e){if(alive.current)change(row.title.id,{error:(e as Error).message});}done++;if(alive.current)setProgress(p=>({...p,done}));}}finally{if(alive.current){setBusy(false);setSummaryVisible(true);void queryClient.invalidateQueries({queryKey:['title-metadata']});}}
 }
 const summary=reviewSummary(rows);
 return <main className="min-h-screen bg-background text-foreground pb-12"><header className="border-b border-border bg-background/80 backdrop-blur-xl"><div className="max-w-6xl mx-auto px-4 py-5 flex gap-3 items-center"><Button variant="ghost" size="icon" asChild><Link to="/admin" aria-label="Voltar ao painel"><ArrowLeft className="w-5 h-5"/></Link></Button><div><h1 className="text-xl font-bold neon-text-purple">Atualizar títulos antigos</h1><p className="text-xs text-muted-foreground mt-1">Títulos sem gêneros ou sem elenco. Nada é gravado até sua confirmação.</p></div></div></header>
 <div className="max-w-6xl mx-auto px-4 pt-6 space-y-5">
 {accessRequired&&<ResearchPinConfirmation onVerified={async()=>{setAccessRequired(false);await suggest();}}/>}
 {(titlesQuery.isPending||genresQuery.isPending)&&<p role="status">Carregando títulos…</p>}
 {(titlesQuery.isError||genresQuery.isError)&&<div role="alert" className="rounded-xl border border-destructive/40 p-4">Não foi possível carregar a lista. Seus títulos não foram alterados. <Button variant="outline" onClick={()=>{void titlesQuery.refetch();void genresQuery.refetch();}}>Tentar novamente</Button></div>}
 <Card className="border-primary/25 bg-primary/5"><CardContent className="pt-5 space-y-4"><div className="flex flex-wrap gap-2"><Button disabled={busy||!rows.some(r=>r.status==='pendente'||r.status==='sem resultado')||genresQuery.isPending||genresQuery.isError} onClick={suggest}><Sparkles className="w-4 h-4 mr-2"/>Sugerir gêneros em lote</Button><Button variant="outline" disabled={busy||!rows.some(r=>r.status==='encontrado'&&!r.updated)} onClick={()=>setRows(old=>old.map(r=>({...r,selected:r.status==='encontrado'&&!r.updated&&!!r.suggestion?.encontrado})))}><CheckCheck className="w-4 h-4 mr-2"/>Marcar todos os encontrados</Button><Button variant="outline" disabled={busy||!rows.some(r=>r.selected)||genresQuery.isError} onClick={apply}>Aplicar selecionados</Button>{busy&&<Button variant="ghost" onClick={()=>{stopped.current=true;}}>Parar após o lote atual</Button>}</div>
 <label className="text-sm flex gap-2 items-center"><Checkbox checked={replace} disabled={busy} onCheckedChange={v=>setReplace(v===true)}/>Substituir dados existentes</label><p className="text-xs text-muted-foreground">Os lotes têm até 10 títulos e pausa entre consultas. A sinopse nunca é alterada por esta operação. Gêneros existentes são preservados por padrão; o elenco é revisado no editor. Mantenha esta página aberta durante o processamento.</p>
 {progress.total>0&&<div className="space-y-2"><Progress aria-label="Progresso da atualização" value={progress.done/progress.total*100}/><p role="status" className="text-xs text-muted-foreground">{progress.done} de {progress.total} processados</p></div>}
 </CardContent></Card>
 <div className="flex flex-wrap gap-2 items-center"><Input aria-label="Buscar títulos antigos" placeholder="Buscar título…" value={search} onChange={e=>setParam('q',e.target.value)} className="max-w-sm"/>{['todos','pendente','encontrado','revisar','sem resultado'].map(s=><Button key={s} size="sm" variant={filter===s?'default':'outline'} onClick={()=>setParam('status',s)}>{s}</Button>)}</div>
 <p className="text-xs text-muted-foreground">{rows.length} títulos para completar · Revise cada sugestão e confirme para marcar como encontrado.</p>
 <div className="space-y-3">{visible.map(row=><Card key={row.title.id} className="bg-card border-border"><CardContent className="p-4 flex gap-3 items-start"><Checkbox aria-label={`Selecionar ${row.title.title}`} className="mt-2" checked={row.selected} disabled={busy||!row.suggestion?.encontrado||row.updated} onCheckedChange={v=>change(row.title.id,{selected:v===true})}/>{row.title.banner_url?<img src={row.title.banner_url} alt={`Pôster atual de ${row.title.title}`} className="w-14 h-20 object-cover rounded-lg"/>:<span className="w-14 h-20 rounded-lg bg-muted flex items-center justify-center shrink-0"><UserRound className="text-muted-foreground"/></span>}<div className="min-w-0 flex-1 space-y-2"><div className="flex flex-wrap gap-2 items-center"><h2 className="font-semibold">{row.title.title}</h2><span className="text-xs text-muted-foreground">{row.title.year}</span><span className="text-xs rounded-full border border-primary/30 bg-primary/10 px-2 py-1">{row.updated?'Atualizado':row.status}</span></div><p className="text-xs text-muted-foreground">{row.title.title_genres.length?'Gêneros cadastrados':'Sem gêneros'} · {row.title.title_cast.length||Array.isArray(row.title.cast_members)&&row.title.cast_members.length?'Elenco cadastrado':'Sem elenco'}</p>
 {row.suggestion?.encontrado&&<div className="flex flex-wrap gap-2">{row.suggestion.genres.map(g=><span key={g} className="rounded-full border border-border px-2 py-1 text-xs">{g}{g===row.suggestion?.principal?' · Principal':''}</span>)}</div>}
 {row.error&&<p role="alert" className="text-xs text-destructive">{row.error}</p>}
 <div className="flex flex-wrap gap-2">{row.suggestion?.encontrado&&!row.updated&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>change(row.title.id,{status:'encontrado',selected:true})}>Confirmar gêneros</Button>}<Button size="sm" variant="ghost" disabled={busy} onClick={()=>setEditing(row.title)}><Search className="w-3 h-3 mr-1"/>Revisar título / elenco</Button></div></div></CardContent></Card>)}</div>
 {!titlesQuery.isPending&&!titlesQuery.isError&&rows.length===0&&<p className="text-muted-foreground">Todos os títulos já têm gêneros e elenco cadastrados.</p>}
 {summaryVisible&&<Card className="border-primary/30"><CardContent className="pt-5 space-y-3"><h2 className="font-semibold">Resumo da atualização</h2><p className="text-sm">{summary.updated} atualizados · {summary.review} para revisar · {summary.noResult} sem resultado · {summary.pending} pendentes</p><h3 className="text-sm font-medium">Sem resultado</h3>{rows.filter(r=>r.status==='sem resultado').length?rows.filter(r=>r.status==='sem resultado').map(r=><p key={r.title.id} className="text-sm text-muted-foreground">{r.title.title} ({r.title.year})</p>):<p className="text-xs text-muted-foreground">Nenhum título sem resultado nesta revisão.</p>}</CardContent></Card>}
 </div>
 {editing&&<EditContentDialog open content={editing} onOpenChange={v=>{if(!v)setEditing(null);}} onSaved={()=>{void queryClient.invalidateQueries({queryKey:['old-titles-metadata']});void queryClient.invalidateQueries({queryKey:['title-metadata']});}}/>}
 </main>;
}
