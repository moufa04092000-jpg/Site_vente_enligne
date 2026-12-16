import { useEffect, useState } from 'react'
import { sb } from './supabase'
import { fcfa } from './ui.jsx'
import { lire, ecrire, nouveauId, refLocale, synchroniserFile, FILE } from './hors-ligne.js'

export default function Caisse({ ent, cats, toast, enLigne, voirRecu }) {
  const eid = ent.id
  const [produits, setProduits] = useState([])
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [panier, setPanier] = useState({})
  const [textes, setTextes] = useState({})
  const [nom, setNom] = useState('')
  const [tel, setTel] = useState('')
  const [pay, setPay] = useState('Espèces')
  const [paiements, setPaiements] = useState(['Espèces', 'Airtel Money', 'Moov Money', 'Mynita', 'Orange Money'])
  const [file, setFile] = useState([])
  const [jour, setJour] = useState([])

  const chargerProduits = async () => {
    if (navigator.onLine) {
      const { data, error } = await sb.from('produits').select('*').eq('entreprise_id', eid).eq('actif', true).order('titre')
      if (!error && data) { setProduits(data); ecrire('produits_' + eid, data) }
      const r = await sb.from('parametres').select('valeur').eq('cle', 'paiements').maybeSingle()
      if (r.data?.valeur) { const l = ['Espèces', ...r.data.valeur.split('|').map(x => x.trim()).filter(Boolean).slice(1)]; setPaiements(l); ecrire('paiements', l) }
      if (!error && data) return
    }
    setProduits((await lire('produits_' + eid)) || [])
    const l = await lire('paiements'); if (l) setPaiements(l)
  }
  const chargerJour = async () => {
    if (!navigator.onLine) return
    const d = new Date(); d.setHours(0, 0, 0, 0)
    const { data } = await sb.from('commandes').select('*, lignes_commande(*)').eq('entreprise_id', eid).eq('mode', 'boutique').gte('created_at', d.toISOString()).order('created_at', { ascending: false })
    setJour(data || [])
  }
  const chargerFile = async () => setFile((await lire(FILE)) || [])
  const sync = async () => {
    const r = await synchroniserFile(sb)
    await chargerFile()
    if (r.envoyees) { toast(`${r.envoyees} vente(s) envoyée(s) ✅`); chargerJour(); chargerProduits() }
  }
  useEffect(() => { chargerProduits(); chargerFile(); chargerJour() }, [eid])
  useEffect(() => { if (enLigne) sync() }, [enLigne])

  const lignes = produits.filter(p => panier[p.id])
  const total = lignes.reduce((a, p) => a + p.prix * panier[p.id], 0)
  const ajout = p => { const n = (panier[p.id] || 0) + 1; if (n > p.stock) return toast('Stock insuffisant'); setPanier({ ...panier, [p.id]: n }) }
  const retire = p => { const n = (panier[p.id] || 0) - 1; const c = { ...panier }; n > 0 ? c[p.id] = n : delete c[p.id]; setPanier(c) }
  const liste = produits.filter(p => (!cat || p.categorie_id === cat) && p.titre.toLowerCase().includes(q.toLowerCase()))

  const encaisser = async () => {
    if (!lignes.length) return
    const synchro = nouveauId(), reference = refLocale(), date = new Date().toISOString()
    const vente = { synchro, entreprise_id: eid, reference, nom: nom.trim(), tel: tel.trim(), paiement: pay, date, lignes: lignes.map(p => ({ produit_id: p.id, quantite: panier[p.id], titre: p.titre, prix: p.prix, texte: textes[p.id] || null })) }
    const f = [...((await lire(FILE)) || []), vente]
    await ecrire(FILE, f); setFile(f)
    const maj = produits.map(p => panier[p.id] ? { ...p, stock: Math.max(0, p.stock - panier[p.id]) } : p)
    setProduits(maj); ecrire('produits_' + eid, maj)
    const c = { id: synchro, numero: null, reference, nom_client: nom.trim() || 'Client comptoir', telephone: tel.trim(), adresse: '', total, frais: 0, paiement: pay, mode: 'boutique', statut: 'livrée', created_at: date, lignes_commande: vente.lignes.map((l, i) => ({ id: i, titre: l.titre, prix: l.prix, quantite: l.quantite, personnalisation: l.texte })) }
    setPanier({}); setTextes({}); setNom(''); setTel('')
    voirRecu(c)
    if (navigator.onLine) sync()
  }
  const retirerRefusee = async v => { const f = file.filter(x => x.synchro !== v.synchro); await ecrire(FILE, f); setFile(f) }
  const exporter = () => {
    const rows = [['date', 'référence', 'client', 'paiement', 'total', 'articles'],
      ...file.map(v => [v.date, v.reference, v.nom || 'Client comptoir', v.paiement, v.lignes.reduce((a, l) => a + l.prix * l.quantite, 0), v.lignes.map(l => l.quantite + 'x ' + l.titre).join(' | ')]),
      ...jour.map(c => [c.created_at, c.reference, c.nom_client, c.paiement, c.total, c.lignes_commande.map(l => l.quantite + 'x ' + l.titre).join(' | ')])]
    const csv = rows.map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(';')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }))
    a.download = 'ventes-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click()
  }
  const totalJour = jour.reduce((a, c) => a + (c.statut === 'annulée' ? 0 : c.total), 0) + file.reduce((a, v) => a + v.lignes.reduce((b, l) => b + l.prix * l.quantite, 0), 0)

  return (
    <div className="pan">
      <div className="kpi">
        <div className="box"><span className="small">Ventes du jour</span><b>{fcfa(totalJour)}</b></div>
        <div className="box"><span className="small">{enLigne ? 'À envoyer' : 'Gardées sur ce téléphone'}</span><b>{file.length}</b></div>
      </div>
      {file.length > 0 && enLigne && <button className="btn y" onClick={sync}>🔄 Envoyer les ventes ({file.length})</button>}
      {file.filter(v => v.etat === 'refusee').map(v => <div className="box nl" key={v.synchro}><b>Vente refusée : {v.reference}</b><span className="small">{v.message}</span><button className="btn o sm" onClick={() => retirerRefusee(v)}>Retirer de la liste</button></div>)}
      <input placeholder="🔍 Chercher un produit" value={q} onChange={e => setQ(e.target.value)} />
      <div className="chips" style={{ padding: 0 }}>
        <button className={'chip' + (!cat ? ' on' : '')} onClick={() => setCat('')}>Tout</button>
        {cats.map(c => <button key={c.id} className={'chip' + (cat === c.id ? ' on' : '')} onClick={() => setCat(c.id)}>{c.nom}</button>)}
      </div>
      {produits.length === 0 && <div className="box">Aucun produit en mémoire. Ouvrez la Caisse une fois avec Internet pour charger les produits.</div>}
      <div className="grid" style={{ padding: 0 }}>
        {liste.map(p => (
          <button key={p.id} className="card" style={{ textAlign: 'left', cursor: 'pointer', opacity: p.stock < 1 ? .45 : 1 }} disabled={p.stock < 1} onClick={() => ajout(p)}>
            <div className="im" style={p.image_url ? { backgroundImage: `url(${p.image_url})` } : {}}>{!p.image_url && '🛍️'}</div>
            <div className="in"><b>{p.titre}</b><span className="pr">{fcfa(p.prix)}</span><span className="small">{p.stock > 0 ? `${p.stock} en stock` : 'Épuisé'}</span></div>
          </button>))}
      </div>
      {lignes.length > 0 && (
        <div className="box" style={{ position: 'sticky', bottom: 78, zIndex: 5, boxShadow: '0 -8px 24px #0003' }}>
          <b>Vente en cours</b>
          {lignes.map(p => (
            <div key={p.id} className="box">
              <div className="row"><span>{p.titre}</span><span className="row"><button className="ic" onClick={() => retire(p)}>−</button>{panier[p.id]}<button className="ic" onClick={() => ajout(p)}>+</button></span></div>
              {p.personnalisable && <input placeholder="Texte à écrire (facultatif)" value={textes[p.id] || ''} onChange={e => setTextes({ ...textes, [p.id]: e.target.value })} />}
            </div>))}
          <div className="row"><input placeholder="Nom du client (facultatif)" value={nom} onChange={e => setNom(e.target.value)} /><input placeholder="Téléphone (facultatif)" type="tel" value={tel} onChange={e => setTel(e.target.value)} /></div>
          <div className="chips" style={{ padding: 0, flexWrap: 'wrap' }}>{paiements.map(x => <button key={x} className={'chip' + (pay === x ? ' on' : '')} onClick={() => setPay(x)}>{x}</button>)}</div>
          <div className="row"><b>Total</b><b className="pr">{fcfa(total)}</b></div>
          <button className="btn y" onClick={encaisser}>✅ Encaisser et créer le reçu</button>
        </div>)}
      <h2>Ventes d’aujourd’hui</h2>
      {file.map(v => <div className="box" key={v.synchro}><div className="row"><b>{v.reference}</b><span className="pr">{fcfa(v.lignes.reduce((a, l) => a + l.prix * l.quantite, 0))}</span></div><span className="small">{v.paiement} · à envoyer · {v.lignes.map(l => l.quantite + '× ' + l.titre).join(', ')}</span></div>)}
      {jour.map(c => <div className="box" key={c.id}><div className="row"><b>n° {c.numero} · {c.reference}</b><span className="pr">{fcfa(c.total)}</span></div><span className="small">{c.paiement} · {c.nom_client} · {new Date(c.created_at).toLocaleTimeString('fr-FR')}</span><button className="btn o sm" onClick={() => voirRecu(c)}>Voir le reçu</button></div>)}
      {file.length + jour.length === 0 && <div className="box">Aucune vente aujourd’hui.</div>}
      <button className="btn o" onClick={exporter}>📥 Exporter les ventes (CSV)</button>
    </div>
  )
}
