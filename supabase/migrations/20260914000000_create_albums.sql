-- Álbuns e suas versões (usados na página Album Wishlist).
CREATE TABLE IF NOT EXISTS public.albums (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  group_id bigint REFERENCES public.groups(id) ON DELETE SET NULL,
  name text NOT NULL,
  type text,
  release_date date,
  cover_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.album_versions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  album_id bigint NOT NULL REFERENCES public.albums(id) ON DELETE CASCADE,
  name text NOT NULL,
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS albums_group_id_idx ON public.albums(group_id);
CREATE INDEX IF NOT EXISTS album_versions_album_id_idx ON public.album_versions(album_id);

-- Cada usuário vê e altera apenas os próprios registros.
ALTER TABLE public.albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.album_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY albums_owner ON public.albums
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY album_versions_owner ON public.album_versions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
