import { actorSearch,titleDetails } from '../_shared/title-intelligence/sources.ts';
const equal=(value:unknown,expected:unknown)=>{if(JSON.stringify(value)!==JSON.stringify(expected))throw new Error(`Expected ${JSON.stringify(expected)} but got ${JSON.stringify(value)}`);};
Deno.test('Wikidata actors use P18 and Commons author/license metadata',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=(input:any)=>{const url=new URL(String(input));let data:any={};
 if(url.hostname==='commons.wikimedia.org')data={query:{pages:{'1':{imageinfo:[{thumburl:'https://upload.wikimedia.org/test.jpg',descriptionurl:'https://commons.wikimedia.org/wiki/File:Test.jpg',extmetadata:{Artist:{value:'<b>Test photographer</b>'},LicenseShortName:{value:'CC BY-SA 4.0'}}}]}}}};
 else if(url.searchParams.get('action')==='wbsearchentities')data={search:[{id:'Q123'}]};
 else data={entities:{Q123:{id:'Q123',labels:{en:{value:'Test actor'}},descriptions:{en:{value:'Actor'}},claims:{P31:[{mainsnak:{datavalue:{value:{id:'Q5'}}}}],P18:[{mainsnak:{datavalue:{value:'Test.jpg'}}}]}}}};
 return Promise.resolve(new Response(JSON.stringify(data),{status:200}));};
 try{const result=await actorSearch('Test actor',false);equal(result.candidatos.length,1);equal(result.candidatos[0].foto_autor,'Test photographer');equal(result.candidatos[0].foto_licenca,'CC BY-SA 4.0');equal(result.candidatos[0].wikidata_id,'Q123');}finally{globalThis.fetch=original;}
});
Deno.test('TVmaze fallback never invents an individual photo license',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=(input:any)=>{const url=new URL(String(input));const data=url.hostname==='api.tvmaze.com'?[{person:{id:9,name:'Test actor',image:{medium:'https://static.tvmaze.com/test.jpg'},url:'https://www.tvmaze.com/people/9'}}]:{search:[],entities:{}};return Promise.resolve(new Response(JSON.stringify(data)));};
 try{const result=await actorSearch('Test actor',true);equal(result.candidatos[0].tvmaze_id,9);equal(result.candidatos[0].foto_url,null);equal(result.candidatos[0].foto_licenca,null);}finally{globalThis.fetch=original;}
});
Deno.test('TVmaze title details return all matching fixed genres and cast for review',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=()=>Promise.resolve(new Response(JSON.stringify({name:'Test show',summary:'<p>Synopsis</p>',genres:['Drama','Romance','Science-Fiction'],url:'https://www.tvmaze.com/shows/1',_embedded:{cast:[{person:{id:4,name:'Test actor'},character:{name:'Test role'}}]}})));
 try{const result=await titleDetails('1','tvmaze');equal(result.genres,['Drama','Romance','Ficção científica']);equal(result.sinopse,'Synopsis');equal(result.elenco[0].personagem,'Test role');equal(result.elenco[0].foto_url,null);}finally{globalThis.fetch=original;}
});
