import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { sb } from './supabase'
import config from './config.js'
import { appliquer } from './themes.js'
import { parler, ecouter, ecouteDispo, analyser } from './voix.js'
import { fcfa, Sheet, AideInstall, versCfg, AuRevoir, Power, fermerApp } from './ui.jsx'
import Fond from './Fond.jsx'
import Pubs from './Pubs.jsx'
import Recu from './Recu.jsx'
import GuideVideo from './GuideVideo.jsx'
import { guideClient } from './guides.js'
import { modele, chargerModeles } from './modeles.js'
import { manifestePour } from './manifeste.js'
import { compter, demarrerStats } from './stats.js'
import { idAppareil } from './appareil.js'
import { THEMES } from './themes.js'

const PAIEMENTS = ['À la livraison', 'Airtel Money', 'Moov Money', 'Mynita', 'Orange Money']
const ETAPES = ['en attente', 'confirmée', 'en livraison', 'livrée']
const ITEMS = [['accueil', '🏠', 'Accueil'], ['panier', '🛒', 'Panier'], ['suivi', '🚚', 'Ma commande']]
const GUIDE = [
  'Pour chercher un produit, écrivez son nom dans la barre de recherche, ou touchez le micro et dites par exemple : {mod.exemple}.',
  'Touchez Ajouter, puis ouvrez le panier en bas de l’écran.',
  'Pas besoin de compte : écrivez seulement votre nom et votre numéro de téléphone, puis choisissez la livraison ou le retrait, et votre paiement.',
  'Après la commande, votre reçu s’affiche avec une référence. Enregistrez-le en image ou envoyez-le à la boutique sur WhatsApp.',
  'Pour suivre votre livraison, ouvrez Ma commande et écrivez votre référence et votre numéro.'
]
const NAV0 = { p: 'accueil', m: '' }
const lire = c => { try { return JSON.parse(localStorage.getItem(c) || 'null') } catch { return null } }
const memoriser = (reference, tel, e) => {
  const l = (lire('cmds') || []).filter(x => x.reference !== reference)
  localStorage.setItem('cmds', JSON.stringify([{ reference, tel, e }, ...l].slice(0, 20)))
}

const km = (a, b) => {
  const r = x => x * Math.PI / 180
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
const dist = d => d < 1 ? Math.round(d * 1000) + ' m' : d.toFixed(1) + ' km'

function MessageVocal({ toast, client, fini, ent }) {
  const [rec, setRec] = useState(null)
  const [blob, setBlob] = useState(null)
  const [sec, setSec] = useState(0)
  const [envoi, setEnvoi] = useState(false)
  const url = useMemo(() => blob ? URL.createObjectURL(blob) : null, [blob])
  useEffect(() => { if (!rec) return; const t = setInterval(() => setSec(s => s + 1), 1000); return () => clearInterval(t) }, [rec])
  useEffect(() => { if (rec && sec >= 60) rec.stop() }, [sec])
  const demarrer = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('L’enregistrement n’est pas disponible sur ce navigateur. Essayez Chrome.')
    try {
      const flux = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(flux)
      const morceaux = []
      mr.ondataavailable = e => morceaux.push(e.data)
      mr.onstop = () => { flux.getTracks().forEach(t => t.stop()); setBlob(new Blob(morceaux, { type: mr.mimeType || 'audio/webm' })); setRec(null) }
      mr.start(); setSec(0); setBlob(null); setRec(mr)
    } catch { toast('Autorisez le micro pour enregistrer votre message.') }
  }
  const envoyer = async e => {
    e.preventDefault()
    if (!blob) return toast('Enregistrez d’abord votre message.')
    const f = new FormData(e.target)
    setEnvoi(true)
    const type = (blob.type || 'audio/webm').split(';')[0]
    const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : type.includes('mpeg') ? 'mp3' : 'webm'
    const chemin = `${ent.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    const up = await sb.storage.from('vocaux').upload(chemin, blob, { contentType: type })
    if (up.error) { setEnvoi(false); return toast(up.error.message) }
    const ins = await sb.from('messages_vocaux').insert({ entreprise_id: ent.id, appareil: idAppareil(), nom: f.get('nom'), telephone: f.get('tel'), audio_path: chemin, duree: sec })
    setEnvoi(false)
    if (ins.error) return toast(ins.error.message)
    localStorage.setItem('client', JSON.stringify({ nom: f.get('nom'), tel: f.get('tel') }))
    compter('vocaux'); toast('Message envoyé ✅ La boutique vous rappellera.'); setBlob(null); fini()
  }
  return (
    <div className="pan"><h2>Message vocal</h2>
      <span>Dites à la boutique ce que vous cherchez. Elle vous rappellera. Durée maximale : 1 minute.</span>
      <form className="box" onSubmit={envoyer}>
        <input name="nom" placeholder="Votre nom" defaultValue={client?.nom || ''} required />
        <input name="tel" type="tel" placeholder="Votre numéro de téléphone" defaultValue={client?.tel || ''} required />
        {rec ? <button type="button" className="btn y" onClick={() => rec.stop()}>⏹ Arrêter ({sec} s)</button> : <button type="button" className="btn" onClick={demarrer}>🎙️ {blob ? 'Réenregistrer' : 'Enregistrer mon message'}</button>}
        {url && <audio controls src={url} />}
        <button className="btn y" disabled={!blob || envoi}>{envoi ? 'Envoi…' : 'Envoyer à la boutique'}</button>
      </form>
    </div>
  )
}

export default function App() {
  const [produits, setProduits] = useState([])
  const [cats, setCats] = useState([])
  const [cat, setCat] = useState('')
  const [q, setQ] = useState('')
  const [panier, setPanier] = useState({})
  const [textes, setTextes] = useState({})
  const [mode, setMode] = useState('livraison')
  const [payChoisi, setPay] = useState('')
  const [ent, setEnt] = useState(null)
  const [entreprises, setEntreprises] = useState(null)
  const mod = modele(ent?.type)
  const [photoVue, setPhotoVue] = useState(null)
  const [plat, setPlat] = useState({})
  const [enLigne, setEnLigne] = useState(navigator.onLine)
  const [parti, setParti] = useState(false)
  const [, setTic] = useState(0)
  const paiements = plat.paiements ? plat.paiements.split('|').map(x => x.trim()).filter(Boolean) : PAIEMENTS
  const pay = payChoisi || paiements[0]
  const [nav, setNav] = useState(NAV0)
  const [toasts, setToasts] = useState([])
  const [recu, setRecu] = useState(null)
  const [suivi, setSuivi] = useState([])
  const [cfg, setCfg] = useState(config)
  const [pubs, setPubs] = useState([])
  const [ecoute, setEcoute] = useState(false)
  const [theme, setTheme] = useState(config.theme)
  const [boutiques, setBoutiques] = useState([])
  const [pos, setPos] = useState(null)
  const [installEvt, setInstallEvt] = useState(window.installEvt || null)
  const estInstallee = window.matchMedia('(display-mode: standalone)').matches
  const client = lire('client')

  const go = n => { compter('pages'); history.pushState(n, ''); setNav(n) }
  const ouvrir = m => go({ p: nav.p, m })
  const fermer = () => history.back()
  const toast = t => { const id = Date.now() + Math.random(); setToasts(x => [...x, { id, t }]); setTimeout(() => setToasts(x => x.filter(i => i.id !== id)), 6000) }
  const dire = (t, v) => { toast(t); if (v) parler(t) }

  useEffect(() => {
    history.replaceState(NAV0, '')
    const pop = e => setNav(e.state || NAV0)
    const inst = () => setInstallEvt(window.installEvt)
    const on = () => setEnLigne(true), off = () => setEnLigne(false)
    window.addEventListener('popstate', pop); window.addEventListener('installpret', inst); window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('installpret', inst); window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  const charger = async (e = ent) => {
    if (!e) return
    const [p, c, b, bq, en] = await Promise.all([
      sb.from('produits').select('*').eq('entreprise_id', e.id).eq('actif', true).order('created_at', { ascending: false }),
      sb.from('categories').select('*').eq('entreprise_id', e.id).order('nom'),
      sb.from('publicites').select('*').eq('entreprise_id', e.id).eq('actif', true).order('created_at', { ascending: false }),
      sb.from('boutiques').select('*').eq('entreprise_id', e.id).eq('actif', true),
      sb.from('entreprises').select('*').eq('id', e.id).maybeSingle()])
    const cle = 'cache_' + e.id
    if (p.error) { try { const k = JSON.parse(localStorage.getItem(cle)); if (k) { setProduits(k.p || []); setCats(k.c || []); setPubs(k.b || []); setBoutiques(k.bq || []); return } } catch {} }
    else localStorage.setItem(cle, JSON.stringify({ p: p.data, c: c.data, b: b.data, bq: bq.data }))
    setProduits(p.data || []); setCats(c.data || []); setPubs(b.data || []); setBoutiques(bq.data || [])
    if (en.data) { setEnt(en.data); setCfg(versCfg(en.data, config)); setTheme(appliquer(en.data.theme || config.theme, false)); document.title = en.data.nom }
  }
  const choisir = (e, maj = true) => {
    localStorage.setItem('entreprise', e.slug)
    if (maj) history.replaceState(NAV0, '', '/?e=' + e.slug)
    setEnt(e); setCfg(versCfg(e, config)); setTheme(appliquer(e.theme || config.theme, false)); document.title = e.nom
    charger(e)
  }
  useEffect(() => {
    const p = new URLSearchParams(location.search)
    const slug = p.get('choix') ? null : (p.get('e') || localStorage.getItem('entreprise'))
    ;(async () => {
      const pr = await sb.from('parametres').select('*')
      const gm = Object.fromEntries((pr.data || []).map(x => [x.cle, x.valeur]))
      setPlat({ nom: gm.plateforme_nom, slogan: gm.plateforme_slogan, logo: gm.plateforme_logo, paiements: gm.paiements, stats: gm.statistiques_visiteurs })
      await chargerModeles(sb); setTic(x => x + 1)
      if (slug) {
        let { data } = await sb.from('entreprises').select('*').eq('slug', slug).eq('actif', true).maybeSingle()
        if (data) localStorage.setItem('ent_' + slug, JSON.stringify(data))
        else { try { data = JSON.parse(localStorage.getItem('ent_' + slug)) } catch {} }
        if (data) return choisir(data, false)
      }
      const { data } = await sb.from('entreprises').select('*').eq('actif', true).order('nom')
      if ((data || []).length === 1) return choisir(data[0])
      setEntreprises(data || [])
    })()
  }, [])
  const rafraichirSuivi = async () => {
    const l = (lire('cmds') || []).filter(x => x.e === ent?.id).slice(0, 10)
    const r = await Promise.all(l.map(x => sb.rpc('voir_commande', { p_reference: x.reference, p_tel: x.tel })))
    setSuivi(r.map(x => x.data).filter(Boolean))
  }
  useEffect(() => {
    if (nav.p !== 'suivi') return
    rafraichirSuivi()
    const t = setInterval(rafraichirSuivi, 20000)
    return () => clearInterval(t)
  }, [nav.p, ent?.id])

  useEffect(() => { if (ent && ent.app_separee !== false) manifestePour(ent, THEMES.find(t => t.id === theme)?.i || '#0a8a5f') }, [ent?.id, ent?.nom, ent?.logo, ent?.app_separee, theme])
  useEffect(() => { if (ent && new URLSearchParams(location.search).get('installer')) ouvrir('installer') }, [ent?.id])
  useEffect(() => { if (ent && plat.stats !== '0') demarrerStats(ent.id) }, [ent?.id, plat.stats])
  const nb = Object.values(panier).reduce((a, b) => a + b, 0)
  const lignes = produits.filter(p => panier[p.id])
  const sousTotal = lignes.reduce((a, p) => a + p.prix * panier[p.id], 0)
  const fraisCmd = mode === 'livraison' ? (cfg.frais_livraison || 0) : 0
  const liste = produits.filter(p => (!cat || p.categorie_id === cat) && p.titre.toLowerCase().includes(q.toLowerCase()))
  const scene = THEMES.find(t => t.id === theme)?.scene
  const ajout = (p, n = 1) => (compter('ajouts'), setPanier(c => { const v = Math.min((c[p.id] || 0) + n, p.stock); if (v === (c[p.id] || 0)) toast('Stock maximum atteint'); return { ...c, [p.id]: v } }))
  const retire = p => { const n = (panier[p.id] || 0) - 1; const c = { ...panier }; n > 0 ? c[p.id] = n : delete c[p.id]; setPanier(c) }

  const micro = () => {
    if (!ecouteDispo()) return toast('Le micro n’est pas disponible sur ce navigateur. Essayez Chrome.')
    setEcoute(true)
    ecouter(texte => {
      if (/panier|valider/i.test(texte)) return ouvrir('panier')
      const r = analyser(texte, produits.filter(p => p.stock > 0))
      if (!r.length) return dire('Je n’ai pas compris. Dites par exemple : ' + mod.exemple + '.', true)
      r.forEach(({ p, q }) => ajout(p, q))
      dire('Ajouté : ' + r.map(x => x.q + ' ' + x.p.titre).join(', '), true)
    }, () => setEcoute(false))
  }
  const commander = async e => {
    e.preventDefault()
    if (!navigator.onLine) return toast('Pas de connexion : la commande en ligne sera possible dès le retour d’Internet.')
    const f = new FormData(e.target)
    const nom = f.get('nom'), tel = f.get('tel')
    const { data, error } = await sb.rpc('commander_client', {
      p_entreprise: ent.id, p_appareil: idAppareil(), p_nom: nom, p_tel: tel, p_adresse: mode === 'livraison' ? f.get('adr') : '',
      p_lignes: Object.entries(panier).map(([produit_id, quantite]) => ({ produit_id, quantite, texte: textes[produit_id] || null })),
      p_paiement: pay, p_mode: mode })
    if (error) return toast(error.message)
    const r = await sb.rpc('voir_commande', { p_reference: data, p_tel: tel })
    localStorage.setItem('client', JSON.stringify({ nom, tel })); memoriser(data, tel, ent.id); compter('commandes')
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
    if (data.entreprise_id !== ent.id) return toast('Cette commande appartient à une autre boutique.')
    memoriser(data.reference, f.get('tel'), ent.id); setSuivi(s => [data, ...s.filter(x => x.id !== data.id)])
  }
  const masquer = c => { localStorage.setItem('cmds', JSON.stringify((lire('cmds') || []).filter(x => x.reference !== c.reference))); setSuivi(s => s.filter(x => x.id !== c.id)) }
  const voirRecu = c => { setRecu(c); ouvrir('recu') }
  const installer = () => { if (installEvt) { installEvt.prompt(); setInstallEvt(null); window.installEvt = null } }
  const localiser = () => {
    if (!navigator.geolocation) return toast('La localisation n’est pas disponible sur ce téléphone.')
    navigator.geolocation.getCurrentPosition(p => setPos({ lat: p.coords.latitude, lng: p.coords.longitude }), () => toast('Autorisez la localisation pour voir les distances.'), { enableHighAccuracy: true, timeout: 12000 })
  }
  useEffect(() => { if (nav.p === 'boutiques' && !pos) localiser() }, [nav.p])
  const partageApp = `https://wa.me/?text=${encodeURIComponent(cfg.nom + ' : commandez ici ' + location.origin + '/?e=' + (ent?.slug || ''))}`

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
          <div className="row"><button className="btn o sm" onClick={() => voirRecu(c)}>Voir le reçu</button><button className="btn o sm" onClick={() => masquer(c)}>🗄️ Masquer</button></div>
        </div>))}
    </div>
    if (nav.p === 'vocal') return <MessageVocal toast={toast} client={client} fini={fermer} ent={ent} />
    if (nav.p === 'boutiques') {
      const l = boutiques.map(b => ({ ...b, d: pos ? km(pos, { lat: b.latitude, lng: b.longitude }) : null })).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9))
      return <div className="pan"><h2>Boutiques proches</h2>
        <button className="btn y" onClick={localiser}>📍 {pos ? 'Actualiser ma position' : 'Voir les distances depuis ma position'}</button>
        {l.length === 0 && <div className="box">Aucune boutique enregistrée pour le moment.</div>}
        {l.map(b => (
          <div className="box nl" key={b.id}>
            <div className="row"><b>{b.nom}</b>{b.d != null && <span className="pr">{dist(b.d)}</span>}</div>
            {b.adresse && <span className="small">{b.adresse}</span>}
            <div className="row">
              <a className="btn o sm" href={`https://www.google.com/maps/dir/?api=1&destination=${b.latitude},${b.longitude}`} target="_blank" rel="noreferrer">🧭 Itinéraire</a>
              {b.telephone && <a className="btn o sm" href={`tel:${b.telephone}`}>📞 Appeler</a>}
            </div>
          </div>))}
        {pos && <span className="small">Distance à vol d’oiseau depuis votre position.</span>}
      </div>
    }
    if (nav.p === 'guide') return <div className="pan"><h2>Guide en vidéo</h2><GuideVideo etapes={guideClient(mod)} /></div>
    return (<>
      <motion.section className="hero" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="stamp">{cfg.nom}<br />{cfg.ville}</div>
        <p style={{ position: 'relative', fontWeight: 600, marginBottom: 4 }}>Bienvenue{client?.nom ? ', ' + client.nom : ''} !</p>
        <h1>{cfg.slogan}</h1>
        <div className="row" style={{ position: 'relative', marginTop: 12 }}>
          <input className="search" placeholder="Rechercher un produit" value={q} onChange={e => { if (!q && e.target.value) compter('recherches'); setQ(e.target.value) }} />
          <motion.button whileTap={{ scale: .9 }} animate={ecoute ? { scale: [1, 1.15, 1] } : {}} transition={{ repeat: Infinity, duration: .8 }} className="ic mic" aria-label="Commander par la voix" onClick={micro}>🎤</motion.button>
        </div>
        {ecoute && <p className="small" style={{ position: 'relative', color: '#fff' }}>Je vous écoute… dites par exemple : deux cahiers et un cachet.</p>}
      </motion.section>
      <Pubs pubs={pubs} />
      <div className="tuiles">{[['🔍', 'Chercher', () => document.querySelector('.search')?.focus()], ['🎤', 'Commande vocale', micro], ['🚚', 'Suivre ma commande', () => go({ p: 'suivi', m: '' })], ['🛒', 'Mon panier', () => ouvrir('panier')], ['🛍️', 'Tout voir', () => { setCat(''); setQ('') }], ['🎬', 'Guide vidéo', () => go({ p: 'guide', m: '' })], ['📞', 'Appeler', () => { compter('appels'); window.location.href = 'tel:+' + String(cfg.whatsapp || '').replace(/\D/g, '') }], ['💬', 'WhatsApp', () => window.open('https://wa.me/' + cfg.whatsapp)], ['📤', 'Partager', () => window.open(partageApp)], ['🎙️', 'Message vocal', () => go({ p: 'vocal', m: '' })], ['📍', 'Boutiques proches', () => go({ p: 'boutiques', m: '' })], ...(cats.length > 1 ? [[mod.icone, cats[0].nom, () => setCat(cats[0].id)]] : []), ['🏪', 'Changer de boutique', () => { localStorage.removeItem('entreprise'); location.href = '/?choix=1' }], ['🚪', 'Quitter', () => ouvrir('quitter')], ...(estInstallee ? [] : [['📲', 'Installer', () => ouvrir('installer')]])].map(([e, l, f], i) => (
        <motion.button key={l} className="tuile" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .04 }} whileTap={{ scale: .93 }} onClick={f}><i>{e}</i>{l}</motion.button>))}</div>
      <div className="chips">
        <button className={'chip' + (!cat ? ' on' : '')} onClick={() => setCat('')}>Tout</button>
        {cats.map(c => <button key={c.id} className={'chip' + (cat === c.id ? ' on' : '')} onClick={() => setCat(c.id)}>{c.nom}</button>)}
      </div>
      <div className="grid">
        {liste.length === 0 && <p className="box">Aucun produit pour le moment.</p>}
        {liste.map((p, i) => (
          <motion.div key={p.id} className="card" initial={{ opacity: 0, scale: .95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: Math.min(i, 8) * .04 }}>
            <div className="im" onClick={() => { if (p.image_url) { setPhotoVue(p.image_url); ouvrir('photo') } }} style={p.image_url ? { backgroundImage: `url(${p.image_url})` } : {}}>{!p.image_url && (p.personnalisable ? mod.perso : mod.icone)}</div>
            <div className="in"><span className="small">{cats.find(c => c.id === p.categorie_id)?.nom}</span><b>{p.titre}</b><span className="pr">{fcfa(p.prix)}</span>
              <span className="small">{p.stock > 0 ? `${p.stock} en stock` : 'Épuisé'}{p.personnalisable ? ' · texte au choix' : ''}</span>
              <motion.button whileTap={{ scale: .94 }} className="btn y sm" disabled={p.stock < 1} onClick={() => ajout(p)}>Ajouter</motion.button></div>
          </motion.div>))}
      </div>
      <div className="partage"><div><b>Partage l’application</b><span className="small">Envoie ce lien à un ami ou à un collègue.</span></div><a className="btn wa" href={partageApp} target="_blank" rel="noreferrer">WhatsApp</a></div>
      {plat.stats !== '0' && <p className="small" style={{ textAlign: 'center', padding: '0 14px 14px' }}>Nous comptons les visites de façon anonyme (type de téléphone, pages vues) pour améliorer le service.</p>}
    </>)
  }

  if (parti) return <AuRevoir nom={cfg.nom} retour={() => setParti(false)} />
  if (!ent) return (<>
    <Fond scene="foret" />
    <header className="bar"><span className="logo">{plat.logo && <img className="lg" src={plat.logo} alt="" />}{plat.nom || config.nom}</span></header>
    <main className="pan"><h2>Choisissez votre boutique</h2>
      {plat.slogan && <span className="small">{plat.slogan}</span>}
      {entreprises === null ? <div className="box">Chargement…</div> : entreprises.length === 0 ? <div className="box">Aucune boutique disponible pour le moment.</div> : entreprises.map(e => (
        <motion.button key={e.id} className="box choix" whileTap={{ scale: .97 }} onClick={() => choisir(e)}>
          {e.logo ? <img className="lg" style={{ width: 44, height: 44 }} src={e.logo} alt="" /> : <span style={{ fontSize: '1.6rem' }}>🏪</span>}
          <span><b>{e.nom}</b><br /><span className="small">{[e.ville, e.type].filter(Boolean).join(' · ')}</span></span>
        </motion.button>))}
    </main>
  </>)

  return (<>
    <Fond scene={scene} />
    <header className="bar">
      <span className="logo">{cfg.logo && <img className="lg" src={cfg.logo} alt="" />}{cfg.nom}</span>
      {nav.p !== 'accueil' && <button className="btn o sm" onClick={fermer}>← Retour</button>}
      <button className="ic" aria-label="Quitter" onClick={() => ouvrir('quitter')}><Power /></button>
    </header>
    {!enLigne && <div className="hors">📴 Hors connexion : vous pouvez regarder les produits ; commander demande Internet.</div>}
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
            {p.personnalisable && <input placeholder={mod.placeholderPerso} value={textes[p.id] || ''} onChange={e => setTextes({ ...textes, [p.id]: e.target.value })} required />}
          </div>)}
          <div className="row"><label><input type="radio" checked={mode === 'livraison'} onChange={() => setMode('livraison')} /> Livraison</label><label><input type="radio" checked={mode === 'retrait'} onChange={() => setMode('retrait')} /> Retrait en boutique</label></div>
          <input name="nom" placeholder="Votre nom" defaultValue={client?.nom || ''} required />
          <input name="tel" type="tel" placeholder="Votre numéro de téléphone" defaultValue={client?.tel || ''} required />
          {mode === 'livraison' && <input name="adr" placeholder="Adresse de livraison" required />}
          <select value={pay} onChange={e => setPay(e.target.value)}>{paiements.map(x => <option key={x}>{x}</option>)}</select>
          {pay !== paiements[0] && <span className="small">Envoyez {fcfa(sousTotal + fraisCmd)} par {pay} au {cfg.paiementNumero}, puis gardez le message de confirmation.</span>}
          <div className="row"><span>Produits</span><span>{fcfa(sousTotal)}</span></div>
          <div className="row"><span>Livraison</span><span>{fcfa(fraisCmd)}</span></div>
          <div className="row"><b>Total</b><b className="pr">{fcfa(sousTotal + fraisCmd)}</b></div>
          <button className="btn y">Valider la commande</button>
        </form>}
      </Sheet>}
      {nav.m === 'installer' && <Sheet key="i" close={fermer}><AideInstall evt={installEvt} installer={installer} nom={cfg.nom} /></Sheet>}
      {nav.m === 'photo' && photoVue && <Sheet key="ph" close={fermer}><img src={photoVue} alt="" style={{ width: '100%', borderRadius: 12 }} /></Sheet>}
      {nav.m === 'quitter' && <Sheet key="q" close={fermer}><h2>Quitter l’application ?</h2><span>Votre panier sera perdu si vous n’avez pas encore commandé.</span><button className="btn y" onClick={() => fermerApp(() => setParti(true))}>Oui, quitter</button><button className="btn o" onClick={fermer}>Non, rester</button></Sheet>}
      {nav.m === 'recu' && recu && <Sheet key="r" close={fermer}><Recu c={recu} cfg={cfg} /></Sheet>}
    </AnimatePresence>
  </>)
}
