-- ==============================================================================
-- Migration: 20261201_sistem_blok_jam_override.sql
-- Description: Expand public.sistem_blok with mode_blok ('blok_kbm',
--              'penyesuaian_jam', 'keduanya') and optional arrival/departure
--              time override columns for special school activities.
-- Backward Compatibility: mode_blok defaults to 'blok_kbm' and all overrides
--                         default to NULL (falling back to school pengaturan).
-- ==============================================================================

ALTER TABLE public.sistem_blok
    ADD COLUMN IF NOT EXISTS mode_blok TEXT NOT NULL DEFAULT 'blok_kbm',
    ADD COLUMN IF NOT EXISTS override_jam_datang_mulai TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS override_jam_datang_batas TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS override_jam_datang_akhir TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS override_jam_pulang_mulai TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS override_jam_pulang_akhir TEXT DEFAULT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'sistem_blok_mode_blok_check'
    ) THEN
        ALTER TABLE public.sistem_blok
            ADD CONSTRAINT sistem_blok_mode_blok_check
            CHECK (mode_blok IN ('blok_kbm', 'penyesuaian_jam', 'keduanya'));
    END IF;
END $$;

UPDATE public.sistem_blok
SET mode_blok = 'blok_kbm'
WHERE mode_blok IS NULL;

NOTIFY pgrst, 'reload schema';
