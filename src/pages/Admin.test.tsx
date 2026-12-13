import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ from: vi.fn(), channel: vi.fn(), invoke: vi.fn(), isAdmin: true }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({
  user: { id: '97109920-d00e-4242-8374-6d774914bd26', email: 'lukacaldass@gmail.com' },
  isAdmin: mocks.isAdmin, loading: false, signIn: vi.fn(), signOut: vi.fn(),
}) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: mocks.from, channel: mocks.channel,
  rpc: vi.fn().mockResolvedValue({ data: false, error: null }),
  functions: { invoke: mocks.invoke },
} }));

import Admin from './Admin';

describe('fresh notebook administrator entry', () => {
  beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear(); mocks.isAdmin = true; });

  it('lets the existing administrator enter the PIN without waiting for dashboard queries', () => {
    render(<MemoryRouter initialEntries={['/admin']}><Admin /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Admin password' })).toBeDefined();
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.channel).not.toHaveBeenCalled();
  });

  it('does not admit an account without a verified administrator role', () => {
    mocks.isAdmin = false;
    render(<MemoryRouter><Admin /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Admin access unavailable' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Admin password' })).toBeNull();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('sends the PIN only to the private verifier and keeps the dashboard locked on rejection', async () => {
    mocks.invoke.mockResolvedValue({ data: { verified: false }, error: null });
    render(<MemoryRouter initialEntries={['/admin']}><Admin /></MemoryRouter>);
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'invalid-test-pin' } });
    fireEvent.click(screen.getByRole('button', { name: /^Enter$/ }));
    await waitFor(() => expect(screen.getByText('Incorrect password')).toBeDefined());
    expect(mocks.invoke).toHaveBeenCalledWith('verify-admin-pin', { body: { pin: 'invalid-test-pin' } });
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.channel).not.toHaveBeenCalled();
  });
});