set local lock_timeout='2s';
do $migration$
declare op text; a record; b record;
begin
 foreach op in array array['select','insert','delete'] loop
   select roles,cmd,permissive,qual,with_check into a from pg_policies where schemaname='public' and tablename='unit_favorites' and policyname='own_unit_favorites_'||op;
   if not found then continue; end if;
   select roles,cmd,permissive,qual,with_check into b from pg_policies where schemaname='public' and tablename='unit_favorites' and policyname='unit_favorites_'||op||'_own';
   if not found or row(a.roles,a.cmd,a.permissive,a.qual,a.with_check) is distinct from row(b.roles,b.cmd,b.permissive,b.qual,b.with_check) then raise exception 'Policy equivalence failed for %',op; end if;
   execute format('drop policy %I on public.unit_favorites','own_unit_favorites_'||op);
 end loop;
end;
$migration$;
