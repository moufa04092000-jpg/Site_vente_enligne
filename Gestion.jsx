import { useEffect, useState } from 'react'
import { sb } from './supabase'
import { fcfa, Courbe } from './ui.jsx'

const STATUTS = ['en attente', 'confirmée', 'en livraison', 'livrée', 'annulée']
const ROLES = ['client', 'gestionnaire', 'admin']
const VIDE = { titre: '', prix: '', stock: '', seuil_alerte: '5', image_url: '', categorie_id: '', personnalisable: false }

export default function Gestion({ profil, cats, tick, toast, rafraichir, voirRecu }) {
  const [onglet, setOnglet] = useState('tableau')
  const [cmds, setCmds] = useState([])
  const [prods, setProds] = useState([])
  const [users, setUsers] = useState([])
  const [frais, setFrais] = useState('')
  const [nc, setNc] = useState('')
  const [pubs, setPubs] = useState([])
  const [pf, setPf] = useState({ titre: '', texte: '', image_url: '', lien: '' })
  const [f, setF] = useState(VIDE)
  const load = async () => {
    const c = await sb.from('commandes').select('*, lignes_commande(*)').order('created_at', { ascending: false })
    setCmds(c.data || [])
    const p = await sb.from('produits').select('*').order('titre')
    setProds(p.data || [])
    const r = await sb.from('parametres').select('*').eq('cle', 'frais_livraison').maybeSingle()
    setFrais(r.data?.valeur ?? '0')
    const pb = await sb.from('publicites').select('*').order('created_at', { ascending: false })
    setPubs(pb.data || [])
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
  const ajouterCat = async e => {
    e.preventDefault()
    const { error } = await sb.from('categories').insert({ nom: nc })
    if (error) return toast(error.message)
    setNc(''); toast('Type de fourniture ajouté ✅'); rafraichir()
  }
  const sauverFrais = async e => {
    e.preventDefault()
    const { error } = await sb.from('parametres').update({ valeur: String(+frais) }).eq('cle', 'frais_livraison')
    toast(error ? error.message : 'Frais de livraison enregistrés ✅')
  }
  const ajouterPub = async e => {
    e.preventDefault()
    const { error } = await sb.from('publicites').insert({ titre: pf.titre, texte: pf.texte, image_url: pf.image_url || null, lien: pf.lien || null })
    if (error) return toast(error.message)
    setPf({ titre: '', texte: '', image_url: '', lien: '' }); toast('Publicité publiée ✅'); load(); rafraichir()
  }
  const supprimerPub = async id => { const { error } = await sb.from('publicites').delete().eq('id', id); error ? toast(error.message) : (load(), rafraichir()) }
  const valides = cmds.filter(c => c.statut !== 'annulée')
  const jours = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return d.toISOString().slice(0, 10) })
  const data = jours.map(j => ({ j: j.slice(5), v: valides.filter(c => c.created_at.slice(0, 10) === j).reduce((a, c) => a + c.total, 0) }))
  const bas = prods.filter(p => p.actif && p.stock <= p.seuil_alerte)
  const catNom = p => cats.find(c => c.id === p.categorie_id)?.nom || 'Sans type'
  const onglets = [['tableau', '📈 Tableau'], ['commandes', '🧾 Commandes'], ['produits', '📦 Stock'], ['pubs', '📢 Publicités'], ...(profil.role === 'admin' ? [['equipe', '👥 Équipe'], ['reglages', '⚙️ Réglages']] : [])]
  return (
    <div className="pan">
      <div className="chips" style={{ padding: 0 }}>
        {onglets.map(([k, l]) => <button key={k} className={'chip' + (onglet === k ? ' on' : '')} onClick={() => setOnglet(k)}>{l}</button>)}
      </div>
      {onglet === 'tableau' && (<>
        <div className="kpi">
          <div className="box"><span className="small">Ventes (14 jours)</span><b>{fcfa(data.reduce((a, d) => a + d.v, 0))}</b></div>
          <div className="box"><span className="small">À traiter</span><b>{cmds.filter(c => c.statut === 'en attente').length}</b></div>
          <div className="box"><span className="small">En livraison</span><b>{cmds.filter(c => c.statut === 'en livraison').length}</b></div>
          <div className="box"><span className="small">Stock bas</span><b>{bas.length}</b></div>
        </div>
        <div className="box"><b>Courbe des ventes</b><Courbe data={data} /></div>
        <div className="box"><b>Stock minimal atteint</b>{bas.length === 0 && <span className="small">Tout va bien.</span>}{bas.map(p => <span key={p.id}>{p.titre} ({catNom(p)}) : {p.stock} restant, minimum {p.seuil_alerte}</span>)}</div>
      </>)}
      {onglet === 'commandes' && cmds.map(c => (
        <div className="box nl" key={c.id}>
          <div className="row"><b>n° {c.numero} · {c.nom_client}</b><span className="pr">{fcfa(c.total)}</span></div>
          <span className="small">{c.telephone} · {c.mode === 'retrait' ? 'Retrait en boutique' : c.adresse} · {c.paiement} · {new Date(c.created_at).toLocaleString('fr-FR')}</span>
          {c.lignes_commande.map(l => <span key={l.id}>{l.quantite} × {l.titre}{l.personnalisation ? ` — texte du cachet : « ${l.personnalisation} »` : ''}</span>)}
          <div className="row">
            <select value={c.statut} onChange={e => maj('commandes', c.id, { statut: e.target.value })}>{STATUTS.map(s => <option key={s}>{s}</option>)}</select>
            <button className="btn o sm" onClick={() => voirRecu(c)}>Reçu</button>
          </div>
        </div>))}
      {onglet === 'produits' && (<>
        <form className="box" onSubmit={ajouterCat}>
          <b>Types de fourniture</b>
          <span className="small">{cats.map(c => c.nom).join(' · ')}</span>
          <div className="row"><input placeholder="Nouveau type (ex. Livres)" value={nc} onChange={e => setNc(e.target.value)} required /><button className="btn sm">Ajouter</button></div>
        </form>
        <form className="box" onSubmit={ajouter}>
          <b>Ajouter un produit</b>
          <input placeholder="Titre" value={f.titre} onChange={e => setF({ ...f, titre: e.target.value })} required />
          <input placeholder="Prix en FCFA" type="number" min="0" value={f.prix} onChange={e => setF({ ...f, prix: e.target.value })} required />
          <input placeholder="Stock" type="number" min="0" value={f.stock} onChange={e => setF({ ...f, stock: e.target.value })} required />
          <input placeholder="Stock minimal (alerte)" type="number" min="0" value={f.seuil_alerte} onChange={e => setF({ ...f, seuil_alerte: e.target.value })} required />
          <input placeholder="Lien de la photo (facultatif)" value={f.image_url} onChange={e => setF({ ...f, image_url: e.target.value })} />
          <select value={f.categorie_id} onChange={e => setF({ ...f, categorie_id: e.target.value })}><option value="">Type de fourniture</option>{cats.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
          <label className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" checked={f.personnalisable} onChange={e => setF({ ...f, personnalisable: e.target.checked })} />Le client choisit le texte (cachet)</label>
          <button className="btn y">Ajouter le produit</button>
        </form>
        {prods.map(p => (
          <div className="box" key={p.id}>
            <div className="row"><b>{p.titre}</b><span className="pr">{fcfa(p.prix)}</span></div>
            <span className="small">{catNom(p)} · {p.actif ? 'visible' : 'masqué'}</span>
            <div className="row">
              <label className="small">Stock<input type="number" min="0" defaultValue={p.stock} style={p.stock <= p.seuil_alerte ? { borderColor: 'var(--o)' } : {}} onBlur={e => +e.target.value !== p.stock && maj('produits', p.id, { stock: +e.target.value })} /></label>
              <label className="small">Minimum<input type="number" min="0" defaultValue={p.seuil_alerte} onBlur={e => +e.target.value !== p.seuil_alerte && maj('produits', p.id, { seuil_alerte: +e.target.value })} /></label>
              <button className="btn o sm" onClick={() => maj('produits', p.id, { actif: !p.actif })}>{p.actif ? 'Masquer' : 'Afficher'}</button>
            </div>
          </div>))}
      </>)}
      {onglet === 'equipe' && users.map(u => (
        <div className="box row" key={u.id}><span>{u.nom || u.id.slice(0, 8)}</span>
          <select style={{ width: 'auto' }} value={u.role} onChange={e => maj('profiles', u.id, { role: e.target.value })}>{ROLES.map(r => <option key={r}>{r}</option>)}</select></div>))}
      {onglet === 'pubs' && (<>
        <form className="box" onSubmit={ajouterPub}>
          <b>Nouvelle publicité</b>
          <input placeholder="Titre" value={pf.titre} onChange={e => setPf({ ...pf, titre: e.target.value })} required />
          <input placeholder="Texte court" value={pf.texte} onChange={e => setPf({ ...pf, texte: e.target.value })} />
          <input placeholder="Lien de l'image (facultatif)" value={pf.image_url} onChange={e => setPf({ ...pf, image_url: e.target.value })} />
          <input placeholder="Lien à ouvrir au toucher (facultatif)" value={pf.lien} onChange={e => setPf({ ...pf, lien: e.target.value })} />
          <button className="btn y">Publier</button>
        </form>
        {pubs.map(p => (
          <div className="box" key={p.id}><b>{p.titre}</b><span className="small">{p.texte} · {p.actif ? 'visible' : 'masquée'}</span>
            <div className="row"><button className="btn o sm" onClick={() => maj('publicites', p.id, { actif: !p.actif })}>{p.actif ? 'Masquer' : 'Afficher'}</button><button className="btn o sm" onClick={() => supprimerPub(p.id)}>Supprimer</button></div></div>))}
      </>)}
      {onglet === 'reglages' && (
        <form className="box" onSubmit={sauverFrais}>
          <b>Frais de livraison (FCFA)</b>
          <input type="number" min="0" value={frais} onChange={e => setFrais(e.target.value)} required />
          <button className="btn">Enregistrer</button>
        </form>)}
    </div>
  )
}
