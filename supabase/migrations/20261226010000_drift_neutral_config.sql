-- Configurable Popularity Drift neutral point:
--   numeric 50..90 -> fixed neutral point (default 70)
--   NULL           -> live catalog true median
alter table public.engine_config
  add column if not exists drift_neutral numeric default 70
  check (drift_neutral is null or (drift_neutral >= 50 and drift_neutral <= 90));
