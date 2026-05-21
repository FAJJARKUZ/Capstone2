-- Add item column to inventory_items table for item name/description
-- This column will store the item name/description for each asset

alter table public.inventory_items
add column if not exists item text;

-- Create index on item for faster searching and filtering
create index if not exists idx_inventory_items_item on public.inventory_items(item);

-- Add comment to document the column purpose
comment on column public.inventory_items.item is 'Item name or description for the asset';