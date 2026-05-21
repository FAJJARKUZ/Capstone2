-- Add status column to inventory_items table
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DISPOSED'));