# Site de vente pour une entreprise (modèle librairie)

React + Vite + Supabase. Tous les fichiers sont au même niveau, sans dossiers.

## Démarrage
1. Supabase > SQL Editor : coller tout `schema.sql` et cliquer Run (relançable sans risque).
2. Copier `.env.example` en `.env` et remplir l'URL et la clé anon (Supabase > Project Settings > API).
3. `npm install` puis `npm run dev`.
4. Créer un compte avec l'e-mail administrateur (voir `schema.sql`) : il devient admin. Onglet Gestion > Équipe pour nommer des gestionnaires.

## Vendre ce site à une autre entreprise
1. Créer un nouveau projet Supabase pour ce client (ses données restent séparées des autres).
2. Dans `schema.sql`, remplacer l'e-mail administrateur (2 endroits) par celui du client, puis coller et lancer le script.
3. Dans `config.js`, changer le nom, le slogan, la couleur, le numéro WhatsApp et la ville.
4. Remplacer les catégories et produits d'exemple (en bas de `schema.sql`) par ceux du client.
5. Un dépôt GitHub et un déploiement par client.

## Mise en ligne
1. `git init`, `git add .`, `git commit -m "v1"`, `git branch -M main`, puis `git remote add origin <URL>` et `git push -u origin main`.
2. Vercel ou Netlify : importer le dépôt, ajouter `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`, déployer.
3. Supabase > Authentication > URL Configuration : mettre l'adresse du site déployé.
4. Ne jamais mettre la clé `service_role` dans le code ni sur GitHub.
5. Sauvegarde : le code est sur GitHub ; pour les données, exporter la base régulièrement (Supabase > Database > Backups).
