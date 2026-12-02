-- LOCAL DEVELOPMENT ONLY: demo staff logins with a shared, published password.
-- Never apply to production. Logins (password qasar-demo-2026):
--   owner@qasarlaban.test super_admin, ops@qasarlaban.test manager, kochi@qasarlaban.test outlet_manager (Kochi)

-- Staff users ----------------------------------------------------------------
do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('1a000000-0000-4000-8000-000000000001'::uuid, 'owner@qasarlaban.test', 'Shameer Abdulla', 'super_admin'::public.staff_role),
      ('1a000000-0000-4000-8000-000000000002'::uuid, 'ops@qasarlaban.test', 'Divya Krishnan', 'manager'::public.staff_role),
      ('1a000000-0000-4000-8000-000000000003'::uuid, 'kochi@qasarlaban.test', 'Rinshad Muhammed', 'outlet_manager'::public.staff_role)
    ) as t(id, email, full_name, role)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      crypt('qasar-demo-2026', gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.full_name),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text,
            jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
            'email', now(), now(), now());
    insert into public.profiles (user_id, full_name, email, role) values (u.id, u.full_name, u.email, u.role);
  end loop;
  insert into public.outlet_managers (user_id, outlet_id)
  values ('1a000000-0000-4000-8000-000000000003', '0a1e0000-0000-4000-8000-000000000001');
end;
$$;

