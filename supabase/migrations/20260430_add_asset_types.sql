-- Add asset_type column and new fields for different asset types
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS asset_type TEXT DEFAULT 'COMPUTER' CHECK (asset_type IN ('COMPUTER', 'PRINTER_SCANNER', 'UPS_AVR'));

-- Add new fields for printer/scanner assets
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS brand TEXT;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS model TEXT;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS "user" TEXT; -- renamed from asset_user for clarity

-- Add new fields for UPS/AVR assets
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS data_port TEXT;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS purchase_date DATE;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS account TEXT;

-- Add printer field to computer assets
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS printer TEXT;

-- Remove mac_address column as requested
ALTER TABLE public.inventory_items DROP COLUMN IF EXISTS mac_address;