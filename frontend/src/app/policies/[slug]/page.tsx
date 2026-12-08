import Link from 'next/link';

const POLICIES: Record<string, { title: string; url: string; content: string[] }> = {
  privacy: {
    title: 'Privacy Policy',
    url: 'https://dailycab.co.in/policies/privacy',
    content: [
      'DailyCab collects your name, mobile number, email, and pickup/drop locations solely to coordinate cab rides, parcel transit, and partner vendor dispatch.',
      'Your contact details are shared only with the assigned DailyCab dispatch admin, helper, or verified partner vendor fulfilling your trip.',
      'You may edit or permanently delete your profile anytime from Settings > Delete Profile.',
    ],
  },
  about: {
    title: 'About DailyCab',
    url: 'https://dailycab.co.in/policies/about',
    content: [
      'DailyCab connects daily commuters, families, and parcel senders across Shrirampur, Sangamner, Rahuri, Ahilyanagar, and Pune.',
      'Our unified platform seamlessly connects passengers, dispatch admins, hub helpers, and trusted fleet vendors.',
      'Helpline: +91 9529657004 | Email: support@dailycab.co.in',
    ],
  },
  terms: {
    title: 'Terms of Service',
    url: 'https://dailycab.co.in/policies/terms',
    content: [
      'Seat bookings and parcel requests are subject to admin verification and scheduled vehicle availability.',
      'During high-demand slots, confirmed overflow bookings may be served by verified DailyCab partner vendors at the agreed fare.',
      'Parcel bookings must comply with prohibited-item guidelines displayed on the parcel confirmation screen.',
    ],
  },
};

export default function PolicyPage({ params }: { params: { slug: string } }) {
  const policy = POLICIES[params.slug] || POLICIES.about;

  return (
    <div className="min-h-screen bg-sky-50 text-slate-900 py-12 px-4">
      <div className="max-w-2xl mx-auto futuristic-card rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono text-brand-blue font-semibold">{policy.url}</span>
          <Link href="/dashboard" className="text-xs font-bold text-brand-blue hover:underline">
            Back to App
          </Link>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-brand-blueDeep">{policy.title}</h1>
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
          {policy.content.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <div className="pt-4 border-t border-blue-100 text-xs text-slate-500 flex justify-between">
          <span>DailyCab v2.0.0 (Build 2026.12.01)</span>
          <Link href="/" className="text-brand-blue font-semibold hover:underline">Sign In</Link>
        </div>
      </div>
    </div>
  );
}
