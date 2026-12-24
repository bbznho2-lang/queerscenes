import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({single:vi.fn(),success:vi.fn(),error:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:()=>({
  select:()=>({order:()=>({limit:()=>({maybeSingle:async()=>({data:{id:'note',title:'Announcement',body:'Original',color:'#7c3aed',is_active:true}})})})}),
  update:()=>({eq:()=>({select:()=>({single:m.single})})}),
})}}));
vi.mock('sonner',()=>({toast:{success:m.success,error:m.error}}));
import SiteNoteAdmin from './SiteNoteAdmin';
describe('announcement save authorization',()=>{
  beforeEach(()=>vi.clearAllMocks());
  it('does not claim success when an expired PIN prevents the update',async()=>{
    m.single.mockResolvedValue({data:null,error:{message:'No authorized row returned'}});
    render(<SiteNoteAdmin/>);
    await screen.findByDisplayValue('Original');
    fireEvent.click(screen.getByRole('button',{name:'Save'}));
    await waitFor(()=>expect(m.error).toHaveBeenCalledWith('No authorized row returned'));
    expect(m.success).not.toHaveBeenCalled();
  });
  it('reports success only after an authorized row is returned',async()=>{
    m.single.mockResolvedValue({data:{id:'note'},error:null});
    render(<SiteNoteAdmin/>);
    await screen.findByDisplayValue('Original');
    fireEvent.click(screen.getByRole('button',{name:'Save'}));
    await waitFor(()=>expect(m.success).toHaveBeenCalledWith('Note saved'));
  });
});