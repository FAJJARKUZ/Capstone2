-- Add disposed_components column to inventory_items table
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS disposed_components text[] DEFAULT '{}';