// Maps a row of the drivers table to the app's Driver.
import type { Driver } from './driver';

/** Maps a drivers row to the app's Driver. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapDriverRow(r: Record<string, any>): Driver {
  return {
    driverID: r.driver_id,
    firstName: r.first_name,
    lastName: r.last_name,
    phone: r.phone,
    email: r.email,
    make: r.make,
    model: r.model,
    year: r.year,
    licensePlateNumber: r.license_plate_number,
    licensePlateState: r.license_plate_state,
    vinNumber: r.vin_number,
    truckPhoto: r.truck_photo,
    licenseExpirationDate: r.license_expiration_date,
    licenseNumber: r.license_number,
    licenseState: r.license_state,
    dateOfBirth: r.date_of_birth,
    insurancePolicy: r.insurance_policy,
    insuranceCompany: r.insurance_company,
    insuranceExpirationDate: r.insurance_expiration_date,
    insuranceCardPath: r.insurance_card_path,
    rating: r.rating,
    numberOfRatings: r.number_of_ratings,
    numberOfTrips: r.number_of_trips,
    licenseStatus: r.license_status,
    insuranceStatus: r.insurance_status,
    payoutStatus: r.payout_status,
    accountStatus: r.account_status,
    certificationAccepted: r.certification_accepted ?? false,
  };
}
