import type { Trip, TripRow } from './Trip';

export function mapTripRow(row: TripRow): Trip {
  return {
    tripID: row.trip_id,
    code: row.code ?? '',
    customerID: row.customer_id,
    driverID: row.driver_id,
    customerFirstName: row.customer_first_name,
    driverFirstName: row.driver_first_name,
    truck: row.truck,
    truckPhoto: row.truck_photo,
    from: row.from_location,
    to: row.to_location,
    tripFromLat: row.trip_from_lat,
    tripFromLon: row.trip_from_lon,    
    toLatitude: row.trip_to_lat,
    toLongitude: row.trip_to_lon,    
    cargo: row.cargo,
    cargoPhoto: row.cargo_photo,
    extraCargoPhotos: row.extra_cargo_photos ?? [],
    loadedPhoto: row.loaded_photo ?? '',
    deliveredPhoto: row.delivered_photo ?? '',
    phone: row.phone,
    payment: row.payment,
    distance: row.distance,
    distanceToArrival: row.distance_to_arrival,
    fare: row.fare,
    payout: row.payout,
    driverRating: row.driver_rating,
    requestedAt: row.requested_at,
    completedAt: row.completed_at,
    status: row.status,
    driverLocationAtAcceptance:
      row.driver_location_at_acceptance_lat != null &&
      row.driver_location_at_acceptance_lon != null
        ? {
            lat: row.driver_location_at_acceptance_lat,
            lon: row.driver_location_at_acceptance_lon,
          }
        : null,
  };
}