-- Rename rap.lyricism to rap.diction (Option A: preserve existing idol values and configured weight).

-- 1. idol_attrs: rename existing rows safely without violating (idol_id, attr_key) PK
update public.idol_attrs as old
set attr_key = 'rap.diction'
where old.attr_key = 'rap.lyricism'
  and not exists (
    select 1 from public.idol_attrs as existing
    where existing.idol_id = old.idol_id
      and existing.attr_key = 'rap.diction'
  );

delete from public.idol_attrs
where attr_key = 'rap.lyricism';

-- 2. engine_config: move rap.lyricism weight to rap.diction, preserving other custom weights
update public.engine_config
set sub_weights = jsonb_set(
  sub_weights,
  '{rap}',
  (coalesce(sub_weights -> 'rap', '{}'::jsonb) - 'rap.lyricism')
    || jsonb_build_object(
      'rap.diction',
      coalesce(sub_weights -> 'rap' -> 'rap.diction', sub_weights -> 'rap' -> 'rap.lyricism', '25'::jsonb)
    ),
  true
),
updated_at = now()
where id = 1
  and (
    (sub_weights -> 'rap') ? 'rap.lyricism'
    or not ((sub_weights -> 'rap') ? 'rap.diction')
  );
