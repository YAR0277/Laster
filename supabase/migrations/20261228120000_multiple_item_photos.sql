-- A haul can be several items: the customer may take more than one photo.
-- cargo_photo stays the first photo (older app versions show only that one);
-- extra_cargo_photos holds the rest, as public URLs in the cargo-photos bucket.

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS extra_cargo_photos text[] NOT NULL DEFAULT '{}';
