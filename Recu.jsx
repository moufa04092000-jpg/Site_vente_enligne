import { fcfa } from './ui.jsx'

async function imageRecu(c, cfg) {
  const L = c.lignes_commande || []
  const W = 600, H = 400 + L.length * 34
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d')
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#111'; g.font = 'bold 26px sans-serif'; g.fillText(cfg.nom, 24, 44)
  g.font = '16px sans-serif'
  g.fillText(`Reçu n° ${c.numero ?? '—'} · Référence : ${c.reference}`, 24, 76)
  g.fillText(new Date(c.created_at).toLocaleString('fr-FR') + ' · ' + (cfg.ville || ''), 24, 100)
  g.fillText(`Client : ${c.nom_client} · ${c.telephone}`, 24, 128)
  g.fillText(c.mode === 'retrait' ? 'Retrait en boutique' : c.mode === 'boutique' ? 'Vente en boutique' : 'Livraison : ' + c.adresse, 24, 152)
  let y = 192
  L.forEach(l => {
    g.textAlign = 'left'; g.fillText(`${l.quantite} × ${l.titre}${l.personnalisation ? ' (' + l.personnalisation + ')' : ''}`, 24, y)
    g.textAlign = 'right'; g.fillText(fcfa(l.prix * l.quantite), W - 24, y); y += 34
  })
  if (c.mode !== 'boutique') { g.textAlign = 'left'; g.fillText('Livraison', 24, y + 8); g.textAlign = 'right'; g.fillText(fcfa(c.frais), W - 24, y + 8) }
  g.font = 'bold 22px sans-serif'; g.textAlign = 'left'; g.fillText('Total', 24, y + 44); g.textAlign = 'right'; g.fillText(fcfa(c.total), W - 24, y + 44)
  g.font = '15px sans-serif'; g.textAlign = 'left'; g.fillText(`Paiement : ${c.paiement} · Statut : ${c.statut}`, 24, y + 80)
  g.save(); g.translate(W - 100, y + 130); g.rotate(-.2)
  g.strokeStyle = '#c1272d'; g.fillStyle = '#c1272d'; g.lineWidth = 3
  g.beginPath(); g.arc(0, 0, 56, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 50, 0, 7); g.stroke()
  g.textAlign = 'center'; g.font = 'bold 13px sans-serif'; g.fillText(cfg.nom.slice(0, 18), 0, -4); g.fillText(c.reference, 0, 16)
  g.restore()
  return new Promise(ok => cv.toBlob(ok, 'image/png'))
}
const telecharger = (blob, nom) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; a.click() }

export default function Recu({ c, cfg }) {
  const lignes = c.lignes_commande || []
  const resume = `Reçu n° ${c.numero ?? '—'} - Référence ${c.reference} - ${cfg.nom}\n` + lignes.map(l => `${l.quantite} x ${l.titre} = ${fcfa(l.prix * l.quantite)}`).join('\n') + `\nLivraison : ${fcfa(c.frais)}\nTotal : ${fcfa(c.total)}\nPaiement : ${c.paiement}\nClient : ${c.nom_client} ${c.telephone}`
  const partager = async () => {
    const blob = await imageRecu(c, cfg)
    const f = new File([blob], `recu-${c.reference}.png`, { type: 'image/png' })
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], text: `Reçu ${c.reference}` }) } catch {} } else telecharger(blob, f.name)
  }
  return (<>
    <div className="recu box">
      <div className="row"><b className="logo">{cfg.logo && <img className="lg" src={cfg.logo} alt="" />}{cfg.nom}</b><span className="small">Reçu n° {c.numero ?? '—'}</span></div>
      <b className="pr">Référence : {c.reference}</b>
      <span className="small">{new Date(c.created_at).toLocaleString('fr-FR')} · {cfg.ville}</span>
      <span>Client : {c.nom_client} · {c.telephone}</span>
      <span>{c.mode === 'retrait' ? 'Retrait en boutique' : c.mode === 'boutique' ? 'Vente en boutique' : 'Livraison : ' + c.adresse}</span>
      <hr />
      {lignes.map(l => <div className="row" key={l.id}><span>{l.quantite} × {l.titre}{l.personnalisation ? ` (« ${l.personnalisation} »)` : ''}</span><span>{fcfa(l.prix * l.quantite)}</span></div>)}
      <hr />
      {c.mode !== 'boutique' && <div className="row"><span>Livraison</span><span>{fcfa(c.frais)}</span></div>}
      <div className="row"><b>Total</b><b className="pr">{fcfa(c.total)}</b></div>
      <span className="small">Paiement : {c.paiement} · Statut : {c.statut}</span>
      <div className="cachet">{cfg.nom}<br />{cfg.ville}</div>
    </div>
    <span className="small">Gardez bien votre référence : elle sert à suivre votre commande.</span>
    <button className="btn" onClick={partager}>📷 Enregistrer ou partager le reçu en image</button>
    <a className="btn wa" href={`https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(resume)}`} target="_blank" rel="noreferrer">Envoyer le reçu à la boutique (WhatsApp)</a>
    <button className="btn o" onClick={() => window.print()}>Imprimer ou PDF</button>
  </>)
}
