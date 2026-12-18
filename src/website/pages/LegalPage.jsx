import { useParams } from 'react-router-dom';
import { legalDocs } from '../../../shared/legal';
import { productLegalMeta } from '../../../shared/seo';
import Page from '../components/Page';
import Rich from '../../common/components/Rich';
import { useSite } from '../../common/context/useContent';
import { useApi } from '../../common/api';
import NotFound from './NotFound';

/** Terms or privacy policy of one product. */
export default function LegalPage() {
  const site = useSite();
  const { appSlug, docSlug } = useParams();
  const { data: app, error, isLoading } = useApi(`/api/apps/${encodeURIComponent(appSlug)}`);

  if (isLoading) return <main className="page"><p className="notice">Loading…</p></main>;
  const doc = app && legalDocs(site.content, app).find((d) => d.slug === docSlug);
  if (!doc) return <NotFound message={error || 'This document does not exist.'} />;

  return (
    <Page
      meta={productLegalMeta(site, app, doc)}
      title={doc.title}
      intro={doc.headline}
      trail={[[app.name, `/app/${app.appSlug}`]]}
    >
      <div className="prose"><Rich text={doc.content} /></div>
    </Page>
  );
}
