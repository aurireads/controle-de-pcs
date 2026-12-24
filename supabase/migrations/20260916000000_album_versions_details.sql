-- Adiciona fotos extras e integrante às versões de álbum,
-- e recupera esses dados dos itens antigos da Album Wishlist.
-- Não altera nem apaga nada em collection. Pode ser rodado mais de uma vez.

ALTER TABLE public.album_versions
  ADD COLUMN IF NOT EXISTS extra_images text[] NOT NULL DEFAULT '{}';

-- member_id usa o mesmo tipo de members.id (descoberto automaticamente).
DO $$
DECLARE
  id_type text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'album_versions' AND column_name = 'member_id'
  ) THEN
    SELECT format_type(a.atttypid, a.atttypmod) INTO id_type
    FROM pg_attribute a
    WHERE a.attrelid = 'public.members'::regclass AND a.attname = 'id';

    EXECUTE format(
      'ALTER TABLE public.album_versions ADD COLUMN member_id %s REFERENCES public.members(id) ON DELETE SET NULL',
      id_type
    );
  END IF;
END $$;

-- Copia fotos extras e integrante dos itens antigos para as versões criadas a partir deles.
-- collection.extra_images pode ser text[] ou jsonb; a conversão se adapta ao tipo.
DO $$
DECLARE
  extra_type text;
  extra_expr text;
BEGIN
  SELECT data_type INTO extra_type
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'collection' AND column_name = 'extra_images';

  IF extra_type IS NULL THEN
    extra_expr := '''{}''::text[]';
  ELSIF extra_type IN ('jsonb', 'json') THEN
    extra_expr := 'coalesce(ARRAY(SELECT jsonb_array_elements_text(c.extra_images::jsonb)), ''{}'')';
  ELSE
    extra_expr := 'coalesce(c.extra_images::text[], ''{}'')';
  END IF;

  EXECUTE format($sql$
    UPDATE public.album_versions v
    SET extra_images = %s,
        member_id = c.member_id
    FROM public.collection c
    WHERE c.status = 'album_wishlist'
      AND c.user_id = v.user_id
      AND c.image_url IS NOT NULL
      AND c.image_url = v.image_url
      AND v.member_id IS NULL
      AND v.extra_images = '{}'
  $sql$, extra_expr);
END $$;
