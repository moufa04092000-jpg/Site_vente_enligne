const SCENES = {
  foret: { lucioles: 16, feuilles: 9, animaux: [['🦋', 1.4, 24, 0, 62], ['🦋', 1.1, 32, -11, 48], ['🦌', 2.4, 70, -20, 13], ['🦜', 1.5, 28, -6, 72]] },
  savane: { soleil: 1, animaux: [['🦒', 3.2, 75, 0, 13], ['🐘', 3, 65, -22, 10], ['🦓', 2.4, 55, -38, 8], ['🦁', 2.2, 50, -10, 7], ['🕊️', 1.4, 26, -5, 68]] },
  desert: { soleil: 1, animaux: [['🐪', 3, 70, 0, 12], ['🐪', 2.4, 70, -9, 9], ['🦂', 1.3, 42, -20, 7]] },
  etoiles: { etoiles: 44, lune: 1, animaux: [['🦉', 2, 0, 0, 14], ['🦇', 1.3, 20, -4, 66]] },
  ocean: { bulles: 16, animaux: [['🐠', 2, 20, 0, 40], ['🐬', 3.2, 30, -11, 58], ['🐟', 1.6, 24, -15, 22], ['🐢', 2.2, 60, -25, 12]] }
}
const arbres = (col, h) => [...Array(14)].map((_, i) => <polygon key={i} points={`${i * 30 - 12},120 ${i * 30 + 8},${h + (i % 3) * 14} ${i * 30 + 28},120`} fill={col} />)
const SOL = {
  foret: <>{arbres('#0f6b4a', 30)}<g transform="translate(15,0)">{arbres('#0a5538', 48)}</g></>,
  savane: <><rect y="100" width="400" height="20" fill="#7a5a1c" />{[40, 170, 310].map(x => <g key={x}><rect x={x} y="56" width="4" height="46" fill="#5a3a0e" /><ellipse cx={x + 2} cy="54" rx="34" ry="9" fill="#5b7a1e" /></g>)}</>,
  desert: <><path d="M0,90 Q90,30 190,86 T400,70 V120 H0Z" fill="#d9a15c" /><path d="M0,105 Q120,70 240,104 T400,96 V120 H0Z" fill="#c98a43" /></>,
  etoiles: <><path d="M0,95 Q80,50 160,90 T320,80 T400,92 V120 H0Z" fill="#0b0d26" />{arbres('#070919', 62)}</>,
  ocean: <g className="vague"><path d="M-40,70 Q10,50 60,70 T160,70 T260,70 T360,70 T460,70 V120 H-40Z" fill="#0a6fa8" opacity=".55" /><path d="M-40,90 Q10,72 60,90 T160,90 T260,90 T360,90 T460,90 V120 H-40Z" fill="#075985" /></g>
}
export default function Fond({ scene }) {
  const s = SCENES[scene]
  if (!s) return null
  return (
    <div className={'fond ' + scene} aria-hidden="true">
      {s.soleil && <div className="soleil" />}
      {s.lune && <div className="lune" />}
      {[...Array(s.etoiles || 0)].map((_, i) => <i key={'e' + i} className="etoile" style={{ left: (i * 37) % 100 + '%', top: (i * 53) % 60 + '%', animationDelay: (i % 7) * .4 + 's' }} />)}
      {[...Array(s.lucioles || 0)].map((_, i) => <i key={'l' + i} className="luciole" style={{ left: (i * 29 + 7) % 100 + '%', top: 30 + (i * 17) % 55 + '%', animationDelay: -(i % 6) * 1.3 + 's', animationDuration: 5 + (i % 4) + 's' }} />)}
      {[...Array(s.feuilles || 0)].map((_, i) => <i key={'f' + i} className="feuille" style={{ left: (i * 13 + 4) % 100 + '%', animationDelay: -(i % 7) * 1.6 + 's', animationDuration: 9 + (i % 5) + 's' }}>🍃</i>)}
      {[...Array(s.bulles || 0)].map((_, i) => <i key={'b' + i} className="bulle" style={{ left: (i * 23 + 5) % 100 + '%', animationDelay: -(i % 8) * 1.1 + 's', animationDuration: 7 + (i % 5) + 's' }} />)}
      <svg className="sol" viewBox="0 0 400 120" preserveAspectRatio="none">{SOL[scene]}</svg>
      {s.animaux.map(([e, t, d, dl, b], i) => (
        <span key={i} className={'bete' + (d ? '' : ' fixe')} style={{ fontSize: t + 'rem', bottom: b + '%', animationDuration: d + 's', animationDelay: dl + 's' }}><span>{e}</span></span>))}
    </div>
  )
}
