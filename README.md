# Application de vente pour une entreprise (modèle librairie)

React + Vite + Supabase, installable sur le téléphone (PWA). Tous les fichiers sont au même niveau, sans dossiers.

## Démarrage
1. Supabase > SQL Editor : coller tout `schema.sql` et cliquer Run (relançable sans risque).
2. Copier `.env.example` en `.env` et remplir l'URL et la clé du projet.
3. `npm install` puis `npm run dev`.
4. Créer un compte avec l'e-mail administrateur (voir `schema.sql`). Plus > Gestion > Équipe pour nommer des gestionnaires.

## Installer sur le téléphone
Ouvrir le site dans Chrome, puis Plus > Installer l'application (ou menu ⋮ > Installer l'application). L'application s'ouvre en plein écran.

## Personnaliser pour un client
`config.js` : nom, slogan, thème de départ, WhatsApp, numéro de paiement mobile, ville. Frais de livraison : Gestion > Réglages.
Pour un nouveau client : nouveau projet Supabase, e-mail administrateur à changer dans `schema.sql` (2 endroits), un dépôt GitHub et un déploiement Vercel par client.

## Mise en ligne
Pousser le code sur GitHub, importer le dépôt dans Vercel, ajouter `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`, déployer. Supabase > Authentication > URL Configuration : mettre l'adresse du site.
