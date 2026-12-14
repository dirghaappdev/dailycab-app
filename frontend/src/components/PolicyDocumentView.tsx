import Link from 'next/link';
import { LEGAL_DOCUMENTS, type LegalPageKey } from '@/lib/legalContent';

export function PolicyDocumentView({ pageKey }: { pageKey: LegalPageKey }) {
  const doc = LEGAL_DOCUMENTS[pageKey] || LEGAL_DOCUMENTS.about;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-blue-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-blue text-sm font-black text-white shadow-sm">
              DC
            </span>
            <div>
              <span className="block font-bold text-sm tracking-tight text-brand-blueDeep">
                DailyCab
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-brand-blue">
                {doc.title}
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-3 sm:gap-4 text-xs font-semibold text-slate-600">
            <Link href="/about" className="hover:text-brand-blue transition">
              About Us
            </Link>
            <Link href="/privacy-policy" className="hover:text-brand-blue transition">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-brand-blue transition">
              Terms
            </Link>
            <Link
              href="/"
              className="rounded-xl bg-brand-blue px-3 py-1.5 text-white hover:opacity-95 transition"
            >
              Portal Sign In
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <article className="futuristic-card rounded-3xl p-6 sm:p-10 space-y-6">
          <div className="border-b border-blue-100 pb-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-blue">
                {doc.badge}
              </span>
              <span className="font-mono text-[11px] text-slate-500">{doc.canonicalUrl}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-brand-blueDeep">{doc.title}</h1>
            <p className="text-sm text-slate-600">{doc.subtitle}</p>
            <p className="text-[11px] text-slate-500">Last Updated: {doc.lastUpdated}</p>
          </div>

          <div className="space-y-6">
            {doc.sections.map((section) => (
              <section key={section.heading} className="space-y-2 text-sm text-slate-600 leading-relaxed">
                <h2 className="text-base sm:text-lg font-bold text-brand-blueDeep">
                  {section.heading}
                </h2>
                {section.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="list-disc pl-5 space-y-1">
                    {section.bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <footer className="pt-5 border-t border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
            <span>DailyCab v2.0.0 • Support: +91 9529657004</span>
            <div className="flex flex-wrap items-center gap-3 font-semibold text-brand-blue">
              <Link href="/about" className="hover:underline">
                About Us
              </Link>
              <span>•</span>
              <Link href="/privacy-policy" className="hover:underline">
                Privacy Policy
              </Link>
              <span>•</span>
              <Link href="/terms" className="hover:underline">
                Terms &amp; Conditions
              </Link>
              <span>•</span>
              <Link href="/dashboard" className="hover:underline">
                Dashboard
              </Link>
            </div>
          </footer>
        </article>
      </main>
    </div>
  );
}
