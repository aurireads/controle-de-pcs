-- Add the non-photocard wishlist category to collection.status.
-- This migration supports both text columns with a CHECK constraint and enum columns.

DO $$
DECLARE
  status_type_name text;
  status_type_schema text;
  constraint_record record;
BEGIN
  SELECT
    udt_schema,
    udt_name
  INTO status_type_schema, status_type_name
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'collection'
    AND column_name = 'status';

  IF status_type_name IS NULL THEN
    RAISE EXCEPTION 'public.collection.status was not found';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_type type_info
    JOIN pg_namespace namespace_info ON namespace_info.oid = type_info.typnamespace
    WHERE type_info.typname = status_type_name
      AND namespace_info.nspname = status_type_schema
      AND type_info.typtype = 'e'
  ) THEN
    EXECUTE format(
      'ALTER TYPE %I.%I ADD VALUE IF NOT EXISTS %L',
      status_type_schema,
      status_type_name,
      'wishlist_non_pc'
    );
  ELSE
    FOR constraint_record IN
      SELECT constraint_name
      FROM information_schema.check_constraints
      WHERE constraint_schema = 'public'
        AND (check_clause ILIKE '%status%' OR constraint_name = 'collection_status_check')
        AND constraint_name IN (
          SELECT constraint_name
          FROM information_schema.table_constraints
          WHERE table_schema = 'public'
            AND table_name = 'collection'
            AND constraint_type = 'CHECK'
        )
    LOOP
      EXECUTE format(
        'ALTER TABLE public.collection DROP CONSTRAINT %I',
        constraint_record.constraint_name
      );
    END LOOP;

    ALTER TABLE public.collection
      ADD CONSTRAINT collection_status_check
      CHECK (status IN (
        'wishlist',
        'wishlist_non_pc',
        'on_the_way',
        'owned',
        'ceg',
        'album_wishlist',
        'reserva',
        'venda'
      ));
  END IF;
END $$;
