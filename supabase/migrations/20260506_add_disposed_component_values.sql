alter table public.inventory_items
  add column if not exists disposed_component_values jsonb default '{}';
