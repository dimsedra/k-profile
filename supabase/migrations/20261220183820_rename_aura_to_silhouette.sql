-- Rename visual.aura to visual.silhouette (Option A: preserve existing idol values and configured weight).

-- 1. idol_attrs: rename existing rows safely without violating (idol_id, attr_key) PK
update public.idol_attrs as old
set attr_key = 'visual.silhouette'
where old.attr_key = 'visual.aura'
  and not exists (
    select 1 from public.idol_attrs as existing
    where existing.idol_id = old.idol_id
      and existing.attr_key = 'visual.silhouette'
  );

delete from public.idol_attrs
where attr_key = 'visual.aura';

-- 2. engine_config: move visual.aura weight to visual.silhouette, preserving other custom weights
update public.engine_config
set sub_weights = jsonb_set(
  sub_weights,
  '{visual}',
  (coalesce(sub_weights -> 'visual', '{}'::jsonb) - 'visual.aura')
    || jsonb_build_object(
      'visual.silhouette',
      coalesce(sub_weights -> 'visual' -> 'visual.silhouette', sub_weights -> 'visual' -> 'visual.aura', '30'::jsonb)
    ),
  true
),
updated_at = now()
where id = 1
  and (
    (sub_weights -> 'visual') ? 'visual.aura'
    or not ((sub_weights -> 'visual') ? 'visual.silhouette')
  );
