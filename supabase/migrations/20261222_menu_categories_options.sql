-- 菜單資料修正（只更新 private.menu_document id = 1，保留其他品項與順序，可重複套用）：
-- - 305/306/321/323 分類改為 toast
-- - snacks 品項移除主餐加料 optionGroups
-- - 501 新增口味（黑胡椒/蘑菇）、305 新增抹醬、306 新增口味（火腿/培根）必選單選群組，保留既有加料群組
-- - 同步更新 501/305/306 描述
begin;

with src as (
  select items
  from private.menu_document
  where id = 1
),
adjusted as (
  select
    e.ord,
    case
      when e.elem->>'id' in ('305', '306', '321', '323')
        then jsonb_set(e.elem, '{category}', '"toast"')
      else e.elem
    end as elem
  from src,
    jsonb_array_elements(src.items) with ordinality as e(elem, ord)
),
cleaned as (
  select
    ord,
    case
      when elem->>'category' = 'snacks' then elem - 'optionGroups'
      else elem
    end as elem
  from adjusted
),
updated as (
  select
    ord,
    case elem->>'id'
      when '501' then jsonb_set(
        jsonb_set(elem, '{description}', to_jsonb('現點現炒鐵板麵'::text)),
        '{optionGroups}',
        jsonb_build_array(
          jsonb_build_object(
            'id', 'opt-group-501-flavor',
            'name', '口味',
            'type', 'single',
            'required', true,
            'choices', jsonb_build_array(
              jsonb_build_object('id', 'choice-501-blackpepper', 'label', '黑胡椒', 'priceDelta', 0),
              jsonb_build_object('id', 'choice-501-mushroom', 'label', '蘑菇', 'priceDelta', 0)
            )
          )
        ) || coalesce((
          select jsonb_agg(g order by og.ord)
          from jsonb_array_elements(
            case when jsonb_typeof(elem->'optionGroups') = 'array'
              then elem->'optionGroups' else '[]'::jsonb end
          ) with ordinality as og(g, ord)
          where g->>'name' not in ('口味', '抹醬')
        ), '[]'::jsonb)
      )
      when '305' then jsonb_set(
        jsonb_set(elem, '{description}', to_jsonb('法式吐司搭配自選抹醬'::text)),
        '{optionGroups}',
        jsonb_build_array(
          jsonb_build_object(
            'id', 'opt-group-305-spread',
            'name', '抹醬',
            'type', 'single',
            'required', true,
            'choices', jsonb_build_array(
              jsonb_build_object('id', 'choice-305-butter', 'label', '奶油', 'priceDelta', 0),
              jsonb_build_object('id', 'choice-305-strawberry', 'label', '草莓', 'priceDelta', 0),
              jsonb_build_object('id', 'choice-305-peanut', 'label', '花生', 'priceDelta', 0),
              jsonb_build_object('id', 'choice-305-coconut', 'label', '椰香', 'priceDelta', 0),
              jsonb_build_object('id', 'choice-305-chocolate', 'label', '巧克力', 'priceDelta', 0)
            )
          )
        ) || coalesce((
          select jsonb_agg(g order by og.ord)
          from jsonb_array_elements(
            case when jsonb_typeof(elem->'optionGroups') = 'array'
              then elem->'optionGroups' else '[]'::jsonb end
          ) with ordinality as og(g, ord)
          where g->>'name' not in ('口味', '抹醬')
        ), '[]'::jsonb)
      )
      when '306' then jsonb_set(
        jsonb_set(elem, '{description}', to_jsonb('法式吐司搭配火腿或培根'::text)),
        '{optionGroups}',
        jsonb_build_array(
          jsonb_build_object(
            'id', 'opt-group-306-flavor',
            'name', '口味',
            'type', 'single',
            'required', true,
            'choices', jsonb_build_array(
              jsonb_build_object('id', 'choice-306-ham', 'label', '火腿', 'priceDelta', 0),
              jsonb_build_object('id', 'choice-306-bacon', 'label', '培根', 'priceDelta', 0)
            )
          )
        ) || coalesce((
          select jsonb_agg(g order by og.ord)
          from jsonb_array_elements(
            case when jsonb_typeof(elem->'optionGroups') = 'array'
              then elem->'optionGroups' else '[]'::jsonb end
          ) with ordinality as og(g, ord)
          where g->>'name' not in ('口味', '抹醬')
        ), '[]'::jsonb)
      )
      else elem
    end as elem
  from cleaned
)
update private.menu_document d
set items = (
  select coalesce(jsonb_agg(elem order by ord), '[]'::jsonb)
  from updated
),
  updated_at = now()
where d.id = 1;

commit;
