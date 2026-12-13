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
