-- Rollback of migration 20261202000042_product_weekend_pricing.sql.
-- Run by hand (Supabase SQL Editor). Not a migration: keep it out of supabase/migrations.
-- Warning: the weekend flag set on products is lost.

begin;

-- Trigger back to its migration 030 body (no weekend case).
create or replace function private.set_billed_days()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.days is distinct from old.days or new.product_id is distinct from old.product_id then
    new.billed_days := case
      when exists (select 1 from public.products p where p.id = new.product_id and not p.degressive_pricing)
        then new.days
      else coalesce(private.billed_days(new.days), new.days)
    end;
  end if;
  return new;
end;
$$;

alter table public.products drop column if exists weekend_pricing;

-- Forget the migration so `supabase db push` would apply it again. The history table only exists
-- when migrations were applied with the Supabase CLI, not by hand in the SQL Editor.
do $$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    delete from supabase_migrations.schema_migrations where version = '20261202000042';
  end if;
end;
$$;

commit;
