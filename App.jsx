import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { sb } from './supabase'
import config from './config.js'

const fcfa = n => new Intl.NumberFormat('fr-FR').format(n || 0) + ' FCFA'
const STATUTS = ['en attente', 'confirmée', 'livrée', 'annulée']
const ROLES = ['client', 'gestionnaire', 'admin']
const VIDE = { titre: '', prix: '', stock: '', seuil_alerte: '5', image_url: '', categorie_id: '', personnalisable: false }

function Drawer({ close, children }) {
  return (<>
    <motion.div className="veil" onClick={close} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
    <motion.aside className="side" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 28, stiffness: 260 }}>
      <button className="btn o" onClick={close}>Fermer</button>{children}
    </motion.aside>
  </>)
}

function Auth({ toast, done }) {
  const [inscr, setInscr] = useState(false)
  const submit = async e => {
    e.preventDefault()
    const f = new FormData(e.target)
    const email = f.get('email'), password = f.get('pw')
    const r = inscr
      ? await sb.auth.signUp({ email, password, options: { data: { nom: f.get('nom') } } })
      : await sb.auth.signInWithPassword({ email, password })
    if (r.error) return toast(r.error.message)
    done()
  }
  return (
    <form onSubmit={submit} className="box">
      <h2>{inscr ? 'Créer un compte' : 'Se connecter'}</h2>
      {inscr && <input name="nom" placeholder="Votre nom" required />}
      <input name="email" type="email" placeholder="E-mail" required />
      <input name="pw" type="password" placeholder="Mot de passe (6 caractères min.)" minLength={6} required />
      <button className="btn">{inscr ? 'Créer mon compte' : 'Se connecter'}</button>
      <button type="button" className="btn o" onClick={() => setInscr(!inscr)}>{inscr ? "J'ai déjà un compte" : 'Pas encore de compte ?'}</button>
    </form>
  )
}

function Courbe({ data }) {
  const W = 320, H = 120, max = Math.max(1, ...data.map(d => d.v))
  const pts = data.map((d, i) => [i * (W / (data.length - 1)), H - 8 - (d.v / max) * (H - 24)])
  const ligne = pts.map(p => p.join(',')).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Courbe des ventes sur 14 jours">
      <polygon points={`0,${H} ${ligne} ${W},${H}`} fill="var(--i)" opacity=".1" />
      <motion.polyline points={ligne} fill="none" stroke="var(--i)" strokeWidth="3" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2 }} />
      {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill="var(--o)"><title>{data[i].j} : {fcfa(data[i].v)}</title></circle>)}
    </svg>
  )
}

function Gestion({ profil, cats, tick, toast, rafraichir }) {
  const [onglet, setOnglet] = useState('tableau')
  const [cmds, setCmds] = useState([])
  const [prods, setProds] = useState([])
  const [users, setUsers] = useState([])
  const [f, setF] = useState(VIDE)
  const load = async () => {
    const c = await sb.from('commandes').select('*, lignes_commande(*)').order('created_at', { ascending: false })
    setCmds(c.data || [])
    const p = await sb.from('produits').select('*').order('titre')
    setProds(p.data || [])
    if (profil.role === 'admin') { const u = await sb.from('profiles').select('*').order('created_at'); setUsers(u.data || []) }
  }
  useEffect(() => { load() }, [tick])
  const maj = async (table, id, v) => { const { error } = await sb.from(table).update(v).eq('id', id); error ? toast(error.message) : (load(), rafraichir()) }
  const ajouter = async e => {
    e.preventDefault()
    const { error } = await sb.from('produits').insert({ ...f, prix: +f.prix, stock: +f.stock, seuil_alerte: +f.seuil_alerte, categorie_id: f.categorie_id || null })
    if (error) return toast(error.message)
    setF(VIDE); toast('Produit ajouté ✅'); load(); rafraichir()
  }
  const valides = cmds.filter(c => c.statut !== 'annulée')
  const jours = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return d.toISOString().slice(0, 10) })
  const data = jours.map(j => ({ j: j.slice(5), v: valides.filter(c => c.created_at.slice(0, 10) === j).reduce((a, c) => a + c.total, 0) }))
  const bas = prods.filter(p => p.actif && p.stock <= p.seuil_alerte)
  return (
    <div className="pan">
      <div className="chips" style={{ padding: 0 }}>
        {[['tableau', 'Tableau de bord'], ['commandes', 'Commandes'], ['produits', 'Produits'], ...(profil.role === 'admin' ? [['equipe', 'Équipe']] : [])].map(([k, l]) =>
          <button key={k} className={'chip' + (onglet === k ? ' on' : '')} onClick={() => setOnglet(k)}>{l}</button>)}
      </div>
      {onglet === 'tableau' && (<>
        <div className="kpi">
          <div className="box"><span className="small">Ventes (14 jours)</span><b>{fcfa(data.reduce((a, d) => a + d.v, 0))}</b></div>
          <div className="box"><span className="small">Commandes en attente</span><b>{cmds.filter(c => c.statut === 'en attente').length}</b></div>
        </div>
        <div className="box"><b>Courbe des ventes</b><Courbe data={data} /></div>
        <div className="box"><b>Stock bas ({bas.length})</b>{bas.length === 0 && <span className="small">Tout va bien.</span>}{bas.map(p => <span key={p.id}>{p.titre} : {p.stock} restant(s)</span>)}</div>
      </>)}
      {onglet === 'commandes' && cmds.map(c => (
        <div className="box nl" key={c.id}>
          <div className="row"><b>{c.nom_client}</b><span className="pr">{fcfa(c.total)}</span></div>
          <span className="small">{c.telephone} · {c.adresse} · {new Date(c.created_at).toLocaleString('fr-FR')}</span>
          {c.lignes_commande.map(l => <span key={l.id}>{l.quantite} × {l.titre}{l.personnalisation ? ` — texte du cachet : « ${l.personnalisation} »` : ''}</span>)}
          <select value={c.statut} onChange={e => maj('commandes', c.id, { statut: e.target.value })}>{STATUTS.map(s => <option key={s}>{s}</option>)}</select>
        </div>))}
      {onglet === 'produits' && (<>
        <form className="box" onSubmit={ajouter}>
          <b>Ajouter un produit</b>
          <input placeholder="Titre" value={f.titre} onChange={e => setF({ ...f, titre: e.target.value })} required />
          <input placeholder="Prix en FCFA" type="number" min="0" value={f.prix} onChange={e => setF({ ...f, prix: e.target.value })} required />
          <input placeholder="Stock" type="number" min="0" value={f.stock} onChange={e => setF({ ...f, stock: e.target.value })} required />
          <input placeholder="Seuil d'alerte du stock" type="number" min="0" value={f.seuil_alerte} onChange={e => setF({ ...f, seuil_alerte: e.target.value })} required />
          <input placeholder="Lien de la photo (facultatif)" value={f.image_url} onChange={e => setF({ ...f, image_url: e.target.value })} />
          <select value={f.categorie_id} onChange={e => setF({ ...f, categorie_id: e.target.value })}><option value="">Catégorie</option>{cats.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
          <label className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" checked={f.personnalisable} onChange={e => setF({ ...f, personnalisable: e.target.checked })} />Le client choisit le texte (cachet)</label>
          <button className="btn y">Ajouter le produit</button>
        </form>
        {prods.map(p => (
          <div className="box row" key={p.id}>
            <span>{p.titre}<br /><span className="small">{fcfa(p.prix)} · {p.actif ? 'visible' : 'masqué'}</span></span>
            <input style={{ width: 80 }} type="number" min="0" defaultValue={p.stock} aria-label="Stock" onBlur={e => +e.target.value !== p.stock && maj('produits', p.id, { stock: +e.target.value })} />
            <button className="btn o" onClick={() => maj('produits', p.id, { actif: !p.actif })}>{p.actif ? 'Masquer' : 'Afficher'}</button>
          </div>))}
      </>)}
      {onglet === 'equipe' && users.map(u => (
        <div className="box row" key={u.id}><span>{u.nom || u.id.slice(0, 8)}</span>
          <select style={{ width: 'auto' }} value={u.role} onChange={e => maj('profiles', u.id, { role: e.target.value })}>{ROLES.map(r => <option key={r}>{r}</option>)}</select></div>))}
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState(null)
  const [profil, setProfil] = useState(null)
  const [produits, setProduits] = useState([])
  const [cats, setCats] = useState([])
  const [cat, setCat] = useState('')
  const [q, setQ] = useState('')
  const [panier, setPanier] = useState({})
  const [textes, setTextes] = useState({})
  const [vue, setVue] = useState('boutique')
  const [modal, setModal] = useState('')
  const [toasts, setToasts] = useState([])
  const [notifs, setNotifs] = useState([])

  const toast = t => { const id = Date.now() + Math.random(); setToasts(x => [...x, { id, t }]); setTimeout(() => setToasts(x => x.filter(i => i.id !== id)), 6000) }
  const charger = async () => {
    const [p, c] = await Promise.all([
      sb.from('produits').select('*').eq('actif', true).order('created_at', { ascending: false }),
      sb.from('categories').select('*').order('nom')])
    setProduits(p.data || []); setCats(c.data || [])
  }
  useEffect(() => {
    charger()
    sb.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null))
    const { data } = sb.auth.onAuthStateChange((_, s) => setUser(s?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!user) { setProfil(null); setNotifs([]); setVue('boutique'); return }
    sb.from('profiles').select('*').eq('id', user.id).single().then(({ data }) => setProfil(data))
    sb.from('notifications').select('*').eq('destinataire_id', user.id).order('created_at', { ascending: false }).limit(30).then(({ data }) => setNotifs(data || []))
    const ch = sb.channel('n-' + user.id).on('postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications', filter: `destinataire_id=eq.${user.id}` },
      p => { setNotifs(x => [p.new, ...x]); toast('🔔 ' + p.new.message); charger() }).subscribe()
    return () => { sb.removeChannel(ch) }
  }, [user])

  const gere = ['admin', 'gestionnaire'].includes(profil?.role)
  const nonLues = notifs.filter(n => !n.lue).length
  const nb = Object.values(panier).reduce((a, b) => a + b, 0)
  const lignes = produits.filter(p => panier[p.id])
  const total = lignes.reduce((a, p) => a + p.prix * panier[p.id], 0)
  const liste = produits.filter(p => (!cat || p.categorie_id === cat) && p.titre.toLowerCase().includes(q.toLowerCase()))
  const ajout = p => panier[p.id] >= p.stock ? toast('Stock maximum atteint') : setPanier({ ...panier, [p.id]: (panier[p.id] || 0) + 1 })
  const retire = p => { const n = (panier[p.id] || 0) - 1; const c = { ...panier }; n > 0 ? c[p.id] = n : delete c[p.id]; setPanier(c) }

  const commander = async e => {
    e.preventDefault()
    if (!user) return setModal('auth')
    const f = new FormData(e.target)
    const { error } = await sb.rpc('passer_commande', {
      p_nom: f.get('nom'), p_tel: f.get('tel'), p_adresse: f.get('adr'),
      p_lignes: Object.entries(panier).map(([produit_id, quantite]) => ({ produit_id, quantite, texte: textes[produit_id] || null })) })
    if (error) return toast(error.message)
    setPanier({}); setTextes({}); setModal(''); toast('Commande envoyée ✅'); charger()
  }
  const toutLu = async () => {
    await sb.from('notifications').update({ lue: true }).eq('destinataire_id', user.id).eq('lue', false)
    setNotifs(notifs.map(n => ({ ...n, lue: true })))
  }
  const wa = `https://wa.me/${config.whatsapp}?text=${encodeURIComponent('Bonjour ' + config.nom + ', je voudrais commander : ' + lignes.map(p => panier[p.id] + ' x ' + p.titre).join(', ') + ' (total ' + fcfa(total) + ')')}`

  return (<>
    <header className="bar">
      <span className="logo">{config.nom}</span>
      {gere && <button className="btn o" onClick={() => setVue(vue === 'gestion' ? 'boutique' : 'gestion')}>{vue === 'gestion' ? 'Boutique' : 'Gestion'}</button>}
      {user && <button className="ic" aria-label="Alertes" onClick={() => setModal('notifs')}>🔔{nonLues > 0 && <b>{nonLues}</b>}</button>}
      <button className="ic" aria-label="Panier" onClick={() => setModal('panier')}>🛒{nb > 0 && <b>{nb}</b>}</button>
      {user ? <button className="btn o" onClick={() => sb.auth.signOut()}>Quitter</button> : <button className="btn" onClick={() => setModal('auth')}>Connexion</button>}
    </header>

    <div className="toasts"><AnimatePresence>{toasts.map(t => (
      <motion.div key={t.id} className="toast" initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ opacity: 0 }}>{t.t}</motion.div>))}</AnimatePresence></div>

    {vue === 'gestion' && gere ? <Gestion profil={profil} cats={cats} tick={notifs.length} toast={toast} rafraichir={charger} /> : (<>
      <motion.section className="hero" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="stamp">{config.nom}<br />{config.ville}</div>
        <h1>{config.slogan}</h1>
        <p>Cachets personnalisés sur commande.</p>
        <input className="search" placeholder="Rechercher un produit" value={q} onChange={e => setQ(e.target.value)} />
      </motion.section>
      <div className="chips">
        <button className={'chip' + (!cat ? ' on' : '')} onClick={() => setCat('')}>Tout</button>
        {cats.map(c => <button key={c.id} className={'chip' + (cat === c.id ? ' on' : '')} onClick={() => setCat(c.id)}>{c.nom}</button>)}
      </div>
      <div className="grid">
        {liste.length === 0 && <p className="box">Aucun produit pour le moment.</p>}
        {liste.map((p, i) => (
          <motion.div layout key={p.id} className="card" initial={{ opacity: 0, scale: .95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: Math.min(i, 8) * .04 }} whileHover={{ y: -4 }}>
            <div className="im" style={p.image_url ? { backgroundImage: `url(${p.image_url})` } : {}}>{!p.image_url && (p.personnalisable ? '🔏' : '✏️')}</div>
            <div className="in"><b>{p.titre}</b><span className="pr">{fcfa(p.prix)}</span>
              <span className="small">{p.stock > 0 ? `${p.stock} en stock` : 'Épuisé'}{p.personnalisable ? ' · texte au choix' : ''}</span>
              <button className="btn y" disabled={p.stock < 1} onClick={() => ajout(p)}>Ajouter au panier</button></div>
          </motion.div>))}
      </div>
      <footer className="foot small">{config.nom} · {config.ville} · <a href={`https://wa.me/${config.whatsapp}`}>WhatsApp</a></footer>
    </>)}

    <AnimatePresence>
      {modal === 'panier' && <Drawer key="p" close={() => setModal('')}>
        <h2>Mon panier</h2>
        {lignes.length === 0 && <p>Votre panier est vide. Ajoutez un produit pour commencer.</p>}
        <form onSubmit={commander} className="box">
          {lignes.map(p => <div key={p.id} className="box">
            <div className="row"><span>{p.titre}</span>
              <span className="row"><button type="button" className="ic" onClick={() => retire(p)}>−</button>{panier[p.id]}<button type="button" className="ic" onClick={() => ajout(p)}>+</button></span></div>
            {p.personnalisable && <input placeholder="Texte à mettre sur le cachet" value={textes[p.id] || ''} onChange={e => setTextes({ ...textes, [p.id]: e.target.value })} required />}
          </div>)}
          {lignes.length > 0 && <>
            <b>Total : {fcfa(total)}</b>
            <input name="nom" placeholder="Votre nom" defaultValue={profil?.nom || ''} required />
            <input name="tel" placeholder="Téléphone" defaultValue={profil?.telephone || ''} required />
            <input name="adr" placeholder="Adresse de livraison" required />
            <button className="btn y">{user ? 'Commander (paiement à la livraison)' : 'Se connecter pour commander'}</button>
            <a className="btn o" style={{ textAlign: 'center', textDecoration: 'none' }} href={wa} target="_blank" rel="noreferrer">Commander sur WhatsApp</a>
          </>}
        </form>
      </Drawer>}
      {modal === 'auth' && <Drawer key="a" close={() => setModal('')}><Auth toast={toast} done={() => setModal('')} /></Drawer>}
      {modal === 'notifs' && <Drawer key="n" close={() => setModal('')}>
        <div className="row"><h2>Alertes</h2><button className="btn o" onClick={toutLu}>Tout marquer lu</button></div>
        {notifs.length === 0 && <p>Aucune alerte pour le moment.</p>}
        {notifs.map(n => <div key={n.id} className={'box' + (n.lue ? '' : ' nl')}><span>{n.message}</span><span className="small">{new Date(n.created_at).toLocaleString('fr-FR')}</span></div>)}
      </Drawer>}
    </AnimatePresence>
  </>)
}
