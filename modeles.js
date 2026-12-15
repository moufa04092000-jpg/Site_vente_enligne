const DEFAUT = {
  librairie: { nom: 'Librairie', icone: '✏️', perso: '🔏', exemple: 'deux cahiers et un cachet', placeholderPerso: 'Texte à mettre sur le cachet', slogan: 'Cahiers, stylos, cachets et livres, livrés chez vous.' },
  patisserie: { nom: 'Gâteaux et pâtisserie', icone: '🎂', perso: '🎂', exemple: 'deux gâteaux au chocolat et un jus', placeholderPerso: 'Message à écrire sur le gâteau (ex. Joyeux anniversaire)', slogan: 'Gâteaux et pâtisseries frais, livrés chez vous.' },
  restaurant: { nom: 'Restaurant', icone: '🍽️', perso: '📝', exemple: 'deux riz au poulet et un jus', placeholderPerso: 'Précisions (ex. sans piment)', slogan: 'Vos plats préférés, livrés chez vous.' },
  pharmacie: { nom: 'Pharmacie', icone: '💊', perso: '📝', exemple: 'deux boîtes de paracétamol', placeholderPerso: 'Précisions (ex. dosage, ordonnance)', slogan: 'Vos médicaments, livrés chez vous.' },
  autre: { nom: 'Autre', icone: '🛍️', perso: '📝', exemple: 'deux produits', placeholderPerso: 'Précisions pour ce produit', slogan: 'Commandez en ligne, livré chez vous.' }
}
let base = { ...DEFAUT }
export const chargerModeles = async sb => {
  const { data } = await sb.from('modeles').select('*')
  if (data?.length) base = Object.fromEntries(data.map(r => [r.type, { nom: r.nom, icone: r.icone, perso: r.perso, exemple: r.exemple, placeholderPerso: r.placeholder_perso, slogan: r.slogan, categories: r.categories }]))
  return base
}
export const listeModeles = () => base
export const modele = t => base[t] || base.autre || DEFAUT.autre
