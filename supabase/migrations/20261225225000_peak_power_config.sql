-- Pure 5-pillar Power-Mean (L_p norm) exponent for Tier 2 OVR calculation.
-- Lower p rewards balanced all-rounders; higher p spotlights peak pillars.
alter table public.engine_config
  add column if not exists peak_power numeric(4, 1) not null default 12
    check (peak_power between 1 and 32);
