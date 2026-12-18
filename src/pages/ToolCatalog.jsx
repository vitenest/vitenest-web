import { useSearchParams } from 'react-router-dom';
import AppCard from '../components/AppCard';
import Page from '../components/Page';
import { useApi } from '../lib/api';
import styles from './ToolCatalog.module.css';

const SECTIONS = [['', 'Everything'], ['Website', 'Websites'], ['Android App', 'Android apps']];

export default function ToolCatalog() {
  // Filters live in the address, so a filtered list can be shared or bookmarked.
  const [params, setParams] = useSearchParams();
  const { data: apps, error, isLoading } = useApi('/api/apps');
  const { data: categories } = useApi('/api/categories');

  const query = params.get('q') ?? '';
  const section = params.get('section') ?? '';
  const category = params.get('category') ?? '';

  function setFilters(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true });
  }

  const needle = query.trim().toLowerCase();
  const visible = (apps ?? []).filter((app) =>
    (!section || app.section === section) &&
    (!category || app.categoryId === category) &&
    (!needle || `${app.name} ${app.description}`.toLowerCase().includes(needle)));
  const sectionCategories = (categories ?? []).filter((c) => !section || c.section === section);

  return (
    <Page title="All tools and apps" intro="Every free website, tool and Android app on ViteNest.">
      <div className={styles.filters}>
        <input
          type="search"
          aria-label="Search tools and apps"
          placeholder="Search by name or description"
          value={query}
          onChange={(e) => setFilters({ q: e.target.value })}
        />
        <div className={styles.sections} role="group" aria-label="Type">
          {SECTIONS.map(([value, label]) => (
            <button
              key={label}
              aria-pressed={section === value}
              onClick={() => setFilters({ section: value, category: '' })}
            >
              {label}
            </button>
          ))}
        </div>
        <select aria-label="Category" value={category} onChange={(e) => setFilters({ category: e.target.value })}>
          <option value="">All categories</option>
          {sectionCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {isLoading && <p className="notice">Loading tools…</p>}
      {error && <p role="alert" className="error-message">{error}</p>}
      {visible.length > 0 && (
        <div className="card-grid">{visible.map((app) => <AppCard key={app.id} app={app} />)}</div>
      )}
      {apps && visible.length === 0 && (
        <div className="panel notice">
          <h2>Nothing matches</h2>
          <p>Try a shorter search or a different category.</p>
          <button className="btn-secondary" onClick={() => setParams({}, { replace: true })}>Clear filters</button>
        </div>
      )}
    </Page>
  );
}
