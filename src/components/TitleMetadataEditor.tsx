import { forwardRef,useEffect,useImperativeHandle,useRef,useState } from 'react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Search, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import ResearchPinConfirmation from './ResearchPinConfirmation';
import { IntelligenceAccessError,callIntelligence,genresForSuggestion,loadGenres,loadTitleMetadata,saveTitleMetadata,shouldReplaceExisting,type GenreDraft,type Suggestion } from '@/lib/title-metadata';
export type MetadataEditorHandle={save:(id:string)=>Promise<void>};
type Props={titleId?:string;title:string;year:number;type:string;synopsis:string;onSynopsis:(s:string)=>void;onReady:(ready:boolean)=>void;searchOnOpen?:{nome:string;serie:boolean}};
const TitleMetadataEditor=forwardRef<MetadataEditorHandle,Props>(({titleId,title,type,synopsis,onSynopsis,onReady,searchOnOpen},ref)=>{
 const queryClient=useQueryClient();
 const genresQuery=useQuery({queryKey:['metadata-genres'],queryFn:loadGenres});
 const meta=useQuery({queryKey:['title-metadata',titleId],queryFn:()=>loadTitleMetadata(titleId!),enabled:!!titleId});
 const automaticSearch=useQuery({queryKey:['title-match-search',titleId,searchOnOpen?.nome,searchOnOpen?.serie],queryFn:()=>callIntelligence<{candidatos:any[];avisos?:string[]}>('buscar-dados-titulo',searchOnOpen),enabled:!!titleId&&!!searchOnOpen?.nome.trim(),retry:false,refetchOnWindowFocus:false,refetchOnReconnect:false,gcTime:0});
 const [genres,setGenres]=useState<GenreDraft[]>([]);
 const [busy,setBusy]=useState('');const [replace,setReplace]=useState(false);const [genresDirty,setGenresDirty]=useState(false);
 const [titleOptions,setTitleOptions]=useState<any[]>([]);const [titleData,setTitleData]=useState<any>(null);const initialized=useRef('');
 const [searched,setSearched]=useState(false);
 const [accessRequired,setAccessRequired]=useState(false);
 const retryAction=useRef<{label:string;run:()=>Promise<void>}|null>(null);
 useEffect(()=>{if(automaticSearch.error instanceof IntelligenceAccessError)setAccessRequired(true);},[automaticSearch.error]);
 useEffect(()=>{if(automaticSearch.data){setTitleOptions(automaticSearch.data.candidatos);setSearched(true);}},[automaticSearch.data]);
 const available=genresQuery.data||[]; const series=type!=='filme';
 useEffect(()=>{if(meta.data && !meta.isFetching && initialized.current!==titleId){setGenres(meta.data.genres);initialized.current=titleId!;}},[meta.data,meta.isFetching,titleId]);
 const ready=!genresQuery.isPending&&!genresQuery.isError&&(!titleId||(!meta.isPending&&!meta.isFetching&&!meta.isError))&&!busy&&!automaticSearch.isFetching;
 useEffect(()=>{onReady(ready);},[ready,onReady]);
 useImperativeHandle(ref,()=>({save:async id=>{if(!ready)throw new Error('Aguarde o carregamento dos gêneros.');if(genresDirty){await saveTitleMetadata(id,genres,null,true);await queryClient.invalidateQueries({queryKey:['title-metadata',id]});}}}),[ready,genresDirty,genres,queryClient]);
 async function work(label:string,fn:()=>Promise<void>){setBusy(label);try{await fn();}catch(e){if(e instanceof IntelligenceAccessError){retryAction.current={label,run:fn};setAccessRequired(true);}else toast.error((e as Error).message);}finally{setBusy('');}}
 async function resumeResearch(){setAccessRequired(false);await queryClient.invalidateQueries({queryKey:['title-metadata',titleId]});const action=retryAction.current;retryAction.current=null;if(action)await work(action.label,action.run);else if(searchOnOpen)await automaticSearch.refetch();}
 const useSuggestedGenres=(s:Suggestion)=>{if(!shouldReplaceExisting(genres.length,replace)){toast.info('Gêneros existentes preservados. Marque “Substituir dados existentes” para trocar.');return;}setGenres(genresForSuggestion(s,available));setGenresDirty(true);};
 return <section className="space-y-4 rounded-xl border border-primary/25 bg-primary/5 p-4" aria-label="Cadastro inteligente">
  <div><h3 className="font-semibold flex gap-2 items-center"><Sparkles className="w-4 h-4 text-primary"/>Cadastro inteligente</h3><p className="text-xs text-muted-foreground mt-1">Sugestões gratuitas para revisar antes de salvar. Wikidata · TVmaze · Gemini com sua chave.</p></div>
  {searchOnOpen&&<p className="text-sm">Atualizando: <strong>{searchOnOpen.nome}</strong>. Escolha uma correspondência, revise e salve; nada é alterado automaticamente.</p>}
  {automaticSearch.isFetching&&<p role="status" className="text-xs text-primary">Buscando títulos semelhantes…</p>}
  {automaticSearch.isError&&!(automaticSearch.error instanceof IntelligenceAccessError)&&<p role="alert" className="text-sm text-destructive">{automaticSearch.error.message} Use “Buscar dados do título” para tentar novamente.</p>}
  {accessRequired&&<ResearchPinConfirmation onVerified={resumeResearch}/>}
  {(genresQuery.isError||meta.isError)&&<div role="alert" className="text-sm text-destructive">Não foi possível carregar os metadados. <Button variant="outline" size="sm" onClick={()=>{void genresQuery.refetch();void meta.refetch();}}>Tentar novamente</Button></div>}
  <label className="flex gap-2 items-center text-xs"><Checkbox checked={replace} onCheckedChange={v=>setReplace(v===true)}/>Substituir dados existentes nas sugestões</label>
  <div className="flex gap-2 flex-wrap">
   <Button size="sm" variant="outline" disabled={!title.trim()||!ready} onClick={()=>work('Sugerindo gêneros',async()=>{const result=await callIntelligence<{resultados:Suggestion[]}>('classificar-generos',{titulo:title,sinopse:synopsis});const s=result.resultados[0];if(!s?.encontrado){toast.info('Sem resultado. Selecione os gêneros manualmente.');return;}useSuggestedGenres(s);})}><Sparkles className="w-4 h-4 mr-1"/>Sugerir gêneros</Button>
   <Button size="sm" variant="outline" disabled={!title.trim()||!ready} onClick={()=>work('Buscando título',async()=>{const result=await callIntelligence<any>('buscar-dados-titulo',{nome:title,serie:series});setTitleOptions(result.candidatos);setSearched(true);setTitleData(null);if(!result.candidatos.length)toast.info('Sem resultado. O cadastro manual continua disponível.');for(const message of result.avisos||[])toast.info(message);})}><Search className="w-4 h-4 mr-1"/>Buscar dados do título</Button>
  </div>
  {busy&&<p role="status" className="text-xs text-primary">{busy}…</p>}
  {searched&&!titleOptions.length&&!titleData&&!busy&&<p className="text-xs text-muted-foreground">Sem correspondências para mostrar. Você pode buscar novamente ou continuar o cadastro manual.</p>}
  {titleOptions.length>0&&<div className="space-y-2"><p className="text-sm font-medium">Escolha a obra correta</p>{titleOptions.map(o=><Button key={`${o.fonte}-${o.id}`} variant="outline" className="h-auto w-full text-left justify-start whitespace-normal" disabled={!!busy} onClick={()=>work('Carregando dados',async()=>{setTitleData(await callIntelligence('buscar-dados-titulo',{id:o.id,fonte:o.fonte}));})}>{o.nome} · {o.ano||'Ano desconhecido'} · {o.fonte}<br/>{o.descricao?.slice(0,160)}</Button>)}</div>}
  {titleData&&<div className="border border-border rounded-lg p-3 space-y-2 text-sm"><strong>{titleData.nome}</strong><p className="text-xs text-muted-foreground break-words">Fonte: <a href={titleData.fonte} target="_blank" rel="noopener noreferrer" className="underline">{titleData.fonte}</a></p><p>{titleData.sinopse||titleData.descricao||'Sem sinopse'}</p><p>Gêneros: {titleData.genres.join(', ')||'Não informados'}</p>{(titleData.avisos||[]).map((a:string)=><p key={a} className="text-xs text-muted-foreground">{a}</p>)}<Button size="sm" disabled={!!busy} onClick={()=>{if(titleData.genres.length)useSuggestedGenres({genres:titleData.genres,principal:titleData.genres[0],encontrado:true});if(titleData.sinopse&&(!synopsis.trim()||replace))onSynopsis(titleData.sinopse);setTitleOptions([]);setTitleData(null);setSearched(false);toast.success('Sugestões no formulário. Revise antes de salvar.');}}>Usar sugestões no formulário</Button></div>}
  <fieldset disabled={!!busy}><legend className="text-sm font-medium mb-2">Gêneros · escolha o principal</legend><div className="grid grid-cols-2 gap-2">{available.map(g=>{const chosen=genres.find(x=>x.genre_id===g.id);return <div key={g.id} className="flex gap-2 items-center text-xs"><label className="flex gap-2 items-center flex-1"><Checkbox checked={!!chosen} onCheckedChange={v=>{setGenresDirty(true);setGenres(old=>{if(v)return [...old,{genre_id:g.id,principal:old.length===0}];const next=old.filter(x=>x.genre_id!==g.id);return next.length&&!next.some(x=>x.principal)?next.map((x,i)=>({...x,principal:i===0})):next;});}}/>{g.nome_pt}</label>{chosen&&<input type="radio" name="principal-genre" aria-label={`${g.nome_pt} principal`} checked={chosen.principal} onChange={()=>{setGenresDirty(true);setGenres(old=>old.map(x=>({...x,principal:x.genre_id===g.id})));}}/>}</div>;})}</div></fieldset>
 </section>;
});
TitleMetadataEditor.displayName='TitleMetadataEditor';
export default TitleMetadataEditor;
