import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, ExternalLink, FileText, X } from 'lucide-react';
import HexIcon from '../components/HexIcon';
import { useApi } from '../lib/api';
import { isComingSoon, kindClass } from '../lib/kind';
import NotFound from './NotFound';
import styles from './AppDetail.module.css';

export default function AppDetail() {
  const { appSlug } = useParams();
  const { data: app, error, isLoading } = useApi(`/api/apps/${encodeURIComponent(appSlug)}`);
  const { data: categories } = useApi('/api/categories');
  const [zoomed, setZoomed] = useState('');
  const lightbox = useRef(null);

  if (isLoading) return <main className="page"><p className="notice">Loading…</p></main>;
  if (error) return <NotFound message={error} />;

  const isWebsite = app.section === 'Website';
  const category = categories?.find((c) => c.id === app.categoryId);
  const legalDocs = [app.termsOfService, app.privacyPolicy].filter((doc) => doc?.content);

  function zoom(url) {
    setZoomed(url);
    lightbox.current.showModal();
  }

  return (
    <main>
      <Helmet>
        <title>{`${app.name} | ViteNest`}</title>
        <meta name="description" content={(app.description || app.name).slice(0, 160)} />
      </Helmet>

      <div className={`container ${styles.hero}`}>
        <Link to="/tools" className={styles.back}><ArrowLeft size={16} /> All tools</Link>
        <header className={`${styles.header} ${kindClass(app)}`}>
          <HexIcon icon={app.icon} size={88} />
          <div>
            <h1>{app.name}</h1>
            <p>{isWebsite ? 'Website' : 'Android app'}{category && ` in ${category.name}`}{isComingSoon(app) && ', coming soon'}</p>
          </div>
          {isComingSoon(app) ? (
            <Link to={`/request?idea=${encodeURIComponent(app.name)}`} className="btn-primary">I want this first</Link>
          ) : (
            <a href={app.link} target="_blank" rel="noopener noreferrer" className="btn-primary">
              {isWebsite ? 'Open website' : 'Get the app'} <ExternalLink size={16} />
            </a>
          )}
        </header>
      </div>

      <div className="container page">
        {app.images.length > 0 && (
          <div className={styles.screenshots}>
            {app.images.map((url, index) => (
              <button key={url} onClick={() => zoom(url)} aria-label={`Enlarge screenshot ${index + 1}`}>
                <img src={url} alt={`${app.name} screenshot ${index + 1}`} loading="lazy" />
              </button>
            ))}
          </div>
        )}

        <section className={styles.about}>
          <h2>About {app.name}</h2>
          <p>{app.description || 'No description yet.'}</p>
          {app.createdAt && !isComingSoon(app) && (
            <p className={styles.added}>Added {new Date(app.createdAt).toLocaleDateString(undefined, { dateStyle: 'long' })}</p>
          )}
        </section>

        {legalDocs.length > 0 && (
          <div className={styles.legal}>
            {legalDocs.map((doc) => (
              <Link key={doc.slug} to={`/legal/${app.appSlug}/${doc.slug}`}><FileText size={18} /> {doc.title}</Link>
            ))}
          </div>
        )}
      </div>

      <dialog ref={lightbox} className={styles.lightbox} onClick={() => lightbox.current.close()}>
        {zoomed && <img src={zoomed} alt={`${app.name} screenshot, enlarged`} />}
        <button aria-label="Close"><X size={22} /></button>
      </dialog>
    </main>
  );
}
