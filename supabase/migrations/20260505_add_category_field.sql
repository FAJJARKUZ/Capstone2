-- Add category field to inventory_items table and remove account field
alter table public.inventory_items
add column if not exists category text;

-- Create index on category for faster filtering
create index if not exists idx_inventory_items_category on public.inventory_items(category);

-- Drop account column if it exists (no longer needed per new requirements)
alter table public.inventory_items
drop column if exists account;
