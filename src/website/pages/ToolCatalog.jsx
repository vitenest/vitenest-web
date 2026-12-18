import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { categoryMeta, textMeta, typeMeta } from '../../../shared/seo';
import { SORTS, byImportance, typeOf } from '../../../shared/types';
import AppGrid from '../components/AppGrid';
import Page from '../components/Page';
import Slider from '../components/Slider';
import Rich from '../../common/components/Rich';
import { useContent, useSite } from '../../common/context/useContent';
import { useApi } from '../../common/api';
import NotFound from './NotFound';
import styles from './ToolCatalog.module.css';

const SORT_LABELS = [['featured', 'sortFeatured'], ['new', 'sortNew'], ['trending', 'sortTrending'], ['name', 'sortName']];

/** All tools, the tools of one type (/tools/websites) or those of one category (/category/pdf). */
export default function ToolCatalog() {
  const site = useSite();
  const t = useContent('tools');
  const navigate = useNavigate();
  const { typeSlug, categorySlug } = useParams();
  const [params, setParams] = useSearchParams();
  const { data: apps, error, isLoading } = useApi('/api/apps');
  const { data: categories, error: categoryError } = useApi('/api/categories');

  const query = params.get('q') ?? '';
  const sort = Object.hasOwn(SORTS, params.get('sort') ?? '') ? params.get('sort') : 'featured';
  // What was searched and how it is sorted stays when the type or category changes.
  const paramsWith = (changes) => {
    const next = { q: query, sort, ...changes };
    return new URLSearchParams(Object.entries(next).filter(([, value]) => value && value !== 'featured'));
  };
  const search = paramsWith({}).size ? `?${paramsWith({})}` : '';

  // Addresses from before types and categories had their own pages.
  const oldType = site.types.find((type) => type.key === params.get('section'));
  const oldCategory = categories?.find((category) => category.id === params.get('category'));
  if (oldCategory) return <Navigate to={`/category/${oldCategory.slug}${search}`} replace />;
  if (oldType && !params.get('category')) return <Navigate to={`/tools/${oldType.slug}${search}`} replace />;

  const category = categorySlug && categories?.find((c) => c.slug === categorySlug);
  const type = category ? typeOf(site.types, category.section) : typeSlug && site.types.find((item) => item.slug === typeSlug);
  if (typeSlug && !type) return <NotFound />;
  if (categorySlug && !category) return categories ? <NotFound /> : <main className="page"><p className="notice">{categoryError || 'Loading…'}</p></main>;

  const pool = [...(apps ?? [])].sort(byImportance)
    .filter((app) => (!type || app.section === type.key) && (!category || app.categoryId === category.id));
  const needle = query.trim().toLowerCase();
  const visible = pool.filter((app) => !needle || `${app.name} ${app.description}`.toLowerCase().includes(needle)).sort(SORTS[sort]);

  const options = { noindex: Boolean(query) || (apps && !pool.length && Boolean(type)) };
  const listed = pool.filter((app) => !app.isNoindex);
  let meta = textMeta(site, 'tools', '/tools', { ...options, items: listed.map((app) => [app.name, `/app/${app.appSlug}`]) });
  if (category) meta = categoryMeta(site, category, pool, options);
  else if (type) meta = typeMeta(site, type, pool, options);

  // Types appear once they have something to show.
  const types = site.types.filter((item) => item === type || apps?.some((app) => app.section === item.key));

  return (
    <Page
      meta={meta}
      title={category?.name ?? type?.plural ?? t.title}
      intro={category ? '' : type?.intro ?? t.intro}
      trail={category ? [[t.title, '/tools'], [type.plural, `/tools/${type.slug}`]] : undefined}
    >
      {category?.description && <div className={styles.description}><Rich text={category.description} /></div>}

      <Slider as="nav" outerClass={styles.slider} className={styles.types} aria-label="Type">
        <Link to={`/tools${search}`} aria-current={type ? undefined : 'page'}>{t.everything}</Link>
        {types.map((item) => (
          <Link key={item.key} to={`/tools/${item.slug}${search}`} aria-current={item === type ? 'page' : undefined} className={`tone-${item.tone}`}>
            {item.plural}
          </Link>
        ))}
      </Slider>
      <div className={styles.filters}>
        <input
          type="search"
          aria-label="Search tools and apps"
          placeholder={t.placeholder}
          value={query}
          onChange={(e) => setParams(paramsWith({ q: e.target.value }), { replace: true })}
        />
        <select
          aria-label="Category"
          value={category?.slug ?? ''}
          onChange={(e) => {
            const all = type ? `/tools/${type.slug}` : '/tools';
            navigate((e.target.value ? `/category/${e.target.value}` : all) + search);
          }}
        >
          <option value="">{t.allCategories}</option>
          {types.filter((item) => !type || item === type).map((item) => (
            <optgroup key={item.key} label={item.plural}>
              {categories?.filter((c) => c.section === item.key).map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
            </optgroup>
          ))}
        </select>
        <div className={styles.sorts} role="group" aria-label="Sort by">
          {SORT_LABELS.map(([key, label]) => (
            <button key={key} aria-pressed={key === sort} onClick={() => setParams(paramsWith({ sort: key }), { replace: true, preventScrollReset: true })}>
              {t[label]}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <p className="notice">Loading tools…</p>}
      {error && <p role="alert" className="error-message">{error}</p>}
      {visible.length > 0 && <AppGrid apps={visible} />}
      {apps && visible.length === 0 && (
        <div className="panel notice">
          <h2>{t.emptyTitle}</h2>
          <p>{t.emptyText}</p>
          <Link to="/tools" className="btn-secondary">{t.everything}</Link>
        </div>
      )}
    </Page>
  );
}
