-- Tunable Role Synergy + 5-Pillar Cumulative blend parameters for the OVR engine.
-- cumulative_weight: share of the 5-pillar cumulative mean blended with Role Synergy (0.00..0.50).
-- calibration_offset: global calibration shift in OVR points (-2.00..+2.00).
alter table public.engine_config
  add column if not exists cumulative_weight numeric(4, 2) not null default 0.25
    check (cumulative_weight between 0 and 0.50),
  add column if not exists calibration_offset numeric(4, 2) not null default 0.15
    check (calibration_offset between -2.00 and 2.00);
