import { sb } from './supabase'
import { infosAppareil } from './appareil.js'

let session = null, entId = null, infos = null
const actions = {}
export const compter = k => { actions[k] = (actions[k] || 0) + 1 }
async function envoyer() {
  try {
    infos = { ...(infos || {}), ...(await infosAppareil()) }
    await sb.rpc('noter_visite', { p_session: session, p_entreprise: entId, p_infos: infos, p_actions: actions })
  } catch {}
}
export function demarrerStats(id) {
  if (session) return
  entId = id
  session = crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2)
  setTimeout(envoyer, 2500)
  setInterval(envoyer, 45000)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') envoyer() })
}
