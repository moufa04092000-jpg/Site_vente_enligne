import { fcfa } from './ui.jsx'

export default function Recu({ c, cfg }) {
  const lignes = c.lignes_commande || []
  const resume = `Reçu n° ${c.numero} - ${cfg.nom}\n` + lignes.map(l => `${l.quantite} x ${l.titre} = ${fcfa(l.prix * l.quantite)}`).join('\n') + `\nLivraison : ${fcfa(c.frais)}\nTotal : ${fcfa(c.total)}\nPaiement : ${c.paiement}`
  return (<>
    <div className="recu box">
      <div className="row"><b className="logo">{cfg.logo && <img className="lg" src={cfg.logo} alt="" />}{cfg.nom}</b><span className="small">Reçu n° {c.numero}</span></div>
      <span className="small">{new Date(c.created_at).toLocaleString('fr-FR')} · {cfg.ville}</span>
      <span>Client : {c.nom_client} · {c.telephone}</span>
      <span>{c.mode === 'retrait' ? 'Retrait en boutique' : 'Livraison : ' + c.adresse}</span>
      <hr />
      {lignes.map(l => <div className="row" key={l.id}><span>{l.quantite} × {l.titre}{l.personnalisation ? ` (« ${l.personnalisation} »)` : ''}</span><span>{fcfa(l.prix * l.quantite)}</span></div>)}
      <hr />
      <div className="row"><span>Livraison</span><span>{fcfa(c.frais)}</span></div>
      <div className="row"><b>Total</b><b className="pr">{fcfa(c.total)}</b></div>
      <span className="small">Paiement : {c.paiement} · Statut : {c.statut}</span>
      <div className="cachet">{cfg.nom}<br />{cfg.ville}</div>
    </div>
    <button className="btn" onClick={() => window.print()}>Imprimer ou enregistrer en PDF</button>
    <a className="btn o" href={'https://wa.me/?text=' + encodeURIComponent(resume)} target="_blank" rel="noreferrer">Partager sur WhatsApp</a>
  </>)
}
