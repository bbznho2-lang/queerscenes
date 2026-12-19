import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { sendTemplateEmail } from '../_shared/transactional-email-templates/send-email.ts'
import { canNotifyTitleRequester, verifiedTitleRequestRecipient } from './authorization.ts'

function jsonResponse(data: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

const input = z.object({ requestId: z.string().uuid() }).strict()

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
  if (!supabaseUrl || !supabaseServiceKey || !supabaseAnonKey) {
    console.error('Missing required environment variables')
    return jsonResponse({ error: 'Server configuration error' }, 500)
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Unauthorized' }, 401)
  }

  // Role and PIN checks always use the caller's token, never elevated credentials.
  const caller = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const token = authHeader.slice('Bearer '.length).trim()
  const { data: userData, error: userError } = await caller.auth.getUser(token)
  if (userError || !userData.user) {
    return jsonResponse({ error: 'Unauthorized' }, 401)
  }
  if (!await canNotifyTitleRequester(caller, userData.user.id)) {
    return jsonResponse({ error: 'Forbidden' }, 403)
  }

  let requestId: string
  try {
    const parsed = input.safeParse(await req.json())
    if (!parsed.success) return jsonResponse({ error: 'Invalid request' }, 400)
    requestId = parsed.data.requestId
  } catch {
    return jsonResponse({ error: 'Invalid JSON in request body' }, 400)
  }

  // No request or account data is read with elevated credentials before authorization.
  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: request, error: lookupError } = await supabase
    .from('title_requests')
    .select('id, user_id, email, title_name, status')
    .eq('id', requestId)
    .maybeSingle()

  if (lookupError || !request) {
    return jsonResponse({ error: 'Title request not found' }, 404)
  }
  if (request.status !== 'added') {
    return jsonResponse({ error: 'Title request is not marked as added' }, 409)
  }

  let account = null
  if (request.user_id) {
    const { data } = await supabase.auth.admin.getUserById(request.user_id)
    account = data.user
  }
  const recipient = verifiedTitleRequestRecipient(request, account)
  if (!recipient) {
    return jsonResponse({ error: 'Requester email is not verified' }, 403)
  }

  try {
    const result = await sendTemplateEmail('title-added', recipient, {
      templateData: {
        titleName: request.title_name,
        titleUrl: 'https://queerscenes.lovable.app/browse',
      },
      idempotencyKey: `title-added-${requestId}`,
    })
    const { error: logError } = await supabase.from('email_send_log').insert({
      message_id: null,
      template_name: 'title-added',
      recipient_email: recipient,
      status: result.sent ? 'sent' : 'suppressed',
    })
    if (logError) console.error('Failed to write email_send_log', { code: logError.code, message: logError.message })
    return jsonResponse({ success: true, suppressed: !result.sent })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('Failed to send title-added notification', { message })
    const { error: logError } = await supabase.from('email_send_log').insert({
      message_id: null,
      template_name: 'title-added',
      recipient_email: recipient,
      status: 'failed',
      error_message: message.slice(0, 1000),
    })
    if (logError) console.error('Failed to write email_send_log', { code: logError.code, message: logError.message })
    return jsonResponse({ error: 'Failed to send notification email' }, 500)
  }
})
