-- Add deployment-related columns to inventory_items table
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS printer text;
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DISPOSED'));
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS disposed_components text[] DEFAULT '{}';