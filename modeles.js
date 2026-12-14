export const MODELES = {
  librairie: { icone: '✏️', perso: '🔏', exemple: 'deux cahiers et un cachet', placeholderPerso: 'Texte à mettre sur le cachet', raccourci: /cachet/i, iconeRaccourci: '🔏', slogan: 'Cahiers, stylos, cachets et livres, livrés chez vous.' },
  patisserie: { icone: '🎂', perso: '🎂', exemple: 'deux gâteaux au chocolat et un jus', placeholderPerso: 'Message à écrire sur le gâteau (ex. Joyeux anniversaire)', raccourci: /gâteau/i, iconeRaccourci: '🍰', slogan: 'Gâteaux et pâtisseries frais, livrés chez vous.' },
  restaurant: { icone: '🍽️', perso: '📝', exemple: 'deux riz au poulet et un jus', placeholderPerso: 'Précisions (ex. sans piment)', raccourci: /plat/i, iconeRaccourci: '🍽️', slogan: 'Vos plats préférés, livrés chez vous.' },
  autre: { icone: '🛍️', perso: '📝', exemple: 'deux produits', placeholderPerso: 'Précisions pour ce produit', raccourci: null, iconeRaccourci: '🛍️', slogan: 'Commandez en ligne, livré chez vous.' }
}
export const modele = t => MODELES[t] || MODELES.autre
