begin;
delete from public.profiles where id = '43a6b80c-3b71-40ec-9b97-120dc1e19d48';
delete from auth.users where id = '43a6b80c-3b71-40ec-9b97-120dc1e19d48';
commit;