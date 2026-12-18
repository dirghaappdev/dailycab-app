export type UserRole = 'passenger' | 'admin' | 'vendor' | 'helper' | 'superadmin';

export interface User {
  id: string;
  role: UserRole;
  name: string;
  phone: string;
  email: string;
  city: string;
  vehicle_name?: string | null;
  vehicle_number?: string | null;
  available_dates: string[];
  seat_rate_to_admin: number;
  assigned_hub?: string | null;
  is_active?: boolean;
}

export interface Ride {
  id: string;
  admin_id: string;
  ride_date: string;
  departure_time: string;
  source: string;
  destination: string;
  pickup_point?: string;
  drop_point?: string;
  via_points?: string[];
  pickup_spots?: string[];
  drop_spots?: string[];
  vehicle_name: string;
  capacity: number;
  price_per_seat: number;
  parcel_enabled: boolean;
  notes: string;
  total_requested_seats: number;
  approved_primary_seats: number;
  vendor_shared_seats: number;
  overflow_seats: number;
  remaining_primary_seats: number;
}

export interface SeatBooking {
  id: string;
  ride_id: string;
  passenger_id: string;
  passenger_name: string;
  passenger_phone: string;
  seats: number;
  pickup_point: string;
  drop_point: string;
  preferred_time: string;
  unit_price: number;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  gateway_reference?: string | null;
  status: 'pending' | 'approved' | 'shared_vendor' | 'rejected' | 'completed';
  vendor_id?: string | null;
  vendor_name?: string | null;
  vendor_vehicle?: string | null;
  vendor_phone?: string | null;
  vendor_status?: 'accepted' | 'picked_up' | 'dropped' | null;
  vendor_settlement_to_admin: number;
  admin_note: string;
  ride_date?: string | null;
  ride_source?: string | null;
  ride_destination?: string | null;
  ride_vehicle?: string | null;
}

export interface ParcelBooking {
  id: string;
  ride_id: string;
  passenger_id: string;
  sender_name: string;
  sender_phone: string;
  receiver_name: string;
  receiver_phone: string;
  source: string;
  destination: string;
  parcel_type: string;
  parcel_category: string;
  weight_id: string;
  weight_label: string;
  probable_min: number;
  probable_max: number;
  final_amount: number;
  status: 'pending' | 'approved' | 'in_transit' | 'delivered' | 'rejected';
  admin_note: string;
}

export interface ParcelWeightRule {
  id: string;
  label: string;
  minPrice: number;
  maxPrice: number;
}

export interface ParcelCategoryRule {
  id: string;
  label: string;
  multiplier: number;
}

export interface BackendConfig {
  booking_rules: string[];
  parcel_rules: string[];
  parcel_weights: ParcelWeightRule[];
  parcel_types: string[];
  parcel_categories: ParcelCategoryRule[];
  alternative_travel_baseline_per_trip: number;
  route_points?: Record<string, string[]>;
  rejection_reasons?: string[];
  soft_update_enabled?: boolean;
  soft_update_version_code?: number;
  force_update_enabled?: boolean;
  force_update_version_code?: number;
  soft_update_message?: string;
  force_update_message?: string;
  version_code?: number;
  update_policy?: 'none' | 'soft' | 'force';
  update_message?: string;
  android_store_url?: string;
  ios_store_url?: string;
  update_url?: string;
  share_app_title?: string;
  share_app_message?: string;
  share_app_url?: string;
  app_version: string;
}

export interface AppSplashConfig {
  ok: boolean;
  client_version_code?: number | null;
  version_code: number;
  soft_update_enabled: boolean;
  soft_update_version_code: number;
  force_update_enabled: boolean;
  force_update_version_code: number;
  platform: string;
  update_policy: string;
  update_type: 'none' | 'soft' | 'force';
  soft_update: boolean;
  force_update: boolean;
  update_message: string;
  soft_update_message: string;
  force_update_message: string;
  android_store_url: string;
  ios_store_url: string;
  store_url: string;
  update_url: string;
  share_app_title?: string;
  share_app_message?: string;
  share_app_url?: string;
  rejection_reasons: string[];
  booking_rules: string[];
  parcel_rules: string[];
  route_points: Record<string, string[]>;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  eventType: string;
  referenceId?: string | null;
  data?: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

export interface PassengerAnalytics {
  times_traveled: number;
  seats_booked: number;
  parcels_sent: number;
  total_spent: number;
  baseline_cost: number;
  money_saved: number;
  approx_km_traveled: number;
  co2_saved_kg: number;
}

export interface VendorAnalytics {
  seats_transported: number;
  shared_bookings_count: number;
  gross_fare: number;
  cost_paid_to_admin: number;
  net_earnings: number;
}

export interface AdminAnalytics {
  people_transported: number;
  parcels_transported: number;
  seats_shared_with_vendors: number;
  direct_seat_revenue: number;
  parcel_revenue: number;
  vendor_settlement_earnings: number;
  total_earnings: number;
  pending_seat_requests: number;
  pending_parcel_requests: number;
}
