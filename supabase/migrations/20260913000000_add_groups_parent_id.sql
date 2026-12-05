-- Permite que um grupo fique dentro de outro (ex.: "Outros grupos").
ALTER TABLE public.groups
  ADD COLUMN IF NOT EXISTS parent_id bigint REFERENCES public.groups(id) ON DELETE SET NULL;

-- Cria o grupo "Outros grupos" se ainda não existir.
INSERT INTO public.groups (name)
SELECT 'Outros grupos'
WHERE NOT EXISTS (SELECT 1 FROM public.groups WHERE name = 'Outros grupos');

-- Coloca Dreamcatcher e NMIXX dentro dele.
UPDATE public.groups
SET parent_id = (SELECT id FROM public.groups WHERE name = 'Outros grupos')
WHERE lower(name) IN ('dreamcatcher', 'nmixx');
