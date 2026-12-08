/**
 * DailyCab Unified Web Portal — Data Store & Simulated Backend API
 * Designed to mirror the exact REST/Firestore data model for future Android & iOS apps.
 */

(function (window) {
  'use strict';

  const STORAGE_KEY = 'dailycab_portal_state_v4';

  const APP_META = {
    name: 'DailyCab',
    tagline: 'Your Journey. Our Commitment.',
    version: '2.0.0',
    buildNumber: '2026.12.01',
    supportPhone: '+91 9529657004',
    supportEmail: 'support@dailycab.co.in',
    policyUrls: {
      privacy: '#policy/privacy',
      about: '#policy/about',
      terms: '#policy/terms'
    }
  };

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
    const tomorrow = getOffsetDate(1);
    const dayAfter = getOffsetDate(2);
    const prevDay1 = getOffsetDate(-2);
    const prevDay2 = getOffsetDate(-5);

    return {
      currentUserId: null,
      users: [
        {
          id: 'usr_superadmin_1',
          role: 'superadmin',
          name: 'DailyCab Super Admin',
          phone: '9529657000',
          email: 'superadmin@dailycab.co.in',
          password: '654321', failedLoginAttempts: 0, lockedUntil: null,
          city: 'Shrirampur',
          createdAt: prevDay2
        },
        {
          id: 'usr_admin_1',
          role: 'admin',
          name: 'Rajesh Deshmukh',
          phone: '9529657004',
          email: 'admin@dailycab.co.in',
          password: '123456', failedLoginAttempts: 0, lockedUntil: null,
          city: 'Shrirampur',
          createdAt: prevDay2
        },
        {
          id: 'usr_pax_1',
          role: 'passenger',
          name: 'Aarav Kulkarni',
          phone: '9876543210',
          email: 'passenger@dailycab.co.in',
          password: '123456', failedLoginAttempts: 0, lockedUntil: null,
          city: 'Shrirampur',
          createdAt: prevDay2
        },
        {
          id: 'usr_pax_2',
          role: 'passenger',
          name: 'Sneha Patil',
          phone: '9822112233',
          email: 'sneha@dailycab.co.in',
          password: '123456', failedLoginAttempts: 0, lockedUntil: null,
          city: 'Sangamner',
          createdAt: prevDay2
        },
        {
          id: 'usr_pax_3',
          role: 'passenger',
          name: 'Omkar Shinde',
          phone: '9765432109',
          email: 'omkar@dailycab.co.in',
          password: '123456', failedLoginAttempts: 0, lockedUntil: null,
          city: 'Pune',
          createdAt: prevDay1
        },
        {
          id: 'usr_vendor_1',
          role: 'vendor',
          name: 'Vikram Travels (Suresh)',
          phone: '9123456780',
          email: 'vendor@dailycab.co.in',
          password: '123456', failedLoginAttempts: 0, lockedUntil: null,
          city: 'Sangamner',
          vehicleName: 'Maruti Ertiga AC',
          vehicleNumber: 'MH 17 CD 4589',
          availableDates: [today, tomorrow, dayAfter],
          seatRateToAdmin: 120,
          createdAt: prevDay2
        },
        {
          id: 'usr_vendor_2',
          role: 'vendor',
          name: 'Sai Krupa Fleet (Mahesh)',
          phone: '9011223344',
          email: 'saikrupa@dailycab.co.in',
          password: '123456', failedLoginAttempts: 0, lockedUntil: null,
          city: 'Shrirampur',
          vehicleName: 'Toyota Innova Crysta',
          vehicleNumber: 'MH 17 XY 9012',
          availableDates: [today, tomorrow],
          seatRateToAdmin: 150,
          createdAt: prevDay2
        },
        {
          id: 'usr_helper_1',
          role: 'helper',
          name: 'Kiran Jadhav',
          phone: '9988776655',
          email: 'helper@dailycab.co.in',
          password: '123456', failedLoginAttempts: 0, lockedUntil: null,
          city: 'Shrirampur',
          assignedHub: 'Shrirampur Bus Stand Hub',
          createdAt: prevDay2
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
        ]
      },

      rides: [
        {
          id: 'ride_101',
          adminId: 'usr_admin_1',
          date: tomorrow,
          departureTime: '06:30',
          source: 'Shrirampur',
          destination: 'Pune (Shivajinagar)',
          vehicleName: 'Maruti Ertiga AC',
          capacity: 6,
          pricePerSeat: 550,
          parcelEnabled: true,
          notes: 'Via Sangamner & Alephata Highway. AC comfort.'
        },
        {
          id: 'ride_102',
          adminId: 'usr_admin_1',
          date: today,
          departureTime: '14:00',
          source: 'Shrirampur',
          destination: 'Pune Airport (Lohegaon)',
          vehicleName: 'Toyota Innova Crysta',
          capacity: 6,
          pricePerSeat: 650,
          parcelEnabled: true,
          notes: 'Direct airport corridor via Sangamner.'
        },
        {
          id: 'ride_103',
          adminId: 'usr_admin_1',
          date: dayAfter,
          departureTime: '07:00',
          source: 'Pune (Wakad / Hinjawadi)',
          destination: 'Shrirampur',
          vehicleName: 'Swift Dzire AC',
          capacity: 4,
          pricePerSeat: 580,
          parcelEnabled: true,
          notes: 'Morning return express via Nashik Phata & Sangamner.'
        },
        {
          id: 'ride_104',
          adminId: 'usr_admin_1',
          date: tomorrow,
          departureTime: '17:30',
          source: 'Ahilyanagar',
          destination: 'Pune (Shivajinagar)',
          vehicleName: 'Maruti Ertiga AC',
          capacity: 6,
          pricePerSeat: 450,
          parcelEnabled: true,
          notes: 'Evening express via Shikrapur.'
        },
        {
          id: 'ride_105',
          adminId: 'usr_admin_1',
          date: prevDay1,
          departureTime: '06:00',
          source: 'Shrirampur',
          destination: 'Pune (Shivajinagar)',
          vehicleName: 'Maruti Ertiga AC',
          capacity: 6,
          pricePerSeat: 550,
          parcelEnabled: true,
          notes: 'Completed scheduled trip.'
        }
      ],

      // Includes 10 seats requested on ride_101 (capacity 6) to demonstrate 4 extra overflow bookings!
      seatBookings: [
        {
          id: 'BK-9011',
          rideId: 'ride_101',
          passengerId: 'usr_pax_1',
          passengerName: 'Aarav Kulkarni',
          passengerPhone: '9876543210',
          seats: 4,
          pickupPoint: 'Shrirampur Bus Stand',
          dropPoint: 'Shivajinagar',
          preferredTime: '06:30',
          unitPrice: 550,
          totalAmount: 2200,
          paymentMethod: 'UPI (GPay)',
          paymentStatus: 'Paid',
          status: 'approved', // pending | approved | shared_vendor | rejected | completed
          vendorId: null,
          vendorStatus: null,
          vendorSettlementToAdmin: 0,
          adminNote: 'Confirmed on primary Ertiga.',
          createdAt: today
        },
        {
          id: 'BK-9012',
          rideId: 'ride_101',
          passengerId: 'usr_pax_2',
          passengerName: 'Sneha Patil',
          passengerPhone: '9822112233',
          seats: 2,
          pickupPoint: 'Sangamner Bypass',
          dropPoint: 'Viman Nagar',
          preferredTime: '07:15',
          unitPrice: 550,
          totalAmount: 1100,
          paymentMethod: 'PhonePe',
          paymentStatus: 'Paid',
          status: 'approved',
          vendorId: null,
          vendorStatus: null,
          vendorSettlementToAdmin: 0,
          adminNote: 'Seats 5 & 6 assigned.',
          createdAt: today
        },
        {
          id: 'BK-9013',
          rideId: 'ride_101',
          passengerId: 'usr_pax_3',
          passengerName: 'Omkar Shinde',
          passengerPhone: '9765432109',
          seats: 4,
          pickupPoint: 'Shrirampur Railway Gate',
          dropPoint: 'Pune Station',
          preferredTime: '06:30',
          unitPrice: 550,
          totalAmount: 2200,
          paymentMethod: 'Pay via Gateway',
          paymentStatus: 'Paid',
          status: 'pending', // Overflow! Ride capacity 6 already approved, these 4 seats can be shared to a vendor
          vendorId: null,
          vendorStatus: null,
          vendorSettlementToAdmin: 0,
          adminNote: 'Overflow request (+4 seats beyond 6-seat vehicle). Ready to share with vendor.',
          createdAt: today
        },
        {
          id: 'BK-9008',
          rideId: 'ride_102',
          passengerId: 'usr_pax_1',
          passengerName: 'Aarav Kulkarni',
          passengerPhone: '9876543210',
          seats: 2,
          pickupPoint: 'Shrirampur',
          dropPoint: 'Pune Airport',
          preferredTime: '14:00',
          unitPrice: 650,
          totalAmount: 1300,
          paymentMethod: 'UPI (GPay)',
          paymentStatus: 'Paid',
          status: 'shared_vendor',
          vendorId: 'usr_vendor_1',
          vendorStatus: 'accepted', // accepted | picked_up | dropped
          vendorSettlementToAdmin: 240, // 2 seats * 120 commission/cost to admin
          adminNote: 'Shared with Vikram Travels after availability confirmation.',
          createdAt: today
        },
        {
          id: 'BK-8990',
          rideId: 'ride_105',
          passengerId: 'usr_pax_1',
          passengerName: 'Aarav Kulkarni',
          passengerPhone: '9876543210',
          seats: 2,
          pickupPoint: 'Shrirampur',
          dropPoint: 'Pune (Shivajinagar)',
          preferredTime: '06:00',
          unitPrice: 550,
          totalAmount: 1100,
          paymentMethod: 'UPI',
          paymentStatus: 'Paid',
          status: 'completed',
          vendorId: 'usr_vendor_1',
          vendorStatus: 'dropped',
          vendorSettlementToAdmin: 240,
          adminNote: 'Completed smoothly.',
          createdAt: prevDay1
        },
        {
          id: 'BK-8985',
          rideId: 'ride_105',
          passengerId: 'usr_pax_2',
          passengerName: 'Sneha Patil',
          passengerPhone: '9822112233',
          seats: 3,
          pickupPoint: 'Sangamner',
          dropPoint: 'Shivajinagar',
          preferredTime: '06:45',
          unitPrice: 550,
          totalAmount: 1650,
          paymentMethod: 'Cash',
          paymentStatus: 'Paid',
          status: 'completed',
          vendorId: null,
          vendorStatus: null,
          vendorSettlementToAdmin: 0,
          adminNote: 'Completed.',
          createdAt: prevDay1
        }
      ],

      parcelBookings: [
        {
          id: 'PCL-4011',
          rideId: 'ride_102',
          passengerId: 'usr_pax_1',
          senderName: 'Aarav Kulkarni',
          senderPhone: '9876543210',
          receiverName: 'Rohan Joshi',
          receiverPhone: '9890011223',
          source: 'Shrirampur',
          destination: 'Pune Airport (Lohegaon)',
          parcelType: 'Documents & Envelopes',
          parcelCategory: 'Express',
          weightId: 'w_under_1',
          weightLabel: 'Under 1 kg (Envelope / Small)',
          probableMin: 150,
          probableMax: 225,
          finalAmount: 180,
          status: 'approved', // pending | approved | in_transit | delivered | rejected
          vendorId: null,
          adminNote: 'Hand over at Shrirampur stand before 1:45 PM.',
          createdAt: today
        },
        {
          id: 'PCL-4004',
          rideId: 'ride_105',
          passengerId: 'usr_pax_1',
          senderName: 'Aarav Kulkarni',
          senderPhone: '9876543210',
          receiverName: 'Meera Kulkarni',
          receiverPhone: '9823098230',
          source: 'Shrirampur',
          destination: 'Pune (Shivajinagar)',
          parcelType: 'Home Food / Tiffin',
          parcelCategory: 'Perishable',
          weightId: 'w_1_5',
          weightLabel: '1 – 5 kg (Standard Box / Bag)',
          probableMin: 230,
          probableMax: 368,
          finalAmount: 280,
          status: 'delivered',
          vendorId: null,
          adminNote: 'Delivered to receiver.',
          createdAt: prevDay1
        }
      ]
    };
  }

  const SESSION_USER_KEY = 'dailycab_session_user_id';
  const FIREBASE_OVERRIDE_KEY = 'dailycab_firebase_config_override';

  let firestoreDb = null;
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

  function cleanForFirestore(obj) {
    return JSON.parse(JSON.stringify(obj));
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

  function loadState() {
    if (activeCloudState) {
      activeCloudState.currentUserId = getSavedSessionUserId();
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

  function saveState(state) {
    saveSessionUserId(state ? state.currentUserId : null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore quota errors
    }
    if (firestoreDb && initialCloudHydrated) {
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
    if (firestoreDb && initialCloudHydrated) {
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
    initialCloudHydrated = false;
    firestoreDb = null;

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

  function setFirebaseConfigOverride(configObj) {
    if (!configObj || !configObj.apiKey || !configObj.projectId) {
      throw new Error('Firebase config must include at least apiKey and projectId.');
    }
    localStorage.setItem(FIREBASE_OVERRIDE_KEY, JSON.stringify(configObj));
    return initCloudSync(onCloudChangeCallback);
  }

  function clearFirebaseConfigOverride() {
    localStorage.removeItem(FIREBASE_OVERRIDE_KEY);
    return initCloudSync(onCloudChangeCallback);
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

  window.DailyCabStore = {
    APP_META,
    getOffsetDate,
    loadState,
    saveState,
    resetDemoState,
    initCloudSync,
    getCloudStatus,
    setFirebaseConfigOverride,
    clearFirebaseConfigOverride,
    generateId,
    getRideStats,
    calculateParcelPriceRange,
    formatCurrency,
    formatDateLabel,
    formatTime12h
  };
})(window);
