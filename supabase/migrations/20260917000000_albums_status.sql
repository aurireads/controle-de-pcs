-- Separa os álbuns em "wishlist" (quero) e "owned" (tenho).
-- Os álbuns existentes continuam na wishlist.
ALTER TABLE public.albums
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'wishlist';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'albums_status_check') THEN
    ALTER TABLE public.albums
      ADD CONSTRAINT albums_status_check CHECK (status IN ('wishlist', 'owned'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS albums_status_idx ON public.albums(status);
