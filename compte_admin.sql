CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

DO $$
DECLARE
v_email text := 'faroukoutarimahamane0409@gmail.com';
v_mdp text := 'CHANGEZ_MOI';
v_id uuid;
BEGIN
SELECT id INTO v_id FROM auth.users WHERE lower(email) = lower(v_email);
IF v_id IS NULL THEN
v_id := gen_random_uuid();
INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new) VALUES ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email, extensions.crypt(v_mdp, extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"nom":"Administrateur"}'::jsonb, now(), now(), '', '', '', '');
INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at) VALUES (gen_random_uuid(), v_id, v_id::text, jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());
ELSE
UPDATE auth.users SET encrypted_password = extensions.crypt(v_mdp, extensions.gen_salt('bf')), email_confirmed_at = coalesce(email_confirmed_at, now()) WHERE id = v_id;
END IF;
INSERT INTO public.profiles(id, nom, role) VALUES (v_id, 'Administrateur', 'superadmin') ON CONFLICT (id) DO UPDATE SET role = 'superadmin', entreprise_id = NULL;
END $$;
