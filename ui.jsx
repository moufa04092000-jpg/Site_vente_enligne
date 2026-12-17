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

export function Auth({ toast, done, retour = '/admin.html' }) {
  const [mode, setMode] = useState('connexion')
  const submit = async e => {
    e.preventDefault()
    const f = new FormData(e.target)
    const email = f.get('email')
    if (mode === 'oubli') {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + retour })
      return toast(error ? error.message : 'Si ce compte existe, un lien vient d’être envoyé par e-mail. Regardez aussi les courriers indésirables.')
    }
    const password = f.get('pw')
    const r = mode === 'inscription'
      ? await sb.auth.signUp({ email, password, options: { data: { nom: f.get('nom') } } })
      : await sb.auth.signInWithPassword({ email, password })
    if (r.error) {
      const m = r.error.message
      return toast(m === 'Invalid login credentials' ? 'Mot de passe incorrect, ou compte pas encore créé.' : m === 'Email not confirmed' ? 'Confirmez d’abord votre e-mail (lien reçu dans votre boîte).' : m)
    }
    done()
  }
  return (
    <form onSubmit={submit} className="box">
      <h2>{mode === 'inscription' ? 'Créer un compte' : mode === 'oubli' ? 'Mot de passe oublié' : 'Se connecter'}</h2>
      {mode === 'inscription' && <input name="nom" placeholder="Votre nom" required />}
      <input name="email" type="email" placeholder="E-mail" required />
      {mode !== 'oubli' && <input name="pw" type="password" placeholder="Mot de passe (6 caractères min.)" minLength={6} required />}
      <button className="btn">{mode === 'inscription' ? 'Créer mon compte' : mode === 'oubli' ? 'Envoyer le lien par e-mail' : 'Se connecter'}</button>
      {mode === 'connexion' && <button type="button" className="btn o" onClick={() => setMode('oubli')}>Mot de passe oublié ?</button>}
      <button type="button" className="btn o" onClick={() => setMode(mode === 'connexion' ? 'inscription' : 'connexion')}>{mode === 'inscription' ? "J'ai déjà un compte" : mode === 'oubli' ? 'Retour à la connexion' : 'Pas encore de compte ?'}</button>
      {mode === 'oubli' && <span className="small">Pas de courrier reçu ? Demandez à votre administrateur de changer votre mot de passe.</span>}
    </form>
  )
}

export function NouveauMotDePasse({ toast, fini }) {
  const submit = async e => {
    e.preventDefault()
    const f = new FormData(e.target)
    if (f.get('a') !== f.get('b')) return toast('Les deux mots de passe sont différents.')
    const { error } = await sb.auth.updateUser({ password: f.get('a') })
    if (error) return toast(error.message)
    toast('Mot de passe changé ✅'); fini()
  }
  return (
    <form className="box" onSubmit={submit}>
      <h2>Nouveau mot de passe</h2>
      <input name="a" type="password" minLength={6} placeholder="Nouveau mot de passe (6 caractères min.)" required />
      <input name="b" type="password" minLength={6} placeholder="Répétez le mot de passe" required />
      <button className="btn y">Enregistrer</button>
    </form>
  )
}

export function ReinitMotDePasse({ toast }) {
  const submit = async e => {
    e.preventDefault()
    const f = new FormData(e.target)
    const { error } = await sb.rpc('reinitialiser_mot_de_passe', { p_email: f.get('email'), p_mdp: f.get('mdp') })
    if (error) return toast(error.message)
    toast('Mot de passe changé ✅ Donnez-le à la personne.'); e.target.reset()
  }
  return (
    <form className="box" onSubmit={submit}>
      <b>Changer le mot de passe d’un compte</b>
      <input name="email" type="email" placeholder="E-mail du compte" required />
      <input name="mdp" type="text" minLength={6} placeholder="Nouveau mot de passe (6 caractères min.)" required />
      <button className="btn">Changer le mot de passe</button>
      <span className="small">Donnez le nouveau mot de passe à la personne : elle pourra ensuite se connecter avec.</span>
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

export function AideInstall({ evt, installer, nom }) {
  return (<>
    <h2>Installer {nom || 'l’application'}</h2>
    {evt && <button className="btn y" onClick={installer}>📲 Installer maintenant</button>}
    <div className="box">
      <b>Sur Android (Chrome)</b>
      <span>1. Ouvrez le site dans Chrome. Si vous voyez une croix ✕ en haut à gauche, ou si vous venez de WhatsApp, Facebook ou d’une autre application, vous êtes dans un mini-navigateur : touchez ⋮ en haut à droite, puis « Ouvrir dans Chrome ».</span>
      <span>2. Touchez le menu ⋮ en haut à droite.</span>
      <span>3. Touchez « Installer l’application » (ou « Ajouter à l’écran d’accueil »).</span>
    </div>
    <div className="box"><b>Sur iPhone (Safari)</b><span>Touchez Partager, puis « Sur l’écran d’accueil ».</span></div>
    <span className="small">Si l’option n’apparaît pas, actualisez la page et attendez quelques secondes.</span>
  </>)
}

import { modele } from './modeles.js'
export const versCfg = (e, base) => ({ ...base, id: e.id, slug: e.slug, type: e.type, nom: e.nom, slogan: e.slogan || modele(e.type).slogan, ville: e.ville || '', whatsapp: e.whatsapp || base.whatsapp, paiementNumero: e.paiement_numero || '', theme: e.theme || base.theme, logo: e.logo, frais_livraison: e.frais_livraison || 0 })

export const Power = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 3v9" /><path d="M6.4 6.6a8 8 0 1 0 11.2 0" /></svg>
)
export const fermerApp = apres => {
  try { window.close() } catch {}
  try { if (/android/i.test(navigator.userAgent)) location.href = 'intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.HOME;end' } catch {}
  setTimeout(apres, 700)
}
export function AuRevoir({ nom, retour }) {
  return (
    <div className="pan" style={{ minHeight: '80vh', justifyContent: 'center', textAlign: 'center' }}>
      <h2>À bientôt{nom ? ' · ' + nom : ''} 👋</h2>
      <span>Vous pouvez fermer l’application : touchez le bouton retour du téléphone jusqu’à sortir, ou balayez l’application dans la liste des applications récentes.</span>
      <button className="btn" onClick={retour}>Revenir à l’application</button>
    </div>
  )
}
