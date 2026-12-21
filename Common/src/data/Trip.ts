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
  displayTripID: number;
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
  cargoPhoto: string;
  /** Driver's photo of the item loaded at pickup (public URL, '' if none). */
  loadedPhoto: string;
  /** Driver's photo of the item delivered at drop-off (public URL, '' if none). */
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
  display_trip_id: number;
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

export function formatDisplayTripID(displayTripID: number): string {
  return `LST-${String(displayTripID).padStart(6, '0')}`;
}
