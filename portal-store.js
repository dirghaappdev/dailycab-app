/**
 * DailyCab Unified Web Portal — Data Store & Simulated Backend API
 * Designed to mirror the exact REST/Firestore data model for future Android & iOS apps.
 */

(function (window) {
  'use strict';

  const STORAGE_KEY = 'dailycab_portal_state_v6';

  const APP_META = {
    name: 'DailyCab',
    tagline: 'Your Journey. Our Commitment.',
    version: '2.0.0',
    versionCode: 30,
    buildNumber: '2026.12.01',
    supportPhone: '+91 9529657004',
    supportEmail: 'support@dailycab.co.in',
    policyUrls: {
      privacy: '#policy/privacy',
      about: '#policy/about',
      terms: '#policy/terms'
    }
  };

  const REJECTION_REASONS = [
    'Passenger Not Reachable',
    'Duplicate Booking',
    'Travel Plan Cancelled',
    'Seats / Cab Unavailable',
    'Pickup Point Out of Route',
    'Other'
  ];

  const MAHARASHTRA_CITIES = [
    {
      tier: 'Tier 1 Cities',
      cities: [
        'Kalyan-Dombivli',
        'Mumbai',
        'Nagpur',
        'Navi Mumbai',
        'Panvel',
        'Pimpri-Chinchwad',
        'Pune',
        'Thane',
        'Vasai-Virar'
      ]
    },
    {
      tier: 'Tier 2 Cities',
      cities: [
        'Ahilyanagar',
        'Akola',
        'Amravati',
        'Bhiwandi',
        'Chandrapur',
        'Chhatrapati Sambhajinagar',
        'Dhule',
        'Ichalkaranji',
        'Jalgaon',
        'Jalna',
        'Kolhapur',
        'Latur',
        'Malegaon',
        'Mira-Bhayandar',
        'Miraj',
        'Nanded',
        'Nashik',
        'Parbhani',
        'Sangli',
        'Satara',
        'Solapur',
        'Ulhasnagar'
      ]
    },
    {
      tier: 'Tier 3 Cities & Towns',
      cities: [
        'Alephata',
        'Alibag',
        'Amalner',
        'Ambajogai',
        'Baramati',
        'Barshi',
        'Beed',
        'Bhandara',
        'Bhusawal',
        'Buldhana',
        'Chakan',
        'Chalisgaon',
        'Chiplun',
        'Daund',
        'Dharashiv',
        'Gondia',
        'Hinganghat',
        'Hingoli',
        'Indapur',
        'Karad',
        'Khamgaon',
        'Kopargaon',
        'Kudal',
        'Lonavala',
        'Manmad',
        'Nandurbar',
        'Narayangaon',
        'Palghar',
        'Pandharpur',
        'Parli',
        'Phaltan',
        'Rahata',
        'Rahuri',
        'Ratnagiri',
        'Sangamner',
        'Sawantwadi',
        'Shirdi',
        'Shirur',
        'Shrirampur',
        'Sindhudurg',
        'Sinnar',
        'Talegaon Dabhade',
        'Udgir',
        'Wardha',
        'Washim',
        'Yavatmal',
        'Yeola'
      ]
    }
  ];

  function getOffsetDate(daysOffset) {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function createSeedState() {
    const today = getOffsetDate(0);

    return {
      currentUserId: null,
      users: [
        {
          id: 'usr_superadmin_1',
          role: 'superadmin',
          name: 'DailyCab Super Admin',
          phone: '8087998486',
          email: 'superadmin@dailycab.co.in',
          password: '654321', failedLoginAttempts: 0, lockedUntil: null,
          city: 'Shrirampur',
          createdAt: today
        }
      ],

      // Backend-controlled dynamic rules & parcel rate matrix
      backendConfig: {
        bookingRules: [
          'Arrive at your selected pickup point at least 10 minutes before scheduled departure.',
          'Free cancellation up to 4 hours before departure; 25% fee applies within 4 hours.',
          'Each seat includes 1 cabin bag (up to 10 kg) and 1 small backpack.',
          'If your preferred vehicle exceeds capacity, DailyCab may assign a verified partner cab at the same fare.',
          'Final seat confirmation is verified by our dispatch admin via phone/WhatsApp.'
        ],
        parcelRules: [
          'All parcels must be properly sealed and labeled with receiver name and active mobile number.',
          'Prohibited items: cash, jewelry, flammable goods, alcohol, illegal or hazardous materials.',
          'Probable fare range depends on exact weight & dimensions verified at pickup.',
          'Receiver must verify OTP/ID at the destination drop hub or handover point.',
          'Same-day express transit depends on cab departure slot and admin confirmation.'
        ],
        parcelWeights: [
          { id: 'w_under_1', label: 'Under 1 kg (Envelope / Small)', minPrice: 120, maxPrice: 180 },
          { id: 'w_1_5', label: '1 – 5 kg (Standard Box / Bag)', minPrice: 200, maxPrice: 320 },
          { id: 'w_5_15', label: '5 – 15 kg (Medium Carton)', minPrice: 350, maxPrice: 550 },
          { id: 'w_15_30', label: '15 – 30 kg (Heavy / Bulk)', minPrice: 600, maxPrice: 900 }
        ],
        parcelTypes: [
          'Documents & Envelopes',
          'Medicines & Healthcare',
          'Electronics & Gadgets',
          'Home Food / Tiffin',
          'Clothing & Personal Bag',
          'Auto / Hardware Spare Parts'
        ],
        parcelCategories: [
          { id: 'Standard', label: 'Standard Transit', multiplier: 1.0 },
          { id: 'Express', label: 'Express Same-Day', multiplier: 1.25 },
          { id: 'Fragile', label: 'Fragile Care', multiplier: 1.3 },
          { id: 'Perishable', label: 'Perishable / Food', multiplier: 1.15 }
        ],
        rejectionReasons: [...REJECTION_REASONS],
        softUpdateEnabled: false,
        softUpdateVersionCode: APP_META.versionCode,
        forceUpdateEnabled: false,
        forceUpdateVersionCode: 25,
        softUpdateMessage: 'A new update of DailyCab is available. Tap OK to continue.',
        forceUpdateMessage: 'Please update the DailyCab application from the store to continue.',
        versionCode: APP_META.versionCode,
        updatePolicy: 'none',
        updateMessage: 'You need to update the DailyCab application to the latest version.',
        androidStoreUrl: 'https://play.google.com/store/apps/details?id=in.co.dailycab',
        iosStoreUrl: 'https://apps.apple.com/app/dailycab',
        updateUrl: 'https://play.google.com/store/apps/details?id=in.co.dailycab',
        shareAppTitle: 'DailyCab — Daily Cab & Parcel App',
        shareAppMessage: 'Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!',
        shareAppUrl: 'https://dailycab.co.in',
        // Comparison baseline for passenger savings analytics
        alternativeTravelBaselinePerTrip: 1150, // average private cab share / multi-leg bus+auto cost
        popularCities: [
          'Shrirampur',
          'Sangamner',
          'Rahuri',
          'Ahilyanagar',
          'Alephata',
          'Pune (Wakad / Hinjawadi)',
          'Pune (Shivajinagar)',
          'Pune Airport (Lohegaon)'
        ],
        routePoints: {
          'Shrirampur': ['Shrirampur Bus Stand', 'Belapur Road Corner', 'Gondhavani Phata', 'Wardha Nagar Chowk', 'Shrirampur Railway Station Gate'],
          'Sangamner': ['Sangamner Bus Stand', 'Malpani Lawn Highway', 'Nashik Phata Bypass', 'Chandanapuri Ghat'],
          'Rahuri': ['Rahuri Bus Stand', 'MPKV University Gate', 'Rahuri Factory'],
          'Ahilyanagar': ['Ahilyanagar Maliwada Stand', 'Tarakpur Bus Stand', 'Savedi Premdan Chowk', 'MIDC Bypass'],
          'Alephata': ['Alephata Chowk', 'Pune-Nashik Highway Bypass', 'Otur Phata'],
          'Pune (Wakad / Hinjawadi)': ['Wakad Flyover Bridge', 'Hinjawadi Phase 1 Circle', 'Bhumkar Chowk', 'Balewadi High Street'],
          'Pune (Shivajinagar)': ['Shivajinagar Bus Stand', 'Sancheti Chowk', 'Swargate Stand', 'Sangamwadi Parking'],
          'Pune Airport (Lohegaon)': ['Pune Airport Arrival Gate 1', 'Viman Nagar Phoenix Mall', 'Kharadi Bypass', 'Yerwada Chowk']
        }
      },

      rides: [],
      seatBookings: [],
      parcelBookings: [],
      notifications: []
    };
  }

  const SESSION_USER_KEY = 'dailycab_session_user_id';
  const FIREBASE_OVERRIDE_KEY = 'dailycab_firebase_config_override';
  const SUPABASE_OVERRIDE_KEY = 'dailycab_supabase_config_override';
  const LOCAL_OTP_KEY = 'dailycab_local_otps_v1';

  let firestoreDb = null;
  let supabaseClient = null;
  let supabaseChannel = null;
  let supabasePollTimer = null;
  let initialCloudHydrated = false;
  let activeCloudState = null;
  let cloudUnsubscribers = [];
  let onCloudChangeCallback = null;
  let cloudStatus = {
    mode: 'local',
    connected: false,
    connecting: false,
    projectId: '',
    error: '',
    hasOverride: false
  };

  let cloudSnapshot = {
    users: {},
    rides: {},
    seatBookings: {},
    parcelBookings: {},
    backendConfig: ''
  };

  const SB_FIELD_MAPS = {
    rides: {
      id: 'id',
      adminId: 'admin_id',
      date: 'date',
      departureTime: 'departure_time',
      source: 'source',
      destination: 'destination',
      vehicleName: 'vehicle_name',
      pickupPoint: 'pickup_point',
      dropPoint: 'drop_point',
      viaPoints: 'via_points',
      pickupSpots: 'pickup_spots',
      dropSpots: 'drop_spots',
      capacity: 'capacity',
      pricePerSeat: 'price_per_seat',
      parcelEnabled: 'parcel_enabled',
      notes: 'notes'
    },
    seatBookings: {
      id: 'id',
      rideId: 'ride_id',
      passengerId: 'passenger_id',
      passengerName: 'passenger_name',
      passengerPhone: 'passenger_phone',
      seats: 'seats',
      pickupPoint: 'pickup_point',
      dropPoint: 'drop_point',
      preferredTime: 'preferred_time',
      unitPrice: 'unit_price',
      totalAmount: 'total_amount',
      paymentMethod: 'payment_method',
      paymentStatus: 'payment_status',
      gatewayReference: 'gateway_reference',
      status: 'status',
      vendorId: 'vendor_id',
      vendorStatus: 'vendor_status',
      vendorSettlementToAdmin: 'vendor_settlement_to_admin',
      adminNote: 'admin_note',
      createdAt: 'created_at'
    },
    parcelBookings: {
      id: 'id',
      rideId: 'ride_id',
      passengerId: 'passenger_id',
      senderName: 'sender_name',
      senderPhone: 'sender_phone',
      receiverName: 'receiver_name',
      receiverPhone: 'receiver_phone',
      source: 'source',
      destination: 'destination',
      parcelType: 'parcel_type',
      parcelCategory: 'parcel_category',
      weightId: 'weight_id',
      weightLabel: 'weight_label',
      probableMin: 'probable_min',
      probableMax: 'probable_max',
      finalAmount: 'final_amount',
      status: 'status',
      vendorId: 'vendor_id',
      adminNote: 'admin_note',
      createdAt: 'created_at'
    },
    backendConfig: {
      bookingRules: 'booking_rules',
      parcelRules: 'parcel_rules',
      parcelWeights: 'parcel_weights',
      parcelTypes: 'parcel_types',
      parcelCategories: 'parcel_categories',
      alternativeTravelBaselinePerTrip: 'alternative_travel_baseline_per_trip',
      popularCities: 'popular_cities',
      routePoints: 'route_points',
      rejectionReasons: 'rejection_reasons',
      softUpdateEnabled: 'soft_update_enabled',
      softUpdateVersionCode: 'soft_update_version_code',
      forceUpdateEnabled: 'force_update_enabled',
      forceUpdateVersionCode: 'force_update_version_code',
      softUpdateMessage: 'soft_update_message',
      forceUpdateMessage: 'force_update_message',
      versionCode: 'version_code',
      updatePolicy: 'update_policy',
      updateMessage: 'update_message',
      androidStoreUrl: 'android_store_url',
      iosStoreUrl: 'ios_store_url',
      updateUrl: 'update_url',
      shareAppTitle: 'share_app_title',
      shareAppMessage: 'share_app_message',
      shareAppUrl: 'share_app_url'
    }
  };

  function mapToDb(obj, map) {
    const out = {};
    Object.keys(map).forEach(jsKey => {
      if (obj[jsKey] !== undefined) out[map[jsKey]] = obj[jsKey];
    });
    return out;
  }

  function mapFromDb(row, map) {
    const out = {};
    Object.keys(map).forEach(jsKey => {
      const dbKey = map[jsKey];
      if (row[dbKey] !== undefined) out[jsKey] = row[dbKey];
    });
    return out;
  }

  function normalizePhone(val) {
    const digits = String(val || '').replace(/\D/g, '');
    if (digits.length > 10 && digits.startsWith('91')) return digits.slice(-10);
    if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
    return digits;
  }

  function cleanForFirestore(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getSupabaseConfig() {
    const fileCfg = window.DAILYCAB_SUPABASE_CONFIG;
    if (fileCfg && fileCfg.url && fileCfg.anonKey) {
      return { config: fileCfg, hasOverride: false };
    }
    try {
      const raw = localStorage.getItem(SUPABASE_OVERRIDE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.url && parsed.anonKey) {
          return { config: parsed, hasOverride: true };
        }
      }
    } catch (e) {
      // Ignore malformed override JSON
    }
    return { config: null, hasOverride: false };
  }

  function getFirebaseConfig() {
    const fileCfg = window.DAILYCAB_FIREBASE_CONFIG;
    if (fileCfg && fileCfg.apiKey && fileCfg.projectId) {
      return { config: fileCfg, hasOverride: false };
    }
    try {
      const raw = localStorage.getItem(FIREBASE_OVERRIDE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.apiKey && parsed.projectId) {
          return { config: parsed, hasOverride: true };
        }
      }
    } catch (e) {
      // Ignore malformed override JSON
    }
    return { config: null, hasOverride: false };
  }

  function getSavedSessionUserId() {
    try {
      return localStorage.getItem(SESSION_USER_KEY) || null;
    } catch (e) {
      return null;
    }
  }

  function saveSessionUserId(userId) {
    try {
      if (userId) localStorage.setItem(SESSION_USER_KEY, userId);
      else localStorage.removeItem(SESSION_USER_KEY);
    } catch (e) {
      // Ignore storage failures
    }
  }

  function ensureSuperAdmin(targetState) {
    if (!targetState || !Array.isArray(targetState.users)) return false;
    const superAdminSeed = createSeedState().users[0];
    let existing = targetState.users.find(u => u.id === 'usr_superadmin_1' || u.role === 'superadmin');
    if (!existing) {
      targetState.users.unshift(superAdminSeed);
      return true;
    }
    if (existing.phone === '9529657000') {
      existing.phone = '8087998486';
      return true;
    }
    return false;
  }

  function loadState() {
    if (activeCloudState) {
      activeCloudState.currentUserId = getSavedSessionUserId();
      ensureSuperAdmin(activeCloudState);
      return activeCloudState;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
        return seed;
      }
      const parsed = JSON.parse(raw);
      const sessionUid = getSavedSessionUserId();
      if (sessionUid && !parsed.currentUserId) {
        parsed.currentUserId = sessionUid;
      }
      if (ensureSuperAdmin(parsed)) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      }
      return parsed;
    } catch (e) {
      const seed = createSeedState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
  }

  function rebuildCloudSnapshot(state) {
    const snap = {
      users: {},
      rides: {},
      seatBookings: {},
      parcelBookings: {},
      backendConfig: JSON.stringify(cleanForFirestore(state.backendConfig || {}))
    };
    ['users', 'rides', 'seatBookings', 'parcelBookings'].forEach(col => {
      (state[col] || []).forEach(item => {
        if (item && item.id) {
          snap[col][item.id] = JSON.stringify(cleanForFirestore(item));
        }
      });
    });
    cloudSnapshot = snap;
  }

  async function commitFirestoreDiff(nextState, replaceAll = false) {
    if (!firestoreDb || (!initialCloudHydrated && !replaceAll)) return;
    try {
      const ops = [];
      const collections = ['users', 'rides', 'seatBookings', 'parcelBookings'];

      collections.forEach(col => {
        const nextMap = {};
        (nextState[col] || []).forEach(item => {
          if (!item || !item.id) return;
          const cleaned = cleanForFirestore(item);
          const serialized = JSON.stringify(cleaned);
          nextMap[item.id] = serialized;
          if (replaceAll || cloudSnapshot[col][item.id] !== serialized) {
            ops.push({ type: 'set', ref: firestoreDb.collection(col).doc(item.id), data: cleaned });
          }
        });

        Object.keys(cloudSnapshot[col]).forEach(oldId => {
          if (!nextMap[oldId]) {
            ops.push({ type: 'delete', ref: firestoreDb.collection(col).doc(oldId) });
          }
        });
        cloudSnapshot[col] = nextMap;
      });

      const cfgCleaned = cleanForFirestore(nextState.backendConfig || {});
      const cfgSerialized = JSON.stringify(cfgCleaned);
      if (replaceAll || cloudSnapshot.backendConfig !== cfgSerialized) {
        ops.push({ type: 'set', ref: firestoreDb.collection('config').doc('backendConfig'), data: cfgCleaned });
        cloudSnapshot.backendConfig = cfgSerialized;
      }

      for (let i = 0; i < ops.length; i += 400) {
        const batch = firestoreDb.batch();
        ops.slice(i, i + 400).forEach(op => {
          if (op.type === 'set') batch.set(op.ref, op.data);
          else batch.delete(op.ref);
        });
        await batch.commit();
      }
      cloudStatus.error = '';
    } catch (err) {
      cloudStatus.error = err && err.message ? err.message : 'Firestore write failed';
      if (typeof onCloudChangeCallback === 'function') {
        onCloudChangeCallback(activeCloudState || nextState, getCloudStatus());
      }
    }
  }

  function mergeUserIntoState(targetState, userObj) {
    if (!targetState || !userObj || !userObj.id) return;
    const idx = (targetState.users || []).findIndex(u => u.id === userObj.id);
    if (idx >= 0) targetState.users[idx] = userObj;
    else targetState.users.unshift(userObj);
  }

  async function commitSupabaseDiff(nextState, replaceAll = false) {
    if (!supabaseClient || (!initialCloudHydrated && !replaceAll)) return;
    try {
      const tableMap = [
        { col: 'rides', table: 'rides' },
        { col: 'seatBookings', table: 'seat_bookings' },
        { col: 'parcelBookings', table: 'parcel_bookings' }
      ];

      let touchedBookingOrParcel = false;
      for (const entry of tableMap) {
        const nextMap = {};
        const upserts = [];
        (nextState[entry.col] || []).forEach(item => {
          if (!item || !item.id) return;
          const dbRow = mapToDb(item, SB_FIELD_MAPS[entry.col]);
          const serialized = JSON.stringify(dbRow);
          nextMap[item.id] = serialized;
          if (replaceAll || cloudSnapshot[entry.col][item.id] !== serialized) {
            upserts.push(dbRow);
          }
        });

        const deletedIds = Object.keys(cloudSnapshot[entry.col]).filter(oldId => !nextMap[oldId]);
        cloudSnapshot[entry.col] = nextMap;

        if (upserts.length > 0) {
          let { error } = await supabaseClient.from(entry.table).upsert(upserts);
          if (error && entry.table === 'rides' && /pickup_spots|drop_spots/.test(String(error.message || ''))) {
            const fallbackUpserts = upserts.map(row => {
              const copy = { ...row };
              delete copy.pickup_spots;
              delete copy.drop_spots;
              return copy;
            });
            ({ error } = await supabaseClient.from(entry.table).upsert(fallbackUpserts));
          }
          if (error) throw error;
          if (entry.table === 'seat_bookings' || entry.table === 'parcel_bookings') {
            touchedBookingOrParcel = true;
          }
        }
        if (deletedIds.length > 0) {
          const { error } = await supabaseClient.from(entry.table).delete().in('id', deletedIds);
          if (error) throw error;
        }
      }

      if (touchedBookingOrParcel) {
        flushPendingPushNotifications().catch(() => {});
      }

      const cfgRow = { id: 1, ...mapToDb(nextState.backendConfig || {}, SB_FIELD_MAPS.backendConfig) };
      const cfgSerialized = JSON.stringify(cfgRow);
      if (replaceAll || cloudSnapshot.backendConfig !== cfgSerialized) {
        let { error } = await supabaseClient.from('backend_config').upsert(cfgRow);
        if (error && /rejection_reasons|soft_update_enabled|soft_update_version_code|force_update_enabled|force_update_version_code|soft_update_message|force_update_message|version_code|android_store_url|ios_store_url|update_policy|update_message|update_url|share_app_title|share_app_message|share_app_url/.test(String(error.message || ''))) {
          const fallbackCfgRow = { ...cfgRow };
          delete fallbackCfgRow.rejection_reasons;
          delete fallbackCfgRow.soft_update_enabled;
          delete fallbackCfgRow.soft_update_version_code;
          delete fallbackCfgRow.force_update_enabled;
          delete fallbackCfgRow.force_update_version_code;
          delete fallbackCfgRow.soft_update_message;
          delete fallbackCfgRow.force_update_message;
          delete fallbackCfgRow.version_code;
          delete fallbackCfgRow.android_store_url;
          delete fallbackCfgRow.ios_store_url;
          delete fallbackCfgRow.update_policy;
          delete fallbackCfgRow.update_message;
          delete fallbackCfgRow.update_url;
          delete fallbackCfgRow.share_app_title;
          delete fallbackCfgRow.share_app_message;
          delete fallbackCfgRow.share_app_url;
          ({ error } = await supabaseClient.from('backend_config').upsert(fallbackCfgRow));
        }
        if (error) throw error;
        cloudSnapshot.backendConfig = cfgSerialized;
      }

      cloudStatus.error = '';
    } catch (err) {
      cloudStatus.error = err && err.message ? err.message : 'Supabase write failed';
      if (typeof onCloudChangeCallback === 'function') {
        onCloudChangeCallback(activeCloudState || nextState, getCloudStatus());
      }
    }
  }

  async function loadSupabaseSnapshot(silent = false) {
    if (!supabaseClient) return;
    try {
      const sessionUid = getSavedSessionUserId();
      const [ridesRes, seatRes, parcelRes, cfgRes, routePtsRes, vendorsRes, sessionRes] = await Promise.all([
        supabaseClient.from('rides').select('*'),
        supabaseClient.from('seat_bookings').select('*'),
        supabaseClient.from('parcel_bookings').select('*'),
        supabaseClient.from('backend_config').select('*').eq('id', 1).maybeSingle(),
        supabaseClient.from('route_points').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
        supabaseClient.rpc('dailycab_list_vendors_public'),
        sessionUid ? supabaseClient.rpc('dailycab_get_session_user', { p_user_id: sessionUid }) : Promise.resolve({ data: null })
      ]);

      if (ridesRes.error) throw ridesRes.error;
      if (seatRes.error) throw seatRes.error;
      if (parcelRes.error) throw parcelRes.error;

      const nextState = createSeedState();
      const seedRoutePoints = nextState.backendConfig.routePoints;
      const seedRejectionReasons = nextState.backendConfig.rejectionReasons;
      nextState.users = [];
      nextState.rides = (ridesRes.data || []).map(r => mapFromDb(r, SB_FIELD_MAPS.rides));
      nextState.seatBookings = (seatRes.data || []).map(b => mapFromDb(b, SB_FIELD_MAPS.seatBookings));
      nextState.parcelBookings = (parcelRes.data || []).map(p => mapFromDb(p, SB_FIELD_MAPS.parcelBookings));
      if (cfgRes.data) {
        nextState.backendConfig = {
          ...nextState.backendConfig,
          ...mapFromDb(cfgRes.data, SB_FIELD_MAPS.backendConfig)
        };
        try {
          const cached = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
          if (cached && typeof cached === 'object') {
            cached.backendConfig = nextState.backendConfig;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cached));
          }
        } catch (e) {}
      }
      if (!Array.isArray(nextState.backendConfig.rejectionReasons) || nextState.backendConfig.rejectionReasons.length === 0) {
        nextState.backendConfig.rejectionReasons = seedRejectionReasons;
      }
      if (!nextState.backendConfig.routePoints || Object.keys(nextState.backendConfig.routePoints).length === 0) {
        const grouped = {};
        if (routePtsRes && Array.isArray(routePtsRes.data) && routePtsRes.data.length > 0) {
          routePtsRes.data.forEach(rp => {
            if (!grouped[rp.city]) grouped[rp.city] = [];
            grouped[rp.city].push(rp.point_name);
          });
        }
        nextState.backendConfig.routePoints = Object.keys(grouped).length > 0 ? grouped : seedRoutePoints;
      }

      const vendorList = Array.isArray(vendorsRes.data) ? vendorsRes.data : [];
      vendorList.forEach(v => mergeUserIntoState(nextState, v));

      let currentUser = sessionRes && sessionRes.data && sessionRes.data.ok ? sessionRes.data.user : null;
      if (currentUser) {
        mergeUserIntoState(nextState, currentUser);
        if (currentUser.role === 'superadmin') {
          const allUsersRes = await supabaseClient.rpc('dailycab_superadmin_list_users', { p_actor_id: currentUser.id });
          if (allUsersRes.data && allUsersRes.data.ok && Array.isArray(allUsersRes.data.users)) {
            nextState.users = allUsersRes.data.users;
          }
        }
        nextState.currentUserId = currentUser.id;
      } else {
        if (sessionUid) saveSessionUserId(null);
        nextState.currentUserId = null;
      }

      const snap = { users: {}, rides: {}, seatBookings: {}, parcelBookings: {}, backendConfig: '' };
      snap.rides = Object.fromEntries(nextState.rides.map(r => [r.id, JSON.stringify(mapToDb(r, SB_FIELD_MAPS.rides))]));
      snap.seatBookings = Object.fromEntries(nextState.seatBookings.map(b => [b.id, JSON.stringify(mapToDb(b, SB_FIELD_MAPS.seatBookings))]));
      snap.parcelBookings = Object.fromEntries(nextState.parcelBookings.map(p => [p.id, JSON.stringify(mapToDb(p, SB_FIELD_MAPS.parcelBookings))]));
      snap.backendConfig = JSON.stringify({ id: 1, ...mapToDb(nextState.backendConfig, SB_FIELD_MAPS.backendConfig) });
      cloudSnapshot = snap;

      activeCloudState = nextState;
      initialCloudHydrated = true;
      cloudStatus.connected = true;
      cloudStatus.connecting = false;
      cloudStatus.error = '';

      if (!silent && typeof onCloudChangeCallback === 'function') {
        onCloudChangeCallback(activeCloudState, getCloudStatus());
      }
    } catch (err) {
      cloudStatus.connected = false;
      cloudStatus.connecting = false;
      cloudStatus.error = err && err.message ? err.message : 'Unable to sync with Supabase.';
      if (typeof onCloudChangeCallback === 'function') {
        onCloudChangeCallback(loadState(), getCloudStatus());
      }
    }
  }

  function saveState(state) {
    saveSessionUserId(state ? state.currentUserId : null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore quota errors
    }
    if (supabaseClient && initialCloudHydrated) {
      activeCloudState = state;
      commitSupabaseDiff(state, false);
    } else if (firestoreDb && initialCloudHydrated) {
      activeCloudState = state;
      commitFirestoreDiff(state, false);
    }
  }

  function resetDemoState() {
    const seed = createSeedState();
    saveSessionUserId(null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    } catch (e) {
      // Ignore quota errors
    }
    if (supabaseClient && initialCloudHydrated) {
      activeCloudState = seed;
      commitSupabaseDiff(seed, true);
    } else if (firestoreDb && initialCloudHydrated) {
      activeCloudState = seed;
      commitFirestoreDiff(seed, true);
    }
    return seed;
  }

  async function initCloudSync(onChange) {
    if (typeof onChange === 'function') {
      onCloudChangeCallback = onChange;
    }

    cloudUnsubscribers.forEach(unsub => {
      try { unsub(); } catch (e) {}
    });
    cloudUnsubscribers = [];
    if (supabaseChannel && supabaseClient) {
      try { supabaseClient.removeChannel(supabaseChannel); } catch (e) {}
      supabaseChannel = null;
    }
    if (supabasePollTimer) {
      clearInterval(supabasePollTimer);
      supabasePollTimer = null;
    }
    initialCloudHydrated = false;
    firestoreDb = null;
    supabaseClient = null;
    activeCloudState = null;

    // 1. Check Supabase configuration first
    const sb = getSupabaseConfig();
    if (sb.config) {
      let projectName = sb.config.url;
      try {
        projectName = new URL(sb.config.url).hostname.split('.')[0];
      } catch (e) {}

      if (!window.supabase || typeof window.supabase.createClient !== 'function') {
        cloudStatus = {
          mode: 'local',
          connected: false,
          connecting: false,
          projectId: projectName,
          error: 'Supabase SDK failed to load.',
          hasOverride: sb.hasOverride
        };
        if (onCloudChangeCallback) onCloudChangeCallback(loadState(), getCloudStatus());
        return getCloudStatus();
      }

      cloudStatus = {
        mode: 'supabase',
        connected: false,
        connecting: true,
        projectId: projectName,
        error: '',
        hasOverride: sb.hasOverride
      };
      if (onCloudChangeCallback) onCloudChangeCallback(loadState(), getCloudStatus());

      supabaseClient = window.supabase.createClient(sb.config.url, sb.config.anonKey);
      await loadSupabaseSnapshot(false);

      if (cloudStatus.connected) {
        supabaseChannel = supabaseClient
          .channel('dailycab-public-sync')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'rides' }, () => loadSupabaseSnapshot(false))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'seat_bookings' }, () => loadSupabaseSnapshot(false))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'parcel_bookings' }, () => loadSupabaseSnapshot(false))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'backend_config' }, () => loadSupabaseSnapshot(false))
          .subscribe();

        supabasePollTimer = setInterval(() => {
          if (document.visibilityState === 'visible') {
            loadSupabaseSnapshot(false);
          }
        }, 15000);
      }
      return getCloudStatus();
    }

    // 2. Otherwise check Firebase Cloud Firestore
    const { config, hasOverride } = getFirebaseConfig();
    if (!config || !window.firebase || typeof window.firebase.firestore !== 'function') {
      cloudStatus = {
        mode: 'local',
        connected: false,
        connecting: false,
        projectId: config ? config.projectId : '',
        error: config && !window.firebase ? 'Firebase SDK failed to load.' : '',
        hasOverride
      };
      if (onCloudChangeCallback) onCloudChangeCallback(loadState(), getCloudStatus());
      return getCloudStatus();
    }

    cloudStatus = {
      mode: 'firestore',
      connected: false,
      connecting: true,
      projectId: config.projectId,
      error: '',
      hasOverride
    };
    if (onCloudChangeCallback) onCloudChangeCallback(loadState(), getCloudStatus());

    try {
      const existingApp = window.firebase.apps.find(a => a.name === 'dailycab-cloud');
      if (existingApp) {
        await existingApp.delete();
      }
      const app = window.firebase.initializeApp(config, 'dailycab-cloud');
      const db = window.firebase.firestore(app);
      firestoreDb = db;

      const [userProbe, cfgProbe] = await Promise.all([
        db.collection('users').limit(1).get(),
        db.collection('config').doc('backendConfig').get()
      ]);

      if (userProbe.empty && !cfgProbe.exists) {
        const seed = createSeedState();
        cloudSnapshot = { users: {}, rides: {}, seatBookings: {}, parcelBookings: {}, backendConfig: '' };
        await commitFirestoreDiff(seed, true);
      }

      const nextCloudState = createSeedState();
      nextCloudState.currentUserId = getSavedSessionUserId();

      const pending = { users: true, rides: true, seatBookings: true, parcelBookings: true, config: true };
      const maybeEmit = key => {
        delete pending[key];
        if (Object.keys(pending).length === 0) {
          initialCloudHydrated = true;
          cloudStatus = {
            mode: 'firestore',
            connected: true,
            connecting: false,
            projectId: config.projectId,
            error: '',
            hasOverride
          };
          const changedSuperAdmin = ensureSuperAdmin(nextCloudState);
          if (changedSuperAdmin) {
            const sa = nextCloudState.users.find(u => u.id === 'usr_superadmin_1' || u.role === 'superadmin');
            if (sa) {
              db.collection('users').doc(sa.id).set(cleanForFirestore(sa)).catch(() => {});
            }
          }
        }
        activeCloudState = nextCloudState;
        activeCloudState.currentUserId = getSavedSessionUserId();
        rebuildCloudSnapshot(activeCloudState);
        if (initialCloudHydrated && onCloudChangeCallback) {
          onCloudChangeCallback(activeCloudState, getCloudStatus());
        }
      };

      const onError = err => {
        cloudStatus = {
          mode: 'firestore',
          connected: false,
          connecting: false,
          projectId: config.projectId,
          error: err && err.message ? err.message : 'Firestore permission or network error.',
          hasOverride
        };
        if (onCloudChangeCallback) onCloudChangeCallback(loadState(), getCloudStatus());
      };

      ['users', 'rides', 'seatBookings', 'parcelBookings'].forEach(col => {
        const unsub = db.collection(col).onSnapshot(snapshot => {
          const items = [];
          snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
          nextCloudState[col] = items;
          maybeEmit(col);
        }, onError);
        cloudUnsubscribers.push(unsub);
      });

      const unsubCfg = db.collection('config').doc('backendConfig').onSnapshot(doc => {
        if (doc.exists && doc.data()) {
          nextCloudState.backendConfig = doc.data();
        }
        maybeEmit('config');
      }, onError);
      cloudUnsubscribers.push(unsubCfg);
    } catch (err) {
      firestoreDb = null;
      initialCloudHydrated = false;
      cloudStatus = {
        mode: 'local',
        connected: false,
        connecting: false,
        projectId: config.projectId,
        error: err && err.message ? err.message : 'Unable to connect to Firestore.',
        hasOverride
      };
      if (onCloudChangeCallback) onCloudChangeCallback(loadState(), getCloudStatus());
    }
    return getCloudStatus();
  }

  function getCloudStatus() {
    return { ...cloudStatus };
  }

  function setSupabaseConfigOverride(configObj) {
    if (!configObj || !configObj.url || !configObj.anonKey) {
      throw new Error('Supabase config must include Project URL and anon public key.');
    }
    localStorage.setItem(SUPABASE_OVERRIDE_KEY, JSON.stringify({
      url: String(configObj.url).trim().replace(/\/+$/, ''),
      anonKey: String(configObj.anonKey).trim(),
      useEdgeFunctionOtp: Boolean(configObj.useEdgeFunctionOtp)
    }));
    return initCloudSync(onCloudChangeCallback);
  }

  function setFirebaseConfigOverride(configObj) {
    if (!configObj || !configObj.apiKey || !configObj.projectId) {
      throw new Error('Firebase config must include at least apiKey and projectId.');
    }
    localStorage.setItem(FIREBASE_OVERRIDE_KEY, JSON.stringify(configObj));
    return initCloudSync(onCloudChangeCallback);
  }

  function clearCloudConfigOverrides() {
    localStorage.removeItem(SUPABASE_OVERRIDE_KEY);
    localStorage.removeItem(FIREBASE_OVERRIDE_KEY);
    return initCloudSync(onCloudChangeCallback);
  }

  // =========================================================
  // MOBILE OTP VERIFICATION & AUTH ACTIONS (Supabase RPC + Local/Firebase Fallback)
  // =========================================================
  function loadLocalOtps() {
    try {
      return JSON.parse(sessionStorage.getItem(LOCAL_OTP_KEY) || '{}');
    } catch (e) {
      return {};
    }
  }

  function saveLocalOtps(map) {
    try {
      sessionStorage.setItem(LOCAL_OTP_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  async function checkPhoneStatus(rawPhone) {
    const phone = normalizePhone(rawPhone);
    if (!/^\d{10}$/.test(phone)) {
      return { ok: false, error: 'Mobile number must be exactly 10 digits.' };
    }

    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_check_phone', { p_phone: phone });
      if (error) return { ok: false, error: error.message };
      return data;
    }

    const currentState = loadState();
    const exists = (currentState.users || []).some(u => normalizePhone(u.phone) === phone);
    return { ok: true, phone, exists };
  }

  async function requestMobileOtp(rawPhone) {
    const phone = normalizePhone(rawPhone);
    if (!/^\d{10}$/.test(phone)) {
      return { ok: false, error: 'Mobile number must be exactly 10 digits.' };
    }

    if (supabaseClient) {
      const { config } = getSupabaseConfig();
      if (config && config.useEdgeFunctionOtp) {
        const headers = {
          'Content-Type': 'application/json',
          apikey: config.anonKey
        };
        if (config.anonKey && !String(config.anonKey).startsWith('sb_publishable_')) {
          headers.Authorization = `Bearer ${config.anonKey}`;
        }
        const res = await fetch(`${config.url}/functions/v1/send-otp`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ phone })
        });
        return await res.json();
      }
      const { data, error } = await supabaseClient.rpc('dailycab_request_phone_otp', { p_phone: phone });
      if (error) return { ok: false, error: error.message };
      return data;
    }

    const currentState = loadState();
    if ((currentState.users || []).some(u => normalizePhone(u.phone) === phone)) {
      return { ok: false, error: 'This mobile number is already registered. Please sign in.' };
    }
    const otps = loadLocalOtps();
    const prev = otps[phone];
    const now = Date.now();
    if (prev && prev.lastSentAt && now - prev.lastSentAt < 30000) {
      const wait = Math.max(1, Math.ceil((30000 - (now - prev.lastSentAt)) / 1000));
      return { ok: false, error: `Please wait ${wait} second(s) before requesting another OTP.` };
    }
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    otps[phone] = { otp, purpose: 'signup', expiresAt: now + 5 * 60 * 1000, attempts: 0, lastSentAt: now, token: null };
    saveLocalOtps(otps);
    return { ok: true, phone, purpose: 'signup', expires_in: 300, test_otp: otp };
  }

  async function requestForgotPinOtp(rawPhone) {
    const phone = normalizePhone(rawPhone);
    if (!/^\d{10}$/.test(phone)) {
      return { ok: false, error: 'Mobile number must be exactly 10 digits.' };
    }

    if (supabaseClient) {
      const { config } = getSupabaseConfig();
      if (config && config.useEdgeFunctionOtp) {
        try {
          const headers = {
            'Content-Type': 'application/json',
            apikey: config.anonKey
          };
          if (config.anonKey && !String(config.anonKey).startsWith('sb_publishable_')) {
            headers.Authorization = `Bearer ${config.anonKey}`;
          }
          const res = await fetch(`${config.url}/functions/v1/send-otp`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ phone, purpose: 'forgot_pin' })
          });
          const json = await res.json();
          if (res.ok && json && json.ok) return json;
          // If deployed Edge Function predates purpose support, fall through to dedicated RPC
          if (!/already registered/i.test(String(json?.error || ''))) {
            return json;
          }
        } catch (e) {
          // Fall back to direct RPC below
        }
      }
      const { data, error } = await supabaseClient.rpc('dailycab_request_forgot_pin_otp', { p_phone: phone });
      if (error) return { ok: false, error: error.message };
      return data;
    }

    const currentState = loadState();
    if (!(currentState.users || []).some(u => normalizePhone(u.phone) === phone)) {
      return { ok: false, error: 'No active account found for this mobile number.' };
    }
    const otps = loadLocalOtps();
    const prev = otps[phone];
    const now = Date.now();
    if (prev && prev.lastSentAt && now - prev.lastSentAt < 30000) {
      const wait = Math.max(1, Math.ceil((30000 - (now - prev.lastSentAt)) / 1000));
      return { ok: false, error: `Please wait ${wait} second(s) before requesting another OTP.` };
    }
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    otps[phone] = { otp, purpose: 'forgot_pin', expiresAt: now + 5 * 60 * 1000, attempts: 0, lastSentAt: now, token: null };
    saveLocalOtps(otps);
    return { ok: true, phone, purpose: 'forgot_pin', expires_in: 300, test_otp: otp };
  }

  async function verifyMobileOtp(rawPhone, rawOtp, purpose = 'signup') {
    const phone = normalizePhone(rawPhone);
    const otp = String(rawOtp || '').replace(/\D/g, '');
    if (!/^\d{10}$/.test(phone) || !/^\d{6}$/.test(otp)) {
      return { ok: false, error: 'Enter a valid 10-digit mobile number and 6-digit OTP.' };
    }

    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_verify_phone_otp', { p_phone: phone, p_otp: otp });
      if (error) return { ok: false, error: error.message };
      return data;
    }

    const otps = loadLocalOtps();
    const rec = otps[phone];
    if (!rec || (rec.purpose && rec.purpose !== purpose)) {
      return { ok: false, error: 'No OTP requested for this mobile number. Click Send OTP first.' };
    }
    if (Date.now() > rec.expiresAt) return { ok: false, error: 'OTP expired. Please request a new OTP.' };
    if (rec.attempts >= 5) return { ok: false, error: 'Too many wrong OTP attempts. Request a new OTP.' };
    if (rec.otp !== otp) {
      rec.attempts += 1;
      saveLocalOtps(otps);
      return { ok: false, error: `Incorrect OTP. ${Math.max(0, 5 - rec.attempts)} attempt(s) remaining.` };
    }
    rec.token = `vrf_${phone}_${Math.random().toString(36).slice(2, 10)}`;
    saveLocalOtps(otps);
    return { ok: true, phone, verification_token: rec.token };
  }

  async function resetPinWithOtp({ phone: rawPhone, verificationToken, newPin }) {
    const phone = normalizePhone(rawPhone);
    const cleanPin = String(newPin || '').replace(/\D/g, '');
    if (!/^\d{10}$/.test(phone)) {
      return { ok: false, error: 'Mobile number must be exactly 10 digits.' };
    }
    if (!/^\d{6}$/.test(cleanPin)) {
      return { ok: false, error: 'New PIN must be exactly 6 numeric digits.' };
    }

    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_reset_pin_with_otp', {
        p_phone: phone,
        p_verification_token: String(verificationToken || ''),
        p_new_pin: cleanPin
      });
      if (error) return { ok: false, error: error.message };
      if (!data || !data.ok) return data || { ok: false, error: 'Unable to reset PIN.' };
      saveSessionUserId(data.user.id);
      await loadSupabaseSnapshot(true);
      return { ok: true, user: data.user, state: loadState() };
    }

    const otps = loadLocalOtps();
    const rec = otps[phone];
    if (!rec || rec.purpose !== 'forgot_pin' || !verificationToken || rec.token !== verificationToken || Date.now() > rec.expiresAt + 15 * 60 * 1000) {
      return { ok: false, error: 'Please verify your 10-digit mobile number with Forgot PIN OTP first.' };
    }

    const currentState = loadState();
    const user = (currentState.users || []).find(u => normalizePhone(u.phone) === phone);
    if (!user) {
      return { ok: false, error: 'No active account found for this mobile number.' };
    }
    user.password = cleanPin;
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    currentState.currentUserId = user.id;
    delete otps[phone];
    saveLocalOtps(otps);
    saveState(currentState);
    return { ok: true, user, state: currentState };
  }

  async function authLogin(rawIdentifier, pin) {
    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_login', {
        p_identifier: rawIdentifier,
        p_pin: pin
      });
      if (error) return { ok: false, error: error.message };
      if (!data || !data.ok) return data || { ok: false, error: 'Login failed.' };
      saveSessionUserId(data.user.id);
      await loadSupabaseSnapshot(true);
      return { ok: true, user: data.user, state: loadState() };
    }

    const currentState = loadState();
    const raw = String(rawIdentifier || '').trim();
    const identifier = raw.toLowerCase();
    const identifierPhone = normalizePhone(raw);
    const user = (currentState.users || []).find(u => {
      const uEmail = String(u.email || '').trim().toLowerCase();
      const uPhone = normalizePhone(u.phone);
      return uEmail === identifier || (identifierPhone && uPhone === identifierPhone) || String(u.phone || '').trim().toLowerCase() === identifier;
    });
    if (!user) {
      return { ok: false, error: 'Account not found. Check your mobile number/email or create a new account.' };
    }
    const now = Date.now();
    if (user.lockedUntil && user.lockedUntil > now) {
      const mins = Math.max(1, Math.ceil((user.lockedUntil - now) / 60000));
      return { ok: false, locked: true, error: `Too many wrong PIN attempts. Account locked for ${mins} minute(s). Contact Super Admin to unlock.` };
    }
    if (user.password !== pin) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockedUntil = now + 15 * 60 * 1000;
        saveState(currentState);
        return { ok: false, locked: true, error: 'Account locked for 15 minutes after 5 failed PIN attempts.' };
      }
      const remaining = 5 - user.failedLoginAttempts;
      saveState(currentState);
      return { ok: false, error: `Invalid 6-digit PIN. ${remaining} attempt(s) remaining before 15-minute lock.` };
    }
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    currentState.currentUserId = user.id;
    saveState(currentState);
    return { ok: true, user, state: currentState };
  }

  async function authRegister(payload) {
    const phone = normalizePhone(payload.phone);
    const email = String(payload.email || '').trim().toLowerCase();
    const name = String(payload.name || '').trim();
    const city = String(payload.city || '').trim();
    const pin = String(payload.pin || '').trim();

    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_register', {
        p_name: name,
        p_phone: phone,
        p_email: email,
        p_city: city,
        p_pin: pin,
        p_verification_token: payload.verificationToken || ''
      });
      if (error) return { ok: false, error: error.message };
      if (!data || !data.ok) return data || { ok: false, error: 'Registration failed.' };
      saveSessionUserId(data.user.id);
      await loadSupabaseSnapshot(true);
      return { ok: true, user: data.user, state: loadState() };
    }

    const otps = loadLocalOtps();
    const otpRec = otps[phone];
    if (!otpRec || !otpRec.token || otpRec.token !== payload.verificationToken) {
      return { ok: false, error: 'Please verify your 10-digit mobile number with OTP first.' };
    }
    const currentState = loadState();
    if ((currentState.users || []).some(u => normalizePhone(u.phone) === phone || String(u.email || '').toLowerCase() === email)) {
      return { ok: false, error: 'An account with this mobile number or email already exists. Please sign in instead.' };
    }
    const newUser = {
      id: generateId('usr'),
      role: 'passenger',
      name,
      phone,
      email,
      password: pin,
      phoneVerified: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      city,
      createdAt: getOffsetDate(0)
    };
    currentState.users.push(newUser);
    currentState.currentUserId = newUser.id;
    delete otps[phone];
    saveLocalOtps(otps);
    saveState(currentState);
    return { ok: true, user: newUser, state: currentState };
  }

  async function superAdminCreateUser(actorId, payload) {
    const phone = normalizePhone(payload.phone);
    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_superadmin_create_user', {
        p_actor_id: actorId,
        p_role: payload.role,
        p_name: payload.name,
        p_phone: phone,
        p_email: payload.email,
        p_city: payload.city,
        p_pin: payload.pin,
        p_vehicle_name: payload.vehicleName || null,
        p_vehicle_number: payload.vehicleNumber || null,
        p_assigned_hub: payload.assignedHub || null
      });
      if (error) return { ok: false, error: error.message };
      if (!data || !data.ok) return data || { ok: false, error: 'Failed to create user.' };
      await loadSupabaseSnapshot(true);
      return { ok: true, user: data.user, state: loadState() };
    }

    const currentState = loadState();
    const actor = currentState.users.find(u => u.id === actorId);
    if (!actor || actor.role !== 'superadmin') return { ok: false, error: 'Only Super Admin can manage users.' };
    const email = String(payload.email || '').trim().toLowerCase();
    if (currentState.users.some(u => normalizePhone(u.phone) === phone || u.email.toLowerCase() === email)) {
      return { ok: false, error: 'A user with this mobile number or email already exists.' };
    }
    const created = {
      id: generateId('usr'),
      role: payload.role,
      name: payload.name,
      phone,
      email,
      password: payload.pin,
      phoneVerified: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      city: payload.city,
      createdAt: getOffsetDate(0)
    };
    if (payload.role === 'vendor') {
      created.vehicleName = payload.vehicleName || 'AC Cab';
      created.vehicleNumber = payload.vehicleNumber || 'MH 17 XX 0000';
      created.availableDates = [getOffsetDate(0), getOffsetDate(1), getOffsetDate(2)];
      created.seatRateToAdmin = 120;
    } else if (payload.role === 'helper') {
      created.assignedHub = payload.assignedHub || `${payload.city} Hub`;
    }
    currentState.users.unshift(created);
    saveState(currentState);
    return { ok: true, user: created, state: currentState };
  }

  async function superAdminAssignRole(actorId, targetId, payload) {
    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_superadmin_assign_role', {
        p_actor_id: actorId,
        p_target_id: targetId,
        p_role: payload.role,
        p_vehicle_name: payload.vehicleName || null,
        p_vehicle_number: payload.vehicleNumber || null,
        p_assigned_hub: payload.assignedHub || null
      });
      if (error) return { ok: false, error: error.message };
      if (!data || !data.ok) return data || { ok: false, error: 'Role assignment failed.' };
      await loadSupabaseSnapshot(true);
      return { ok: true, user: data.user, state: loadState() };
    }

    const currentState = loadState();
    const target = currentState.users.find(u => u.id === targetId);
    if (!target || target.role === 'superadmin') return { ok: false, error: 'User cannot be modified.' };
    target.role = payload.role;
    if (payload.role === 'vendor') {
      target.vehicleName = payload.vehicleName || target.vehicleName || 'AC Cab';
      target.vehicleNumber = payload.vehicleNumber || target.vehicleNumber || 'MH 17 XX 0000';
      if (!Array.isArray(target.availableDates) || target.availableDates.length === 0) {
        target.availableDates = [getOffsetDate(0), getOffsetDate(1), getOffsetDate(2)];
      }
      target.seatRateToAdmin = target.seatRateToAdmin || 120;
    } else if (payload.role === 'helper') {
      target.assignedHub = payload.assignedHub || target.assignedHub || `${target.city || 'Main'} Hub`;
    }
    saveState(currentState);
    return { ok: true, user: target, state: currentState };
  }

  async function superAdminResetPin(actorId, targetId, newPin) {
    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_superadmin_reset_pin', {
        p_actor_id: actorId,
        p_target_id: targetId,
        p_new_pin: newPin
      });
      if (error) return { ok: false, error: error.message };
      if (!data || !data.ok) return data || { ok: false, error: 'Reset PIN failed.' };
      await loadSupabaseSnapshot(true);
      return { ok: true, user: data.user, state: loadState() };
    }

    const currentState = loadState();
    const target = currentState.users.find(u => u.id === targetId);
    if (!target) return { ok: false, error: 'User not found.' };
    target.password = newPin;
    target.failedLoginAttempts = 0;
    target.lockedUntil = null;
    saveState(currentState);
    return { ok: true, user: target, state: currentState };
  }

  async function superAdminDeleteUser(actorId, targetId) {
    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_superadmin_delete_user', {
        p_actor_id: actorId,
        p_target_id: targetId
      });
      if (error) return { ok: false, error: error.message };
      await loadSupabaseSnapshot(true);
      return { ok: true, state: loadState() };
    }

    const currentState = loadState();
    currentState.users = currentState.users.filter(u => u.id !== targetId || u.role === 'superadmin');
    saveState(currentState);
    return { ok: true, state: currentState };
  }

  async function updateMyProfile(userId, payload) {
    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_update_my_profile', {
        p_user_id: userId,
        p_name: payload.name,
        p_phone: normalizePhone(payload.phone),
        p_email: payload.email,
        p_city: payload.city,
        p_vehicle_name: payload.vehicleName || null,
        p_vehicle_number: payload.vehicleNumber || null,
        p_available_dates: payload.availableDates || null
      });
      if (error) return { ok: false, error: error.message };
      await loadSupabaseSnapshot(true);
      return { ok: true, state: loadState() };
    }

    const currentState = loadState();
    const user = currentState.users.find(u => u.id === userId);
    if (user) {
      Object.assign(user, payload);
      saveState(currentState);
    }
    return { ok: true, state: currentState };
  }

  async function deleteMyProfile(userId) {
    if (supabaseClient) {
      await supabaseClient.rpc('dailycab_delete_my_profile', { p_user_id: userId });
      saveSessionUserId(null);
      await loadSupabaseSnapshot(true);
      return { ok: true, state: loadState() };
    }

    const currentState = loadState();
    currentState.users = currentState.users.filter(u => u.id !== userId);
    currentState.currentUserId = null;
    saveState(currentState);
    return { ok: true, state: currentState };
  }

  async function changeMyPin(userId, currentPin, newPin) {
    if (!/^\d{6}$/.test(String(currentPin || '')) || !/^\d{6}$/.test(String(newPin || ''))) {
      return { ok: false, error: 'Both current and new PINs must be 6 numeric digits.' };
    }
    if (currentPin === newPin) {
      return { ok: false, error: 'New 6-digit PIN must be different from your current PIN.' };
    }
    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_change_my_pin', {
        p_user_id: userId,
        p_current_pin: currentPin,
        p_new_pin: newPin
      });
      if (error) return { ok: false, error: error.message };
      return data || { ok: false, error: 'Unable to update PIN.' };
    }

    const currentState = loadState();
    const user = (currentState.users || []).find(u => u.id === userId);
    if (!user) return { ok: false, error: 'User not found.' };
    if (user.password !== currentPin) return { ok: false, error: 'Current 6-digit PIN is incorrect.' };
    user.password = newPin;
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    saveState(currentState);
    return { ok: true, state: currentState };
  }

  async function flushPendingPushNotifications(notificationId = null) {
    const { config } = getSupabaseConfig();
    if (!config || !config.url || !config.anonKey) return { ok: false };
    try {
      const headers = {
        'Content-Type': 'application/json',
        apikey: config.anonKey
      };
      if (config.anonKey && !String(config.anonKey).startsWith('sb_publishable_')) {
        headers.Authorization = `Bearer ${config.anonKey}`;
      }
      const res = await fetch(`${config.url}/functions/v1/send-push`, {
        method: 'POST',
        headers,
        body: JSON.stringify(notificationId ? { notification_id: notificationId } : { flush_pending: true, limit: 25 })
      });
      return await res.json().catch(() => ({ ok: res.ok }));
    } catch (e) {
      return { ok: false };
    }
  }

  async function registerPushToken(userId, token, platform = 'android', provider = 'fcm', deviceLabel = '') {
    const cleanToken = String(token || '').trim();
    if (!userId || cleanToken.length < 10) {
      return { ok: false, error: 'Valid user ID and device token are required.' };
    }
    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_register_push_token', {
        p_user_id: userId,
        p_token: cleanToken,
        p_platform: platform || 'android',
        p_provider: provider || 'fcm',
        p_device_label: deviceLabel || ''
      });
      if (error) return { ok: false, error: error.message };
      return data;
    }
    return { ok: true, localOnly: true, platform, provider };
  }

  async function unregisterPushToken(userId, token) {
    if (!userId || !token) return { ok: true };
    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_unregister_push_token', {
        p_user_id: userId,
        p_token: String(token).trim()
      });
      if (error) return { ok: false, error: error.message };
      return data;
    }
    return { ok: true };
  }

  async function listNotifications(userId, limit = 30) {
    if (!userId) return { ok: false, unreadCount: 0, notifications: [], devices: [] };
    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_list_notifications', {
        p_user_id: userId,
        p_limit: limit
      });
      if (error) return { ok: false, error: error.message, unreadCount: 0, notifications: [], devices: [] };
      return data || { ok: true, unreadCount: 0, notifications: [], devices: [] };
    }
    const localState = loadState();
    const items = (Array.isArray(localState.notifications) ? localState.notifications : [])
      .filter(n => n.userId === userId)
      .slice(0, limit);
    const unreadCount = items.filter(n => !n.isRead).length;
    return { ok: true, unreadCount, notifications: items, devices: [] };
  }

  async function markNotificationsRead(userId, notificationId = null) {
    if (!userId) return { ok: false };
    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_mark_notifications_read', {
        p_user_id: userId,
        p_notification_id: notificationId || null
      });
      if (error) return { ok: false, error: error.message };
      return data || { ok: true };
    }
    const localState = loadState();
    if (Array.isArray(localState.notifications)) {
      localState.notifications.forEach(n => {
        if (n.userId === userId && (!notificationId || n.id === notificationId)) {
          n.isRead = true;
        }
      });
      saveState(localState);
    }
    return { ok: true };
  }

  async function sendOfferNotification(actorId, payload) {
    if (!actorId) return { ok: false, error: 'Please sign in as Admin first.' };
    const title = String(payload?.title || '').trim();
    const body = String(payload?.body || '').trim();
    const promoCode = String(payload?.promoCode || '').trim();
    const targetTab = String(payload?.targetTab || 'search').trim() || 'search';
    const targetUserId = String(payload?.targetUserId || '').trim() || null;
    if (!title || !body) {
      return { ok: false, error: 'Offer title and message are required.' };
    }

    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_send_offer_notification', {
        p_actor_id: actorId,
        p_target_user_id: targetUserId,
        p_title: title,
        p_body: body,
        p_promo_code: promoCode || null,
        p_target_tab: targetTab
      });
      if (error) return { ok: false, error: error.message };
      if (data && data.ok && Array.isArray(data.notificationIds)) {
        data.notificationIds.slice(0, 10).forEach(nid => {
          flushPendingPushNotifications(nid).catch(() => {});
        });
      }
      return data || { ok: false, error: 'Could not send offer.' };
    }

    const localState = loadState();
    if (!Array.isArray(localState.notifications)) localState.notifications = [];
    const recipients = targetUserId
      ? (localState.users || []).filter(u => u.id === targetUserId)
      : (localState.users || []).filter(u => u.role === 'passenger');
    if (recipients.length === 0) {
      return { ok: false, error: 'No matching active recipient found.' };
    }
    const nowIso = new Date().toISOString();
    recipients.forEach(u => {
      localState.notifications.unshift({
        id: generateId('ntf'),
        userId: u.id,
        title,
        body,
        eventType: 'offer_promo',
        referenceId: promoCode || null,
        data: { targetTab, promoCode, source: 'admin_offer' },
        isRead: false,
        pushStatus: 'local',
        createdAt: nowIso
      });
    });
    saveState(localState);
    return { ok: true, count: recipients.length };
  }

  async function sendTestPushNotification(userId) {
    if (!userId) return { ok: false, error: 'Please sign in first.' };
    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('dailycab_send_test_notification', {
        p_user_id: userId
      });
      if (error) return { ok: false, error: error.message };
      if (data && data.ok && data.notificationId) {
        await flushPendingPushNotifications(data.notificationId);
      }
      return data;
    }
    return { ok: false, error: 'Connect Supabase PostgreSQL to test push delivery.' };
  }

  function generateId(prefix) {
    return `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  // Compute seat utilization for a ride
  function getRideStats(state, rideId) {
    const ride = state.rides.find(r => r.id === rideId);
    if (!ride) return null;
    const bookings = state.seatBookings.filter(b => b.rideId === rideId && b.status !== 'rejected');
    const totalRequestedSeats = bookings.reduce((sum, b) => sum + Number(b.seats || 0), 0);
    const approvedPrimarySeats = bookings
      .filter(b => b.status === 'approved' || b.status === 'completed')
      .filter(b => !b.vendorId)
      .reduce((sum, b) => sum + Number(b.seats || 0), 0);
    const vendorSharedSeats = bookings
      .filter(b => !!b.vendorId)
      .reduce((sum, b) => sum + Number(b.seats || 0), 0);
    const pendingSeats = bookings
      .filter(b => b.status === 'pending')
      .reduce((sum, b) => sum + Number(b.seats || 0), 0);
    const overflowSeats = Math.max(0, totalRequestedSeats - ride.capacity);
    const remainingPrimarySeats = Math.max(0, ride.capacity - approvedPrimarySeats);

    return {
      ride,
      totalRequestedSeats,
      approvedPrimarySeats,
      vendorSharedSeats,
      pendingSeats,
      overflowSeats,
      remainingPrimarySeats
    };
  }

  function calculateParcelPriceRange(state, weightId, categoryId) {
    const weight = state.backendConfig.parcelWeights.find(w => w.id === weightId) || state.backendConfig.parcelWeights[0];
    const cat = state.backendConfig.parcelCategories.find(c => c.id === categoryId) || state.backendConfig.parcelCategories[0];
    return {
      weightLabel: weight.label,
      categoryLabel: cat.label,
      min: Math.round(weight.minPrice * cat.multiplier),
      max: Math.round(weight.maxPrice * cat.multiplier)
    };
  }

  // Formatters
  function formatCurrency(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN');
  }

  function formatDateLabel(isoDate) {
    if (!isoDate) return '';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatTime12h(time24) {
    if (!time24) return '';
    const [hStr, mStr] = time24.split(':');
    let h = parseInt(hStr, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${mStr} ${ampm}`;
  }

  function buildAppConfigResponse(cfg, clientVersionCode = APP_META.versionCode, platform = 'web') {
    const parsedClient = parseInt(clientVersionCode, 10);
    const clientCode = Number.isFinite(parsedClient) ? parsedClient : APP_META.versionCode;
    const rawLegacyPolicy = String(cfg?.updatePolicy || 'none').trim().toLowerCase();
    const softEnabled = cfg?.softUpdateEnabled !== undefined
      ? Boolean(cfg.softUpdateEnabled)
      : (rawLegacyPolicy === 'soft');
    const forceEnabled = cfg?.forceUpdateEnabled !== undefined
      ? Boolean(cfg.forceUpdateEnabled)
      : (rawLegacyPolicy === 'force');

    const parsedSoft = parseInt(cfg?.softUpdateVersionCode ?? cfg?.versionCode ?? APP_META.versionCode, 10);
    const softCode = Number.isFinite(parsedSoft) && parsedSoft > 0 ? parsedSoft : APP_META.versionCode;
    const parsedForce = parseInt(cfg?.forceUpdateVersionCode ?? 25, 10);
    const forceCode = Number.isFinite(parsedForce) && parsedForce > 0 ? parsedForce : 25;

    const plat = String(platform || 'web').trim().toLowerCase() || 'web';
    const isMobileNative = plat === 'android' || plat === 'ios';
    const androidUrl = String(cfg?.androidStoreUrl || cfg?.updateUrl || 'https://play.google.com/store/apps/details?id=in.co.dailycab').trim();
    const iosUrl = String(cfg?.iosStoreUrl || cfg?.updateUrl || 'https://apps.apple.com/app/dailycab').trim();
    const storeUrl = plat === 'ios' ? iosUrl : androidUrl;

    const softMsg = String(cfg?.softUpdateMessage || cfg?.updateMessage || 'A new update of DailyCab is available. Tap OK to continue.');
    const forceMsg = String(cfg?.forceUpdateMessage || cfg?.updateMessage || 'Please update the DailyCab application from the store to continue.');

    let updateType = 'none';
    // Update prompts apply only to native Android (APK) and iOS (IPA) apps; web always loads latest
    if (isMobileNative) {
      if (forceEnabled && clientCode <= forceCode) {
        updateType = 'force';
      } else if (softEnabled && clientCode <= softCode) {
        updateType = 'soft';
      }
    }

    return {
      ok: true,
      clientVersionCode: clientCode,
      versionCode: Math.max(softCode, forceCode),
      softUpdateEnabled: softEnabled,
      softUpdateVersionCode: softCode,
      forceUpdateEnabled: forceEnabled,
      forceUpdateVersionCode: forceCode,
      platform: plat,
      updatePolicy: forceEnabled ? 'force' : (softEnabled ? 'soft' : 'none'),
      updateType,
      softUpdate: updateType === 'soft',
      forceUpdate: updateType === 'force',
      updateMessage: updateType === 'force' ? forceMsg : softMsg,
      softUpdateMessage: softMsg,
      forceUpdateMessage: forceMsg,
      androidStoreUrl: androidUrl,
      iosStoreUrl: iosUrl,
      storeUrl,
      updateUrl: storeUrl,
      shareAppTitle: String(cfg?.shareAppTitle || 'DailyCab — Daily Cab & Parcel App'),
      shareAppMessage: String(cfg?.shareAppMessage || 'Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!'),
      shareAppUrl: String(cfg?.shareAppUrl || 'https://dailycab.co.in'),
      rejectionReasons: Array.isArray(cfg?.rejectionReasons) && cfg.rejectionReasons.length ? cfg.rejectionReasons : [...REJECTION_REASONS],
      bookingRules: Array.isArray(cfg?.bookingRules) ? cfg.bookingRules : [],
      parcelRules: Array.isArray(cfg?.parcelRules) ? cfg.parcelRules : [],
      routePoints: cfg?.routePoints || {}
    };
  }

  async function fetchAppConfig(clientVersionCode = APP_META.versionCode, platform = 'web') {
    const localCfg = loadState().backendConfig || createSeedState().backendConfig;
    const parsedClient = parseInt(clientVersionCode, 10);
    const effectiveCode = Number.isFinite(parsedClient) ? parsedClient : APP_META.versionCode;
    const plat = String(platform || 'web').trim().toLowerCase() || 'web';
    const isMobileNative = plat === 'android' || plat === 'ios';
    const sb = getSupabaseConfig();
    if (supabaseClient || (sb.config && sb.config.url && sb.config.anonKey && window.supabase && typeof window.supabase.createClient === 'function')) {
      try {
        const client = supabaseClient || window.supabase.createClient(sb.config.url, sb.config.anonKey);
        const { data, error } = await client.rpc('dailycab_get_app_config', {
          p_client_version_code: effectiveCode,
          p_platform: plat
        });
        if (!error && data && data.ok) {
          const androidUrl = data.android_store_url || data.store_url || localCfg.androidStoreUrl;
          const iosUrl = data.ios_store_url || data.store_url || localCfg.iosStoreUrl;
          const softMsg = data.soft_update_message || data.update_message || localCfg.softUpdateMessage;
          const forceMsg = data.force_update_message || data.update_message || localCfg.forceUpdateMessage;
          const shareTitle = data.share_app_title || localCfg.shareAppTitle || 'DailyCab — Daily Cab & Parcel App';
          const shareMsg = data.share_app_message || localCfg.shareAppMessage || 'Book daily shared cabs & fast parcel delivery between Shrirampur, Sangamner, Ahilyanagar & Pune on DailyCab!';
          const shareUrl = data.share_app_url || localCfg.shareAppUrl || 'https://dailycab.co.in';
          const resolvedType = isMobileNative ? (data.update_type || 'none') : 'none';
          const resolvedSoft = isMobileNative && resolvedType === 'soft' && Boolean(data.soft_update);
          const resolvedForce = isMobileNative && resolvedType === 'force' && Boolean(data.force_update);
          try {
            const cached = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            if (cached && typeof cached === 'object' && cached.backendConfig) {
              cached.backendConfig.softUpdateEnabled = Boolean(data.soft_update_enabled);
              cached.backendConfig.softUpdateVersionCode = Number(data.soft_update_version_code ?? cached.backendConfig.softUpdateVersionCode ?? 30);
              cached.backendConfig.forceUpdateEnabled = Boolean(data.force_update_enabled);
              cached.backendConfig.forceUpdateVersionCode = Number(data.force_update_version_code ?? cached.backendConfig.forceUpdateVersionCode ?? 25);
              cached.backendConfig.updatePolicy = data.update_policy || 'none';
              cached.backendConfig.softUpdateMessage = softMsg;
              cached.backendConfig.forceUpdateMessage = forceMsg;
              cached.backendConfig.androidStoreUrl = androidUrl;
              cached.backendConfig.iosStoreUrl = iosUrl;
              cached.backendConfig.shareAppTitle = shareTitle;
              cached.backendConfig.shareAppMessage = shareMsg;
              cached.backendConfig.shareAppUrl = shareUrl;
              localStorage.setItem(STORAGE_KEY, JSON.stringify(cached));
            }
          } catch (e) {}
          return {
            ok: true,
            clientVersionCode: data.client_version_code ?? effectiveCode,
            versionCode: Number(data.version_code ?? localCfg.versionCode ?? APP_META.versionCode),
            softUpdateEnabled: Boolean(data.soft_update_enabled),
            softUpdateVersionCode: Number(data.soft_update_version_code ?? localCfg.softUpdateVersionCode ?? 30),
            forceUpdateEnabled: Boolean(data.force_update_enabled),
            forceUpdateVersionCode: Number(data.force_update_version_code ?? localCfg.forceUpdateVersionCode ?? 25),
            platform: data.platform || plat,
            updatePolicy: data.update_policy || 'none',
            updateType: resolvedType,
            softUpdate: resolvedSoft,
            forceUpdate: resolvedForce,
            updateMessage: resolvedForce ? forceMsg : softMsg,
            softUpdateMessage: softMsg,
            forceUpdateMessage: forceMsg,
            androidStoreUrl: androidUrl,
            iosStoreUrl: iosUrl,
            storeUrl: data.store_url || (plat === 'ios' ? iosUrl : androidUrl),
            updateUrl: data.update_url || data.store_url || (plat === 'ios' ? iosUrl : androidUrl),
            shareAppTitle: shareTitle,
            shareAppMessage: shareMsg,
            shareAppUrl: shareUrl,
            rejectionReasons: Array.isArray(data.rejection_reasons) && data.rejection_reasons.length ? data.rejection_reasons : [...REJECTION_REASONS],
            bookingRules: Array.isArray(data.booking_rules) ? data.booking_rules : localCfg.bookingRules,
            parcelRules: Array.isArray(data.parcel_rules) ? data.parcel_rules : localCfg.parcelRules,
            routePoints: data.route_points || localCfg.routePoints
          };
        }
      } catch (e) {
        // Fall through cleanly to local state config if RPC is unreachable
      }
    }
    return buildAppConfigResponse(localCfg, effectiveCode, plat);
  }

  window.DailyCabStore = {
    APP_META,
    MAHARASHTRA_CITIES,
    REJECTION_REASONS,
    fetchAppConfig,
    getOffsetDate,
    loadState,
    saveState,
    resetDemoState,
    initCloudSync,
    getCloudStatus,
    setSupabaseConfigOverride,
    setFirebaseConfigOverride,
    clearFirebaseConfigOverride: clearCloudConfigOverrides,
    clearCloudConfigOverrides,
    checkPhoneStatus,
    requestMobileOtp,
    requestForgotPinOtp,
    verifyMobileOtp,
    resetPinWithOtp,
    authLogin,
    authRegister,
    superAdminCreateUser,
    superAdminAssignRole,
    superAdminResetPin,
    superAdminDeleteUser,
    updateMyProfile,
    deleteMyProfile,
    changeMyPin,
    registerPushToken,
    unregisterPushToken,
    listNotifications,
    markNotificationsRead,
    sendOfferNotification,
    sendTestPushNotification,
    flushPendingPushNotifications,
    generateId,
    getRideStats,
    calculateParcelPriceRange,
    formatCurrency,
    formatDateLabel,
    formatTime12h
  };
})(window);
