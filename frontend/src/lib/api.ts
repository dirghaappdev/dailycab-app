import type {
  AdminAnalytics,
  BackendConfig,
  ParcelBooking,
  PassengerAnalytics,
  Ride,
  SeatBooking,
  User,
  VendorAnalytics,
} from '@/types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, data.detail || 'Request failed');
  }
  return data as T;
}

export const api = {
  // Unified Auth (mobile-first -> PIN login or OTP sign-up) — 6-digit PIN + 5-attempt lockout
  checkPhone: (phone: string) =>
    request<{ ok: boolean; phone: string; exists: boolean }>('/auth/check-phone', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    }),

  login: (identifier: string, pin: string) =>
    request<{ access_token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, pin }),
    }),

  sendPhoneOtp: (phone: string, purpose: 'signup' | 'forgot_pin' = 'signup') =>
    request<{ ok: boolean; phone: string; purpose?: string; expires_in: number; test_otp?: string }>('/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, purpose }),
    }),

  verifyPhoneOtp: (phone: string, otp: string) =>
    request<{ ok: boolean; phone: string; verification_token: string }>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, otp }),
    }),

  resetPinWithOtp: (payload: { phone: string; verification_token: string; new_pin: string }) =>
    request<{ access_token: string; user: User }>('/auth/reset-pin-with-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload: Record<string, unknown>) =>
    request<{ access_token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Profile & Users
  getMe: (token: string) => request<User>('/users/me', {}, token),
  updateMe: (token: string, payload: Partial<User>) =>
    request<User>('/users/me', { method: 'PATCH', body: JSON.stringify(payload) }, token),
  changePin: (token: string, current_pin: string, new_pin: string) =>
    request<{ ok: boolean }>('/users/me/pin', { method: 'PATCH', body: JSON.stringify({ current_pin, new_pin }) }, token),
  deleteMe: (token: string) => request<void>('/users/me', { method: 'DELETE' }, token),
  listVendors: (token: string) => request<User[]>('/users/vendors', {}, token),
  listUsers: (token: string, role?: string) =>
    request<User[]>(`/users${role && role !== 'all' ? `?role=${encodeURIComponent(role)}` : ''}`, {}, token),
  createUser: (token: string, payload: Record<string, unknown>) =>
    request<User>('/users', { method: 'POST', body: JSON.stringify(payload) }, token),
  assignUserRole: (token: string, userId: string, payload: Record<string, unknown>) =>
    request<User>(`/users/${userId}/role`, { method: 'PATCH', body: JSON.stringify(payload) }, token),
  resetUserPin: (token: string, userId: string, new_pin: string) =>
    request<User>(`/users/${userId}/pin`, { method: 'PATCH', body: JSON.stringify({ new_pin }) }, token),
  deleteUser: (token: string, userId: string) =>
    request<void>(`/users/${userId}`, { method: 'DELETE' }, token),

  // Rides
  searchRides: (params: { travel_date?: string; source?: string; destination?: string; parcel_only?: boolean; include_past?: boolean }) => {
    const qs = new URLSearchParams();
    if (params.travel_date) qs.set('travel_date', params.travel_date);
    if (params.source) qs.set('source', params.source);
    if (params.destination) qs.set('destination', params.destination);
    if (params.parcel_only) qs.set('parcel_only', 'true');
    if (params.include_past) qs.set('include_past', 'true');
    return request<Ride[]>(`/rides?${qs.toString()}`);
  },
  createRide: (token: string, payload: Record<string, unknown>) =>
    request<Ride>('/rides', { method: 'POST', body: JSON.stringify(payload) }, token),
  deleteRide: (token: string, rideId: string) =>
    request<void>(`/rides/${rideId}`, { method: 'DELETE' }, token),

  // Seat Bookings
  listSeatBookings: (token: string, statusFilter?: string) =>
    request<SeatBooking[]>(
      `/bookings${statusFilter ? `?status_filter=${encodeURIComponent(statusFilter)}` : ''}`,
      {},
      token
    ),
  createSeatBooking: (token: string, payload: Record<string, unknown>) =>
    request<SeatBooking>('/bookings', { method: 'POST', body: JSON.stringify(payload) }, token),
  adminDecideSeat: (token: string, bookingId: string, status: string, admin_note?: string) =>
    request<SeatBooking>(
      `/bookings/${bookingId}/decision`,
      { method: 'PATCH', body: JSON.stringify({ status, admin_note }) },
      token
    ),
  shareBookingToVendor: (token: string, bookingId: string, vendor_id: string, fee_per_seat: number) =>
    request<SeatBooking>(
      `/bookings/${bookingId}/share-vendor`,
      { method: 'POST', body: JSON.stringify({ vendor_id, fee_per_seat }) },
      token
    ),
  vendorUpdateStatus: (token: string, bookingId: string, vendor_status: string) =>
    request<SeatBooking>(
      `/bookings/${bookingId}/vendor-status`,
      { method: 'PATCH', body: JSON.stringify({ vendor_status }) },
      token
    ),

  // Parcels
  listParcels: (token: string) => request<ParcelBooking[]>('/parcels', {}, token),
  createParcel: (token: string, payload: Record<string, unknown>) =>
    request<ParcelBooking>('/parcels', { method: 'POST', body: JSON.stringify(payload) }, token),
  updateParcelStatus: (token: string, parcelId: string, status: string, final_amount?: number, admin_note?: string) =>
    request<ParcelBooking>(
      `/parcels/${parcelId}/status`,
      { method: 'PATCH', body: JSON.stringify({ status, final_amount, admin_note }) },
      token
    ),

  // Backend Rules & Config
  getAppConfig: (versionCode = 30, platform = 'web') =>
    request<import('@/types').AppSplashConfig>(
      `/config/app-config?version_code=${encodeURIComponent(String(versionCode))}&platform=${encodeURIComponent(platform)}`
    ),
  getRules: () => request<BackendConfig>('/config/rules'),
  updateRules: (token: string, payload: Partial<BackendConfig>) =>
    request<BackendConfig>('/config/rules', { method: 'PUT', body: JSON.stringify(payload) }, token),

  // Analytics
  getPassengerAnalytics: (token: string) => request<PassengerAnalytics>('/analytics/passenger', {}, token),
  getVendorAnalytics: (token: string) => request<VendorAnalytics>('/analytics/vendor', {}, token),
  getAdminAnalytics: (token: string) => request<AdminAnalytics>('/analytics/admin', {}, token),

  // Policies
  getPolicy: (slug: string) =>
    request<{ slug: string; title: string; url: string; content: string[] }>(`/policies/${slug}`),

  // Push Notifications (Mobile FCM/Expo & In-App)
  registerPushToken: (
    token: string,
    payload: { token: string; platform?: 'android' | 'ios' | 'expo' | 'web'; provider?: 'fcm' | 'expo' | 'webpush'; device_label?: string }
  ) =>
    request<{ ok: boolean; platform: string; provider: string }>(
      '/notifications/register-token',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  listNotifications: (token: string, limit = 30) =>
    request<{
      ok: boolean;
      unreadCount: number;
      notifications: import('@/types').AppNotification[];
      devices: Array<{ id: string; platform: string; provider: string; deviceLabel: string; updatedAt: string }>;
    }>(`/notifications?limit=${limit}`, {}, token),
  markNotificationsRead: (token: string, notification_id?: string) =>
    request<{ ok: boolean }>(
      '/notifications/mark-read',
      { method: 'POST', body: JSON.stringify({ notification_id }) },
      token
    ),
  sendOfferNotification: (
    token: string,
    payload: { target_user_id?: string; title: string; body: string; promo_code?: string; target_tab?: 'search' | 'parcel' }
  ) =>
    request<{ ok: boolean; count: number }>(
      '/notifications/send-offer',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
};

export function formatCurrency(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}
