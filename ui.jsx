import { useState } from 'react'
import { motion } from 'framer-motion'
import { sb } from './supabase'

export const fcfa = n => new Intl.NumberFormat('fr-FR').format(n || 0) + ' FCFA'

export function Sheet({ close, children }) {
  return (<>
    <motion.div className="veil" onClick={close} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
    <motion.section className="sheet" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 30, stiffness: 300 }}>
      <div className="grab" />
      <button className="btn o sm" style={{ alignSelf: 'flex-end' }} onClick={close}>Fermer</button>
      {children}
    </motion.section>
  </>)
}

export function Auth({ toast, done }) {
  const [inscr, setInscr] = useState(false)
  const submit = async e => {
    e.preventDefault()
    const f = new FormData(e.target)
    const email = f.get('email'), password = f.get('pw')
    const r = inscr
      ? await sb.auth.signUp({ email, password, options: { data: { nom: f.get('nom') } } })
      : await sb.auth.signInWithPassword({ email, password })
    if (r.error) {
      const m = r.error.message
      return toast(m === 'Invalid login credentials' ? 'Mot de passe incorrect, ou compte pas encore créé. Touchez « Pas encore de compte ? » pour le créer.' : m === 'Email not confirmed' ? 'Confirmez d’abord votre e-mail (lien reçu dans votre boîte).' : m)
    }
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

export function Courbe({ data }) {
  const W = 320, H = 120, max = Math.max(1, ...data.map(d => d.v))
  const pts = data.map((d, i) => [i * (W / (data.length - 1)), H - 8 - (d.v / max) * (H - 24)])
  const ligne = pts.map(p => p.join(',')).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Courbe des ventes sur 14 jours">
      <polygon points={`0,${H} ${ligne} ${W},${H}`} fill="var(--i)" opacity=".12" />
      <motion.polyline points={ligne} fill="none" stroke="var(--i)" strokeWidth="3" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2 }} />
      {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill="var(--o)"><title>{data[i].j} : {fcfa(data[i].v)}</title></circle>)}
    </svg>
  )
}

export async function televerser(fichier, dossier = 'public') {
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(fichier) })
  const k = Math.min(1, 900 / Math.max(img.width, img.height))
  const cv = document.createElement('canvas')
  cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k)
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height)
  const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .82))
  const nom = `${dossier}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
  const { error } = await sb.storage.from('boutique').upload(nom, blob, { contentType: 'image/jpeg' })
  if (error) throw error
  return sb.storage.from('boutique').getPublicUrl(nom).data.publicUrl
}

export function Photo({ valeur, change, toast, dossier, label = 'Choisir une photo' }) {
  const [charge, setCharge] = useState(false)
  const choisir = async e => {
    const f = e.target.files[0]
    if (!f) return
    setCharge(true)
    try { change(await televerser(f, dossier)); toast('Photo envoyée ✅') } catch (err) { toast(err.message || 'Envoi impossible') }
    setCharge(false); e.target.value = ''
  }
  return (
    <div className="row" style={{ justifyContent: 'flex-start' }}>
      {valeur && <img src={valeur} alt="" style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'contain' }} />}
      <label className="btn o sm">{charge ? 'Envoi…' : label}<input type="file" accept="image/*" hidden onChange={choisir} /></label>
    </div>
  )
}

export function AideInstall({ evt, installer }) {
  return (<>
    <h2>Installer l’application</h2>
    {evt && <button className="btn y" onClick={installer}>📲 Installer maintenant</button>}
    <div className="box">
      <b>Sur Android (Chrome)</b>
      <span>1. Ouvrez le site dans Chrome. Si vous êtes dans WhatsApp ou Facebook, touchez ⋮ puis « Ouvrir dans Chrome ».</span>
      <span>2. Touchez le menu ⋮ en haut à droite.</span>
      <span>3. Touchez « Installer l’application » (ou « Ajouter à l’écran d’accueil »).</span>
    </div>
    <div className="box"><b>Sur iPhone (Safari)</b><span>Touchez Partager, puis « Sur l’écran d’accueil ».</span></div>
    <span className="small">Si l’option n’apparaît pas, actualisez la page et attendez quelques secondes.</span>
  </>)
}

import { modele } from './modeles.js'
export const versCfg = (e, base) => ({ ...base, id: e.id, slug: e.slug, type: e.type, nom: e.nom, slogan: e.slogan || modele(e.type).slogan, ville: e.ville || '', whatsapp: e.whatsapp || base.whatsapp, paiementNumero: e.paiement_numero || '', theme: e.theme || base.theme, logo: e.logo, frais_livraison: e.frais_livraison || 0 })
