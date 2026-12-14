export type LegalPageKey = 'privacy' | 'terms' | 'about';

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalDocument {
  key: LegalPageKey;
  badge: string;
  title: string;
  subtitle: string;
  canonicalUrl: string;
  lastUpdated: string;
  sections: LegalSection[];
}

export const LEGAL_DOCUMENTS: Record<LegalPageKey, LegalDocument> = {
  privacy: {
    key: 'privacy',
    badge: 'Legal & Data Protection',
    title: 'Privacy Policy',
    subtitle:
      'How DailyCab collects, uses, protects, and lets you manage or delete your passenger, booking, and parcel information.',
    canonicalUrl: 'https://dailycab.co.in/privacy-policy',
    lastUpdated: 'December 14, 2026',
    sections: [
      {
        heading: '1. Information We Collect',
        paragraphs: [
          'When you sign up, book a cab seat or private vehicle, or schedule a parcel pickup on DailyCab, we collect only the details needed to coordinate your travel:',
        ],
        bullets: [
          'Account & Contact Details: Full name, 10-digit mobile number, and optional email address.',
          'Trip & Parcel Details: Pickup point, drop point, travel date/time, seat count, and receiver contact details for parcel bookings.',
          'PIN Security Data: Your 6-digit login PIN is stored securely using cryptographic hashing and is never visible to drivers or other passengers.',
        ],
      },
      {
        heading: '2. How We Use Your Information',
        paragraphs: ['We use your details solely to operate DailyCab services reliably and safely:'],
        bullets: [
          'To confirm seat-sharing, private cab, airport transfer, and parcel transit bookings.',
          'To share ride updates, assigned driver/vehicle information, and invoices via app, SMS, or WhatsApp.',
          'To protect account access (including 5-attempt PIN lockout protection) and improve route schedules.',
        ],
      },
      {
        heading: '3. Sharing with Dispatch & Fleet Partners',
        paragraphs: [
          'DailyCab does not sell or rent your personal information to third-party advertisers. Your name, pickup/drop locations, and contact number are shared strictly with the assigned dispatch admin, hub helper, or verified partner vendor/driver fulfilling your confirmed booking.',
        ],
      },
      {
        heading: '4. Data Retention & Account Deletion',
        paragraphs: [
          'You may update your profile or permanently delete your account anytime from Dashboard → Settings → Delete Profile, or by contacting our support desk. Financial/invoice logs may be retained when required by applicable law.',
        ],
      },
      {
        heading: '5. Contact & Grievance Officer',
        paragraphs: [
          'Helpline / WhatsApp: +91 9529657004 | Email: support@dailycab.co.in',
          'Address: Shrirampur, Ahilyanagar (Ahmednagar) District, Maharashtra — [Update with full registered address & grievance officer name if required].',
        ],
      },
    ],
  },
  terms: {
    key: 'terms',
    badge: 'Service Agreement',
    title: 'Terms & Conditions',
    subtitle:
      'Booking, fare, cancellation, luggage, and safety terms governing DailyCab seat sharing, private cabs, and parcel services.',
    canonicalUrl: 'https://dailycab.co.in/terms',
    lastUpdated: 'December 14, 2026',
    sections: [
      {
        heading: '1. Bookings & Dispatch Availability',
        paragraphs: [
          'Seat-sharing bookings, private vehicle reservations, and parcel requests are subject to scheduled slot availability and admin confirmation.',
        ],
        bullets: [
          'During peak travel demand, confirmed overflow bookings may be served by verified DailyCab partner fleet vendors at the agreed fare.',
          'Passengers should arrive at their chosen pickup point at least 10 minutes before scheduled departure.',
        ],
      },
      {
        heading: '2. Fares, Payments & Cancellations',
        paragraphs: [
          'Fares are displayed clearly prior to booking confirmation and may be paid via UPI, Google Pay, PhonePe, or cash as agreed with dispatch.',
          '[Add your exact cancellation cutoff window and refund timeline here — e.g., free cancellation up to X hours prior to departure, refunds credited within X working days.]',
        ],
      },
      {
        heading: '3. Luggage & Parcel Guidelines',
        paragraphs: [
          'Seat-sharing riders may carry standard cabin luggage; oversized baggage should be communicated at booking time.',
          'Parcel bookings must strictly follow prohibited-item rules displayed on the parcel confirmation screen (no illegal, hazardous, flammable, or restricted goods).',
        ],
      },
      {
        heading: '4. Passenger Conduct & Safety',
        paragraphs: [
          'Smoking, alcohol consumption, and unsafe or disruptive conduct inside vehicles are strictly prohibited. DailyCab may cancel or refuse boarding for safety violations.',
        ],
      },
      {
        heading: '5. Governing Law & Support',
        paragraphs: [
          'These Terms are governed by the laws of India with jurisdiction in Maharashtra. Support Helpline: +91 9529657004 | Email: support@dailycab.co.in.',
        ],
      },
    ],
  },
  about: {
    key: 'about',
    badge: 'Your Journey. Our Commitment.',
    title: 'About DailyCab',
    subtitle:
      'Comfortable, Affordable & Reliable intercity cab and parcel travel connecting Shrirampur, Sangamner, Rahuri, Ahilyanagar, and Pune.',
    canonicalUrl: 'https://dailycab.co.in/about',
    lastUpdated: 'December 14, 2026',
    sections: [
      {
        heading: 'Who We Are',
        paragraphs: [
          'DailyCab (Daily Pune Cab) serves daily commuters, IT professionals, students, and families across the Shrirampur ⇄ Sangamner ⇄ Rahuri ⇄ Ahilyanagar ⇄ Pune corridor.',
          'Our unified dispatch platform connects passengers, dispatch admins, hub helpers, and trusted fleet partners so rides and parcels move on schedule even during peak hours.',
          '[Add your registered business name, founding story, GST details, or fleet milestones here.]',
        ],
      },
      {
        heading: 'What We Offer',
        paragraphs: ['Flexible travel choices designed around daily commuter needs:'],
        bullets: [
          'Daily Seat Sharing: Economical per-seat AC cab rides across fixed highway pickup & drop points.',
          'Private Sedans & Family SUVs: Door-to-door dedicated trips and Pune Airport transfers.',
          'Parcel Transit & Corporate Commutes: Scheduled intercity parcel dispatch and commuter passes.',
        ],
      },
      {
        heading: 'Official Contact & Links',
        paragraphs: [
          'Helpline & WhatsApp: +91 9529657004 | Email: support@dailycab.co.in | Website: https://dailycab.co.in',
          'Hub: Shrirampur, Ahilyanagar District, Maharashtra — [Add office address or social media links here].',
        ],
      },
    ],
  },
};
