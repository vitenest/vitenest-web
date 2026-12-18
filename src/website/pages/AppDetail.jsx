import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, ExternalLink, FileText, Plus, X } from 'lucide-react';
import { legalDocs } from '../../../shared/legal';
import { productMeta } from '../../../shared/seo';
import { buttonsOf, byImportance, isComingSoon, isVideo } from '../../../shared/types';
import AppGrid from '../components/AppGrid';
import Breadcrumbs from '../components/Breadcrumbs';
import NewBadge from '../components/NewBadge';
import ProductButton from '../components/ProductButton';
import Slider from '../components/Slider';
import HexIcon from '../../common/components/HexIcon';
import Rich from '../../common/components/Rich';
import { useContent, useSite, useTypeOf } from '../../common/context/useContent';
import { useSeo } from '../useSeo';
import { countVisit, useApi } from '../../common/api';
import NotFound from './NotFound';
import styles from './AppDetail.module.css';

const MAX_RELATED = 3;

function Facts({ app, type }) {
  const words = useContent('words');
  const facts = [
    [words.requirements, app.requirements || (type.platform === 'Any' ? '' : type.platform)],
    [words.version, app.version],
    [words.updated, !isComingSoon(app) && new Date(app.updatedAt).toLocaleDateString(undefined, { dateStyle: 'long' })],
  ].filter(([, value]) => value);
  return facts.length > 0 && (
    <dl className={styles.facts}>
      {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}

function Product({ app }) {
  const site = useSite();
  const typeOf = useTypeOf();
  const words = useContent('words');
  const { data: categories } = useApi('/api/categories');
  const { data: apps } = useApi('/api/apps');
  const [zoomed, setZoomed] = useState('');
  const lightbox = useRef(null);

  const type = typeOf(app);
  const category = categories?.find((c) => c.id === app.categoryId);
  const hasDetails = app.features.length > 0 || app.content || app.faqs.length > 0;
  useSeo(productMeta(site, app, category));
  useEffect(() => countVisit(app.appSlug), [app.appSlug]);

  // The same category first, then the same type.
  const related = (apps ?? [])
    .filter((other) => other.id !== app.id && other.section === app.section)
    .sort((a, b) => (b.categoryId === app.categoryId) - (a.categoryId === app.categoryId) || byImportance(a, b))
    .slice(0, MAX_RELATED);

  function zoom(url) {
    setZoomed(url);
    lightbox.current.showModal();
  }

  return (
    <main>
      <div className={`container ${styles.hero}`}>
        <Breadcrumbs trail={[
          [type.plural, `/tools/${type.slug}`],
          ...(category ? [[category.name, `/category/${category.slug}`]] : []),
        ]} />
        <header className={`${styles.header} tone-${type.tone}`}>
          <HexIcon icon={app.icon} size={88}><NewBadge app={app} /></HexIcon>
          <div>
            <h1>{app.name}</h1>
            <p>{app.description || type.name}</p>
          </div>
          <div className={styles.links}>
            {isComingSoon(app) ? (
              <>
                <span className={styles.soon}>{words.comingSoon}</span>
                <Link to={`/request?idea=${encodeURIComponent(app.name)}`} className="btn-primary">{words.wantFirst}</Link>
              </>
            ) : (
              buttonsOf(app, type, words).map((button, index) => (
                <ProductButton key={button.kind} button={button} className={index ? 'btn-secondary' : 'btn-primary'} />
              ))
            )}
            {app.links.map(({ label, url }) => (
              <a key={url} href={url} target="_blank" rel="noopener" className="btn-secondary">{label} <ExternalLink size={16} /></a>
            ))}
          </div>
        </header>
      </div>

      <div className="container page">
        {app.images.length > 0 && (
          <Slider outerClass={styles.slider} className={styles.screenshots}>
            {app.images.map((url, index) => (isVideo(url) ? (
              <video key={url} src={url} aria-label={`${app.name} video ${index + 1}`} controls playsInline preload="metadata" />
            ) : (
              <button key={url} onClick={() => zoom(url)} aria-label={`Enlarge screenshot ${index + 1}`}>
                <img src={url} alt={`${app.name} screenshot ${index + 1}`} loading="lazy" />
              </button>
            )))}
          </Slider>
        )}

        <div className={hasDetails ? styles.body : styles.short}>
          {hasDetails && <div className="prose">
            {app.features.length > 0 && (
              <>
                <h2>{words.features}</h2>
                <ul className={styles.features}>
                  {app.features.map((feature) => <li key={feature}><Check size={18} aria-hidden="true" /> {feature}</li>)}
                </ul>
              </>
            )}
            <Rich text={app.content} />
            {app.faqs.length > 0 && (
              <>
                <h2>{words.questions}</h2>
                {app.faqs.map(({ question, answer }) => (
                  <details key={question} className={styles.faq}>
                    <summary>{question} <Plus size={18} /></summary>
                    <Rich text={answer} />
                  </details>
                ))}
              </>
            )}
          </div>}
          <aside>
            <Facts app={app} type={type} />
            <div className={styles.legal}>
              {legalDocs(site.content, app).map((doc) => (
                <Link key={doc.slug} to={`/legal/${app.appSlug}/${doc.slug}`}><FileText size={17} /> {doc.title}</Link>
              ))}
            </div>
          </aside>
        </div>

        {related.length > 0 && (
          <section className={styles.related}>
            <h2>{words.related}</h2>
            <AppGrid apps={related} />
          </section>
        )}
      </div>

      <dialog ref={lightbox} className={styles.lightbox} onClick={() => lightbox.current.close()}>
        {zoomed && <img src={zoomed} alt={`${app.name} screenshot, enlarged`} />}
        <button aria-label="Close"><X size={22} /></button>
      </dialog>
    </main>
  );
}

export default function AppDetail() {
  const { appSlug } = useParams();
  const { data: app, error, isLoading } = useApi(`/api/apps/${encodeURIComponent(appSlug)}`);
  if (isLoading) return <main className="page"><p className="notice">Loading…</p></main>;
  if (error) return <NotFound message={error} />;
  return <Product key={app.id} app={app} />;
}
