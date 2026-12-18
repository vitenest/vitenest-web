import { Link } from 'react-router-dom';
import Page from '../components/Page';
import { useApi } from '../lib/api';
import styles from './Categories.module.css';

const GROUPS = [['Website', 'Websites'], ['Android App', 'Android apps']];

export default function Categories() {
  const { data: apps } = useApi('/api/apps');
  const { data: categories, error, isLoading } = useApi('/api/categories');
  const countIn = (id) => apps?.filter((app) => app.categoryId === id).length ?? 0;

  return (
    <Page title="Categories" intro="Find a tool by what it does.">
      {isLoading && <p className="notice">Loading categories…</p>}
      {error && <p role="alert" className="error-message">{error}</p>}
      {categories?.length === 0 && (
        <div className="panel notice"><h2>No categories yet</h2><p>Check back soon.</p></div>
      )}
      {GROUPS.map(([section, label]) => {
        const group = categories?.filter((category) => category.section === section) ?? [];
        return group.length > 0 && (
          <section key={section} className={styles.group}>
            <h2>{label}</h2>
            <div className="card-grid">
              {group.map((category) => (
                <Link key={category.id} to={`/tools?category=${category.id}`} className={`panel ${styles.category}`}>
                  <h3>{category.name}</h3>
                  <span>{countIn(category.id)} {countIn(category.id) === 1 ? 'tool' : 'tools'}</span>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </Page>
  );
}
