-- 菜單加料選項清理（只更新 private.menu_document id = 1，保留品項與順序，可重複套用）：
-- - 201/202/203/401/502/503/504 移除加料 optionGroups（口味在品名括號）
-- - 305 只保留「抹醬」群組（沒有就補上），移除加料
-- - category = 'omelet' 的「加料」群組移除「加蛋」選項，變空則移除群組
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
      when e.elem->>'id' in ('201', '202', '203', '401', '502', '503', '504')
        then jsonb_set(e.elem, '{optionGroups}', '[]'::jsonb)
      when e.elem->>'id' = '305'
        then jsonb_set(
          e.elem,
          '{optionGroups}',
          coalesce(
            nullif((
              select jsonb_agg(g order by og.ord)
              from jsonb_array_elements(
                case when jsonb_typeof(e.elem->'optionGroups') = 'array'
                  then e.elem->'optionGroups' else '[]'::jsonb end
              ) with ordinality as og(g, ord)
              where g->>'name' = '抹醬'
            ), '[]'::jsonb),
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
            )
          )
        )
      when e.elem->>'category' = 'omelet' and jsonb_typeof(e.elem->'optionGroups') = 'array'
        then jsonb_set(
          e.elem,
          '{optionGroups}',
          coalesce((
            select jsonb_agg(
              case
                when g->>'name' = '加料' then jsonb_set(
                  g,
                  '{choices}',
                  coalesce((
                    select jsonb_agg(c order by oc.ord)
                    from jsonb_array_elements(
                      case when jsonb_typeof(g->'choices') = 'array'
                        then g->'choices' else '[]'::jsonb end
                    ) with ordinality as oc(c, ord)
                    where c->>'label' <> '加蛋'
                  ), '[]'::jsonb)
                )
                else g
              end order by og.ord
            )
            from jsonb_array_elements(e.elem->'optionGroups') with ordinality as og(g, ord)
            where not (
              g->>'name' = '加料'
              and not exists (
                select 1
                from jsonb_array_elements(
                  case when jsonb_typeof(g->'choices') = 'array'
                    then g->'choices' else '[]'::jsonb end
                ) as ch
                where ch->>'label' <> '加蛋'
              )
            )
          ), '[]'::jsonb)
        )
      else e.elem
    end as elem
  from src,
    jsonb_array_elements(src.items) with ordinality as e(elem, ord)
)
update private.menu_document d
set items = (
  select coalesce(jsonb_agg(elem order by ord), '[]'::jsonb)
  from adjusted
),
  updated_at = now()
where d.id = 1;

commit;
