-- RFC-001: Update engine_config defaults to calibrated A&R scouting anchor
-- (fixed popularity anchor 85, ±1.5 max drift; widens drift_neutral check to 50..95).
do $$
declare
  c_name text;
begin
  select conname into c_name
  from pg_constraint
  where conrelid = 'public.engine_config'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%drift_neutral%';
  if c_name is not null then
    execute format('alter table public.engine_config drop constraint %I', c_name);
  end if;
end $$;

alter table public.engine_config
  alter column drift_max set default 1.5,
  alter column drift_neutral set default 85,
  add constraint engine_config_drift_neutral_check
    check (drift_neutral is null or (drift_neutral >= 50 and drift_neutral <= 95));

update public.engine_config
set drift_max = 1.5,
    drift_neutral = 85,
    updated_at = now()
where id = 1;
