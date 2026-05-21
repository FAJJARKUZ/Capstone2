-- Fix inventory_items table columns for schema cache issue
-- This migration explicitly ensures all required columns exist

BEGIN;

-- Ensure asset_type column exists
ALTER TABLE public.inventory_items
ADD COLUMN IF NOT EXISTS asset_type TEXT NOT NULL DEFAULT 'COMPUTER';

-- Add constraint if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'inventory_items'
      AND c.conname = 'inventory_items_asset_type_check'
  ) THEN
    ALTER TABLE public.inventory_items
    ADD CONSTRAINT inventory_items_asset_type_check
    CHECK (asset_type IN ('COMPUTER', 'PRINTER_SCANNER', 'UPS_AVR'));
  END IF;
END;
$$;

-- Ensure serial_number column exists for tracking
ALTER TABLE public.inventory_items
ADD COLUMN IF NOT EXISTS serial_number TEXT;

-- Ensure all the asset-specific columns exist
ALTER TABLE public.inventory_items
ADD COLUMN IF NOT EXISTS printer TEXT,
ADD COLUMN IF NOT EXISTS brand TEXT,
ADD COLUMN IF NOT EXISTS model TEXT,
ADD COLUMN IF NOT EXISTS data_port TEXT;

COMMIT;
