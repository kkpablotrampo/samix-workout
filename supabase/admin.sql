-- Rode DEPOIS de criar o seu usuário em Authentication → Users → "Add user".
-- Troque o e-mail abaixo pelo que você cadastrou e clique em Run.
insert into public.admins (user_id)
select id from auth.users where email = 'pablocanteiro@hotmail.com'
on conflict do nothing;

-- Conferência: deve aparecer 1 linha com o seu e-mail
select u.email, a.created_at
  from public.admins a join auth.users u on u.id = a.user_id;
