-- Ensure inventory_items has the asset_type column for older installations
ALTER TABLE public.inventory_items
  ADD COLUMN IF NOT EXISTS asset_type TEXT NOT NULL DEFAULT 'COMPUTER';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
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
