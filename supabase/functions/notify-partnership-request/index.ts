import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { sendTemplateEmail } from '../_shared/transactional-email-templates/send-email.ts'

function jsonResponse(data: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !supabaseServiceKey) {
    console.error('Missing required environment variables')
    return jsonResponse({ error: 'Server configuration error' }, 500)
  }

  let notifyToken: string
  try {
    const body = await req.json()
    notifyToken = body.notifyToken
    if (typeof notifyToken !== 'string' || !/^[0-9a-f-]{36}$/i.test(notifyToken)) {
      return jsonResponse({ error: 'notifyToken is required' }, 400)
    }
  } catch {
    return jsonResponse({ error: 'Invalid JSON in request body' }, 400)
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  const { data: request, error: lookupError } = await supabase
    .from('partnership_requests')
    .select('id, name, email, kind, link, message, created_at')
    .eq('notify_token', notifyToken)
    .maybeSingle()

  if (lookupError || !request) {
    return jsonResponse({ error: 'Partnership request not found' }, 404)
  }

  // Only notify for freshly submitted requests; old IDs cannot re-trigger emails.
  const ageMs = Date.now() - new Date(request.created_at).getTime()
  if (!Number.isFinite(ageMs) || ageMs > 10 * 60 * 1000) {
    return jsonResponse({ error: 'Partnership request not found' }, 404)
  }

  // Claim the one-time notification atomically; repeat calls with the same ID send nothing.
  const { data: claimed, error: claimError } = await supabase
    .from('partnership_requests')
    .update({ notified_at: new Date().toISOString() })
    .eq('id', request.id)
    .eq('notify_token', notifyToken)
    .is('notified_at', null)
    .eq('honeypot', '')
    .select('id')
    .maybeSingle()
  if (claimError || !claimed) {
    return jsonResponse({ success: true, suppressed: true })
  }

  // Honeypot-filled submissions are stored but never emailed.
  const templateData = {
    name: request.name,
    email: request.email,
    kind: request.kind,
    link: request.link,
    message: request.message,
  }

  try {
    const result = await sendTemplateEmail('partnership-request', request.email, {
      templateData,
      idempotencyKey: `partnership-${request.id}`,
    })
    const { error: logError } = await supabase.from('email_send_log').insert({
      message_id: null,
      template_name: 'partnership-request',
      recipient_email: request.email,
      status: result.sent ? 'sent' : 'suppressed',
    })
    if (logError) console.error('Failed to write email_send_log', { code: logError.code, message: logError.message })
    return jsonResponse({ success: true, suppressed: !result.sent })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('Failed to send partnership notification', { message })
    const { error: logError } = await supabase.from('email_send_log').insert({
      message_id: null,
      template_name: 'partnership-request',
      recipient_email: request.email,
      status: 'failed',
      error_message: message.slice(0, 1000),
    })
    if (logError) console.error('Failed to write email_send_log', { code: logError.code, message: logError.message })
    return jsonResponse({ error: 'Failed to send notification email' }, 500)
  }
})
