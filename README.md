# Application de vente pour une entreprise (modèle librairie)

React + Vite + Supabase. Deux applications installables, tous les fichiers au même niveau :
- Application client : adresse du site (ex. https://monsite.vercel.app). Pas de compte : nom + numéro de téléphone, reçu avec référence, suivi de commande.
- Application boutique : adresse du site suivie de /admin.html. Connexion obligatoire (administrateur général et gestionnaires).

## Démarrage
1. Supabase > SQL Editor : coller tout `schema.sql`, Run. Puis créer le compte administrateur (Authentication > Users > Add user, cocher Auto Confirm, ou lancer `compte_admin.sql`).
2. `.env` : VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY (ou la clé publishable).
3. `npm install`, `npm run dev`.

## Vendre à une autre entreprise
Nouveau projet Supabase, e-mail administrateur à changer dans `schema.sql` (2 endroits), un dépôt GitHub et un déploiement Vercel par client. Ensuite, tout se règle dans l'application boutique : Gestion > Réglages (nom, logo, slogan, ville, WhatsApp, paiement, thème, livraison), Stock (photos), Publicités.
Seul le nom sous l'icône installée vient de `config.js`.

## Alertes même application fermée (push)
1. Lancer `schema.sql`. 2. Edge Functions > nouvelle fonction `push` : coller `push.ts`, désactiver la vérification JWT. 3. Edge Functions > Secrets : ajouter les 4 lignes de `push_secrets.txt`. 4. Lancer `push_activation.sql`. 5. Application boutique > Plus > Activer les alertes.

## Plateforme multi-entreprises
Une seule installation, plusieurs entreprises (librairie, gâteaux, restaurant...), chacune avec son logo, ses produits, ses commandes et son équipe, données séparées.
- Administrateur général (super administrateur) : application boutique, onglet Entreprises : créer une entreprise, saisir l'e-mail du propriétaire, copier le lien client, suspendre ou réactiver.
- Lien client d'une entreprise : https://VOTRE-SITE/?e=identifiant
- Le propriétaire crée son compte dans /admin.html avec l'e-mail indiqué : il devient administrateur de son entreprise et règle tout dans Gestion, Réglages.
- Alarme : sonne et vibre toutes les 10 secondes tant qu'une commande est en attente ou qu'un produit est au stock minimal (application ouverte). Rappels push toutes les 2 minutes si la fonction `push` est installée.

## Types d'entreprise, archives, guide
- Chaque entreprise a un type (librairie, gâteaux, restaurant, autre) : icônes, exemples vocaux et types de produits adaptés. Le super administrateur peut changer le type dans l'onglet Entreprises.
- Commandes : En cours, Terminées, Archives. Masquer (archiver) ou supprimer une commande. Une commande annulée ou supprimée remet le stock.
- Guide en vidéo : doigt animé qui montre quoi toucher, pour les clients et pour la gestion.

## Application séparée par entreprise
Quand « Installable comme application séparée » est activé (Réglages, ou Entreprises pour le super administrateur), l'installation depuis le lien client `?e=identifiant` crée une application avec le nom et le logo de l'entreprise.
Test d'alerte application fermée : Alertes > « Tester l'alerte application fermée ».

## Mot de passe oublié
- Écran de connexion : « Mot de passe oublié ? » envoie un lien par e-mail (Supabase > Authentication > URL Configuration : ajouter https://VOTRE-SITE/admin.html dans Redirect URLs).
- Sans e-mail : le super administrateur (onglet Entreprises) ou le propriétaire (Gestion > Équipe) change le mot de passe d'un compte.

## Paramètres de la plateforme (super administrateur)
Application de gestion > Plateforme : nom, message d'accueil et logo de la plateforme, moyens de paiement, valeurs de départ des nouvelles entreprises, et types d'entreprise (librairie, gâteaux, restaurant, pharmacie, ou nouveaux types) avec leurs icônes, textes et types de produits de départ.

## Caisse, hors connexion, blocage, visiteurs
- Rôle Vendeur : ne voit que la Caisse. Les ventes en boutique créent le reçu tout de suite, même sans Internet, et partent au serveur dès que la connexion revient.
- Blocage : Gestion > Bloqués, ou bouton Bloquer sur une commande ou un message vocal (numéro et téléphone).
- Visiteurs : Plateforme > Visiteurs (super administrateur) ; activable ou coupable dans Plateforme > Réglages.
- Installation neuve : sql_1 à sql_8, puis sql_12 et sql_13.
