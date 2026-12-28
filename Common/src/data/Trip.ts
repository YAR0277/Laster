export type TripStatus =
  | 'Not submitted'
  | 'Requested'
  | 'Accepted'
  | 'ArrivedAtPickup'
  | 'ArrivedAtDestination'
  | 'Completed'
  | 'Aborted';

export type DriverLocationAtAcceptance = {
  lat: number;
  lon: number;
};

export type Trip = {
  tripID: string;
  /** The haul code customers and drivers see, e.g. 24GHR7. */
  code: string;
  customerID: string | null;
  driverID: string | null;
  customerFirstName: string;
  driverFirstName: string;
  truck: string;
  truckPhoto: string;
  from: string;
  to: string;
  tripFromLat: number | null;
  tripFromLon: number | null;  
  toLatitude: number | null;
  toLongitude: number | null;
  cargo: string;
  /** The customer's first photo of the items (public URL, '' if none). */
  cargoPhoto: string;
  /** The customer's further photos, when there is more than one item. */
  extraCargoPhotos: string[];
  /** Driver's photo of the items loaded at pickup (public URL, '' if none). */
  loadedPhoto: string;
  /** Driver's photo of the items delivered at drop-off (public URL, '' if none). */
  deliveredPhoto: string;
  phone: string;
  payment: string;
  distance: number | null;
  distanceToArrival: number | null;
  fare: number | null;
  payout: number | null;
  driverRating: number | null;
  requestedAt: string;
  completedAt: string | null;
  status: TripStatus;
  driverLocationAtAcceptance: DriverLocationAtAcceptance | null;
};

export type TripRow = {
  trip_id: string;
  code?: string | null;
  customer_id: string | null;
  driver_id: string | null;
  customer_first_name: string;
  driver_first_name: string;
  truck: string;
  truck_photo: string;
  from_location: string;
  to_location: string;
  trip_from_lat: number | null;
  trip_from_lon: number | null;  
  trip_to_lat: number | null;
  trip_to_lon: number | null;  
  cargo: string;
  cargo_photo: string;
  extra_cargo_photos?: string[] | null;
  loaded_photo?: string | null;
  delivered_photo?: string | null;
  phone: string;
  payment: string;
  distance: number | null;
  distance_to_arrival: number | null;
  fare: number | null;
  payout: number | null;
  driver_rating: number | null;
  requested_at: string;
  completed_at: string | null;
  status: TripStatus;
  driver_location_at_acceptance_lat: number | null;
  driver_location_at_acceptance_lon: number | null;
};


/** All of the customer's item photos, first one first. */
export function cargoPhotos(trip: Pick<Trip, 'cargoPhoto' | 'extraCargoPhotos'>): string[] {
  return [trip.cargoPhoto, ...(trip.extraCargoPhotos ?? [])].filter(Boolean);
}
