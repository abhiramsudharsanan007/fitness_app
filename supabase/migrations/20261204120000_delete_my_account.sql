-- Lets a signed-in user delete their own account from the app.
-- Deleting the auth user removes every row of theirs, because each table's
-- user_id references auth.users with "on delete cascade".
--
-- "security definer" runs the function with its owner's rights (deleting from
-- auth.users needs them), so the app never needs the secret service key. The
-- function only ever touches the caller's own id: auth.uid() comes from the
-- signed-in user's token and can't be passed in.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
