import { useEffect, useState } from 'react'
import { sb } from './supabase'

const compte = (rows, k) => Object.entries(rows.reduce((a, r) => { const v = r[k] || 'Inconnu'; a[v] = (a[v] || 0) + 1; return a }, {})).sort((a, b) => b[1] - a[1]).slice(0, 8)
const Barres = ({ titre, data }) => {
  const max = Math.max(1, ...data.map(d => d[1]))
  return <div className="box"><b>{titre}</b>{data.length === 0 && <span className="small">Aucune donnée.</span>}{data.map(([k, n]) => <div className="barre" key={k}><span>{k}</span><i style={{ width: Math.max(4, n / max * 100) + '%' }} /><b>{n}</b></div>)}</div>
}

export default function Visiteurs({ toast, entreprises }) {
  const [rows, setRows] = useState([])
  const [ent, setEnt] = useState('')
  const charge = async () => {
    let q = sb.from('visites').select('*').order('derniere_visite', { ascending: false }).limit(500)
    if (ent) q = q.eq('entreprise_id', ent)
    const { data, error } = await q
    if (error) return toast('Lancez d’abord sql_13_visites.sql dans Supabase. (' + error.message + ')')
    setRows(data || [])
  }
  useEffect(() => { charge() }, [ent])
  const uniques = new Set(rows.map(r => r.appareil_id)).size
  const somme = k => rows.reduce((a, r) => a + (r.actions?.[k] || 0), 0)
  const moy = k => { const v = rows.map(r => r[k]).filter(x => x != null); return v.length ? (v.reduce((a, b) => a + Number(b), 0) / v.length).toFixed(1) : '—' }
  const nomEnt = id => entreprises.find(e => e.id === id)?.nom || '—'
  const purger = async () => {
    if (!window.confirm('Supprimer les visites de plus de 90 jours ?')) return
    const d = new Date(Date.now() - 90 * 864e5).toISOString()
    const { error } = await sb.from('visites').delete().lt('derniere_visite', d)
    toast(error ? error.message : 'Anciennes visites supprimées ✅'); charge()
  }
  return (
    <div className="pan"><h2>Visiteurs</h2>
      <select value={ent} onChange={e => setEnt(e.target.value)}><option value="">Toutes les entreprises</option>{entreprises.map(e => <option key={e.id} value={e.id}>{e.nom}</option>)}</select>
      <div className="kpi">
        <div className="box"><span className="small">Appareils différents</span><b>{uniques}</b></div>
        <div className="box"><span className="small">Visites (500 dernières)</span><b>{rows.length}</b></div>
        <div className="box"><span className="small">Ajouts au panier</span><b>{somme('ajouts')}</b></div>
        <div className="box"><span className="small">Commandes</span><b>{somme('commandes')}</b></div>
      </div>
      <div className="kpi">
        <div className="box"><span className="small">Mémoire moyenne (Go)</span><b>{moy('memoire_go')}</b></div>
        <div className="box"><span className="small">Application installée</span><b>{rows.length ? Math.round(rows.filter(r => r.installe).length / rows.length * 100) : 0} %</b></div>
      </div>
      <Barres titre="Marques de téléphone" data={compte(rows, 'marque')} />
      <Barres titre="Systèmes" data={compte(rows, 'os')} />
      <Barres titre="Navigateurs" data={compte(rows, 'navigateur')} />
      <Barres titre="Qualité du réseau" data={compte(rows, 'reseau')} />
      <h2>Dernières visites</h2>
      {rows.slice(0, 40).map(r => (
        <div className="box" key={r.id}>
          <div className="row"><b>{r.marque} {r.modele}</b><span className="small">{new Date(r.derniere_visite).toLocaleString('fr-FR')}</span></div>
          <span className="small">{nomEnt(r.entreprise_id)} · {r.os} · {r.navigateur} · écran {r.ecran} · réseau {r.reseau || '—'}</span>
          <span className="small">Mémoire : {r.memoire_go ?? '—'} Go · App : {r.tas_js ?? '—'} Mo · Stockage : {r.stockage_utilise ?? '—'} Mo utilisés sur {r.stockage_quota ?? '—'} Mo disponibles</span>
          <span className="small">Actions : {Object.entries(r.actions || {}).map(([k, v]) => k + ' ' + v).join(' · ') || '—'}</span>
        </div>))}
      <button className="btn o" onClick={purger}>🗑️ Supprimer les visites de plus de 90 jours</button>
    </div>
  )
}
