import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

webpush.setVapidDetails('mailto:' + Deno.env.get('VAPID_EMAIL'), Deno.env.get('VAPID_PUBLIC')!, Deno.env.get('VAPID_PRIVATE')!)
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

Deno.serve(async req => {
  if (req.headers.get('x-secret') !== Deno.env.get('PUSH_SECRET')) return new Response('non autorisé', { status: 401 })
  const { user_id, message } = await req.json()
  const { data } = await sb.from('push_abonnements').select('*').eq('user_id', user_id)
  await Promise.all((data || []).map(async a => {
    try {
      await webpush.sendNotification(a.abonnement, JSON.stringify({ titre: 'Nouvelle alerte', corps: message }))
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await sb.from('push_abonnements').delete().eq('id', a.id)
    }
  }))
  return new Response('ok')
})
