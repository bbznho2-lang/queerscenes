import { fireEvent,render,screen,waitFor } from '@testing-library/react';
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach,expect,it,vi } from 'vitest';
import { IntelligenceAccessError } from '@/lib/title-metadata';
import OldTitlesAdmin from './OldTitlesAdmin';
const m=vi.hoisted(()=>({call:vi.fn(),invoke:vi.fn(),save:vi.fn()}));
vi.mock('@/lib/title-metadata',async()=>({...await vi.importActual('@/lib/title-metadata'),callIntelligence:m.call,saveTitleMetadata:m.save,loadGenres:async()=>[{id:'drama',nome_pt:'Drama'}],loadOldTitles:async()=>[{id:'title',title:'Test title',year:2026,synopsis:'Owner synopsis',title_genres:[],title_cast:[],cast_members:[]}]}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke:m.invoke}}}));
vi.mock('@/components/EditContentDialog',()=>({default:()=>null}));
beforeEach(()=>{vi.clearAllMocks();m.invoke.mockResolvedValue({data:{verified:true},error:null});m.call.mockRejectedValueOnce(new IntelligenceAccessError('Confirm PIN')).mockResolvedValue({resultados:[{id:'title',encontrado:true,genres:['Drama'],principal:'Drama'}]});});
it('resumes batch suggestions after confirming PIN without applying them',async()=>{
 render(<MemoryRouter><QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><OldTitlesAdmin/></QueryClientProvider></MemoryRouter>);
 const suggest=screen.getByRole('button',{name:'Sugerir gêneros em lote'});await waitFor(()=>expect(suggest).toBeEnabled());fireEvent.click(suggest);
 fireEvent.change(await screen.findByLabelText('PIN de administrador'),{target:{value:'synthetic-fixture-pin'}});fireEvent.click(screen.getByRole('button',{name:'Confirmar PIN e pesquisar'}));
 await screen.findByRole('button',{name:'Confirmar gêneros'});expect(m.call).toHaveBeenCalledTimes(2);expect(m.save).not.toHaveBeenCalled();expect(screen.getByRole('checkbox',{name:'Selecionar Test title'})).not.toBeChecked();
});