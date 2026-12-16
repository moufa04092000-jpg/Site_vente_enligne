import { useEffect, useState } from 'react'
import { sb } from './supabase'
import { Photo } from './ui.jsx'
import { THEMES } from './themes.js'
import { chargerModeles } from './modeles.js'

const CLES = ['plateforme_nom', 'plateforme_slogan', 'plateforme_logo', 'defaut_theme', 'defaut_frais', 'statistiques_visiteurs']
const PAI = 'À la livraison\nAirtel Money\nMoov Money\nMynita\nOrange Money'
const lignes = v => (v || '').split('|').join('\n')
const versBarres = t => (t || '').split('\n').map(x => x.trim()).filter(Boolean).join('|')

export default function Plateforme({ toast, entreprises }) {
  const [m, setM] = useState({})
  const [pai, setPai] = useState(PAI)
  const [mods, setMods] = useState([])
  const [nv, setNv] = useState({ type: '', nom: '' })
  const charge = async () => {
    const [p, r] = await Promise.all([sb.from('parametres').select('*'), sb.from('modeles').select('*').order('nom')])
    const g = Object.fromEntries((p.data || []).map(x => [x.cle, x.valeur]))
    setM(g); setPai(g.paiements ? lignes(g.paiements) : PAI)
    setMods((r.data || []).map(x => ({ ...x, cat: lignes(x.categories) })))
  }
  useEffect(() => { charge() }, [])
  const sauver = async e => {
    e.preventDefault()
    const rows = [...CLES.filter(k => m[k] !== undefined && m[k] !== null).map(cle => ({ cle, valeur: String(m[cle]) })), { cle: 'paiements', valeur: versBarres(pai) }]
    const { error } = await sb.from('parametres').upsert(rows, { onConflict: 'cle' })
    toast(error ? error.message : 'Paramètres de la plateforme enregistrés ✅')
  }
  const champ = (k, l, type = 'text') => <label key={k} className="small">{l}<input type={type} value={m[k] ?? ''} onChange={e => setM({ ...m, [k]: e.target.value })} /></label>
  const majMod = (type, v) => setMods(mods.map(x => x.type === type ? { ...x, ...v } : x))
  const cm = (x, k, l) => <label className="small">{l}<input value={x[k] || ''} onChange={e => majMod(x.type, { [k]: e.target.value })} /></label>
  const sauverMod = async x => {
    const { error } = await sb.from('modeles').upsert({ type: x.type, nom: x.nom, icone: x.icone, perso: x.perso, exemple: x.exemple, placeholder_perso: x.placeholder_perso, slogan: x.slogan, categories: versBarres(x.cat) || 'Produits' }, { onConflict: 'type' })
    if (error) return toast(error.message)
    await chargerModeles(sb); toast('Type « ' + x.nom + ' » enregistré ✅')
  }
  const supprimerMod = async x => {
    if (entreprises.some(e => e.type === x.type)) return toast('Ce type est utilisé par une entreprise.')
    if (!window.confirm('Supprimer le type « ' + x.nom + ' » ?')) return
    const { error } = await sb.from('modeles').delete().eq('type', x.type)
    if (error) return toast(error.message)
    await chargerModeles(sb); charge()
  }
  const creerMod = async e => {
    e.preventDefault()
    const type = (nv.type || nv.nom).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    if (!type) return toast('Identifiant requis')
    const { error } = await sb.from('modeles').insert({ type, nom: nv.nom })
    if (error) return toast(error.message)
    setNv({ type: '', nom: '' }); await chargerModeles(sb); charge(); toast('Type créé ✅ Complétez ses textes ci-dessous.')
  }
  return (
    <div className="pan"><h2>Paramètres de la plateforme</h2>
      <form className="box" onSubmit={sauver}>
        <b>Identité de la plateforme</b>
        {champ('plateforme_nom', 'Nom de la plateforme')}
        {champ('plateforme_slogan', 'Message d’accueil (page de choix des boutiques)')}
        <span className="small">Logo de la plateforme</span>
        <Photo dossier="plateforme" valeur={m.plateforme_logo} change={u => setM({ ...m, plateforme_logo: u })} toast={toast} label="Choisir le logo" />
        <b>Moyens de paiement proposés aux clients</b>
        <span className="small">Un par ligne. La première ligne est le paiement à la livraison (sans transfert).</span>
        <textarea value={pai} onChange={e => setPai(e.target.value)} />
        <b>Statistiques des visiteurs</b>
        <label className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" checked={(m.statistiques_visiteurs ?? '1') === '1'} onChange={e => setM({ ...m, statistiques_visiteurs: e.target.checked ? '1' : '0' })} />Compter les visites de façon anonyme (téléphone, pages vues)</label>
        <b>Valeurs de départ des nouvelles entreprises</b>
        <label className="small">Thème de départ<select value={m.defaut_theme ?? 'pharma'} onChange={e => setM({ ...m, defaut_theme: e.target.value })}>{THEMES.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}</select></label>
        {champ('defaut_frais', 'Frais de livraison de départ (FCFA)', 'number')}
        <button className="btn">Enregistrer</button>
      </form>
      <h2>Types d’entreprise</h2>
      <span className="small">Chaque type a ses icônes, ses textes et ses types de produits de départ. Créez-en autant que vous voulez.</span>
      {mods.map(x => (
        <div className="box" key={x.type}>
          <b>{x.icone} {x.nom} <span className="small">({x.type})</span></b>
          {cm(x, 'nom', 'Nom affiché')}
          <div className="row">{cm(x, 'icone', 'Icône produit')}{cm(x, 'perso', 'Icône sur mesure')}</div>
          {cm(x, 'exemple', 'Exemple de commande vocale')}
          {cm(x, 'placeholder_perso', 'Aide pour le texte à personnaliser')}
          {cm(x, 'slogan', 'Slogan de départ')}
          <label className="small">Types de produits de départ (un par ligne)<textarea value={x.cat ?? ''} onChange={e => majMod(x.type, { cat: e.target.value })} /></label>
          <div className="row"><button className="btn sm" onClick={() => sauverMod(x)}>Enregistrer</button><button className="btn o sm" onClick={() => supprimerMod(x)}>Supprimer</button></div>
        </div>))}
      <form className="box" onSubmit={creerMod}>
        <b>Nouveau type d’entreprise</b>
        <input placeholder="Nom (ex. Boulangerie)" value={nv.nom} onChange={e => setNv({ ...nv, nom: e.target.value })} required />
        <input placeholder="Identifiant, sans accent (facultatif)" value={nv.type} onChange={e => setNv({ ...nv, type: e.target.value })} />
        <button className="btn y">Créer le type</button>
      </form>
    </div>
  )
}
