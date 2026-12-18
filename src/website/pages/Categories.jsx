import { Link } from 'react-router-dom';
import { textMeta } from '../../../shared/seo';
import HexIcon from '../../common/components/HexIcon';
import Page from '../components/Page';
import { useContent, useSite } from '../../common/context/useContent';
import { useApi } from '../../common/api';
import styles from './Categories.module.css';

export default function Categories() {
  const site = useSite();
  const t = useContent('categories');
  const { data: apps } = useApi('/api/apps');
  const { data: categories, error, isLoading } = useApi('/api/categories');
  const items = (categories ?? []).map((category) => [category.name, `/category/${category.slug}`]);

  function count(category) {
    const total = apps?.filter((app) => app.categoryId === category.id).length ?? 0;
    return `${total} ${total === 1 ? 'tool' : 'tools'}`;
  }

  return (
    <Page meta={textMeta(site, 'categories', '/categories', { items })} title={t.title} intro={t.intro}>
      {isLoading && <p className="notice">Loading categories…</p>}
      {error && <p role="alert" className="error-message">{error}</p>}
      {categories?.length === 0 && (
        <div className="panel notice"><h2>No categories yet</h2><p>Check back soon.</p></div>
      )}
      {site.types.map((type) => {
        const group = categories?.filter((category) => category.section === type.key) ?? [];
        return group.length > 0 && (
          <section key={type.key} className={styles.group}>
            <h2><Link to={`/tools/${type.slug}`}>{type.plural}</Link></h2>
            <div className={styles.grid}>
              {group.map((category) => (
                <Link key={category.id} to={`/category/${category.slug}`} className={`${styles.category} tone-${type.tone}`}>
                  <div>
                    <h3>{category.name}</h3>
                    <p>{count(category)}</p>
                  </div>
                  {apps?.filter((app) => app.categoryId === category.id).slice(0, 3)
                    .map((app) => <HexIcon key={app.id} icon={app.icon} size={46} />)}
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </Page>
  );
}
