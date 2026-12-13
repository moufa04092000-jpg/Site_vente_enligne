import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

export default function Pubs({ pubs }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (pubs.length < 2) return
    const t = setInterval(() => setI(x => (x + 1) % pubs.length), 4500)
    return () => clearInterval(t)
  }, [pubs.length])
  const k = pubs.length ? i % pubs.length : 0
  const p = pubs[k]
  if (!p) return null
  return (
    <motion.a key={p.id} className={'pub' + (p.image_url ? ' img' : '')} href={p.lien || undefined} target="_blank" rel="noreferrer"
      initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }}
      style={p.image_url ? { backgroundImage: `linear-gradient(90deg,#000b,#0003),url(${p.image_url})` } : {}}>
      <small>Publicité</small><b>{p.titre}</b><span>{p.texte}</span>
      <span className="pts">{pubs.map((x, n) => <i key={x.id} className={n === k ? 'on' : ''} />)}</span>
    </motion.a>
  )
}
