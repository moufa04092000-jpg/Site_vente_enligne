import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { sb } from './supabase'
import config from './config.js'
import { appliquer } from './themes.js'
import { parler, ecouter, ecouteDispo, analyser } from './voix.js'
import { fcfa, Sheet } from './ui.jsx'
import Fond from './Fond.jsx'
import Pubs from './Pubs.jsx'
import Recu from './Recu.jsx'
import { THEMES } from './themes.js'

const PAIEMENTS = ['À la livraison', 'Airtel Money', 'Moov Money', 'Mynita', 'Orange Money']
const ETAPES = ['en attente', 'confirmée', 'en livraison', 'livrée']
const ITEMS = [['accueil', '🏠', 'Accueil'], ['panier', '🛒', 'Panier'], ['suivi', '🚚', 'Ma commande']]
const GUIDE = [
  'Pour chercher un produit, écrivez son nom dans la barre de recherche, ou touchez le micro et dites par exemple : deux cahiers et un cachet.',
  'Touchez Ajouter, puis ouvrez le panier en bas de l’écran.',
  'Pas besoin de compte : écrivez seulement votre nom et votre numéro de téléphone, puis choisissez la livraison ou le retrait, et votre paiement.',
  'Après la commande, votre reçu s’affiche avec une référence. Enregistrez-le en image ou envoyez-le à la boutique sur WhatsApp.',
  'Pour suivre votre livraison, ouvrez Ma commande et écrivez votre référence et votre numéro.'
]
const NAV0 = { p: 'accueil', m: '' }
const lire = c => { try { return JSON.parse(localStorage.getItem(c) || 'null') } catch { return null } }
const memoriser = (reference, tel) => {
  const l = (lire('cmds') || []).filter(x => x.reference !== reference)
  localStorage.setItem('cmds', JSON.stringify([{ reference, tel }, ...l].slice(0, 10)))
}

export default function App() {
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
  const [recu, setRecu] = useState(null)
  const [suivi, setSuivi] = useState([])
  const [cfg, setCfg] = useState(config)
  const [pubs, setPubs] = useState([])
  const [ecoute, setEcoute] = useState(false)
  const [theme, setTheme] = useState(config.theme)
  const client = lire('client')

  const go = n => { history.pushState(n, ''); setNav(n) }
  const ouvrir = m => go({ p: nav.p, m })
  const fermer = () => history.back()
  const toast = t => { const id = Date.now() + Math.random(); setToasts(x => [...x, { id, t }]); setTimeout(() => setToasts(x => x.filter(i => i.id !== id)), 6000) }
  const dire = (t, v) => { toast(t); if (v) parler(t) }

  useEffect(() => {
    history.replaceState(NAV0, '')
    const pop = e => setNav(e.state || NAV0)
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
  const charger = async () => {
    const [p, c, r, b] = await Promise.all([
      sb.from('produits').select('*').eq('actif', true).order('created_at', { ascending: false }),
      sb.from('categories').select('*').order('nom'),
      sb.from('parametres').select('*'),
      sb.from('publicites').select('*').eq('actif', true).order('created_at', { ascending: false })])
    setProduits(p.data || []); setCats(c.data || []); setPubs(b.data || [])
    const m = Object.fromEntries((r.data || []).map(x => [x.cle, x.valeur]))
    setFrais(+(m.frais_livraison || 0)); setCfg({ ...config, ...m }); document.title = m.nom || config.nom
    setTheme(appliquer(m.theme || config.theme, false))
  }
  useEffect(() => { charger() }, [])
  const rafraichirSuivi = async () => {
    const l = (lire('cmds') || []).slice(0, 10)
    const r = await Promise.all(l.map(x => sb.rpc('voir_commande', { p_reference: x.reference, p_tel: x.tel })))
    setSuivi(r.map(x => x.data).filter(Boolean))
  }
  useEffect(() => {
    if (nav.p !== 'suivi') return
    rafraichirSuivi()
    const t = setInterval(rafraichirSuivi, 20000)
    return () => clearInterval(t)
  }, [nav.p])

  const nb = Object.values(panier).reduce((a, b) => a + b, 0)
  const lignes = produits.filter(p => panier[p.id])
  const sousTotal = lignes.reduce((a, p) => a + p.prix * panier[p.id], 0)
  const fraisCmd = mode === 'livraison' ? frais : 0
  const liste = produits.filter(p => (!cat || p.categorie_id === cat) && p.titre.toLowerCase().includes(q.toLowerCase()))
  const scene = THEMES.find(t => t.id === theme)?.scene
  const ajout = (p, n = 1) => setPanier(c => { const v = Math.min((c[p.id] || 0) + n, p.stock); if (v === (c[p.id] || 0)) toast('Stock maximum atteint'); return { ...c, [p.id]: v } })
  const retire = p => { const n = (panier[p.id] || 0) - 1; const c = { ...panier }; n > 0 ? c[p.id] = n : delete c[p.id]; setPanier(c) }

  const micro = () => {
    if (!ecouteDispo()) return toast('Le micro n’est pas disponible sur ce navigateur. Essayez Chrome.')
    setEcoute(true)
    ecouter(texte => {
      if (/panier|valider/i.test(texte)) return ouvrir('panier')
      const r = analyser(texte, produits.filter(p => p.stock > 0))
      if (!r.length) return dire('Je n’ai pas compris. Dites par exemple : deux cahiers.', true)
      r.forEach(({ p, q }) => ajout(p, q))
      dire('Ajouté : ' + r.map(x => x.q + ' ' + x.p.titre).join(', '), true)
    }, () => setEcoute(false))
  }
  const commander = async e => {
    e.preventDefault()
    const f = new FormData(e.target)
    const nom = f.get('nom'), tel = f.get('tel')
    const { data, error } = await sb.rpc('commander_client', {
      p_nom: nom, p_tel: tel, p_adresse: mode === 'livraison' ? f.get('adr') : '',
      p_lignes: Object.entries(panier).map(([produit_id, quantite]) => ({ produit_id, quantite, texte: textes[produit_id] || null })),
      p_paiement: pay, p_mode: mode })
    if (error) return toast(error.message)
    const r = await sb.rpc('voir_commande', { p_reference: data, p_tel: tel })
    localStorage.setItem('client', JSON.stringify({ nom, tel })); memoriser(data, tel)
    setRecu(r.data); setPanier({}); setTextes({}); charger()
    const n = { p: nav.p, m: 'recu' }
    history.replaceState(n, ''); setNav(n)
    toast('Commande envoyée ✅ Référence : ' + data)
  }
  const chercher = async e => {
    e.preventDefault()
    const f = new FormData(e.target)
    const { data } = await sb.rpc('voir_commande', { p_reference: f.get('ref'), p_tel: f.get('tel') })
    if (!data) return toast('Aucune commande trouvée. Vérifiez la référence et le numéro.')
    memoriser(data.reference, f.get('tel')); setSuivi(s => [data, ...s.filter(x => x.id !== data.id)])
  }
  const voirRecu = c => { setRecu(c); ouvrir('recu') }
  const partageApp = `https://wa.me/?text=${encodeURIComponent(cfg.nom + ' : commandez ici ' + location.origin)}`

  const page = () => {
    if (nav.p === 'suivi') return <div className="pan"><h2>Suivre ma commande</h2>
      <form className="box" onSubmit={chercher}>
        <input name="ref" placeholder="Référence du reçu (ex. A1B2C3)" required />
        <input name="tel" type="tel" placeholder="Votre numéro de téléphone" defaultValue={client?.tel || ''} required />
        <button className="btn">Voir ma commande</button>
      </form>
      {suivi.map(c => (
        <div className="box nl" key={c.id}>
          <div className="row"><b>Réf. {c.reference}</b><span className="pr">{fcfa(c.total)}</span></div>
          <span className="small">{new Date(c.created_at).toLocaleString('fr-FR')} · {c.mode === 'retrait' ? 'Retrait en boutique' : 'Livraison'} · {c.paiement}</span>
          {c.statut === 'annulée' ? <b>Commande annulée</b> : <><div className="steps">{ETAPES.map((s, i) => <i key={s} className={i <= ETAPES.indexOf(c.statut) ? 'on' : ''} />)}</div><span><b>{c.statut}</b></span></>}
          <button className="btn o sm" onClick={() => voirRecu(c)}>Voir le reçu</button>
        </div>))}
    </div>
    if (nav.p === 'guide') return <div className="pan"><h2>Guide vocal</h2><button className="btn y" onClick={() => parler(GUIDE.join(' '))}>🔊 Tout écouter</button>{GUIDE.map((g, i) => <div className="box" key={i}><span>{g}</span><button className="btn o sm" onClick={() => parler(g)}>🔊 Écouter</button></div>)}</div>
    return (<>
      <motion.section className="hero" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="stamp">{cfg.nom}<br />{cfg.ville}</div>
        <p style={{ position: 'relative', fontWeight: 600, marginBottom: 4 }}>Bienvenue{client?.nom ? ', ' + client.nom : ''} !</p>
        <h1>{cfg.slogan}</h1>
        <div className="row" style={{ position: 'relative', marginTop: 12 }}>
          <input className="search" placeholder="Rechercher un produit" value={q} onChange={e => setQ(e.target.value)} />
          <motion.button whileTap={{ scale: .9 }} animate={ecoute ? { scale: [1, 1.15, 1] } : {}} transition={{ repeat: Infinity, duration: .8 }} className="ic mic" aria-label="Commander par la voix" onClick={micro}>🎤</motion.button>
        </div>
        {ecoute && <p className="small" style={{ position: 'relative', color: '#fff' }}>Je vous écoute… dites par exemple : deux cahiers et un cachet.</p>}
      </motion.section>
      <Pubs pubs={pubs} />
      <div className="tuiles">{[['🔍', 'Chercher', () => document.querySelector('.search')?.focus()], ['🔏', 'Cachets', () => setCat(cats.find(c => /cachet/i.test(c.nom))?.id || '')], ['🎤', 'Commande vocale', micro], ['🚚', 'Suivre ma commande', () => go({ p: 'suivi', m: '' })], ['🛒', 'Mon panier', () => ouvrir('panier')], ['📚', 'Tout voir', () => { setCat(''); setQ('') }], ['🔊', 'Guide vocal', () => go({ p: 'guide', m: '' })], ['💬', 'WhatsApp', () => window.open('https://wa.me/' + cfg.whatsapp)], ['📤', 'Partager', () => window.open(partageApp)]].map(([e, l, f], i) => (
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
      <div className="partage"><div><b>Partage l’application</b><span className="small">Envoie ce lien à un ami ou à un collègue.</span></div><a className="btn wa" href={partageApp} target="_blank" rel="noreferrer">WhatsApp</a></div>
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
          {k === 'panier' && nb > 0 && <b>{nb}</b>}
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
          <input name="nom" placeholder="Votre nom" defaultValue={client?.nom || ''} required />
          <input name="tel" type="tel" placeholder="Votre numéro de téléphone" defaultValue={client?.tel || ''} required />
          {mode === 'livraison' && <input name="adr" placeholder="Adresse de livraison" required />}
          <select value={pay} onChange={e => setPay(e.target.value)}>{PAIEMENTS.map(x => <option key={x}>{x}</option>)}</select>
          {pay !== PAIEMENTS[0] && <span className="small">Envoyez {fcfa(sousTotal + fraisCmd)} par {pay} au {cfg.paiementNumero}, puis gardez le message de confirmation.</span>}
          <div className="row"><span>Produits</span><span>{fcfa(sousTotal)}</span></div>
          <div className="row"><span>Livraison</span><span>{fcfa(fraisCmd)}</span></div>
          <div className="row"><b>Total</b><b className="pr">{fcfa(sousTotal + fraisCmd)}</b></div>
          <button className="btn y">Valider la commande</button>
        </form>}
      </Sheet>}
      {nav.m === 'recu' && recu && <Sheet key="r" close={fermer}><Recu c={recu} cfg={cfg} /></Sheet>}
    </AnimatePresence>
  </>)
}
