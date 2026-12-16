CREATE TABLE IF NOT EXISTS public.entreprises (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nom text NOT NULL, slug text NOT NULL UNIQUE, type text NOT NULL DEFAULT 'boutique', logo text, slogan text, ville text, whatsapp text, paiement_numero text, theme text NOT NULL DEFAULT 'pharma', frais_livraison integer NOT NULL DEFAULT 0, actif boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.invitations (email text PRIMARY KEY, entreprise_id uuid NOT NULL REFERENCES public.entreprises(id) ON DELETE CASCADE, role text NOT NULL DEFAULT 'gestionnaire', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, nom text, telephone text, role text NOT NULL DEFAULT 'client', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.categories (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nom text NOT NULL);
CREATE TABLE IF NOT EXISTS public.produits (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), titre text NOT NULL, description text, prix integer NOT NULL CHECK (prix >= 0), stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0), image_url text, categorie_id uuid REFERENCES public.categories(id) ON DELETE SET NULL, actif boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.commandes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), client_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL, nom_client text NOT NULL, telephone text NOT NULL, adresse text NOT NULL, total integer NOT NULL DEFAULT 0, statut text NOT NULL DEFAULT 'en attente', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.lignes_commande (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), commande_id uuid NOT NULL REFERENCES public.commandes(id) ON DELETE CASCADE, produit_id uuid REFERENCES public.produits(id) ON DELETE SET NULL, titre text NOT NULL, prix integer NOT NULL, quantite integer NOT NULL CHECK (quantite > 0));
CREATE TABLE IF NOT EXISTS public.parametres (cle text PRIMARY KEY, valeur text NOT NULL);
CREATE TABLE IF NOT EXISTS public.publicites (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), titre text NOT NULL, texte text, image_url text, lien text, actif boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.boutiques (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nom text NOT NULL, adresse text, telephone text, latitude double precision NOT NULL, longitude double precision NOT NULL, actif boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.messages_vocaux (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nom text NOT NULL, telephone text NOT NULL, audio_path text NOT NULL, duree integer NOT NULL DEFAULT 0, lu boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.push_abonnements (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, endpoint text NOT NULL UNIQUE, abonnement jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.secrets_serveur (cle text PRIMARY KEY, valeur text NOT NULL);
CREATE TABLE IF NOT EXISTS public.modeles (type text PRIMARY KEY, nom text NOT NULL, icone text NOT NULL DEFAULT '🛍️', perso text NOT NULL DEFAULT '📝', exemple text NOT NULL DEFAULT 'deux produits', placeholder_perso text NOT NULL DEFAULT 'Précisions pour ce produit', slogan text NOT NULL DEFAULT 'Commandez en ligne, livré chez vous.', categories text NOT NULL DEFAULT 'Produits');
CREATE TABLE IF NOT EXISTS public.notifications (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), destinataire_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, message text NOT NULL, commande_id uuid REFERENCES public.commandes(id) ON DELETE CASCADE, lue boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS telephone text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS entreprise_id uuid REFERENCES public.entreprises(id) ON DELETE SET NULL;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS entreprise_id uuid REFERENCES public.entreprises(id) ON DELETE CASCADE;
ALTER TABLE public.produits ADD COLUMN IF NOT EXISTS entreprise_id uuid REFERENCES public.entreprises(id) ON DELETE CASCADE;
ALTER TABLE public.produits ADD COLUMN IF NOT EXISTS actif boolean NOT NULL DEFAULT true;
ALTER TABLE public.produits ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.produits ADD COLUMN IF NOT EXISTS seuil_alerte integer NOT NULL DEFAULT 5;
ALTER TABLE public.produits ADD COLUMN IF NOT EXISTS personnalisable boolean NOT NULL DEFAULT false;
ALTER TABLE public.commandes ADD COLUMN IF NOT EXISTS entreprise_id uuid REFERENCES public.entreprises(id) ON DELETE CASCADE;
ALTER TABLE public.commandes ADD COLUMN IF NOT EXISTS paiement text NOT NULL DEFAULT 'À la livraison';
ALTER TABLE public.commandes ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'livraison';
ALTER TABLE public.commandes ADD COLUMN IF NOT EXISTS frais integer NOT NULL DEFAULT 0;
ALTER TABLE public.commandes ADD COLUMN IF NOT EXISTS reference text;
ALTER TABLE public.commandes ADD COLUMN IF NOT EXISTS archive boolean NOT NULL DEFAULT false;
ALTER TABLE public.entreprises ADD COLUMN IF NOT EXISTS app_separee boolean NOT NULL DEFAULT true;
ALTER TABLE public.commandes ADD COLUMN IF NOT EXISTS numero integer GENERATED BY DEFAULT AS IDENTITY;
ALTER TABLE public.lignes_commande ADD COLUMN IF NOT EXISTS personnalisation text;
ALTER TABLE public.publicites ADD COLUMN IF NOT EXISTS entreprise_id uuid REFERENCES public.entreprises(id) ON DELETE CASCADE;
ALTER TABLE public.boutiques ADD COLUMN IF NOT EXISTS entreprise_id uuid REFERENCES public.entreprises(id) ON DELETE CASCADE;
ALTER TABLE public.messages_vocaux ADD COLUMN IF NOT EXISTS entreprise_id uuid REFERENCES public.entreprises(id) ON DELETE CASCADE;
ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS categories_nom_key;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('client','gestionnaire','admin','vendeur','superadmin'));
ALTER TABLE public.commandes DROP CONSTRAINT IF EXISTS commandes_statut_check;
ALTER TABLE public.commandes ADD CONSTRAINT commandes_statut_check CHECK (statut IN ('en attente','confirmée','en livraison','livrée','annulée'));
DROP INDEX IF EXISTS public.produits_titre_uq;
CREATE UNIQUE INDEX IF NOT EXISTS produits_ent_titre_uq ON public.produits(entreprise_id, titre);
CREATE UNIQUE INDEX IF NOT EXISTS categories_ent_nom_uq ON public.categories(entreprise_id, nom);
CREATE UNIQUE INDEX IF NOT EXISTS commandes_reference_uq ON public.commandes(reference);
CREATE INDEX IF NOT EXISTS idx_commandes_ent ON public.commandes(entreprise_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_produits_ent ON public.produits(entreprise_id);
CREATE INDEX IF NOT EXISTS idx_notifications_dest ON public.notifications(destinataire_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.mon_role() RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
RETURN (SELECT role FROM public.profiles WHERE id = auth.uid());
END $$;

CREATE OR REPLACE FUNCTION public.mon_entreprise() RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
RETURN (SELECT entreprise_id FROM public.profiles WHERE id = auth.uid());
END $$;

CREATE OR REPLACE FUNCTION public.est_super() RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
RETURN coalesce((SELECT role = 'superadmin' FROM public.profiles WHERE id = auth.uid()), false);
END $$;

CREATE OR REPLACE FUNCTION public.est_gestion() RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
RETURN coalesce((SELECT role IN ('superadmin','admin','gestionnaire') FROM public.profiles WHERE id = auth.uid()), false);
END $$;

CREATE OR REPLACE FUNCTION public.est_gestion_de(e uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
RETURN coalesce((SELECT role = 'superadmin' OR (role IN ('admin','gestionnaire') AND entreprise_id = e) FROM public.profiles WHERE id = auth.uid()), false);
END $$;

CREATE OR REPLACE FUNCTION public.est_admin_de(e uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
RETURN coalesce((SELECT role = 'superadmin' OR (role = 'admin' AND entreprise_id = e) FROM public.profiles WHERE id = auth.uid()), false);
END $$;

CREATE OR REPLACE FUNCTION public.est_gestion_dossier(d text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
IF d = 'plateforme' THEN RETURN public.est_super(); END IF;
RETURN public.est_gestion_de(d::uuid);
EXCEPTION WHEN OTHERS THEN
RETURN false;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
v_role text;
v_ent uuid;
BEGIN
SELECT role, entreprise_id INTO v_role, v_ent FROM public.invitations WHERE lower(email) = lower(new.email);
IF lower(new.email) = 'faroukoutarimahamane0409@gmail.com' THEN v_role := 'superadmin'; v_ent := NULL; END IF;
INSERT INTO public.profiles(id, nom, role, entreprise_id) VALUES (new.id, coalesce(new.raw_user_meta_data->>'nom',''), coalesce(v_role, 'client'), v_ent) ON CONFLICT (id) DO NOTHING;
DELETE FROM public.invitations WHERE lower(email) = lower(new.email);
RETURN new;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.affecter_utilisateur(p_email text, p_entreprise uuid, p_role text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
v_user uuid;
v_ent uuid;
v_r text;
BEGIN
IF NOT public.est_admin_de(p_entreprise) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
IF p_role NOT IN ('gestionnaire','admin') THEN RAISE EXCEPTION 'Rôle invalide'; END IF;
SELECT id INTO v_user FROM auth.users WHERE lower(email) = lower(trim(p_email));
IF v_user IS NOT NULL THEN
SELECT role, entreprise_id INTO v_r, v_ent FROM public.profiles WHERE id = v_user;
IF v_r = 'superadmin' THEN RAISE EXCEPTION 'Compte protégé'; END IF;
IF v_ent IS NOT NULL AND v_ent <> p_entreprise AND v_r IN ('admin','gestionnaire') AND NOT public.est_super() THEN RAISE EXCEPTION 'Cet utilisateur appartient à une autre entreprise'; END IF;
INSERT INTO public.profiles(id, role, entreprise_id) VALUES (v_user, p_role, p_entreprise) ON CONFLICT (id) DO UPDATE SET role = excluded.role, entreprise_id = excluded.entreprise_id;
RETURN 'affecté';
END IF;
INSERT INTO public.invitations(email, entreprise_id, role) VALUES (lower(trim(p_email)), p_entreprise, p_role) ON CONFLICT (email) DO UPDATE SET entreprise_id = excluded.entreprise_id, role = excluded.role;
RETURN 'invité';
END $$;

CREATE OR REPLACE FUNCTION public.categories_modele(p_type text) RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
r text[];
BEGIN
SELECT array_agg(trim(t.x)) INTO r FROM public.modeles m, unnest(string_to_array(m.categories, '|')) AS t(x) WHERE m.type = p_type AND trim(t.x) <> '';
RETURN coalesce(r, ARRAY['Produits']);
END $$;

CREATE OR REPLACE FUNCTION public.liste_paiements() RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
r text[];
BEGIN
SELECT array_agg(trim(t.x)) INTO r FROM public.parametres p, unnest(string_to_array(p.valeur, '|')) AS t(x) WHERE p.cle = 'paiements' AND trim(t.x) <> '';
RETURN coalesce(r, ARRAY['À la livraison','Airtel Money','Moov Money','Mynita','Orange Money']);
END $$;

CREATE OR REPLACE FUNCTION public.creer_entreprise(p_nom text, p_slug text, p_type text, p_email text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
v_id uuid;
v_slug text;
BEGIN
IF NOT public.est_super() THEN RAISE EXCEPTION 'Réservé à l’administrateur général'; END IF;
v_slug := trim(both '-' from lower(regexp_replace(trim(coalesce(p_slug, '')), '[^a-zA-Z0-9]+', '-', 'g')));
IF coalesce(trim(p_nom), '') = '' OR v_slug = '' THEN RAISE EXCEPTION 'Nom et identifiant requis'; END IF;
INSERT INTO public.entreprises(nom, slug, type, theme, frais_livraison) VALUES (trim(p_nom), v_slug, coalesce(nullif(trim(p_type), ''), 'autre'), coalesce((SELECT valeur FROM public.parametres WHERE cle = 'defaut_theme'), 'pharma'), coalesce((SELECT valeur::integer FROM public.parametres WHERE cle = 'defaut_frais'), 0)) RETURNING id INTO v_id;
INSERT INTO public.categories(nom, entreprise_id) SELECT unnest(public.categories_modele(p_type)), v_id ON CONFLICT (entreprise_id, nom) DO NOTHING;
IF coalesce(trim(p_email), '') <> '' THEN PERFORM public.affecter_utilisateur(p_email, v_id, 'admin'); END IF;
RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.proteger_entreprise() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
IF NOT public.est_super() THEN
new.actif := old.actif;
new.slug := old.slug;
new.type := old.type;
END IF;
RETURN new;
END $$;

DROP TRIGGER IF EXISTS entreprises_protection ON public.entreprises;
CREATE TRIGGER entreprises_protection BEFORE UPDATE ON public.entreprises FOR EACH ROW EXECUTE FUNCTION public.proteger_entreprise();

DROP FUNCTION IF EXISTS public.passer_commande(text,text,text,jsonb);
DROP FUNCTION IF EXISTS public.passer_commande(text,text,text,jsonb,text,text);
DROP FUNCTION IF EXISTS public.commander_client(text,text,text,jsonb,text,text);

CREATE OR REPLACE FUNCTION public.commander_client(p_entreprise uuid, p_nom text, p_tel text, p_adresse text, p_lignes jsonb, p_paiement text, p_mode text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
l jsonb;
pr public.produits;
v_id uuid;
v_num integer;
v_ref text;
v_total integer := 0;
v_frais integer := 0;
q integer;
BEGIN
IF NOT EXISTS (SELECT 1 FROM public.entreprises WHERE id = p_entreprise AND actif) THEN RAISE EXCEPTION 'Boutique indisponible'; END IF;
IF coalesce(trim(p_nom), '') = '' THEN RAISE EXCEPTION 'Nom requis'; END IF;
IF length(regexp_replace(coalesce(p_tel, ''), '\D', '', 'g')) < 8 THEN RAISE EXCEPTION 'Numéro de téléphone invalide'; END IF;
IF jsonb_typeof(p_lignes) <> 'array' OR jsonb_array_length(p_lignes) = 0 THEN RAISE EXCEPTION 'Panier vide'; END IF;
IF jsonb_array_length(p_lignes) > 30 THEN RAISE EXCEPTION 'Panier trop grand'; END IF;
IF p_mode NOT IN ('livraison','retrait') THEN RAISE EXCEPTION 'Mode de livraison invalide'; END IF;
IF NOT (p_paiement = ANY(public.liste_paiements())) THEN RAISE EXCEPTION 'Mode de paiement invalide'; END IF;
IF p_mode = 'livraison' AND coalesce(p_adresse, '') = '' THEN RAISE EXCEPTION 'Adresse de livraison requise'; END IF;
IF p_mode = 'livraison' THEN SELECT frais_livraison INTO v_frais FROM public.entreprises WHERE id = p_entreprise; END IF;
LOOP
v_ref := upper(substr(md5(gen_random_uuid()::text), 1, 6));
EXIT WHEN NOT EXISTS (SELECT 1 FROM public.commandes WHERE reference = v_ref);
END LOOP;
INSERT INTO public.commandes(entreprise_id, client_id, nom_client, telephone, adresse, total, paiement, mode, frais, reference) VALUES (p_entreprise, NULL, trim(p_nom), trim(p_tel), coalesce(p_adresse, ''), 0, p_paiement, p_mode, v_frais, v_ref) RETURNING id, numero INTO v_id, v_num;
FOR l IN SELECT * FROM jsonb_array_elements(p_lignes) LOOP
q := (l->>'quantite')::integer;
SELECT * INTO pr FROM public.produits WHERE id = (l->>'produit_id')::uuid AND actif AND entreprise_id = p_entreprise FOR UPDATE;
IF NOT FOUND OR q < 1 OR q > 100 OR pr.stock < q THEN RAISE EXCEPTION 'Stock insuffisant'; END IF;
UPDATE public.produits SET stock = stock - q WHERE id = pr.id;
INSERT INTO public.lignes_commande(commande_id, produit_id, titre, prix, quantite, personnalisation) VALUES (v_id, pr.id, pr.titre, pr.prix, q, left(nullif(l->>'texte', ''), 120));
v_total := v_total + pr.prix * q;
IF pr.stock - q <= pr.seuil_alerte THEN
INSERT INTO public.notifications(destinataire_id, message, commande_id) SELECT id, 'Stock minimal atteint : ' || pr.titre || ' (' || (pr.stock - q) || ' restant)', v_id FROM public.profiles WHERE role IN ('admin','gestionnaire') AND entreprise_id = p_entreprise;
END IF;
END LOOP;
UPDATE public.commandes SET total = v_total + v_frais WHERE id = v_id;
INSERT INTO public.notifications(destinataire_id, message, commande_id) SELECT id, 'Nouvelle commande n° ' || v_num || ' (réf. ' || v_ref || ') de ' || trim(p_nom) || ' : ' || (v_total + v_frais) || ' FCFA (' || p_paiement || ', ' || p_mode || ')', v_id FROM public.profiles WHERE role IN ('admin','gestionnaire') AND entreprise_id = p_entreprise;
RETURN v_ref;
END $$;

CREATE OR REPLACE FUNCTION public.voir_commande(p_reference text, p_tel text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
r jsonb;
BEGIN
SELECT jsonb_build_object('id', c.id, 'entreprise_id', c.entreprise_id, 'numero', c.numero, 'reference', c.reference, 'nom_client', c.nom_client, 'telephone', c.telephone, 'adresse', c.adresse, 'total', c.total, 'frais', c.frais, 'paiement', c.paiement, 'mode', c.mode, 'statut', c.statut, 'created_at', c.created_at, 'lignes_commande', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'titre', l.titre, 'prix', l.prix, 'quantite', l.quantite, 'personnalisation', l.personnalisation)), '[]'::jsonb) FROM public.lignes_commande l WHERE l.commande_id = c.id)) INTO r FROM public.commandes c WHERE c.reference = upper(trim(p_reference)) AND right(regexp_replace(c.telephone, '\D', '', 'g'), 8) = right(regexp_replace(coalesce(p_tel, ''), '\D', '', 'g'), 8);
RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.notifier_vocal() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
INSERT INTO public.notifications(destinataire_id, message) SELECT id, 'Nouveau message vocal de ' || new.nom || ' (' || new.telephone || ')' FROM public.profiles WHERE role IN ('admin','gestionnaire') AND entreprise_id = new.entreprise_id;
RETURN new;
END $$;

DROP TRIGGER IF EXISTS messages_vocaux_notif ON public.messages_vocaux;
CREATE TRIGGER messages_vocaux_notif AFTER INSERT ON public.messages_vocaux FOR EACH ROW EXECUTE FUNCTION public.notifier_vocal();

CREATE OR REPLACE FUNCTION public.envoyer_push() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
v_url text;
v_secret text;
BEGIN
SELECT valeur INTO v_url FROM public.secrets_serveur WHERE cle = 'push_url';
SELECT valeur INTO v_secret FROM public.secrets_serveur WHERE cle = 'push_secret';
IF v_url IS NOT NULL AND v_secret IS NOT NULL THEN
PERFORM net.http_post(url := v_url, headers := jsonb_build_object('Content-Type', 'application/json', 'x-secret', v_secret), body := jsonb_build_object('user_id', new.destinataire_id, 'message', new.message));
END IF;
RETURN new;
EXCEPTION WHEN OTHERS THEN
RETURN new;
END $$;

DROP TRIGGER IF EXISTS notifications_push ON public.notifications;
CREATE TRIGGER notifications_push AFTER INSERT ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.envoyer_push();

CREATE OR REPLACE FUNCTION public.rappeler_traitement() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
DELETE FROM public.notifications WHERE message LIKE '⏰%';
INSERT INTO public.notifications(destinataire_id, message) SELECT p.id, '⏰ ' || c.n || ' commande(s) en attente de traitement' FROM public.profiles p JOIN (SELECT entreprise_id, count(*) AS n FROM public.commandes WHERE statut = 'en attente' AND created_at < now() - interval '2 minutes' GROUP BY entreprise_id) c ON c.entreprise_id = p.entreprise_id WHERE p.role IN ('admin','gestionnaire');
IF extract(minute FROM now())::integer % 30 < 2 THEN
INSERT INTO public.notifications(destinataire_id, message) SELECT p.id, '⏰ ' || s.n || ' produit(s) au stock minimal' FROM public.profiles p JOIN (SELECT entreprise_id, count(*) AS n FROM public.produits WHERE actif AND stock <= seuil_alerte GROUP BY entreprise_id) s ON s.entreprise_id = p.entreprise_id WHERE p.role IN ('admin','gestionnaire');
END IF;
DELETE FROM public.notifications WHERE created_at < now() - interval '14 days';
END $$;

CREATE OR REPLACE FUNCTION public.notifier_statut() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
IF new.statut IS DISTINCT FROM old.statut AND new.client_id IS NOT NULL THEN
INSERT INTO public.notifications(destinataire_id, message, commande_id) VALUES (new.client_id, 'Votre commande n° ' || new.numero || ' est maintenant : ' || new.statut, new.id);
END IF;
RETURN new;
END $$;

DROP TRIGGER IF EXISTS commandes_statut_notif ON public.commandes;
CREATE TRIGGER commandes_statut_notif AFTER UPDATE OF statut ON public.commandes FOR EACH ROW EXECUTE FUNCTION public.notifier_statut();

CREATE OR REPLACE FUNCTION public.changer_type_entreprise(p_entreprise uuid, p_type text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
IF NOT public.est_super() THEN RAISE EXCEPTION 'Réservé à l’administrateur général'; END IF;
UPDATE public.entreprises SET type = p_type WHERE id = p_entreprise;
DELETE FROM public.categories c WHERE c.entreprise_id = p_entreprise AND NOT EXISTS (SELECT 1 FROM public.produits p WHERE p.categorie_id = c.id);
INSERT INTO public.categories(nom, entreprise_id) SELECT unnest(public.categories_modele(p_type)), p_entreprise ON CONFLICT (entreprise_id, nom) DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.ajuster_stock_statut() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
IF new.statut = 'annulée' AND old.statut <> 'annulée' THEN
UPDATE public.produits p SET stock = p.stock + l.quantite FROM public.lignes_commande l WHERE l.commande_id = new.id AND l.produit_id = p.id;
ELSIF old.statut = 'annulée' AND new.statut <> 'annulée' THEN
IF EXISTS (SELECT 1 FROM public.lignes_commande l JOIN public.produits p ON p.id = l.produit_id WHERE l.commande_id = new.id AND p.stock < l.quantite) THEN RAISE EXCEPTION 'Stock insuffisant pour réactiver cette commande'; END IF;
UPDATE public.produits p SET stock = p.stock - l.quantite FROM public.lignes_commande l WHERE l.commande_id = new.id AND l.produit_id = p.id;
END IF;
RETURN new;
END $$;

DROP TRIGGER IF EXISTS commandes_stock ON public.commandes;
CREATE TRIGGER commandes_stock BEFORE UPDATE OF statut ON public.commandes FOR EACH ROW EXECUTE FUNCTION public.ajuster_stock_statut();

CREATE OR REPLACE FUNCTION public.restituer_stock_suppression() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
IF old.statut NOT IN ('annulée','livrée') THEN
UPDATE public.produits p SET stock = p.stock + l.quantite FROM public.lignes_commande l WHERE l.commande_id = old.id AND l.produit_id = p.id;
END IF;
RETURN old;
END $$;

DROP TRIGGER IF EXISTS commandes_stock_suppr ON public.commandes;
CREATE TRIGGER commandes_stock_suppr BEFORE DELETE ON public.commandes FOR EACH ROW EXECUTE FUNCTION public.restituer_stock_suppression();

CREATE OR REPLACE FUNCTION public.tester_alerte() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
INSERT INTO public.notifications(destinataire_id, message) VALUES (auth.uid(), '🔔 Test d’alerte : si vous lisez ceci, tout fonctionne');
END $$;

CREATE OR REPLACE FUNCTION public.reinitialiser_mot_de_passe(p_email text, p_mdp text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
v_user uuid;
v_ent uuid;
v_role text;
BEGIN
IF length(coalesce(p_mdp, '')) < 6 THEN RAISE EXCEPTION 'Mot de passe trop court (6 caractères minimum)'; END IF;
SELECT u.id, p.entreprise_id, p.role INTO v_user, v_ent, v_role FROM auth.users u LEFT JOIN public.profiles p ON p.id = u.id WHERE lower(u.email) = lower(trim(p_email));
IF v_user IS NULL THEN RAISE EXCEPTION 'Aucun compte avec cet e-mail'; END IF;
IF v_role = 'superadmin' AND NOT public.est_super() THEN RAISE EXCEPTION 'Non autorisé'; END IF;
IF NOT (public.est_super() OR (v_ent IS NOT NULL AND public.est_admin_de(v_ent))) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
UPDATE auth.users SET encrypted_password = extensions.crypt(p_mdp, extensions.gen_salt('bf')), updated_at = now() WHERE id = v_user;
END $$;

ALTER TABLE public.entreprises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.produits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commandes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lignes_commande ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parametres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publicites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boutiques ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages_vocaux ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_abonnements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secrets_serveur ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modeles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS entreprises_lecture ON public.entreprises;
CREATE POLICY entreprises_lecture ON public.entreprises FOR SELECT TO anon, authenticated USING (actif OR public.est_gestion_de(id));
DROP POLICY IF EXISTS entreprises_ajout ON public.entreprises;
CREATE POLICY entreprises_ajout ON public.entreprises FOR INSERT TO authenticated WITH CHECK (public.est_super());
DROP POLICY IF EXISTS entreprises_modif ON public.entreprises;
CREATE POLICY entreprises_modif ON public.entreprises FOR UPDATE TO authenticated USING (public.est_admin_de(id)) WITH CHECK (public.est_admin_de(id));
DROP POLICY IF EXISTS entreprises_suppr ON public.entreprises;
CREATE POLICY entreprises_suppr ON public.entreprises FOR DELETE TO authenticated USING (public.est_super());
DROP POLICY IF EXISTS profiles_lecture ON public.profiles;
CREATE POLICY profiles_lecture ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid() OR public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS profiles_modif_soi ON public.profiles;
CREATE POLICY profiles_modif_soi ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid() AND role = public.mon_role() AND entreprise_id IS NOT DISTINCT FROM public.mon_entreprise());
DROP POLICY IF EXISTS profiles_modif_admin ON public.profiles;
CREATE POLICY profiles_modif_admin ON public.profiles FOR UPDATE TO authenticated USING (public.est_admin_de(entreprise_id)) WITH CHECK (public.est_admin_de(entreprise_id) AND role <> 'superadmin');
DROP POLICY IF EXISTS categories_lecture ON public.categories;
CREATE POLICY categories_lecture ON public.categories FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS categories_gestion ON public.categories;
CREATE POLICY categories_gestion ON public.categories FOR ALL TO authenticated USING (public.est_gestion_de(entreprise_id)) WITH CHECK (public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS produits_lecture ON public.produits;
CREATE POLICY produits_lecture ON public.produits FOR SELECT TO anon, authenticated USING (actif OR public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS produits_gestion ON public.produits;
CREATE POLICY produits_gestion ON public.produits FOR ALL TO authenticated USING (public.est_gestion_de(entreprise_id)) WITH CHECK (public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS commandes_lecture ON public.commandes;
CREATE POLICY commandes_lecture ON public.commandes FOR SELECT TO authenticated USING (public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS commandes_modif ON public.commandes;
CREATE POLICY commandes_modif ON public.commandes FOR UPDATE TO authenticated USING (public.est_gestion_de(entreprise_id)) WITH CHECK (public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS commandes_suppr ON public.commandes;
CREATE POLICY commandes_suppr ON public.commandes FOR DELETE TO authenticated USING (public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS lignes_lecture ON public.lignes_commande;
CREATE POLICY lignes_lecture ON public.lignes_commande FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.commandes c WHERE c.id = commande_id AND public.est_gestion_de(c.entreprise_id)));
DROP POLICY IF EXISTS parametres_lecture ON public.parametres;
CREATE POLICY parametres_lecture ON public.parametres FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS parametres_modif ON public.parametres;
CREATE POLICY parametres_modif ON public.parametres FOR UPDATE TO authenticated USING (public.est_super()) WITH CHECK (public.est_super());
DROP POLICY IF EXISTS parametres_ajout ON public.parametres;
CREATE POLICY parametres_ajout ON public.parametres FOR INSERT TO authenticated WITH CHECK (public.est_super());
DROP POLICY IF EXISTS publicites_lecture ON public.publicites;
CREATE POLICY publicites_lecture ON public.publicites FOR SELECT TO anon, authenticated USING (actif OR public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS publicites_gestion ON public.publicites;
CREATE POLICY publicites_gestion ON public.publicites FOR ALL TO authenticated USING (public.est_gestion_de(entreprise_id)) WITH CHECK (public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS boutiques_lecture ON public.boutiques;
CREATE POLICY boutiques_lecture ON public.boutiques FOR SELECT TO anon, authenticated USING (actif OR public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS boutiques_gestion ON public.boutiques;
CREATE POLICY boutiques_gestion ON public.boutiques FOR ALL TO authenticated USING (public.est_gestion_de(entreprise_id)) WITH CHECK (public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS vocaux_envoi ON public.messages_vocaux;
CREATE POLICY vocaux_envoi ON public.messages_vocaux FOR INSERT TO anon, authenticated WITH CHECK (entreprise_id IS NOT NULL AND length(trim(nom)) > 0 AND length(regexp_replace(telephone, '\D', '', 'g')) >= 8 AND length(audio_path) > 0);
DROP POLICY IF EXISTS vocaux_lecture ON public.messages_vocaux;
CREATE POLICY vocaux_lecture ON public.messages_vocaux FOR SELECT TO authenticated USING (public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS vocaux_modif ON public.messages_vocaux;
CREATE POLICY vocaux_modif ON public.messages_vocaux FOR UPDATE TO authenticated USING (public.est_gestion_de(entreprise_id)) WITH CHECK (public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS vocaux_suppr ON public.messages_vocaux;
CREATE POLICY vocaux_suppr ON public.messages_vocaux FOR DELETE TO authenticated USING (public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS push_perso ON public.push_abonnements;
CREATE POLICY push_perso ON public.push_abonnements FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS modeles_lecture ON public.modeles;
CREATE POLICY modeles_lecture ON public.modeles FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS modeles_gestion ON public.modeles;
CREATE POLICY modeles_gestion ON public.modeles FOR ALL TO authenticated USING (public.est_super()) WITH CHECK (public.est_super());
DROP POLICY IF EXISTS notifs_lecture ON public.notifications;
CREATE POLICY notifs_lecture ON public.notifications FOR SELECT TO authenticated USING (destinataire_id = auth.uid());
DROP POLICY IF EXISTS notifs_modif ON public.notifications;
CREATE POLICY notifs_modif ON public.notifications FOR UPDATE TO authenticated USING (destinataire_id = auth.uid()) WITH CHECK (destinataire_id = auth.uid());
DROP POLICY IF EXISTS notifs_suppr ON public.notifications;
CREATE POLICY notifs_suppr ON public.notifications FOR DELETE TO authenticated USING (destinataire_id = auth.uid());
DROP POLICY IF EXISTS boutique_lecture ON storage.objects;
CREATE POLICY boutique_lecture ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'boutique');
DROP POLICY IF EXISTS boutique_envoi ON storage.objects;
CREATE POLICY boutique_envoi ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'boutique' AND public.est_gestion_dossier((storage.foldername(name))[1]));
DROP POLICY IF EXISTS boutique_modif ON storage.objects;
CREATE POLICY boutique_modif ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'boutique' AND public.est_gestion_dossier((storage.foldername(name))[1]));
DROP POLICY IF EXISTS boutique_suppr ON storage.objects;
CREATE POLICY boutique_suppr ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'boutique' AND public.est_gestion_dossier((storage.foldername(name))[1]));
DROP POLICY IF EXISTS stockage_vocaux_envoi ON storage.objects;
CREATE POLICY stockage_vocaux_envoi ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'vocaux');
DROP POLICY IF EXISTS stockage_vocaux_lecture ON storage.objects;
CREATE POLICY stockage_vocaux_lecture ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'vocaux' AND public.est_gestion_dossier((storage.foldername(name))[1]));
DROP POLICY IF EXISTS stockage_vocaux_suppr ON storage.objects;
CREATE POLICY stockage_vocaux_suppr ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'vocaux' AND public.est_gestion_dossier((storage.foldername(name))[1]));

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.entreprises, public.categories, public.produits, public.parametres, public.publicites, public.boutiques TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.entreprises, public.categories, public.produits, public.publicites, public.boutiques, public.push_abonnements TO authenticated;
GRANT SELECT ON public.parametres, public.lignes_commande TO authenticated;
GRANT INSERT, UPDATE ON public.parametres TO authenticated;
GRANT SELECT ON public.modeles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.modeles TO authenticated;
GRANT SELECT, UPDATE ON public.profiles, public.commandes, public.notifications TO authenticated;
GRANT DELETE ON public.commandes, public.notifications TO authenticated;
GRANT INSERT ON public.messages_vocaux TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.messages_vocaux TO authenticated;

DO $$
BEGIN
IF to_regprocedure('public.commander_client(uuid,text,text,text,jsonb,text,text)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.commander_client(uuid,text,text,text,jsonb,text,text) TO anon, authenticated;
END IF;
IF to_regprocedure('public.voir_commande(text,text)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.voir_commande(text,text) TO anon, authenticated;
END IF;
IF to_regprocedure('public.creer_entreprise(text,text,text,text)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.creer_entreprise(text,text,text,text) TO authenticated;
END IF;
IF to_regprocedure('public.affecter_utilisateur(text,uuid,text)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.affecter_utilisateur(text,uuid,text) TO authenticated;
END IF;
IF to_regprocedure('public.changer_type_entreprise(uuid,text)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.changer_type_entreprise(uuid,text) TO authenticated;
END IF;
IF to_regprocedure('public.tester_alerte()') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.tester_alerte() TO authenticated;
END IF;
IF to_regprocedure('public.reinitialiser_mot_de_passe(text,text)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.reinitialiser_mot_de_passe(text,text) TO authenticated;
END IF;
IF to_regprocedure('public.mon_role()') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.mon_role() TO anon, authenticated;
END IF;
IF to_regprocedure('public.mon_entreprise()') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.mon_entreprise() TO anon, authenticated;
END IF;
IF to_regprocedure('public.est_super()') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.est_super() TO anon, authenticated;
END IF;
IF to_regprocedure('public.est_gestion()') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.est_gestion() TO anon, authenticated;
END IF;
IF to_regprocedure('public.est_gestion_de(uuid)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.est_gestion_de(uuid) TO anon, authenticated;
END IF;
IF to_regprocedure('public.est_admin_de(uuid)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.est_admin_de(uuid) TO anon, authenticated;
END IF;
IF to_regprocedure('public.est_gestion_dossier(text)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.est_gestion_dossier(text) TO anon, authenticated;
END IF;
END $$;

DO $$
BEGIN
IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications') THEN
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
END IF;
END $$;

DO $$
BEGIN
CREATE EXTENSION IF NOT EXISTS pg_net;
EXCEPTION WHEN OTHERS THEN
NULL;
END $$;

DO $$
BEGIN
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
PERFORM cron.schedule('rappel-traitement', '*/2 * * * *', 'SELECT public.rappeler_traitement()');
EXCEPTION WHEN OTHERS THEN
NULL;
END $$;

DO $$
BEGIN
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
EXCEPTION WHEN OTHERS THEN
NULL;
END $$;

INSERT INTO storage.buckets (id, name, public) VALUES ('boutique', 'boutique', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('vocaux', 'vocaux', false, 3000000, ARRAY['audio/webm','audio/mp4','audio/ogg','audio/mpeg','audio/aac']) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.entreprises(nom, slug, type) SELECT 'Librairie', 'librairie', 'librairie' WHERE NOT EXISTS (SELECT 1 FROM public.entreprises);
UPDATE public.entreprises e SET nom = coalesce((SELECT valeur FROM public.parametres WHERE cle = 'nom'), e.nom), slogan = (SELECT valeur FROM public.parametres WHERE cle = 'slogan'), ville = (SELECT valeur FROM public.parametres WHERE cle = 'ville'), whatsapp = (SELECT valeur FROM public.parametres WHERE cle = 'whatsapp'), paiement_numero = (SELECT valeur FROM public.parametres WHERE cle = 'paiementNumero'), theme = coalesce((SELECT valeur FROM public.parametres WHERE cle = 'theme'), e.theme), logo = (SELECT valeur FROM public.parametres WHERE cle = 'logo'), frais_livraison = coalesce((SELECT valeur::integer FROM public.parametres WHERE cle = 'frais_livraison'), e.frais_livraison) WHERE e.slug = 'librairie' AND e.slogan IS NULL AND e.logo IS NULL;
UPDATE public.categories SET entreprise_id = (SELECT id FROM public.entreprises WHERE slug = 'librairie') WHERE entreprise_id IS NULL;
UPDATE public.produits SET entreprise_id = (SELECT id FROM public.entreprises WHERE slug = 'librairie') WHERE entreprise_id IS NULL;
UPDATE public.commandes SET entreprise_id = (SELECT id FROM public.entreprises WHERE slug = 'librairie') WHERE entreprise_id IS NULL;
UPDATE public.publicites SET entreprise_id = (SELECT id FROM public.entreprises WHERE slug = 'librairie') WHERE entreprise_id IS NULL;
UPDATE public.boutiques SET entreprise_id = (SELECT id FROM public.entreprises WHERE slug = 'librairie') WHERE entreprise_id IS NULL;
UPDATE public.messages_vocaux SET entreprise_id = (SELECT id FROM public.entreprises WHERE slug = 'librairie') WHERE entreprise_id IS NULL;
UPDATE public.commandes SET reference = upper(substr(md5(id::text), 1, 6)) WHERE reference IS NULL;
INSERT INTO public.profiles(id, nom, role) SELECT id, '', 'superadmin' FROM auth.users WHERE lower(email) = 'faroukoutarimahamane0409@gmail.com' ON CONFLICT (id) DO UPDATE SET role = 'superadmin', entreprise_id = NULL;
UPDATE public.profiles SET entreprise_id = (SELECT id FROM public.entreprises WHERE slug = 'librairie') WHERE entreprise_id IS NULL AND role IN ('admin','gestionnaire');

INSERT INTO public.categories(nom, entreprise_id) SELECT v.nom, e.id FROM (VALUES ('Cahiers et papeterie'), ('Stylos et écriture'), ('Cachets et tampons'), ('Livres scolaires'), ('Fournitures de bureau')) AS v(nom) CROSS JOIN (SELECT id FROM public.entreprises WHERE slug = 'librairie') e ON CONFLICT (entreprise_id, nom) DO NOTHING;
INSERT INTO public.produits(titre, prix, stock, categorie_id, personnalisable, entreprise_id) SELECT v.titre, v.prix, v.stock, c.id, v.perso, c.entreprise_id FROM (VALUES ('Cahier 96 pages', 300, 100, 'Cahiers et papeterie', false), ('Stylo à bille bleu', 100, 200, 'Stylos et écriture', false), ('Boîte de 12 stylos', 1000, 40, 'Stylos et écriture', false), ('Cachet personnalisé (texte au choix)', 3500, 50, 'Cachets et tampons', true), ('Cachet dateur', 2500, 30, 'Cachets et tampons', false), ('Encre pour tampon', 800, 40, 'Cachets et tampons', false), ('Règle 30 cm', 200, 80, 'Fournitures de bureau', false)) AS v(titre, prix, stock, cat, perso) JOIN public.categories c ON c.nom = v.cat AND c.entreprise_id = (SELECT id FROM public.entreprises WHERE slug = 'librairie') ON CONFLICT (entreprise_id, titre) DO NOTHING;
INSERT INTO public.publicites(titre, texte, entreprise_id) SELECT 'Cachets personnalisés', 'Votre cachet prêt vite. Commandez dès maintenant !', id FROM public.entreprises WHERE slug = 'librairie' AND NOT EXISTS (SELECT 1 FROM public.publicites);
INSERT INTO public.modeles(type, nom, icone, perso, exemple, placeholder_perso, slogan, categories) VALUES ('librairie', 'Librairie', '✏️', '🔏', 'deux cahiers et un cachet', 'Texte à mettre sur le cachet', 'Cahiers, stylos, cachets et livres, livrés chez vous.', 'Cahiers et papeterie|Stylos et écriture|Cachets et tampons|Livres scolaires'), ('patisserie', 'Gâteaux et pâtisserie', '🎂', '🎂', 'deux gâteaux au chocolat et un jus', 'Message à écrire sur le gâteau (ex. Joyeux anniversaire)', 'Gâteaux et pâtisseries frais, livrés chez vous.', 'Gâteaux|Pâtisseries|Boissons'), ('restaurant', 'Restaurant', '🍽️', '📝', 'deux riz au poulet et un jus', 'Précisions (ex. sans piment)', 'Vos plats préférés, livrés chez vous.', 'Plats|Boissons|Desserts'), ('pharmacie', 'Pharmacie', '💊', '📝', 'deux boîtes de paracétamol', 'Précisions (ex. dosage, ordonnance)', 'Vos médicaments, livrés chez vous.', 'Médicaments|Hygiène et soins|Bébé et maternité|Matériel médical'), ('autre', 'Autre', '🛍️', '📝', 'deux produits', 'Précisions pour ce produit', 'Commandez en ligne, livré chez vous.', 'Produits') ON CONFLICT (type) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.blocages (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), entreprise_id uuid REFERENCES public.entreprises(id) ON DELETE CASCADE, tel text, appareil text, nom text, raison text, created_at timestamptz NOT NULL DEFAULT now());

ALTER TABLE public.commandes ADD COLUMN IF NOT EXISTS vendeur_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.commandes ADD COLUMN IF NOT EXISTS synchro_id uuid;
ALTER TABLE public.commandes ADD COLUMN IF NOT EXISTS appareil text;
ALTER TABLE public.messages_vocaux ADD COLUMN IF NOT EXISTS appareil text;
CREATE UNIQUE INDEX IF NOT EXISTS commandes_synchro_uq ON public.commandes(synchro_id);
CREATE UNIQUE INDEX IF NOT EXISTS blocages_tel_uq ON public.blocages(entreprise_id, tel);
CREATE UNIQUE INDEX IF NOT EXISTS blocages_appareil_uq ON public.blocages(entreprise_id, appareil);
CREATE INDEX IF NOT EXISTS idx_commandes_appareil ON public.commandes(appareil, created_at DESC);

DROP FUNCTION IF EXISTS public.commander_client(uuid,text,text,text,jsonb,text,text);

CREATE OR REPLACE FUNCTION public.norm_tel(t text) RETURNS text LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
RETURN right(regexp_replace(coalesce(t, ''), '\D', '', 'g'), 8);
END $$;

CREATE OR REPLACE FUNCTION public.est_bloque(p_entreprise uuid, p_tel text, p_appareil text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
RETURN EXISTS (SELECT 1 FROM public.blocages b WHERE (b.entreprise_id = p_entreprise OR b.entreprise_id IS NULL) AND ((b.tel IS NOT NULL AND length(public.norm_tel(p_tel)) >= 8 AND b.tel = public.norm_tel(p_tel)) OR (b.appareil IS NOT NULL AND coalesce(p_appareil, '') <> '' AND b.appareil = p_appareil)));
END $$;

CREATE OR REPLACE FUNCTION public.est_personnel_de(e uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
RETURN coalesce((SELECT role = 'superadmin' OR (role IN ('admin','gestionnaire','vendeur') AND entreprise_id = e) FROM public.profiles WHERE id = auth.uid()), false);
END $$;

CREATE OR REPLACE FUNCTION public.bloquer_contact(p_entreprise uuid, p_tel text, p_appareil text, p_nom text, p_raison text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
IF NOT public.est_gestion_de(p_entreprise) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
IF length(public.norm_tel(p_tel)) >= 8 THEN
INSERT INTO public.blocages(entreprise_id, tel, nom, raison) VALUES (p_entreprise, public.norm_tel(p_tel), p_nom, p_raison) ON CONFLICT DO NOTHING;
END IF;
IF coalesce(p_appareil, '') <> '' THEN
INSERT INTO public.blocages(entreprise_id, appareil, nom, raison) VALUES (p_entreprise, p_appareil, p_nom, p_raison) ON CONFLICT DO NOTHING;
END IF;
END $$;

CREATE OR REPLACE FUNCTION public.commander_client(p_entreprise uuid, p_nom text, p_tel text, p_adresse text, p_lignes jsonb, p_paiement text, p_mode text, p_appareil text DEFAULT NULL) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
l jsonb;
pr public.produits;
v_id uuid;
v_num integer;
v_ref text;
v_total integer := 0;
v_frais integer := 0;
q integer;
BEGIN
IF NOT EXISTS (SELECT 1 FROM public.entreprises WHERE id = p_entreprise AND actif) THEN RAISE EXCEPTION 'Boutique indisponible'; END IF;
IF public.est_bloque(p_entreprise, p_tel, p_appareil) THEN RAISE EXCEPTION 'Vous ne pouvez pas commander dans cette boutique.'; END IF;
IF (SELECT count(*) FROM public.commandes WHERE entreprise_id = p_entreprise AND mode <> 'boutique' AND created_at > now() - interval '1 hour' AND (public.norm_tel(telephone) = public.norm_tel(p_tel) OR (coalesce(p_appareil, '') <> '' AND appareil = p_appareil))) >= 5 THEN RAISE EXCEPTION 'Trop de commandes en peu de temps. Réessayez plus tard.'; END IF;
IF coalesce(trim(p_nom), '') = '' THEN RAISE EXCEPTION 'Nom requis'; END IF;
IF length(regexp_replace(coalesce(p_tel, ''), '\D', '', 'g')) < 8 THEN RAISE EXCEPTION 'Numéro de téléphone invalide'; END IF;
IF jsonb_typeof(p_lignes) <> 'array' OR jsonb_array_length(p_lignes) = 0 THEN RAISE EXCEPTION 'Panier vide'; END IF;
IF jsonb_array_length(p_lignes) > 30 THEN RAISE EXCEPTION 'Panier trop grand'; END IF;
IF p_mode NOT IN ('livraison','retrait') THEN RAISE EXCEPTION 'Mode de livraison invalide'; END IF;
IF NOT (p_paiement = ANY(public.liste_paiements())) THEN RAISE EXCEPTION 'Mode de paiement invalide'; END IF;
IF p_mode = 'livraison' AND coalesce(p_adresse, '') = '' THEN RAISE EXCEPTION 'Adresse de livraison requise'; END IF;
IF p_mode = 'livraison' THEN SELECT frais_livraison INTO v_frais FROM public.entreprises WHERE id = p_entreprise; END IF;
LOOP
v_ref := upper(substr(md5(gen_random_uuid()::text), 1, 6));
EXIT WHEN NOT EXISTS (SELECT 1 FROM public.commandes WHERE reference = v_ref);
END LOOP;
INSERT INTO public.commandes(entreprise_id, client_id, nom_client, telephone, adresse, total, paiement, mode, frais, reference, appareil) VALUES (p_entreprise, NULL, trim(p_nom), trim(p_tel), coalesce(p_adresse, ''), 0, p_paiement, p_mode, v_frais, v_ref, nullif(left(p_appareil, 64), '')) RETURNING id, numero INTO v_id, v_num;
FOR l IN SELECT * FROM jsonb_array_elements(p_lignes) LOOP
q := (l->>'quantite')::integer;
SELECT * INTO pr FROM public.produits WHERE id = (l->>'produit_id')::uuid AND actif AND entreprise_id = p_entreprise FOR UPDATE;
IF NOT FOUND OR q < 1 OR q > 100 OR pr.stock < q THEN RAISE EXCEPTION 'Stock insuffisant'; END IF;
UPDATE public.produits SET stock = stock - q WHERE id = pr.id;
INSERT INTO public.lignes_commande(commande_id, produit_id, titre, prix, quantite, personnalisation) VALUES (v_id, pr.id, pr.titre, pr.prix, q, left(nullif(l->>'texte', ''), 120));
v_total := v_total + pr.prix * q;
IF pr.stock - q <= pr.seuil_alerte THEN
INSERT INTO public.notifications(destinataire_id, message, commande_id) SELECT id, 'Stock minimal atteint : ' || pr.titre || ' (' || (pr.stock - q) || ' restant)', v_id FROM public.profiles WHERE role IN ('admin','gestionnaire') AND entreprise_id = p_entreprise;
END IF;
END LOOP;
UPDATE public.commandes SET total = v_total + v_frais WHERE id = v_id;
INSERT INTO public.notifications(destinataire_id, message, commande_id) SELECT id, 'Nouvelle commande n° ' || v_num || ' (réf. ' || v_ref || ') de ' || trim(p_nom) || ' : ' || (v_total + v_frais) || ' FCFA (' || p_paiement || ', ' || p_mode || ')', v_id FROM public.profiles WHERE role IN ('admin','gestionnaire') AND entreprise_id = p_entreprise;
RETURN v_ref;
END $$;

CREATE OR REPLACE FUNCTION public.vendre_en_boutique(p_entreprise uuid, p_synchro uuid, p_reference text, p_nom text, p_tel text, p_paiement text, p_lignes jsonb, p_date timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
l jsonb;
pr public.produits;
v_id uuid;
v_num integer;
v_ref text;
v_total integer := 0;
q integer;
BEGIN
IF NOT public.est_personnel_de(p_entreprise) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
SELECT id, numero, reference, total INTO v_id, v_num, v_ref, v_total FROM public.commandes WHERE synchro_id = p_synchro;
IF FOUND THEN RETURN jsonb_build_object('numero', v_num, 'reference', v_ref, 'total', v_total, 'deja', true); END IF;
v_total := 0;
IF jsonb_typeof(p_lignes) <> 'array' OR jsonb_array_length(p_lignes) = 0 THEN RAISE EXCEPTION 'Vente vide'; END IF;
IF NOT (p_paiement = 'Espèces' OR p_paiement = ANY(public.liste_paiements())) THEN RAISE EXCEPTION 'Mode de paiement invalide'; END IF;
v_ref := upper(left(regexp_replace(coalesce(p_reference, ''), '[^A-Za-z0-9]', '', 'g'), 6));
IF length(v_ref) < 6 OR EXISTS (SELECT 1 FROM public.commandes WHERE reference = v_ref) THEN
LOOP
v_ref := upper(substr(md5(gen_random_uuid()::text), 1, 6));
EXIT WHEN NOT EXISTS (SELECT 1 FROM public.commandes WHERE reference = v_ref);
END LOOP;
END IF;
INSERT INTO public.commandes(entreprise_id, client_id, vendeur_id, synchro_id, nom_client, telephone, adresse, total, statut, paiement, mode, frais, reference, created_at) VALUES (p_entreprise, NULL, auth.uid(), p_synchro, coalesce(nullif(trim(p_nom), ''), 'Client comptoir'), coalesce(trim(p_tel), ''), '', 0, 'livrée', p_paiement, 'boutique', 0, v_ref, least(coalesce(p_date, now()), now())) RETURNING id, numero INTO v_id, v_num;
FOR l IN SELECT * FROM jsonb_array_elements(p_lignes) LOOP
q := (l->>'quantite')::integer;
IF q < 1 OR q > 1000 THEN RAISE EXCEPTION 'Quantité invalide'; END IF;
SELECT * INTO pr FROM public.produits WHERE id = (l->>'produit_id')::uuid AND entreprise_id = p_entreprise FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Produit introuvable'; END IF;
UPDATE public.produits SET stock = greatest(stock - q, 0) WHERE id = pr.id;
INSERT INTO public.lignes_commande(commande_id, produit_id, titre, prix, quantite, personnalisation) VALUES (v_id, pr.id, pr.titre, pr.prix, q, left(nullif(l->>'texte', ''), 120));
v_total := v_total + pr.prix * q;
IF greatest(pr.stock - q, 0) <= pr.seuil_alerte THEN
INSERT INTO public.notifications(destinataire_id, message, commande_id) SELECT id, 'Stock minimal atteint : ' || pr.titre || ' (' || greatest(pr.stock - q, 0) || ' restant)', v_id FROM public.profiles WHERE role IN ('admin','gestionnaire') AND entreprise_id = p_entreprise;
END IF;
END LOOP;
UPDATE public.commandes SET total = v_total WHERE id = v_id;
RETURN jsonb_build_object('numero', v_num, 'reference', v_ref, 'total', v_total, 'deja', false);
END $$;

CREATE OR REPLACE FUNCTION public.affecter_utilisateur(p_email text, p_entreprise uuid, p_role text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
v_user uuid;
v_ent uuid;
v_r text;
BEGIN
IF NOT public.est_admin_de(p_entreprise) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
IF p_role NOT IN ('vendeur','gestionnaire','admin') THEN RAISE EXCEPTION 'Rôle invalide'; END IF;
SELECT id INTO v_user FROM auth.users WHERE lower(email) = lower(trim(p_email));
IF v_user IS NOT NULL THEN
SELECT role, entreprise_id INTO v_r, v_ent FROM public.profiles WHERE id = v_user;
IF v_r = 'superadmin' THEN RAISE EXCEPTION 'Compte protégé'; END IF;
IF v_ent IS NOT NULL AND v_ent <> p_entreprise AND v_r IN ('admin','gestionnaire') AND NOT public.est_super() THEN RAISE EXCEPTION 'Cet utilisateur appartient à une autre entreprise'; END IF;
INSERT INTO public.profiles(id, role, entreprise_id) VALUES (v_user, p_role, p_entreprise) ON CONFLICT (id) DO UPDATE SET role = excluded.role, entreprise_id = excluded.entreprise_id;
RETURN 'affecté';
END IF;
INSERT INTO public.invitations(email, entreprise_id, role) VALUES (lower(trim(p_email)), p_entreprise, p_role) ON CONFLICT (email) DO UPDATE SET entreprise_id = excluded.entreprise_id, role = excluded.role;
RETURN 'invité';
END $$;

ALTER TABLE public.blocages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS blocages_gestion ON public.blocages;
CREATE POLICY blocages_gestion ON public.blocages FOR ALL TO authenticated USING (public.est_gestion_de(entreprise_id)) WITH CHECK (public.est_gestion_de(entreprise_id));
DROP POLICY IF EXISTS commandes_vendeur ON public.commandes;
CREATE POLICY commandes_vendeur ON public.commandes FOR SELECT TO authenticated USING (vendeur_id = auth.uid());
DROP POLICY IF EXISTS lignes_vendeur ON public.lignes_commande;
CREATE POLICY lignes_vendeur ON public.lignes_commande FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.commandes c WHERE c.id = commande_id AND c.vendeur_id = auth.uid()));
DROP POLICY IF EXISTS vocaux_envoi ON public.messages_vocaux;
CREATE POLICY vocaux_envoi ON public.messages_vocaux FOR INSERT TO anon, authenticated WITH CHECK (entreprise_id IS NOT NULL AND length(trim(nom)) > 0 AND length(regexp_replace(telephone, '\D', '', 'g')) >= 8 AND length(audio_path) > 0 AND NOT public.est_bloque(entreprise_id, telephone, appareil));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.blocages TO authenticated;

DO $$
BEGIN
IF to_regprocedure('public.commander_client(uuid,text,text,text,jsonb,text,text,text)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.commander_client(uuid,text,text,text,jsonb,text,text,text) TO anon, authenticated;
END IF;
IF to_regprocedure('public.vendre_en_boutique(uuid,uuid,text,text,text,text,jsonb,timestamptz)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.vendre_en_boutique(uuid,uuid,text,text,text,text,jsonb,timestamptz) TO authenticated;
END IF;
IF to_regprocedure('public.bloquer_contact(uuid,text,text,text,text)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.bloquer_contact(uuid,text,text,text,text) TO authenticated;
END IF;
IF to_regprocedure('public.est_bloque(uuid,text,text)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.est_bloque(uuid,text,text) TO anon, authenticated;
END IF;
IF to_regprocedure('public.est_personnel_de(uuid)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.est_personnel_de(uuid) TO anon, authenticated;
END IF;
IF to_regprocedure('public.norm_tel(text)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.norm_tel(text) TO anon, authenticated;
END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.visites (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id text NOT NULL UNIQUE, entreprise_id uuid REFERENCES public.entreprises(id) ON DELETE CASCADE, appareil_id text, marque text, modele text, os text, navigateur text, memoire_go numeric, coeurs integer, ecran text, langue text, reseau text, stockage_utilise integer, stockage_quota integer, tas_js integer, installe boolean NOT NULL DEFAULT false, actions jsonb NOT NULL DEFAULT '{}'::jsonb, premiere_visite timestamptz NOT NULL DEFAULT now(), derniere_visite timestamptz NOT NULL DEFAULT now());

CREATE INDEX IF NOT EXISTS idx_visites_ent ON public.visites(entreprise_id, derniere_visite DESC);

CREATE OR REPLACE FUNCTION public.noter_visite(p_session text, p_entreprise uuid, p_infos jsonb, p_actions jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
IF coalesce(p_session, '') = '' OR length(p_session) > 64 THEN RETURN; END IF;
IF EXISTS (SELECT 1 FROM public.parametres WHERE cle = 'statistiques_visiteurs' AND valeur = '0') THEN RETURN; END IF;
INSERT INTO public.visites(session_id, entreprise_id, appareil_id, marque, modele, os, navigateur, memoire_go, coeurs, ecran, langue, reseau, stockage_utilise, stockage_quota, tas_js, installe, actions) VALUES (p_session, p_entreprise, left(p_infos->>'appareil_id', 64), left(p_infos->>'marque', 40), left(p_infos->>'modele', 60), left(p_infos->>'os', 40), left(p_infos->>'navigateur', 40), nullif(p_infos->>'memoire_go', '')::numeric, nullif(p_infos->>'coeurs', '')::integer, left(p_infos->>'ecran', 20), left(p_infos->>'langue', 20), left(p_infos->>'reseau', 20), nullif(p_infos->>'stockage_utilise', '')::integer, nullif(p_infos->>'stockage_quota', '')::integer, nullif(p_infos->>'tas_js', '')::integer, coalesce((p_infos->>'installe')::boolean, false), coalesce(p_actions, '{}'::jsonb)) ON CONFLICT (session_id) DO UPDATE SET actions = excluded.actions, derniere_visite = now(), stockage_utilise = excluded.stockage_utilise, tas_js = excluded.tas_js;
EXCEPTION WHEN OTHERS THEN
RETURN;
END $$;

ALTER TABLE public.visites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS visites_super ON public.visites;
CREATE POLICY visites_super ON public.visites FOR ALL TO authenticated USING (public.est_super()) WITH CHECK (public.est_super());

GRANT SELECT, DELETE ON public.visites TO authenticated;

DO $$
BEGIN
IF to_regprocedure('public.noter_visite(text,uuid,jsonb,jsonb)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.noter_visite(text,uuid,jsonb,jsonb) TO anon, authenticated;
END IF;
END $$;
