import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { sb } from './supabase'
import config from './config.js'
import { THEMES, appliquer } from './themes.js'
import { parler } from './voix.js'
import { Sheet, Auth, AideInstall, versCfg, NouveauMotDePasse, ReinitMotDePasse, AuRevoir, Power, fermerApp } from './ui.jsx'
import Fond from './Fond.jsx'
import Gestion from './Gestion.jsx'
import Caisse from './Caisse.jsx'
import Visiteurs from './Visiteurs.jsx'
import Plateforme from './Plateforme.jsx'
import Recu from './Recu.jsx'
import GuideVideo from './GuideVideo.jsx'
import { guideAdmin } from './guides.js'
import { manifestePour } from './manifeste.js'
import { chargerModeles, listeModeles } from './modeles.js'
import { lire, ecrire, synchroniserFile, protegerStockage, FILE } from './hors-ligne.js'

const NAV0 = { p: 'gestion', m: '' }
const debloquerSon = () => {
  try { const C = window.AudioContext || window.webkitAudioContext; window.sonCtx = window.sonCtx || new C(); window.sonCtx.resume() } catch {}
}
window.addEventListener('pointerdown', debloquerSon)
const b64 = s => Uint8Array.from(atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const alerter = (msg, nom = config.nom) => {
  try { navigator.vibrate?.([400, 150, 400, 150, 400]) } catch {}
  try {
    const c = window.sonCtx
    if (c) {
      c.resume()
      ;[880, 1175, 880, 1175].forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain()
        o.connect(g); g.connect(c.destination); o.frequency.value = f; g.gain.value = .35
        o.start(c.currentTime + i * .25); o.stop(c.currentTime + i * .25 + .2)
      })
    }
  } catch {}
  if ('Notification' in window && Notification.permission === 'granted') navigator.serviceWorker?.ready.then(r => r.showNotification(nom, { body: msg, icon: '/icon-admin-192.png', vibrate: [400, 150, 400], tag: 'alerte', renotify: true }))
}

function Entreprises({ liste, courant, toast, recharger, choisir }) {
  const [f, setF] = useState({ nom: '', slug: '', type: '', email: '' })
  const types = Object.entries(listeModeles())
  const creer = async e => {
    e.preventDefault()
    const { error } = await sb.rpc('creer_entreprise', { p_nom: f.nom, p_slug: f.slug || f.nom, p_type: f.type, p_email: f.email })
    if (error) return toast(error.message)
    toast('Entreprise créée ✅'); setF({ nom: '', slug: '', type: '', email: '' }); recharger()
  }
  const lien = e => `${location.origin}/?e=${e.slug}`
  return (
    <div className="pan"><h2>Entreprises ({liste.length})</h2>
      <form className="box" onSubmit={creer}>
        <b>Nouvelle entreprise</b>
        <input placeholder="Nom (ex. Pâtisserie Salma)" value={f.nom} onChange={e => setF({ ...f, nom: e.target.value })} required />
        <input placeholder="Identifiant du lien (ex. salma)" value={f.slug} onChange={e => setF({ ...f, slug: e.target.value })} />
        <select required value={f.type} onChange={e => setF({ ...f, type: e.target.value })}><option value="">Choisir le type d’entreprise…</option>{types.map(([k, v]) => <option key={k} value={k}>{v.nom || k}</option>)}</select>
        <input type="email" placeholder="E-mail du propriétaire" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
        <button className="btn y">Créer l’entreprise</button>
        <span className="small">Le propriétaire crée son compte avec cet e-mail dans l’application de gestion et devient administrateur de son entreprise.</span>
      </form>
      <ReinitMotDePasse toast={toast} />
      {liste.map(e => (
        <div className={'box' + (courant === e.id ? ' nl' : '')} key={e.id}>
          <div className="row"><b>{e.logo && <img className="lg" src={e.logo} alt="" />}{e.nom}</b><span className="small">{e.actif ? 'active' : 'suspendue'}</span></div>
          <span className="small">{lien(e)}</span>
          <select value={types.some(([k]) => k === e.type) ? e.type : 'autre'} onChange={async ev => { if (!window.confirm('Changer le type ? Les types de produits sans produit seront remplacés par ceux du nouveau modèle.')) return; const { error } = await sb.rpc('changer_type_entreprise', { p_entreprise: e.id, p_type: ev.target.value }); error ? toast(error.message) : (toast('Type mis à jour ✅'), recharger()) }}>{types.map(([k, v]) => <option key={k} value={k}>{v.nom || k}</option>)}</select>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button className="btn sm" onClick={() => choisir(e.id)}>Gérer</button>
            <button className="btn sm" onClick={() => navigator.clipboard?.writeText(`${lien(e)}&installer=1`).then(() => toast('Lien copié ✅ Ouvrez Chrome, collez-le dans la barre d’adresse, puis installez.'))}>📲 Copier le lien d’installation</button>
            <button className="btn o sm" onClick={() => navigator.clipboard?.writeText(lien(e)).then(() => toast('Lien copié ✅'))}>Copier le lien client</button>
            <button className="btn o sm" onClick={async () => { await sb.from('entreprises').update({ actif: !e.actif }).eq('id', e.id); recharger() }}>{e.actif ? 'Suspendre' : 'Réactiver'}</button>
            <button className="btn o sm" onClick={async () => { const on = e.app_separee !== false; const { error } = await sb.from('entreprises').update({ app_separee: !on }).eq('id', e.id); if (error) return toast('Lancez d’abord sql_9_mise_a_jour.sql dans Supabase. (' + error.message + ')'); toast(on ? 'Désactivé : installation avec le nom et l’icône génériques.' : '📲 Activé : installation avec son propre nom et son logo.'); recharger() }}>{e.app_separee !== false ? '📲 App séparée : oui' : '📲 App séparée : non'}</button>
          </div>
        </div>))}
    </div>
  )
}

export default function Admin() {
  const [user, setUser] = useState(null)
  const [pret, setPret] = useState(false)
  const [profil, setProfil] = useState(null)
  const [liste, setListe] = useState([])
  const [entId, setEntId] = useState(localStorage.getItem('ent_admin'))
  const [ent, setEnt] = useState(null)
  const [cats, setCats] = useState([])
  const [notifs, setNotifs] = useState([])
  const [toasts, setToasts] = useState([])
  const [nav, setNav] = useState(NAV0)
  const [recu, setRecu] = useState(null)
  const [theme, setTheme] = useState(localStorage.getItem('theme') || config.theme)
  const [voix, setVoix] = useState(localStorage.getItem('voix') === '1')
  const [perm, setPerm] = useState('Notification' in window ? Notification.permission : 'denied')
  const [installEvt, setInstallEvt] = useState(window.installEvt || null)
  const [alarme, setAlarme] = useState({ cmds: 0, stock: 0 })
  const [pause, setPause] = useState(0)
  const [push, setPush] = useState(false)
  const [serveurPush, setServeurPush] = useState(null)
  const [, setTic] = useState(0)
  const [recup, setRecup] = useState(false)
  const [enLigne, setEnLigne] = useState(navigator.onLine)
  const [ongletSuper, setOngletSuper] = useState('entreprises')
  const [parti, setParti] = useState(false)
  const [enAttente, setEnAttente] = useState(0)

  const super_ = profil?.role === 'superadmin'
  const vendeur = profil?.role === 'vendeur'
  const go = n => { history.pushState(n, ''); setNav(n) }
  const fermer = () => history.back()
  const toast = t => { const id = Date.now() + Math.random(); setToasts(x => [...x, { id, t }]); setTimeout(() => setToasts(x => x.filter(i => i.id !== id)), 6000) }
  const cfg = ent ? versCfg(ent, config) : config

  useEffect(() => {
    history.replaceState(NAV0, '')
    const pop = e => setNav(e.state || NAV0)
    const inst = () => setInstallEvt(window.installEvt)
    const on = () => setEnLigne(true), off = () => setEnLigne(false)
    window.addEventListener('popstate', pop); window.addEventListener('installpret', inst)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    protegerStockage()
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('installpret', inst); window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (data.session) setUser(data.session.user)
      else if (!navigator.onLine) {
        const c = await lire('profil')
        if (c) { setUser({ id: c.profil.id, email: c.email, hors: true }); setProfil(c.profil) }
      }
      setPret(true)
    })
    const { data } = sb.auth.onAuthStateChange((ev, s) => {
      if (s?.user) setUser(s.user); else if (ev === 'SIGNED_OUT') setUser(null)
      if (ev === 'PASSWORD_RECOVERY') setRecup(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!user) return
    const envoyer = () => { if (navigator.onLine && !user.hors) synchroniserFile(sb) }
    envoyer()
    const t = setInterval(envoyer, 30000)
    const retour = () => sb.auth.getSession().then(({ data }) => { if (data.session) setUser(data.session.user) })
    window.addEventListener('online', retour)
    return () => { clearInterval(t); window.removeEventListener('online', retour) }
  }, [user?.id, user?.hors])
  useEffect(() => {
    if (!user) { setProfil(null); setNotifs([]); return }
    if (user.hors) return
    sb.from('profiles').select('*').eq('id', user.id).single().then(({ data }) => { if (data) { setProfil(data); ecrire('profil', { profil: data, email: user.email }) } })
    sb.from('notifications').select('*').eq('destinataire_id', user.id).order('created_at', { ascending: false }).limit(30).then(({ data }) => setNotifs(data || []))
    const ch = sb.channel('n-' + user.id).on('postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications', filter: `destinataire_id=eq.${user.id}` },
      p => { setNotifs(x => [p.new, ...x]); toast('🔔 ' + p.new.message); if (localStorage.getItem('voix') === '1') parler(p.new.message); alerter(p.new.message) }).subscribe()
    return () => { sb.removeChannel(ch) }
  }, [user?.id, user?.hors])

  const chargerListe = async () => { const { data } = await sb.from('entreprises').select('*').order('created_at'); setListe(data || []) }
  const idActif = !profil ? null : super_ ? entId : profil.entreprise_id
  const charger = async () => {
    if (!idActif) return setEnt(null)
    if (navigator.onLine) {
      const [e, c] = await Promise.all([sb.from('entreprises').select('*').eq('id', idActif).maybeSingle(), sb.from('categories').select('*').eq('entreprise_id', idActif).order('nom')])
      if (e.data) { setEnt(e.data); setCats(c.data || []); ecrire('ent_' + idActif, e.data); ecrire('cats_' + idActif, c.data || []); document.title = e.data.nom + ' Gestion'; return }
    }
    const e = await lire('ent_' + idActif)
    if (e) { setEnt(e); setCats((await lire('cats_' + idActif)) || []) }
  }
  const verifier = async () => {
    if (!idActif || vendeur || !navigator.onLine) return
    const [c, p] = await Promise.all([
      sb.from('commandes').select('id', { count: 'exact', head: true }).eq('entreprise_id', idActif).eq('statut', 'en attente'),
      sb.from('produits').select('stock, seuil_alerte').eq('entreprise_id', idActif).eq('actif', true)])
    setAlarme({ cmds: c.count || 0, stock: (p.data || []).filter(x => x.stock <= x.seuil_alerte).length })
  }
  useEffect(() => { if (super_ && !user?.hors) chargerListe() }, [profil?.role])
  useEffect(() => { chargerModeles(sb).then(() => setTic(x => x + 1)) }, [])
  useEffect(() => { charger(); verifier() }, [idActif])
  useEffect(() => { if (ent && !super_ && ent.app_separee !== false) manifestePour(ent, '#141414', true) }, [ent?.id, ent?.nom, ent?.logo, ent?.app_separee, super_])
  useEffect(() => { if (vendeur && nav.p === 'gestion') { const n = { p: 'caisse', m: '' }; history.replaceState(n, ''); setNav(n) } }, [vendeur])
  useEffect(() => {
    if (!idActif || vendeur) return
    verifier()
    const t = setInterval(verifier, 15000)
    return () => clearInterval(t)
  }, [idActif, notifs.length, vendeur])
  useEffect(() => {
    const t = setInterval(() => {
      if (Date.now() < pause || localStorage.getItem('alarme') === '0') return
      if (alarme.cmds > 0) alerter(alarme.cmds + ' commande(s) à traiter', ent?.nom)
      else if (alarme.stock > 0) alerter(alarme.stock + ' produit(s) au stock minimal', ent?.nom)
    }, 10000)
    return () => clearInterval(t)
  }, [alarme, pause, ent?.nom])

  const staff = ['admin', 'gestionnaire', 'vendeur', 'superadmin'].includes(profil?.role)
  const nonLues = notifs.filter(n => !n.lue).length
  const scene = THEMES.find(t => t.id === theme)?.scene
  const items = [['caisse', '🛒', 'Caisse'], ...(vendeur ? [] : [['gestion', '📊', 'Gestion']]), ...(super_ ? [['plateforme', '🏢', 'Plateforme']] : []), ['alertes', '🔔', 'Alertes'], ['plus', '☰', 'Plus']]
  const choisir = id => { localStorage.setItem('ent_admin', id); setEntId(id); go({ p: 'gestion', m: '' }) }
  const toutLu = async () => {
    await sb.from('notifications').update({ lue: true }).eq('destinataire_id', user.id).eq('lue', false)
    setNotifs(notifs.map(n => ({ ...n, lue: true })))
  }
  const effacerLues = async () => { await sb.from('notifications').delete().eq('destinataire_id', user.id).eq('lue', true); setNotifs(notifs.filter(n => !n.lue)) }
  const installer = () => { if (installEvt) { installEvt.prompt(); setInstallEvt(null); window.installEvt = null } }
  const basculerVoix = () => { const v = !voix; setVoix(v); localStorage.setItem('voix', v ? '1' : '0'); if (v) parler('Voix activée') }
  const activerAlertes = async () => {
    debloquerSon()
    if (!('Notification' in window)) return toast('Non disponible sur ce téléphone.')
    const r = await Notification.requestPermission()
    setPerm(r)
    if (r !== 'granted') return toast('Notifications refusées. Autorisez-les dans les réglages du téléphone.')
    alerter('Alerte de test : tout fonctionne ✅')
    try {
      const { data } = await sb.from('parametres').select('valeur').eq('cle', 'vapid_public').maybeSingle()
      if (data?.valeur && 'PushManager' in window) {
        const reg = await navigator.serviceWorker.ready
        const abo = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(data.valeur) })
        const { error } = await sb.from('push_abonnements').upsert({ user_id: user.id, endpoint: abo.endpoint, abonnement: abo.toJSON() }, { onConflict: 'endpoint' })
        if (error) return toast(error.message)
        setPush(true); toast('Alertes activées, même application fermée ✅')
      } else toast('Alertes activées quand l’application est ouverte.')
    } catch (e) { toast('Alertes actives dans l’application. Push indisponible : ' + (e.message || 'erreur')) }
  }
  const alarmeOn = alarme.cmds > 0 || alarme.stock > 0
  useEffect(() => { navigator.serviceWorker?.ready.then(r => r.pushManager?.getSubscription()).then(a => setPush(!!a)).catch(() => {}) }, [perm])
  const verifierServeur = async () => {
    try { const r = await fetch(import.meta.env.VITE_SUPABASE_URL + '/functions/v1/push', { method: 'POST' }); setServeurPush(/non autoris/i.test(await r.text())) } catch { setServeurPush(false) }
  }
  useEffect(() => { if (nav.p === 'alertes' && enLigne) verifierServeur() }, [nav.p, enLigne])
  const testerAlerte = () => { debloquerSon(); alerter('Test d’alerte', ent?.nom); setTic(x => x + 1); toast('Test lancé : vous devez entendre un bip et sentir une vibration. Sinon, montez le volume des médias.') }
  const testerFermee = async () => { const { error } = await sb.rpc('tester_alerte'); toast(error ? error.message : 'Fermez l’application maintenant : une notification arrive dans quelques secondes.') }
  const son = window.sonCtx?.state === 'running'
  const carteAlertes = <div className="box"><b>Centre d’alertes</b>
    <span>{perm === 'granted' ? '✅' : '⚠️'} Notifications du téléphone : {perm === 'granted' ? 'autorisées' : perm === 'denied' ? 'bloquées (Chrome > ⋮ > Paramètres > Paramètres du site > Notifications)' : 'pas encore autorisées'}</span>
    <span>{son ? '✅ Son prêt' : '⚠️ Son non débloqué : touchez « Activer »'}</span>
    <span>{'vibrate' in navigator ? '✅ Vibration disponible' : '⚠️ Vibration non disponible sur ce téléphone'}</span>
    <span>{serveurPush === null ? '… Vérification du serveur d’alertes' : serveurPush ? '✅ Serveur d’alertes (fonction push) : prêt' : '⚠️ Serveur d’alertes : fonction « push » absente, ou « Verify JWT » encore activé'}</span>
    <span>{push ? '✅ Ce téléphone reçoit les alertes application fermée' : '⚠️ Ce téléphone ne reçoit pas encore les alertes application fermée : touchez « Activer »'}</span>
    <button className="btn y" onClick={activerAlertes}>🔔 Activer les alertes</button>
    <button className="btn o" onClick={testerAlerte}>🔊 Tester le son et la vibration</button>
    <button className="btn o" onClick={testerFermee}>📴 Tester l’alerte application fermée</button>
  </div>
  const recharger = () => { chargerListe(); charger() }
  const ouvrirQuitter = async () => { setEnAttente(((await lire(FILE)) || []).length); go({ p: nav.p, m: 'quitter' }) }
  const horsLigneMsg = <div className="pan"><div className="box">📴 Hors connexion : seule la Caisse fonctionne. Les ventes sont gardées sur ce téléphone et envoyées dès le retour d’Internet.</div></div>

  const page = () => {
    if (recup && user) return <div className="pan"><NouveauMotDePasse toast={toast} fini={() => setRecup(false)} /></div>
    if (!pret || (user && !profil)) return <div className="pan"><div className="box">Chargement…</div></div>
    if (!user) return <div className="pan"><h2>Espace gestion</h2><Auth toast={toast} done={() => {}} /></div>
    if (!staff) return <div className="pan"><div className="box"><b>Compte en attente</b><span>Demandez à votre administrateur de vous ajouter à l’équipe avec l’e-mail de ce compte, puis reconnectez-vous.</span><button className="btn o" onClick={() => sb.auth.signOut()}>Se déconnecter</button></div></div>
    if (!enLigne && !['caisse', 'plus', 'themes', 'guide'].includes(nav.p)) return horsLigneMsg
    if (nav.p === 'plateforme' && super_) return <>
      <div className="pan" style={{ paddingBottom: 0 }}><div className="chips" style={{ padding: 0 }}>{[['entreprises', '🏢 Entreprises'], ['reglages', '⚙️ Réglages'], ['visiteurs', '👀 Visiteurs']].map(([k, l]) => <button key={k} className={'chip' + (ongletSuper === k ? ' on' : '')} onClick={() => setOngletSuper(k)}>{l}</button>)}</div></div>
      {ongletSuper === 'entreprises' ? <Entreprises liste={liste} courant={entId} toast={toast} recharger={recharger} choisir={choisir} /> : ongletSuper === 'reglages' ? <Plateforme toast={toast} entreprises={liste} /> : <Visiteurs toast={toast} entreprises={liste} />}
    </>
    if (nav.p === 'guide') return <div className="pan"><h2>Guide en vidéo</h2><GuideVideo etapes={guideAdmin(super_)} /></div>
    if (nav.p === 'alertes') return <div className="pan">{carteAlertes}<div className="row"><h2>Alertes</h2><span className="row" style={{ gap: 6 }}><button className="btn o sm" onClick={toutLu}>Tout marquer lu</button><button className="btn o sm" onClick={effacerLues}>🗑️ Effacer les lues</button></span></div>{notifs.length === 0 ? <div className="box">Aucune alerte pour le moment.</div> : notifs.map(n => <div key={n.id} className={'box' + (n.lue ? '' : ' nl')}><span>{n.message}</span><span className="small">{new Date(n.created_at).toLocaleString('fr-FR')}</span></div>)}</div>
    if (nav.p === 'themes') return <div className="pan"><h2>Thèmes de cette application</h2><div className="themes">{THEMES.map(t => <button key={t.id} className={'sw' + (theme === t.id ? ' on' : '')} onClick={() => setTheme(appliquer(t.id))}><i style={{ background: t.i }} /><i style={{ background: t.o }} /><i style={{ background: t.bg, border: '1px solid #8884' }} />{t.nom}</button>)}</div><span className="small">Le thème vu par les clients se change dans Gestion, Réglages.</span></div>
    if (nav.p === 'plus') return <div className="pan"><h2>Plus</h2>
      <div className="box"><b>{profil.nom || user.email}</b><span className="small">{profil.role}{ent ? ' · ' + ent.nom : ''}</span></div>
      <button className="btn y" onClick={() => go({ p: 'alertes', m: '' })}>🔔 Centre d’alertes (activer et tester)</button>
      <button className="btn o" onClick={() => go({ p: 'guide', m: '' })}>🎬 Guide en vidéo</button>
      <button className="btn o" onClick={() => { const v = localStorage.getItem('alarme') === '0' ? '1' : '0'; localStorage.setItem('alarme', v); toast(v === '1' ? 'Alarme répétée activée' : 'Alarme répétée désactivée') }}>🚨 Activer ou couper l’alarme répétée</button>
      <button className="btn o" onClick={() => go({ p: 'themes', m: '' })}>🎨 Thèmes de cette application</button>
      <button className="btn o" onClick={basculerVoix}>{voix ? '🔇 Désactiver' : '🔔 Activer'} la lecture vocale des alertes</button>
      <button className="btn o" onClick={() => go({ p: nav.p, m: 'installer' })}>📲 Installer l’application</button>
      {ent && <a className="btn o" href={`/?e=${ent.slug}`} target="_blank" rel="noreferrer">🛍️ Voir l’application client</a>}
      <button className="btn o" onClick={ouvrirQuitter}>🚪 Quitter ou se déconnecter</button>
    </div>
    if (!ent) return super_ ? <Entreprises liste={liste} courant={entId} toast={toast} recharger={recharger} choisir={choisir} /> : <div className="pan"><div className="box">Votre compte n’est lié à aucune entreprise. Contactez l’administrateur général.</div></div>
    if (nav.p === 'caisse') return <Caisse ent={ent} cats={cats} toast={toast} enLigne={enLigne} voirRecu={c => { setRecu(c); go({ p: nav.p, m: 'recu' }) }} />
    if (vendeur) return <div className="pan"><div className="box">Cette page est réservée aux gestionnaires.</div></div>
    return <>
      {perm !== 'granted' && <div className="pan" style={{ paddingBottom: 0 }}><div className="box nl"><b>Alertes désactivées</b><span>Activez-les pour entendre un son et sentir une vibration à chaque commande.</span><button className="btn y" onClick={activerAlertes}>🔔 Activer les alertes</button></div></div>}
      {alarmeOn && <div className="pan" style={{ paddingBottom: 0 }}><div className="alarme"><b>🚨 {alarme.cmds > 0 ? alarme.cmds + ' commande(s) à traiter' : ''}{alarme.cmds > 0 && alarme.stock > 0 ? ' · ' : ''}{alarme.stock > 0 ? alarme.stock + ' produit(s) au stock minimal' : ''}</b><span className="small" style={{ color: '#fff' }}>L’alarme sonne tant que tout n’est pas traité.</span><button className="btn o sm" onClick={() => setPause(Date.now() + 600000)}>🔕 Pause 10 minutes</button></div></div>}
      <Gestion ent={ent} profil={profil} cats={cats} tick={notifs.length} toast={toast} rafraichir={() => { charger(); verifier() }} voirRecu={c => { setRecu(c); go({ p: nav.p, m: 'recu' }) }} />
    </>
  }

  if (parti) return <AuRevoir nom={ent?.nom} retour={() => setParti(false)} />
  return (<>
    <Fond scene={scene} />
    <header className="bar">
      <span className="logo">{cfg.logo && <img className="lg" src={cfg.logo} alt="" />}{ent ? ent.nom : config.nom} · {vendeur ? 'Caisse' : 'Gestion'}</span>
      {!['gestion', 'caisse'].includes(nav.p) && <button className="btn o sm" onClick={fermer}>← Retour</button>}
      {user && <button className="ic" aria-label="Quitter" onClick={ouvrirQuitter}><Power /></button>}
    </header>
    {!enLigne && <div className="hors">📴 Hors connexion : la Caisse continue de fonctionner. Les ventes sont gardées sur ce téléphone et envoyées dès le retour d’Internet.</div>}
    <div className="toasts"><AnimatePresence>{toasts.map(t => (
      <motion.div key={t.id} className="toast" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>{t.t}</motion.div>))}</AnimatePresence></div>
    <motion.main key={nav.p} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .2 }}>{page()}</motion.main>
    <nav className="nav">
      {items.map(([k, e, l]) => {
        const on = nav.p === k && !nav.m
        return (<button key={k} className={on ? 'on' : ''} onClick={() => go({ p: k, m: '' })}>
          {on && <motion.span layoutId="pill" className="pill" />}
          <span className="e">{e}</span>{l}{k === 'alertes' && nonLues > 0 && <b>{nonLues}</b>}
        </button>)
      })}
    </nav>
    <AnimatePresence>
      {nav.m === 'installer' && <Sheet key="i" close={fermer}><AideInstall evt={installEvt} installer={installer} /></Sheet>}
      {nav.m === 'quitter' && <Sheet key="q" close={fermer}><h2>Quitter</h2>{enAttente > 0 && <div className="box nl"><b>{enAttente} vente(s) pas encore envoyée(s)</b><span className="small">Elles restent gardées sur ce téléphone. Reconnectez-vous avec Internet pour les envoyer.</span></div>}<button className="btn y" onClick={() => fermerApp(() => setParti(true))}>🚪 Quitter l’application</button><button className="btn o" onClick={async () => { await Promise.race([sb.auth.signOut(), new Promise(r => setTimeout(r, 1500))]); fermerApp(() => setParti(true)) }}>⏻ Se déconnecter et quitter</button><button className="btn o" onClick={fermer}>Rester</button></Sheet>}
      {nav.m === 'recu' && recu && <Sheet key="r" close={fermer}><Recu c={recu} cfg={cfg} /></Sheet>}
    </AnimatePresence>
  </>)
}
