import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { sb } from './supabase'
import config from './cfg.js'
import { THEMES, appliquer } from './themes.js'
import { parler, ecouter, ecouteDispo, analyser } from './voix.js'
import { fcfa, Sheet, Auth } from './ui.jsx'
import Gestion from './Gestion.jsx'
import Recu from './Recu.jsx'
import Fond from './Fond.jsx'
import Pubs from './Pubs.jsx'

const PAIEMENTS = ['À la livraison', 'Airtel Money', 'Moov Money', 'Mynita', 'Orange Money']
const ETAPES = ['en attente', 'confirmée', 'en livraison', 'livrée']
const ITEMS = [['accueil', '🏠', 'Accueil'], ['commandes', '🧾', 'Commandes'], ['panier', '🛒', 'Panier'], ['alertes', '🔔', 'Alertes'], ['plus', '☰', 'Plus']]
const GUIDE = [
  'Pour chercher un produit, écrivez son nom dans la barre de recherche, ou touchez le micro et dites par exemple : deux cahiers et un cachet.',
  'Touchez Ajouter au panier, puis ouvrez le panier en bas de l’écran.',
  'Choisissez la livraison ou le retrait en boutique, puis votre mode de paiement.',
  'Après la commande, votre reçu s’affiche. Vous pouvez l’imprimer ou l’envoyer sur WhatsApp.',
  'Dans l’onglet Commandes, vous suivez votre livraison étape par étape.',
  'Pour installer l’application, ouvrez Plus, puis touchez Installer l’application.'
]
const NAV0 = { p: 'accueil', m: '' }

export default function App() {
  const [user, setUser] = useState(null)
  const [profil, setProfil] = useState(null)
  const [produits, setProduits] = useState([])
  const [cats, setCats] = useState([])
  const [cat, setCat] = useState('')
  const [q, setQ] = useState('')
  const [panier, setPanier] = useState({})
  const [textes, setTextes] = useState({})
  const [mode, setMode] = useState('livraison')
  const [pay, setPay] = useState(PAIEMENTS[0])
  const [frais, setFrais] = useState(0)
  const [nav, setNav] = useState(NAV0)
  const [toasts, setToasts] = useState([])
  const [notifs, setNotifs] = useState([])
  const [mes, setMes] = useState([])
  const [recu, setRecu] = useState(null)
  const [theme, setTheme] = useState(localStorage.getItem('theme') || config.theme)
  const [voix, setVoix] = useState(localStorage.getItem('voix') === '1')
  const [ecoute, setEcoute] = useState(false)
  const [installEvt, setInstallEvt] = useState(null)
  const [pubs, setPubs] = useState([])
  const [cfg, setCfg] = useState(config)

  const go = n => { history.pushState(n, ''); setNav(n) }
  const ouvrir = m => go({ p: nav.p, m })
  const fermer = () => history.back()
  const toast = t => { const id = Date.now() + Math.random(); setToasts(x => [...x, { id, t }]); setTimeout(() => setToasts(x => x.filter(i => i.id !== id)), 6000) }

  useEffect(() => {
    history.replaceState(NAV0, '')
    const pop = e => setNav(e.state || NAV0)
    const inst = e => { e.preventDefault(); setInstallEvt(e) }
    window.addEventListener('popstate', pop); window.addEventListener('beforeinstallprompt', inst)
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('beforeinstallprompt', inst) }
  }, [])

  const charger = async () => {
    const [p, c, r, b] = await Promise.all([
      sb.from('produits').select('*').eq('actif', true).order('created_at', { ascending: false }),
      sb.from('categories').select('*').order('nom'),
      sb.from('parametres').select('*'),
      sb.from('publicites').select('*').eq('actif', true).order('created_at', { ascending: false })])
    setProduits(p.data || []); setCats(c.data || []); const m = Object.fromEntries((r.data || []).map(x => [x.cle, x.valeur]))
    setFrais(+(m.frais_livraison || 0)); setPubs(b.data || []); setCfg({ ...config, ...m }); document.title = m.nom || config.nom
    if (m.theme && !localStorage.getItem('theme')) setTheme(appliquer(m.theme, false))
  }
  useEffect(() => {
    charger()
    sb.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null))
    const { data } = sb.auth.onAuthStateChange((_, s) => setUser(s?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!user) { setProfil(null); setNotifs([]); setMes([]); return }
    sb.from('profiles').select('*').eq('id', user.id).single().then(({ data }) => setProfil(data))
    sb.from('notifications').select('*').eq('destinataire_id', user.id).order('created_at', { ascending: false }).limit(30).then(({ data }) => setNotifs(data || []))
    const ch = sb.channel('n-' + user.id).on('postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications', filter: `destinataire_id=eq.${user.id}` },
      p => { setNotifs(x => [p.new, ...x]); toast('🔔 ' + p.new.message); if (localStorage.getItem('voix') === '1') parler(p.new.message); charger() }).subscribe()
    return () => { sb.removeChannel(ch) }
  }, [user])
  useEffect(() => {
    if (user && nav.p === 'commandes') sb.from('commandes').select('*, lignes_commande(*)').eq('client_id', user.id).order('created_at', { ascending: false }).then(({ data }) => setMes(data || []))
  }, [user, nav.p, notifs.length])

  const gere = ['admin', 'gestionnaire'].includes(profil?.role)
  const scene = THEMES.find(t => t.id === theme)?.scene
  const nonLues = notifs.filter(n => !n.lue).length
  const nb = Object.values(panier).reduce((a, b) => a + b, 0)
  const lignes = produits.filter(p => panier[p.id])
  const sousTotal = lignes.reduce((a, p) => a + p.prix * panier[p.id], 0)
  const fraisCmd = mode === 'livraison' ? frais : 0
  const liste = produits.filter(p => (!cat || p.categorie_id === cat) && p.titre.toLowerCase().includes(q.toLowerCase()))
  const ajout = (p, n = 1) => setPanier(c => { const v = Math.min((c[p.id] || 0) + n, p.stock); if (v === (c[p.id] || 0)) toast('Stock maximum atteint'); return { ...c, [p.id]: v } })
  const retire = p => { const n = (panier[p.id] || 0) - 1; const c = { ...panier }; n > 0 ? c[p.id] = n : delete c[p.id]; setPanier(c) }
  const dire = t => { toast(t); if (voix) parler(t) }

  const micro = () => {
    if (!ecouteDispo()) return toast('Le micro n’est pas disponible sur ce navigateur. Essayez Chrome.')
    setEcoute(true)
    ecouter(texte => {
      if (/panier|valider/i.test(texte)) return ouvrir('panier')
      const r = analyser(texte, produits.filter(p => p.stock > 0))
      if (!r.length) return dire('Je n’ai pas compris. Dites par exemple : deux cahiers.')
      r.forEach(({ p, q }) => ajout(p, q))
      dire('Ajouté : ' + r.map(x => x.q + ' ' + x.p.titre).join(', '))
    }, () => setEcoute(false))
  }
  const commander = async e => {
    e.preventDefault()
    if (!user) return ouvrir('auth')
    const f = new FormData(e.target)
    const { data, error } = await sb.rpc('passer_commande', {
      p_nom: f.get('nom'), p_tel: f.get('tel'), p_adresse: mode === 'livraison' ? f.get('adr') : '',
      p_lignes: Object.entries(panier).map(([produit_id, quantite]) => ({ produit_id, quantite, texte: textes[produit_id] || null })),
      p_paiement: pay, p_mode: mode })
    if (error) return toast(error.message)
    const r = await sb.from('commandes').select('*, lignes_commande(*)').eq('id', data).single()
    setRecu(r.data); setPanier({}); setTextes({}); charger()
    const n = { p: nav.p, m: 'recu' }
    history.replaceState(n, ''); setNav(n)
    dire('Commande envoyée. Votre reçu est prêt.')
  }
  const toutLu = async () => {
    await sb.from('notifications').update({ lue: true }).eq('destinataire_id', user.id).eq('lue', false)
    setNotifs(notifs.map(n => ({ ...n, lue: true })))
  }
  const installer = async () => {
    if (!installEvt) return toast('Android : menu ⋮ puis Installer l’application. iPhone : Partager puis Sur l’écran d’accueil.')
    installEvt.prompt(); setInstallEvt(null)
  }
  const choisirTheme = id => setTheme(appliquer(id))
  const basculerVoix = () => { const v = !voix; setVoix(v); localStorage.setItem('voix', v ? '1' : '0'); if (v) parler('Voix activée') }
  const voirRecu = c => { setRecu(c); ouvrir('recu') }
  const connexionRequise = <div className="box"><span>Connectez-vous pour voir cette page.</span><button className="btn" onClick={() => ouvrir('auth')}>Connexion</button></div>

  const page = () => {
    if (nav.p === 'gestion' && gere) return <Gestion cfg={cfg} profil={profil} cats={cats} tick={notifs.length} toast={toast} rafraichir={charger} voirRecu={voirRecu} />
    if (nav.p === 'commandes') return <div className="pan"><h2>Mes commandes</h2>{!user ? connexionRequise : mes.length === 0 ? <div className="box">Aucune commande pour le moment.</div> : mes.map(c => (
      <div className="box nl" key={c.id}>
        <div className="row"><b>Commande n° {c.numero}</b><span className="pr">{fcfa(c.total)}</span></div>
        <span className="small">{new Date(c.created_at).toLocaleString('fr-FR')} · {c.mode === 'retrait' ? 'Retrait en boutique' : 'Livraison'} · {c.paiement}</span>
        {c.statut === 'annulée' ? <b>Commande annulée</b> : <><div className="steps">{ETAPES.map((s, i) => <i key={s} className={i <= ETAPES.indexOf(c.statut) ? 'on' : ''} />)}</div><span><b>{c.statut}</b></span></>}
        <button className="btn o sm" onClick={() => voirRecu(c)}>Voir le reçu</button>
      </div>))}</div>
    if (nav.p === 'alertes') return <div className="pan"><div className="row"><h2>Alertes</h2><button className="btn o sm" onClick={toutLu}>Tout marquer lu</button></div>{!user ? connexionRequise : notifs.length === 0 ? <div className="box">Aucune alerte pour le moment.</div> : notifs.map(n => <div key={n.id} className={'box' + (n.lue ? '' : ' nl')}><span>{n.message}</span><span className="small">{new Date(n.created_at).toLocaleString('fr-FR')}</span></div>)}</div>
    if (nav.p === 'themes') return <div className="pan"><h2>Thèmes</h2><div className="themes">{THEMES.map(t => <button key={t.id} className={'sw' + (theme === t.id ? ' on' : '')} onClick={() => choisirTheme(t.id)}><i style={{ background: t.i }} /><i style={{ background: t.o }} /><i style={{ background: t.bg, border: '1px solid #8884' }} />{t.nom}</button>)}</div></div>
    if (nav.p === 'guide') return <div className="pan"><h2>Guide vocal</h2><button className="btn y" onClick={() => parler(GUIDE.join(' '))}>🔊 Tout écouter</button>{GUIDE.map((g, i) => <div className="box" key={i}><span>{g}</span><button className="btn o sm" onClick={() => parler(g)}>🔊 Écouter</button></div>)}{gere && <div className="box"><span>Gestionnaires : ouvrez Plus puis Gestion pour voir les ventes, les commandes et le stock minimal.</span><button className="btn o sm" onClick={() => parler('Gestionnaires : ouvrez Plus puis Gestion pour voir les ventes, les commandes et le stock minimal.')}>🔊 Écouter</button></div>}</div>
    if (nav.p === 'plus') return <div className="pan"><h2>Plus</h2>
      {user && <div className="box"><b>{profil?.nom || user.email}</b><span className="small">{profil?.role}</span></div>}
      {gere && <button className="btn" onClick={() => go({ p: 'gestion', m: '' })}>📊 Gestion de la boutique</button>}
      <button className="btn o" onClick={() => go({ p: 'themes', m: '' })}>🎨 Thèmes</button>
      <button className="btn o" onClick={() => go({ p: 'guide', m: '' })}>🔊 Guide vocal</button>
      <button className="btn o" onClick={basculerVoix}>{voix ? '🔇 Désactiver' : '🔔 Activer'} la voix des alertes</button>
      <button className="btn o" onClick={installer}>📲 Installer l’application</button>
      <a className="btn o" href={`https://wa.me/${cfg.whatsapp}`} target="_blank" rel="noreferrer">💬 Nous écrire sur WhatsApp</a>
      {user ? <button className="btn o" onClick={() => sb.auth.signOut()}>Se déconnecter</button> : <button className="btn" onClick={() => ouvrir('auth')}>Connexion</button>}
    </div>
    return (<>
      <motion.section className="hero" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="stamp">{cfg.nom}<br />{cfg.ville}</div>
        <p style={{ position: 'relative', fontWeight: 600, marginBottom: 4 }}>Bienvenue{profil?.nom ? ', ' + profil.nom : ''} !</p>
        <h1>{cfg.slogan}</h1>
        <div className="row" style={{ position: 'relative', marginTop: 12 }}>
          <input className="search" placeholder="Rechercher un produit" value={q} onChange={e => setQ(e.target.value)} />
          <motion.button whileTap={{ scale: .9 }} animate={ecoute ? { scale: [1, 1.15, 1] } : {}} transition={{ repeat: Infinity, duration: .8 }} className="ic mic" aria-label="Commander par la voix" onClick={micro}>🎤</motion.button>
        </div>
        {ecoute && <p className="small" style={{ position: 'relative', color: '#fff' }}>Je vous écoute… dites par exemple : deux cahiers et un cachet.</p>}
      </motion.section>
      <Pubs pubs={pubs} />
      <div className="tuiles">{[['🔍', 'Chercher', () => document.querySelector('.search')?.focus()], ['🔏', 'Cachets', () => setCat(cats.find(c => /cachet/i.test(c.nom))?.id || '')], ['🧾', 'Commandes', () => go({ p: 'commandes', m: '' })], ['🛒', 'Panier', () => ouvrir('panier')], ['🎤', 'Voix', micro], ['🔊', 'Guide vocal', () => go({ p: 'guide', m: '' })], ['🎨', 'Thèmes', () => go({ p: 'themes', m: '' })], ['🔔', 'Alertes', () => go({ p: 'alertes', m: '' })], ['💬', 'WhatsApp', () => window.open('https://wa.me/' + cfg.whatsapp)]].map(([e, l, f], i) => (
        <motion.button key={l} className="tuile" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .04 }} whileTap={{ scale: .93 }} onClick={f}><i>{e}</i>{l}</motion.button>))}</div>
      <div className="chips">
        <button className={'chip' + (!cat ? ' on' : '')} onClick={() => setCat('')}>Tout</button>
        {cats.map(c => <button key={c.id} className={'chip' + (cat === c.id ? ' on' : '')} onClick={() => setCat(c.id)}>{c.nom}</button>)}
      </div>
      <div className="grid">
        {liste.length === 0 && <p className="box">Aucun produit pour le moment.</p>}
        {liste.map((p, i) => (
          <motion.div key={p.id} className="card" initial={{ opacity: 0, scale: .95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: Math.min(i, 8) * .04 }}>
            <div className="im" style={p.image_url ? { backgroundImage: `url(${p.image_url})` } : {}}>{!p.image_url && (p.personnalisable ? '🔏' : '✏️')}</div>
            <div className="in"><span className="small">{cats.find(c => c.id === p.categorie_id)?.nom}</span><b>{p.titre}</b><span className="pr">{fcfa(p.prix)}</span>
              <span className="small">{p.stock > 0 ? `${p.stock} en stock` : 'Épuisé'}{p.personnalisable ? ' · texte au choix' : ''}</span>
              <motion.button whileTap={{ scale: .94 }} className="btn y sm" disabled={p.stock < 1} onClick={() => ajout(p)}>Ajouter</motion.button></div>
          </motion.div>))}
      </div>
    </>)
  }

  return (<>
    <Fond scene={scene} />
    <header className="bar">
      <span className="logo">{cfg.logo && <img className="lg" src={cfg.logo} alt="" />}{cfg.nom}</span>
      {nav.p !== 'accueil' && <button className="btn o sm" onClick={fermer}>← Retour</button>}
    </header>
    <div className="toasts"><AnimatePresence>{toasts.map(t => (
      <motion.div key={t.id} className="toast" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>{t.t}</motion.div>))}</AnimatePresence></div>
    <motion.main key={nav.p} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .2 }}>{page()}</motion.main>
    <nav className="nav">
      {ITEMS.map(([k, e, l]) => {
        const on = k === 'panier' ? nav.m === 'panier' : nav.p === k && !nav.m
        return (<button key={k} className={on ? 'on' : ''} onClick={() => k === 'panier' ? ouvrir('panier') : go({ p: k, m: '' })}>
          {on && <motion.span layoutId="pill" className="pill" />}
          <span className="e">{e}</span>{l}
          {k === 'panier' && nb > 0 && <b>{nb}</b>}{k === 'alertes' && nonLues > 0 && <b>{nonLues}</b>}
        </button>)
      })}
    </nav>
    <AnimatePresence>
      {nav.m === 'panier' && <Sheet key="p" close={fermer}>
        <h2>Mon panier</h2>
        {lignes.length === 0 && <p>Votre panier est vide. Ajoutez un produit pour commencer.</p>}
        {lignes.length > 0 && <form onSubmit={commander} className="box">
          {lignes.map(p => <div key={p.id} className="box">
            <div className="row"><span>{p.titre}</span>
              <span className="row"><button type="button" className="ic" onClick={() => retire(p)}>−</button>{panier[p.id]}<button type="button" className="ic" onClick={() => ajout(p)}>+</button></span></div>
            {p.personnalisable && <input placeholder="Texte à mettre sur le cachet" value={textes[p.id] || ''} onChange={e => setTextes({ ...textes, [p.id]: e.target.value })} required />}
          </div>)}
          <div className="row"><label><input type="radio" checked={mode === 'livraison'} onChange={() => setMode('livraison')} /> Livraison</label><label><input type="radio" checked={mode === 'retrait'} onChange={() => setMode('retrait')} /> Retrait en boutique</label></div>
          <input name="nom" placeholder="Votre nom" defaultValue={profil?.nom || ''} required />
          <input name="tel" placeholder="Téléphone" defaultValue={profil?.telephone || ''} required />
          {mode === 'livraison' && <input name="adr" placeholder="Adresse de livraison" required />}
          <select value={pay} onChange={e => setPay(e.target.value)}>{PAIEMENTS.map(x => <option key={x}>{x}</option>)}</select>
          {pay !== PAIEMENTS[0] && <span className="small">Envoyez {fcfa(sousTotal + fraisCmd)} par {pay} au {cfg.paiementNumero}, puis gardez le message de confirmation.</span>}
          <div className="row"><span>Produits</span><span>{fcfa(sousTotal)}</span></div>
          <div className="row"><span>Livraison</span><span>{fcfa(fraisCmd)}</span></div>
          <div className="row"><b>Total</b><b className="pr">{fcfa(sousTotal + fraisCmd)}</b></div>
          <button className="btn y">{user ? 'Valider la commande' : 'Se connecter pour commander'}</button>
        </form>}
      </Sheet>}
      {nav.m === 'auth' && <Sheet key="a" close={fermer}><Auth toast={toast} done={fermer} /></Sheet>}
      {nav.m === 'recu' && recu && <Sheet key="r" close={fermer}><Recu c={recu} cfg={cfg} /></Sheet>}
    </AnimatePresence>
  </>)
}
