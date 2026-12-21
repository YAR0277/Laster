-- The haul code (trips.code) is the only visible haul ID; trip_id stays the
-- internal key. Nothing reads display_trip_id any more.
ALTER TABLE public.trips DROP COLUMN IF EXISTS display_trip_id;
