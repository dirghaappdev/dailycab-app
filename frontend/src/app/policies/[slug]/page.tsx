import { PolicyDocumentView } from '@/components/PolicyDocumentView';
import type { LegalPageKey } from '@/lib/legalContent';

export default function PolicyPage({ params }: { params: { slug: string } }) {
  const slug = params.slug as LegalPageKey;
  const pageKey: LegalPageKey =
    slug === 'privacy' || slug === 'terms' || slug === 'about' ? slug : 'about';
  return <PolicyDocumentView pageKey={pageKey} />;
}
