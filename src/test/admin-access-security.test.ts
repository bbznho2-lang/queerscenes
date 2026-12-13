import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

describe.skipIf(!url || !key)('administrative access protections', () => {
  const client = createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });

  it.each(['referral_events', 'supporter_events', 'subtitle_requests', 'user_roles', 'admin_settings', 'admin_pin_sessions'])('does not expose %s to visitors', async (table) => {
    const { data } = await client.from(table).select('*').limit(1);
    expect(data ?? []).toEqual([]);
  });

  it('does not allow visitors to confirm an administrator PIN', async () => {
    const { data } = await client.rpc('verify_admin_pin', { _pin: 'invalid-security-check' });
    expect(data).not.toBe(true);
  });

  it.each([
    ['email', { email: 'security-test@example.invalid' }],
    ['account identity', { user_id: '00000000-0000-0000-0000-000000000001' }],
    ['payment amount', { amount_cents: 100 }],
    ['payment currency', { currency: 'eur' }],
    ['payment event', { event_type: 'payment' }],
    ['payment metadata', { metadata: { session_id: 'forged' } }],
    ['historical timestamp', { created_at: '2000-01-01T00:00:00Z' }],
    ['unsafe reference code', { ref_code: '<script>' }],
  ])('rejects a public reference click with %s', async (_name, fields) => {
    const { error } = await client.from('referral_events').insert({
      ref_code: 'security-check', event_type: 'click', visitor_id: 'security-check', metadata: {}, ...fields,
    });
    expect(error?.code).toBe('42501');
  });
});