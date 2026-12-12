CREATE TABLE IF NOT EXISTS public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, nom text, telephone text, role text NOT NULL DEFAULT 'client', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.categories (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nom text NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS public.produits (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), titre text NOT NULL, description text, prix integer NOT NULL CHECK (prix >= 0), stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0), image_url text, categorie_id uuid REFERENCES public.categories(id) ON DELETE SET NULL, actif boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.commandes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), client_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL, nom_client text NOT NULL, telephone text NOT NULL, adresse text NOT NULL, total integer NOT NULL DEFAULT 0, statut text NOT NULL DEFAULT 'en attente', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.lignes_commande (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), commande_id uuid NOT NULL REFERENCES public.commandes(id) ON DELETE CASCADE, produit_id uuid REFERENCES public.produits(id) ON DELETE SET NULL, titre text NOT NULL, prix integer NOT NULL, quantite integer NOT NULL CHECK (quantite > 0));
CREATE TABLE IF NOT EXISTS public.notifications (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), destinataire_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, message text NOT NULL, commande_id uuid REFERENCES public.commandes(id) ON DELETE CASCADE, lue boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS telephone text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.produits ADD COLUMN IF NOT EXISTS actif boolean NOT NULL DEFAULT true;
ALTER TABLE public.produits ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.produits ADD COLUMN IF NOT EXISTS seuil_alerte integer NOT NULL DEFAULT 5;
ALTER TABLE public.produits ADD COLUMN IF NOT EXISTS personnalisable boolean NOT NULL DEFAULT false;
ALTER TABLE public.lignes_commande ADD COLUMN IF NOT EXISTS personnalisation text;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('client','gestionnaire','admin','vendeur'));
ALTER TABLE public.commandes DROP CONSTRAINT IF EXISTS commandes_statut_check;
ALTER TABLE public.commandes ADD CONSTRAINT commandes_statut_check CHECK (statut IN ('en attente','confirmée','livrée','annulée'));
CREATE UNIQUE INDEX IF NOT EXISTS produits_titre_uq ON public.produits(titre);
CREATE INDEX IF NOT EXISTS idx_notifications_dest ON public.notifications(destinataire_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_commandes_client ON public.commandes(client_id);

CREATE OR REPLACE FUNCTION public.mon_role() RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
RETURN (SELECT role FROM public.profiles WHERE id = auth.uid());
END $$;

CREATE OR REPLACE FUNCTION public.est_gestion() RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
RETURN coalesce((SELECT role IN ('admin','gestionnaire') FROM public.profiles WHERE id = auth.uid()), false);
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
INSERT INTO public.profiles(id, nom, role) VALUES (new.id, coalesce(new.raw_user_meta_data->>'nom',''), CASE WHEN lower(new.email) = 'faroukoutarimahamane0409@gmail.com' THEN 'admin' ELSE 'client' END) ON CONFLICT (id) DO NOTHING;
RETURN new;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.passer_commande(p_nom text, p_tel text, p_adresse text, p_lignes jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
l jsonb;
pr public.produits;
v_id uuid;
v_total integer := 0;
q integer;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
IF jsonb_array_length(p_lignes) = 0 THEN RAISE EXCEPTION 'Panier vide'; END IF;
INSERT INTO public.commandes(client_id, nom_client, telephone, adresse, total) VALUES (auth.uid(), p_nom, p_tel, p_adresse, 0) RETURNING id INTO v_id;
FOR l IN SELECT * FROM jsonb_array_elements(p_lignes) LOOP
q := (l->>'quantite')::integer;
SELECT * INTO pr FROM public.produits WHERE id = (l->>'produit_id')::uuid AND actif FOR UPDATE;
IF NOT FOUND OR q < 1 OR pr.stock < q THEN RAISE EXCEPTION 'Stock insuffisant'; END IF;
UPDATE public.produits SET stock = stock - q WHERE id = pr.id;
INSERT INTO public.lignes_commande(commande_id, produit_id, titre, prix, quantite, personnalisation) VALUES (v_id, pr.id, pr.titre, pr.prix, q, nullif(l->>'texte',''));
v_total := v_total + pr.prix * q;
IF pr.stock - q <= pr.seuil_alerte THEN
INSERT INTO public.notifications(destinataire_id, message, commande_id) SELECT id, 'Stock bas : ' || pr.titre || ' (' || (pr.stock - q) || ' restant)', v_id FROM public.profiles WHERE role IN ('admin','gestionnaire');
END IF;
END LOOP;
UPDATE public.commandes SET total = v_total WHERE id = v_id;
INSERT INTO public.notifications(destinataire_id, message, commande_id) SELECT id, 'Nouvelle commande de ' || p_nom || ' : ' || v_total || ' FCFA', v_id FROM public.profiles WHERE role IN ('admin','gestionnaire');
RETURN v_id;
END $$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.produits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commandes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lignes_commande ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_lecture ON public.profiles;
CREATE POLICY profiles_lecture ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid() OR public.est_gestion());
DROP POLICY IF EXISTS profiles_modif_soi ON public.profiles;
CREATE POLICY profiles_modif_soi ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid() AND role = public.mon_role());
DROP POLICY IF EXISTS profiles_modif_admin ON public.profiles;
CREATE POLICY profiles_modif_admin ON public.profiles FOR UPDATE TO authenticated USING (public.mon_role() = 'admin') WITH CHECK (public.mon_role() = 'admin');
DROP POLICY IF EXISTS categories_lecture ON public.categories;
CREATE POLICY categories_lecture ON public.categories FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS categories_gestion ON public.categories;
CREATE POLICY categories_gestion ON public.categories FOR ALL TO authenticated USING (public.est_gestion()) WITH CHECK (public.est_gestion());
DROP POLICY IF EXISTS produits_lecture ON public.produits;
CREATE POLICY produits_lecture ON public.produits FOR SELECT TO anon, authenticated USING (actif OR public.est_gestion());
DROP POLICY IF EXISTS produits_gestion ON public.produits;
CREATE POLICY produits_gestion ON public.produits FOR ALL TO authenticated USING (public.est_gestion()) WITH CHECK (public.est_gestion());
DROP POLICY IF EXISTS commandes_lecture ON public.commandes;
CREATE POLICY commandes_lecture ON public.commandes FOR SELECT TO authenticated USING (client_id = auth.uid() OR public.est_gestion());
DROP POLICY IF EXISTS commandes_modif ON public.commandes;
CREATE POLICY commandes_modif ON public.commandes FOR UPDATE TO authenticated USING (public.est_gestion()) WITH CHECK (public.est_gestion());
DROP POLICY IF EXISTS lignes_lecture ON public.lignes_commande;
CREATE POLICY lignes_lecture ON public.lignes_commande FOR SELECT TO authenticated USING (public.est_gestion() OR EXISTS (SELECT 1 FROM public.commandes c WHERE c.id = commande_id AND c.client_id = auth.uid()));
DROP POLICY IF EXISTS notifs_lecture ON public.notifications;
CREATE POLICY notifs_lecture ON public.notifications FOR SELECT TO authenticated USING (destinataire_id = auth.uid());
DROP POLICY IF EXISTS notifs_modif ON public.notifications;
CREATE POLICY notifs_modif ON public.notifications FOR UPDATE TO authenticated USING (destinataire_id = auth.uid()) WITH CHECK (destinataire_id = auth.uid());

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.categories, public.produits TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories, public.produits TO authenticated;
GRANT SELECT, UPDATE ON public.profiles, public.commandes, public.notifications TO authenticated;
GRANT SELECT ON public.lignes_commande TO authenticated;

DO $$
BEGIN
IF to_regprocedure('public.passer_commande(text,text,text,jsonb)') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.passer_commande(text,text,text,jsonb) TO authenticated;
END IF;
IF to_regprocedure('public.mon_role()') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.mon_role() TO authenticated;
END IF;
IF to_regprocedure('public.est_gestion()') IS NOT NULL THEN
GRANT EXECUTE ON FUNCTION public.est_gestion() TO authenticated;
END IF;
END $$;

DO $$
BEGIN
IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications') THEN
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
END IF;
END $$;

INSERT INTO public.categories(nom) VALUES ('Cahiers et papeterie'), ('Stylos et écriture'), ('Cachets et tampons'), ('Livres scolaires'), ('Fournitures de bureau') ON CONFLICT (nom) DO NOTHING;

INSERT INTO public.produits(titre, prix, stock, categorie_id, personnalisable) SELECT v.titre, v.prix, v.stock, c.id, v.perso FROM (VALUES ('Cahier 96 pages', 300, 100, 'Cahiers et papeterie', false), ('Stylo à bille bleu', 100, 200, 'Stylos et écriture', false), ('Boîte de 12 stylos', 1000, 40, 'Stylos et écriture', false), ('Cachet personnalisé (texte au choix)', 3500, 50, 'Cachets et tampons', true), ('Cachet dateur', 2500, 30, 'Cachets et tampons', false), ('Encre pour tampon', 800, 40, 'Cachets et tampons', false), ('Règle 30 cm', 200, 80, 'Fournitures de bureau', false)) AS v(titre, prix, stock, cat, perso) JOIN public.categories c ON c.nom = v.cat ON CONFLICT (titre) DO NOTHING;

INSERT INTO public.profiles(id, nom, role) SELECT id, '', 'admin' FROM auth.users WHERE lower(email) = 'faroukoutarimahamane0409@gmail.com' ON CONFLICT (id) DO UPDATE SET role = 'admin';
