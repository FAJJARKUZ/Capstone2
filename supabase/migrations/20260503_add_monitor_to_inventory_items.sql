-- Add monitor column to inventory_items table
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS monitor text;