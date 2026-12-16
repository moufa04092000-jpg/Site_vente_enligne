import { useEffect, useState } from 'react'
import { sb } from './supabase'
import { fcfa, Courbe, Photo, ReinitMotDePasse } from './ui.jsx'
import { THEMES } from './themes.js'

const STATUTS = ['en attente', 'confirmée', 'en livraison', 'livrée', 'annulée']
const ROLES = ['client', 'vendeur', 'gestionnaire', 'admin']
const VIDE = { titre: '', prix: '', stock: '', seuil_alerte: '5', image_url: '', categorie_id: '', personnalisable: false }

export default function Gestion({ ent, profil, cats, tick, toast, rafraichir, voirRecu }) {
  const eid = ent.id
  const patron = ['admin', 'superadmin'].includes(profil.role)
  const [onglet, setOnglet] = useState('tableau')
  const [cmds, setCmds] = useState([])
  const [prods, setProds] = useState([])
  const [users, setUsers] = useState([])
  const [vocaux, setVocaux] = useState([])
  const [urls, setUrls] = useState({})
  const [boutiques, setBoutiques] = useState([])
  const [pubs, setPubs] = useState([])
  const [rg, setRg] = useState({})
  const [bloques, setBloques] = useState([])
  const [bl, setBl] = useState({ tel: '', raison: '' })
  const [vue, setVue] = useState('cours')
  const [nc, setNc] = useState('')
  const [f, setF] = useState(VIDE)
  const [pf, setPf] = useState({ titre: '', texte: '', image_url: '', lien: '' })
  const [bf, setBf] = useState({ nom: '', adresse: '', telephone: '', latitude: '', longitude: '' })
  const [inv, setInv] = useState({ email: '', role: 'gestionnaire' })
  const load = async () => {
    const q = (t, sel = '*') => sb.from(t).select(sel).eq('entreprise_id', eid)
    const [c, p, mv, bq, pb, bk] = await Promise.all([
      q('commandes', '*, lignes_commande(*)').order('created_at', { ascending: false }),
      q('produits').order('titre'),
      q('messages_vocaux').order('created_at', { ascending: false }).limit(50),
      q('boutiques').order('created_at'),
      q('publicites').order('created_at', { ascending: false }),
      q('blocages').order('created_at', { ascending: false })])
    setCmds(c.data || []); setProds(p.data || []); setVocaux(mv.data || []); setBoutiques(bq.data || []); setPubs(pb.data || []); setBloques(bk.data || [])
    if ((mv.data || []).length) {
      const s = await sb.storage.from('vocaux').createSignedUrls(mv.data.map(m => m.audio_path), 3600)
      setUrls(Object.fromEntries((s.data || []).map(x => [x.path, x.signedUrl])))
    }
    if (patron) { const u = await sb.from('profiles').select('*').eq('entreprise_id', eid); setUsers(u.data || []) }
  }
  useEffect(() => { load() }, [tick, eid])
  const fini = (msg, error) => { if (error) return toast(error.message); if (msg) toast(msg); load(); rafraichir() }
  const maj = async (table, id, v) => { const { error } = await sb.from(table).update(v).eq('id', id); fini(null, error) }
  const ajouter = async e => {
    e.preventDefault()
    const { error } = await sb.from('produits').insert({ ...f, prix: +f.prix, stock: +f.stock, seuil_alerte: +f.seuil_alerte, categorie_id: f.categorie_id || null, entreprise_id: eid })
    if (!error) setF(VIDE)
    fini('Produit ajouté ✅', error)
  }
  const ajouterCat = async e => {
    e.preventDefault()
    const { error } = await sb.from('categories').insert({ nom: nc, entreprise_id: eid })
    if (!error) setNc('')
    fini('Type ajouté ✅', error)
  }
  const ajouterPub = async e => {
    e.preventDefault()
    const { error } = await sb.from('publicites').insert({ titre: pf.titre, texte: pf.texte, image_url: pf.image_url || null, lien: pf.lien || null, entreprise_id: eid })
    if (!error) setPf({ titre: '', texte: '', image_url: '', lien: '' })
    fini('Publicité publiée ✅', error)
  }
  const supprimer = async (table, id) => { const { error } = await sb.from(table).delete().eq('id', id); fini(null, error) }
  const supprimerVocal = async m => { await sb.storage.from('vocaux').remove([m.audio_path]); supprimer('messages_vocaux', m.id) }
  const position = () => {
    if (!navigator.geolocation) return toast('La localisation n’est pas disponible.')
    navigator.geolocation.getCurrentPosition(p => setBf(b => ({ ...b, latitude: String(p.coords.latitude), longitude: String(p.coords.longitude) })), () => toast('Autorisez la localisation.'), { enableHighAccuracy: true, timeout: 12000 })
  }
  const ajouterBoutique = async e => {
    e.preventDefault()
    const { error } = await sb.from('boutiques').insert({ nom: bf.nom, adresse: bf.adresse || null, telephone: bf.telephone || null, latitude: +bf.latitude, longitude: +bf.longitude, entreprise_id: eid })
    if (!error) setBf({ nom: '', adresse: '', telephone: '', latitude: '', longitude: '' })
    fini('Boutique ajoutée ✅', error)
  }
  const inviter = async e => {
    e.preventDefault()
    const { data, error } = await sb.rpc('affecter_utilisateur', { p_email: inv.email, p_entreprise: eid, p_role: inv.role })
    if (!error) setInv({ email: '', role: 'gestionnaire' })
    fini(error ? null : (data === 'invité' ? 'Invitation enregistrée : la personne doit créer son compte avec cet e-mail.' : 'Utilisateur affecté ✅'), error)
  }
  const sauverReglages = async e => {
    e.preventDefault()
    const v = { ...rg }
    if ('frais_livraison' in v) v.frais_livraison = +v.frais_livraison || 0
    const { error } = await sb.from('entreprises').update(v).eq('id', eid)
    if (!error) setRg({})
    fini('Réglages enregistrés ✅', error)
  }
  const fin = c => ['livrée', 'annulée'].includes(c.statut)
  const filtres = { cours: c => !fin(c) && !c.archive, terminees: c => fin(c) && !c.archive, archives: c => c.archive }
  const archiverFinies = async () => { const { error } = await sb.from('commandes').update({ archive: true }).eq('entreprise_id', eid).in('statut', ['livrée', 'annulée']).eq('archive', false); fini('Commandes terminées masquées ✅', error) }
  const viderArchives = async () => { if (!window.confirm('Supprimer définitivement toutes les archives ?')) return; const { error } = await sb.from('commandes').delete().eq('entreprise_id', eid).eq('archive', true); fini('Archives supprimées ✅', error) }
  const supprimerCommande = c => { if (!window.confirm(`Supprimer la commande n° ${c.numero} ?${fin(c) ? '' : ' Le stock sera remis.'}`)) return; supprimer('commandes', c.id) }
  const supprimerCat = c => { if (!window.confirm(`Supprimer le type « ${c.nom} » ? Les produits gardés restent sans type.`)) return; supprimer('categories', c.id) }
  const bloquer = async (tel, appareil, nom, raison) => {
    if (!window.confirm(`Bloquer ${nom || tel} ? Cette personne ne pourra plus commander ni envoyer de message vocal.`)) return
    const { error } = await sb.rpc('bloquer_contact', { p_entreprise: eid, p_tel: tel || '', p_appareil: appareil || '', p_nom: nom || '', p_raison: raison || '' })
    fini('Personne bloquée 🚫', error)
  }
  const bloquerNumero = async e => { e.preventDefault(); await bloquer(bl.tel, '', bl.tel, bl.raison || 'Bloqué par la boutique'); setBl({ tel: '', raison: '' }) }
  const valides = cmds.filter(c => c.statut !== 'annulée')
  const jours = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return d.toISOString().slice(0, 10) })
  const data = jours.map(j => ({ j: j.slice(5), v: valides.filter(c => c.created_at.slice(0, 10) === j).reduce((a, c) => a + c.total, 0) }))
  const bas = prods.filter(p => p.actif && p.stock <= p.seuil_alerte)
  const catNom = p => cats.find(c => c.id === p.categorie_id)?.nom || 'Sans type'
  const onglets = [['tableau', '📈 Tableau'], ['commandes', '🧾 Commandes'], ['produits', '📦 Stock'], ['pubs', '📢 Publicités'], ['vocaux', '🎙️ Vocaux'], ['boutiques', '📍 Points de vente'], ['bloques', '🚫 Bloqués'], ...(patron ? [['equipe', '👥 Équipe'], ['reglages', '⚙️ Réglages']] : [])]
  const champ = (k, l, type = 'text') => <label key={k} className="small">{l}<input type={type} value={rg[k] ?? ent[k] ?? ''} onChange={e => setRg({ ...rg, [k]: e.target.value })} /></label>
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
      {onglet === 'commandes' && (<>
        <div className="chips" style={{ padding: 0 }}>
          {[['cours', 'En cours'], ['terminees', 'Terminées'], ['archives', 'Archives']].map(([k, l]) => <button key={k} className={'chip' + (vue === k ? ' on' : '')} onClick={() => setVue(k)}>{l} ({cmds.filter(filtres[k]).length})</button>)}
        </div>
        {vue === 'terminees' && cmds.filter(filtres.terminees).length > 0 && <button className="btn o" onClick={archiverFinies}>🗄️ Masquer toutes les commandes terminées</button>}
        {vue === 'archives' && cmds.filter(filtres.archives).length > 0 && <button className="btn o" onClick={viderArchives}>🗑️ Supprimer toutes les archives</button>}
        {cmds.filter(filtres[vue]).length === 0 && <div className="box">Aucune commande ici.</div>}
        {cmds.filter(filtres[vue]).map(c => (
          <div className="box nl" key={c.id}>
            <div className="row"><b>n° {c.numero} · réf. {c.reference} · {c.nom_client}</b><span className="pr">{fcfa(c.total)}</span></div>
            <span className="small">{c.telephone} · {c.mode === 'retrait' ? 'Retrait en boutique' : c.mode === 'boutique' ? 'Vente en boutique' : c.adresse} · {c.paiement} · {new Date(c.created_at).toLocaleString('fr-FR')}</span>
            {c.lignes_commande.map(l => <span key={l.id}>{l.quantite} × {l.titre}{l.personnalisation ? ` — texte : « ${l.personnalisation} »` : ''}</span>)}
            <div className="row">
              <select value={c.statut} onChange={e => maj('commandes', c.id, { statut: e.target.value })}>{STATUTS.map(s => <option key={s}>{s}</option>)}</select>
              <button className="btn o sm" onClick={() => voirRecu(c)}>Reçu</button>
            </div>
            <div className="row">
              {fin(c) && <button className="btn o sm" onClick={() => maj('commandes', c.id, { archive: !c.archive })}>{c.archive ? 'Remettre dans la liste' : '🗄️ Masquer (archiver)'}</button>}
              <button className="btn o sm" onClick={() => supprimerCommande(c)}>🗑️ Supprimer</button>
              {c.mode !== 'boutique' && <button className="btn o sm" onClick={() => bloquer(c.telephone, c.appareil, c.nom_client, 'Bloqué depuis une commande')}>🚫 Bloquer</button>}
            </div>
          </div>))}
      </>)}
      {onglet === 'produits' && (<>
        <form className="box" onSubmit={ajouterCat}>
          <b>Types de produits</b>
          <div className="chips" style={{ padding: 0, flexWrap: 'wrap' }}>{cats.map(c => <button type="button" key={c.id} className="chip" onClick={() => supprimerCat(c)}>{c.nom} ✕</button>)}</div>
          <span className="small">Touchez un type pour le supprimer.</span>
          <div className="row"><input placeholder="Nouveau type" value={nc} onChange={e => setNc(e.target.value)} required /><button className="btn sm">Ajouter</button></div>
        </form>
        <form className="box" onSubmit={ajouter}>
          <b>Ajouter un produit</b>
          <input placeholder="Titre" value={f.titre} onChange={e => setF({ ...f, titre: e.target.value })} required />
          <input placeholder="Prix en FCFA" type="number" min="0" value={f.prix} onChange={e => setF({ ...f, prix: e.target.value })} required />
          <input placeholder="Stock" type="number" min="0" value={f.stock} onChange={e => setF({ ...f, stock: e.target.value })} required />
          <input placeholder="Stock minimal (alerte)" type="number" min="0" value={f.seuil_alerte} onChange={e => setF({ ...f, seuil_alerte: e.target.value })} required />
          <Photo dossier={eid} valeur={f.image_url} change={u => setF({ ...f, image_url: u })} toast={toast} />
          <select value={f.categorie_id} onChange={e => setF({ ...f, categorie_id: e.target.value })}><option value="">Type de produit</option>{cats.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
          <label className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" checked={f.personnalisable} onChange={e => setF({ ...f, personnalisable: e.target.checked })} />Le client choisit un texte (personnalisation)</label>
          <button className="btn y">Ajouter le produit</button>
        </form>
        {prods.map(p => (
          <div className="box" key={p.id}>
            <div className="row"><b>{p.titre}</b><span className="pr">{fcfa(p.prix)}</span></div>
            <span className="small">{catNom(p)} · {p.actif ? 'visible' : 'masqué'}</span>
            <Photo dossier={eid} valeur={p.image_url} change={u => maj('produits', p.id, { image_url: u })} toast={toast} label="Changer la photo" />
            <div className="row">
              <label className="small">Stock<input type="number" min="0" defaultValue={p.stock} style={p.stock <= p.seuil_alerte ? { borderColor: 'var(--o)' } : {}} onBlur={e => +e.target.value !== p.stock && maj('produits', p.id, { stock: +e.target.value })} /></label>
              <label className="small">Minimum<input type="number" min="0" defaultValue={p.seuil_alerte} onBlur={e => +e.target.value !== p.seuil_alerte && maj('produits', p.id, { seuil_alerte: +e.target.value })} /></label>
              <button className="btn o sm" onClick={() => maj('produits', p.id, { actif: !p.actif })}>{p.actif ? 'Masquer' : 'Afficher'}</button>
            </div>
          </div>))}
      </>)}
      {onglet === 'pubs' && (<>
        <form className="box" onSubmit={ajouterPub}>
          <b>Nouvelle publicité</b>
          <input placeholder="Titre" value={pf.titre} onChange={e => setPf({ ...pf, titre: e.target.value })} required />
          <input placeholder="Texte court" value={pf.texte} onChange={e => setPf({ ...pf, texte: e.target.value })} />
          <Photo dossier={eid} valeur={pf.image_url} change={u => setPf({ ...pf, image_url: u })} toast={toast} label="Photo de la publicité" />
          <input placeholder="Lien à ouvrir au toucher (facultatif)" value={pf.lien} onChange={e => setPf({ ...pf, lien: e.target.value })} />
          <button className="btn y">Publier</button>
        </form>
        {pubs.map(p => (
          <div className="box" key={p.id}><b>{p.titre}</b><span className="small">{p.texte} · {p.actif ? 'visible' : 'masquée'}</span>
            <div className="row"><button className="btn o sm" onClick={() => maj('publicites', p.id, { actif: !p.actif })}>{p.actif ? 'Masquer' : 'Afficher'}</button><button className="btn o sm" onClick={() => supprimer('publicites', p.id)}>Supprimer</button></div></div>))}
      </>)}
      {onglet === 'vocaux' && (vocaux.length === 0 ? <div className="box">Aucun message vocal pour le moment.</div> : vocaux.map(m => (
        <div className={'box' + (m.lu ? '' : ' nl')} key={m.id}>
          <div className="row"><b>{m.nom}</b><span className="small">{new Date(m.created_at).toLocaleString('fr-FR')} · {m.duree} s</span></div>
          {urls[m.audio_path] ? <audio controls src={urls[m.audio_path]} /> : <span className="small">Chargement de l’audio…</span>}
          <a className="btn o sm" href={`tel:${m.telephone}`}>📞 Rappeler {m.telephone}</a>
          <div className="row"><button className="btn o sm" onClick={() => maj('messages_vocaux', m.id, { lu: !m.lu })}>{m.lu ? 'Marquer non traité' : 'Marquer traité'}</button><button className="btn o sm" onClick={() => supprimerVocal(m)}>Supprimer</button><button className="btn o sm" onClick={() => bloquer(m.telephone, m.appareil, m.nom, 'Bloqué depuis un message vocal')}>🚫 Bloquer</button></div>
        </div>)))}
      {onglet === 'boutiques' && (<>
        <form className="box" onSubmit={ajouterBoutique}>
          <b>Ajouter un point de vente</b>
          <input placeholder="Nom" value={bf.nom} onChange={e => setBf({ ...bf, nom: e.target.value })} required />
          <input placeholder="Adresse (quartier, rue)" value={bf.adresse} onChange={e => setBf({ ...bf, adresse: e.target.value })} />
          <input placeholder="Téléphone" value={bf.telephone} onChange={e => setBf({ ...bf, telephone: e.target.value })} />
          <button type="button" className="btn o" onClick={position}>📍 Utiliser ma position actuelle</button>
          <div className="row"><input placeholder="Latitude" value={bf.latitude} onChange={e => setBf({ ...bf, latitude: e.target.value })} required /><input placeholder="Longitude" value={bf.longitude} onChange={e => setBf({ ...bf, longitude: e.target.value })} required /></div>
          <button className="btn y">Ajouter</button>
        </form>
        {boutiques.map(b => (
          <div className="box" key={b.id}><b>{b.nom}</b><span className="small">{b.adresse} · {b.telephone} · {b.actif ? 'visible' : 'masqué'}</span>
            <div className="row"><button className="btn o sm" onClick={() => maj('boutiques', b.id, { actif: !b.actif })}>{b.actif ? 'Masquer' : 'Afficher'}</button><button className="btn o sm" onClick={() => supprimer('boutiques', b.id)}>Supprimer</button></div></div>))}
      </>)}
      {onglet === 'bloques' && (<>
        <form className="box" onSubmit={bloquerNumero}>
          <b>Bloquer un numéro</b>
          <input type="tel" placeholder="Numéro de téléphone" value={bl.tel} onChange={e => setBl({ ...bl, tel: e.target.value })} required />
          <input placeholder="Raison (facultatif)" value={bl.raison} onChange={e => setBl({ ...bl, raison: e.target.value })} />
          <button className="btn y">🚫 Bloquer</button>
          <span className="small">Une personne bloquée ne peut plus commander ni envoyer de message vocal dans cette entreprise. Depuis une commande, le bouton Bloquer bloque aussi son téléphone.</span>
        </form>
        {bloques.length === 0 && <div className="box">Aucune personne bloquée.</div>}
        {bloques.map(b => (
          <div className="box row" key={b.id}><span>{b.nom || b.tel || 'Téléphone'} <span className="small">{b.tel ? '· numéro ' + b.tel : '· appareil'} {b.raison ? '· ' + b.raison : ''}</span></span>
            <button className="btn o sm" onClick={() => supprimer('blocages', b.id)}>Débloquer</button></div>))}
      </>)}
      {onglet === 'equipe' && (<>
        <form className="box" onSubmit={inviter}>
          <b>Ajouter un membre de l’équipe</b>
          <input type="email" placeholder="E-mail de la personne" value={inv.email} onChange={e => setInv({ ...inv, email: e.target.value })} required />
          <select value={inv.role} onChange={e => setInv({ ...inv, role: e.target.value })}><option value="vendeur">Vendeur (caisse)</option><option value="gestionnaire">Gestionnaire</option><option value="admin">Administrateur</option></select>
          <button className="btn y">Ajouter</button>
          <span className="small">Si la personne n’a pas encore de compte, elle devra créer le sien avec cet e-mail dans l’application de gestion.</span>
        </form>
        <ReinitMotDePasse toast={toast} />
        {users.map(u => (
          <div className="box row" key={u.id}><span>{u.nom || u.id.slice(0, 8)}</span>
            <select style={{ width: 'auto' }} value={u.role} onChange={e => maj('profiles', u.id, { role: e.target.value })}>{ROLES.map(r => <option key={r}>{r}</option>)}</select></div>))}
      </>)}
      {onglet === 'reglages' && (
        <form className="box" onSubmit={sauverReglages}>
          <b>Réglages de l’entreprise</b>
          {champ('nom', 'Nom de l’entreprise')}
          {champ('slogan', 'Slogan')}
          {champ('ville', 'Ville')}
          {champ('whatsapp', 'WhatsApp avec indicatif (ex. 22794567802)')}
          {champ('paiement_numero', 'Numéro de paiement mobile')}
          {champ('frais_livraison', 'Frais de livraison (FCFA)', 'number')}
          <label className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" checked={rg.app_separee ?? ent.app_separee ?? true} onChange={e => setRg({ ...rg, app_separee: e.target.checked })} />Installable comme application séparée (nom et logo de l’entreprise)</label>
          <label className="small">Thème (vu par les clients)<select value={rg.theme ?? ent.theme} onChange={e => setRg({ ...rg, theme: e.target.value })}>{THEMES.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}</select></label>
          <span className="small">Logo</span>
          <Photo dossier={eid} valeur={rg.logo ?? ent.logo} change={u => setRg({ ...rg, logo: u })} toast={toast} label="Choisir le logo" />
          <button className="btn">Enregistrer</button>
        </form>)}
    </div>
  )
}
