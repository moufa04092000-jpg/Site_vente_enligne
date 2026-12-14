import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { parler } from './voix.js'

export default function GuideVideo({ etapes }) {
  const [i, setI] = useState(0)
  const [lecture, setLecture] = useState(true)
  useEffect(() => {
    if (!lecture) return
    const t = setTimeout(() => setI(x => (x + 1) % etapes.length), 5500)
    return () => clearTimeout(t)
  }, [i, lecture, etapes.length])
  const e = etapes[i]
  return (
    <div className="guide">
      <div className="tel">
        <motion.div key={i} className="ecran" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          {e.ecran.map((k, n) => <div key={n} className={'bloc ' + k.type} style={{ left: k.x + '%', top: k.y + '%', width: k.w + '%', height: k.h + '%' }}>{k.t}</div>)}
          <motion.span className="anneau" style={{ left: e.cible.x + '%', top: e.cible.y + '%' }} animate={{ scale: [1, 2.4], opacity: [.9, 0] }} transition={{ repeat: Infinity, duration: 1.1, delay: 1 }} />
          <motion.span className="doigt" initial={{ left: '92%', top: '108%' }} animate={{ left: e.cible.x + '%', top: e.cible.y + '%' }} transition={{ duration: 1, ease: 'easeOut' }}>
            <motion.span style={{ display: 'inline-block' }} animate={{ scale: [1, .78, 1] }} transition={{ repeat: Infinity, duration: 1.1, delay: 1 }}>👆</motion.span>
          </motion.span>
        </motion.div>
      </div>
      <div className="steps" style={{ width: 220 }}>{etapes.map((_, n) => <i key={n} className={n <= i ? 'on' : ''} />)}</div>
      <div className="legende"><b>Étape {i + 1} sur {etapes.length} · {e.titre}</b><span>{e.texte}</span></div>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn o sm" onClick={() => setI((i + etapes.length - 1) % etapes.length)}>⏮</button>
        <button className="btn sm" onClick={() => setLecture(!lecture)}>{lecture ? '⏸ Pause' : '▶ Lecture'}</button>
        <button className="btn o sm" onClick={() => setI((i + 1) % etapes.length)}>⏭</button>
        <button className="btn y sm" onClick={() => parler(e.titre + '. ' + e.texte)}>🔊 Écouter</button>
      </div>
    </div>
  )
}
