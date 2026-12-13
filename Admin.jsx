import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { sb } from './supabase'
import config from './config.js'
import { THEMES, appliquer } from './themes.js'
import { parler } from './voix.js'
import { Sheet, Auth, AideInstall } from './ui.jsx'
import Fond from './Fond.jsx'
import Gestion from './Gestion.jsx'
import Recu from './Recu.jsx'

const ITEMS = [['gestion', '📊', 'Gestion'], ['alertes', '🔔', 'Alertes'], ['plus', '☰', 'Plus']]
const NAV0 = { p: 'gestion', m: '' }
const debloquerSon = () => {
  try { const C = window.AudioContext || window.webkitAudioContext; window.sonCtx = window.sonCtx || new C(); window.sonCtx.resume() } catch {}
}
window.addEventListener('pointerdown', debloquerSon)
const b64 = s => Uint8Array.from(atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const alerter = msg => {
  try { navigator.vibrate?.([300, 150, 300, 150, 300]) } catch {}
  try {
    const c = window.sonCtx
    if (c) {
      c.resume()
      ;[880, 1175, 880].forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain()
        o.connect(g); g.connect(c.destination); o.frequency.value = f; g.gain.value = .3
        o.start(c.currentTime + i * .25); o.stop(c.currentTime + i * .25 + .2)
      })
    }
  } catch {}
  if ('Notification' in window && Notification.permission === 'granted') navigator.serviceWorker?.ready.then(r => r.showNotification(config.nom, { body: msg, icon: '/icon-admin-192.png', vibrate: [300, 150, 300], tag: 'alerte', renotify: true }))
}

export default function Admin() {
  const [user, setUser] = useState(null)
  const [pret, setPret] = useState(false)
  const [profil, setProfil] = useState(null)
  const [cats, setCats] = useState([])
  const [cfg, setCfg] = useState(config)
  const [notifs, setNotifs] = useState([])
  const [toasts, setToasts] = useState([])
  const [nav, setNav] = useState(NAV0)
  const [recu, setRecu] = useState(null)
  const [theme, setTheme] = useState(localStorage.getItem('theme') || config.theme)
  const [voix, setVoix] = useState(localStorage.getItem('voix') === '1')
  const [perm, setPerm] = useState('Notification' in window ? Notification.permission : 'denied')
  const [installEvt, setInstallEvt] = useState(window.installEvt || null)

  const go = n => { history.pushState(n, ''); setNav(n) }
  const fermer = () => history.back()
  const toast = t => { const id = Date.now() + Math.random(); setToasts(x => [...x, { id, t }]); setTimeout(() => setToasts(x => x.filter(i => i.id !== id)), 6000) }

  useEffect(() => {
    history.replaceState(NAV0, '')
    const pop = e => setNav(e.state || NAV0)
    const inst = () => setInstallEvt(window.installEvt)
    window.addEventListener('popstate', pop); window.addEventListener('installpret', inst)
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('installpret', inst) }
  }, [])
  const charger = async () => {
    const [c, r] = await Promise.all([sb.from('categories').select('*').order('nom'), sb.from('parametres').select('*')])
    setCats(c.data || [])
    const m = Object.fromEntries((r.data || []).map(x => [x.cle, x.valeur]))
    setCfg({ ...config, ...m }); document.title = (m.nom || config.nom) + ' Gestion'
  }
  useEffect(() => {
    charger()
    sb.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setPret(true) })
    const { data } = sb.auth.onAuthStateChange((_, s) => setUser(s?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!user) { setProfil(null); setNotifs([]); return }
    sb.from('profiles').select('*').eq('id', user.id).single().then(({ data }) => setProfil(data))
    sb.from('notifications').select('*').eq('destinataire_id', user.id).order('created_at', { ascending: false }).limit(30).then(({ data }) => setNotifs(data || []))
    const ch = sb.channel('n-' + user.id).on('postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications', filter: `destinataire_id=eq.${user.id}` },
      p => { setNotifs(x => [p.new, ...x]); toast('🔔 ' + p.new.message); if (localStorage.getItem('voix') === '1') parler(p.new.message); alerter(p.new.message) }).subscribe()
    return () => { sb.removeChannel(ch) }
  }, [user])

  const gere = ['admin', 'gestionnaire'].includes(profil?.role)
  const nonLues = notifs.filter(n => !n.lue).length
  const scene = THEMES.find(t => t.id === theme)?.scene
  const toutLu = async () => {
    await sb.from('notifications').update({ lue: true }).eq('destinataire_id', user.id).eq('lue', false)
    setNotifs(notifs.map(n => ({ ...n, lue: true })))
  }
  const installer = () => { if (installEvt) { installEvt.prompt(); setInstallEvt(null); window.installEvt = null } }
  const activerAlertes = async () => {
    debloquerSon()
    if (!('Notification' in window)) return toast('Non disponible sur ce téléphone.')
    const r = await Notification.requestPermission()
    setPerm(r)
    if (r !== 'granted') return toast('Notifications refusées. Autorisez-les dans les réglages du téléphone.')
    alerter('Alerte de test : tout fonctionne ✅')
    try {
      if (cfg.vapid_public && 'PushManager' in window) {
        const reg = await navigator.serviceWorker.ready
        const abo = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(cfg.vapid_public) })
        const { error } = await sb.from('push_abonnements').upsert({ user_id: user.id, endpoint: abo.endpoint, abonnement: abo.toJSON() }, { onConflict: 'endpoint' })
        if (error) return toast(error.message)
        toast('Alertes activées, même application fermée ✅')
      } else toast('Alertes activées quand l’application est ouverte.')
    } catch (e) { toast('Alertes actives dans l’application. Push indisponible : ' + (e.message || 'erreur')) }
  }
  const basculerVoix = () => { const v = !voix; setVoix(v); localStorage.setItem('voix', v ? '1' : '0'); if (v) parler('Voix activée') }

  const page = () => {
    if (!pret) return <div className="pan"><div className="box">Chargement…</div></div>
    if (!user) return <div className="pan"><h2>Espace boutique</h2><Auth toast={toast} done={() => {}} /></div>
    if (!profil) return <div className="pan"><div className="box">Chargement…</div></div>
    if (!gere) return <div className="pan"><div className="box"><b>Compte en attente</b><span>Demandez à l’administrateur général de vous nommer gestionnaire, puis reconnectez-vous.</span><button className="btn o" onClick={() => sb.auth.signOut()}>Se déconnecter</button></div></div>
    if (nav.p === 'alertes') return <div className="pan"><div className="row"><h2>Alertes</h2><button className="btn o sm" onClick={toutLu}>Tout marquer lu</button></div>{notifs.length === 0 ? <div className="box">Aucune alerte pour le moment.</div> : notifs.map(n => <div key={n.id} className={'box' + (n.lue ? '' : ' nl')}><span>{n.message}</span><span className="small">{new Date(n.created_at).toLocaleString('fr-FR')}</span></div>)}</div>
    if (nav.p === 'themes') return <div className="pan"><h2>Thèmes de cette application</h2><div className="themes">{THEMES.map(t => <button key={t.id} className={'sw' + (theme === t.id ? ' on' : '')} onClick={() => setTheme(appliquer(t.id))}><i style={{ background: t.i }} /><i style={{ background: t.o }} /><i style={{ background: t.bg, border: '1px solid #8884' }} />{t.nom}</button>)}</div><span className="small">Le thème vu par les clients se change dans Gestion, Réglages.</span></div>
    if (nav.p === 'plus') return <div className="pan"><h2>Plus</h2>
      <div className="box"><b>{profil.nom || user.email}</b><span className="small">{profil.role}</span></div>
      <button className="btn o" onClick={() => go({ p: 'themes', m: '' })}>🎨 Thèmes de cette application</button>
      <button className="btn o" onClick={basculerVoix}>{voix ? '🔇 Désactiver' : '🔔 Activer'} la voix des alertes</button>
      <button className="btn y" onClick={activerAlertes}>🔔 Activer les alertes (son et vibration)</button>
      <button className="btn o" onClick={() => { debloquerSon(); alerter('Test d’alerte'); toast('Test d’alerte') }}>🔊 Tester l’alerte</button>
      <button className="btn o" onClick={() => go({ p: nav.p, m: 'installer' })}>📲 Installer l’application</button>
      <a className="btn o" href="/" target="_blank" rel="noreferrer">🛍️ Voir l’application client</a>
      <button className="btn o" onClick={() => sb.auth.signOut()}>Se déconnecter</button>
    </div>
    return <>{perm !== 'granted' && <div className="pan" style={{ paddingBottom: 0 }}><div className="box nl"><b>Alertes désactivées</b><span>Activez-les pour entendre un son et sentir une vibration à chaque commande.</span><button className="btn y" onClick={activerAlertes}>🔔 Activer les alertes</button></div></div>}<Gestion cfg={cfg} profil={profil} cats={cats} tick={notifs.length} toast={toast} rafraichir={charger} voirRecu={c => { setRecu(c); go({ p: nav.p, m: 'recu' }) }} /></>
  }

  return (<>
    <Fond scene={scene} />
    <header className="bar">
      <span className="logo">{cfg.logo && <img className="lg" src={cfg.logo} alt="" />}{cfg.nom} · Gestion</span>
      {nav.p !== 'gestion' && <button className="btn o sm" onClick={fermer}>← Retour</button>}
    </header>
    <div className="toasts"><AnimatePresence>{toasts.map(t => (
      <motion.div key={t.id} className="toast" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>{t.t}</motion.div>))}</AnimatePresence></div>
    <motion.main key={nav.p} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .2 }}>{page()}</motion.main>
    <nav className="nav">
      {ITEMS.map(([k, e, l]) => {
        const on = nav.p === k && !nav.m
        return (<button key={k} className={on ? 'on' : ''} onClick={() => go({ p: k, m: '' })}>
          {on && <motion.span layoutId="pill" className="pill" />}
          <span className="e">{e}</span>{l}{k === 'alertes' && nonLues > 0 && <b>{nonLues}</b>}
        </button>)
      })}
    </nav>
    <AnimatePresence>
      {nav.m === 'installer' && <Sheet key="i" close={fermer}><AideInstall evt={installEvt} installer={installer} /></Sheet>}
      {nav.m === 'recu' && recu && <Sheet key="r" close={fermer}><Recu c={recu} cfg={cfg} /></Sheet>}
    </AnimatePresence>
  </>)
}
