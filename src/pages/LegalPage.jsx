import { Link, useParams } from 'react-router-dom';
import Page from '../components/Page';
import { useApi } from '../lib/api';
import NotFound from './NotFound';

/** Terms or privacy policy of one app, written in the admin panel. */
export default function LegalPage() {
  const { appSlug, docSlug } = useParams();
  const { data: app, error, isLoading } = useApi(`/api/apps/${encodeURIComponent(appSlug)}`);

  if (isLoading) return <main className="page"><p className="notice">Loading…</p></main>;
  const doc = app && [app.termsOfService, app.privacyPolicy].find((d) => d?.slug === docSlug);
  if (!doc) return <NotFound message={error || 'This document does not exist.'} />;

  return (
    <Page title={`${doc.title} - ${app.name}`} heading={doc.title} intro={doc.headline}>
      <div className="prose">
        {doc.content.split('\n').map((line, index) => line.trim() && <p key={index}>{line}</p>)}
        <p><Link to={`/app/${app.appSlug}`}>Back to {app.name}</Link></p>
      </div>
    </Page>
  );
}
