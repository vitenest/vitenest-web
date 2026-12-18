import { useState } from 'react';
import { Link } from 'react-router-dom';
import ToolRow from '../ToolRow';
import { isWebsite, kindClass } from '../../lib/kind';
import styles from './CategoryExplorer.module.css';

const MAX_ROWS = 4;

/** Find a tool by the kind of job. Choosing a category shows what is in it. */
export default function CategoryExplorer({ apps, categories }) {
  const [chosenId, setChosenId] = useState(null);
  const groups = categories
    .map((category) => ({ ...category, apps: apps.filter((app) => app.categoryId === category.id) }))
    .filter((group) => group.apps.length > 0)
    .sort((a, b) => b.apps.length - a.apps.length);
  if (groups.length === 0) return null;
  const chosen = groups.find((group) => group.id === chosenId) ?? groups[0];

  return (
    <section className={`container ${styles.section}`}>
      <header>
        <h2 className="section-title">Start with the job</h2>
        <p>Choose what you are working on and see the tools made for it.</p>
      </header>
      <div className={`${styles.explorer} ${kindClass(chosen)}`}>
        <div className={styles.list} role="group" aria-label="Categories">
          {groups.map((group) => (
            <button
              key={group.id}
              className={kindClass(group)}
              aria-pressed={group === chosen}
              onClick={() => setChosenId(group.id)}
            >
              {group.name}
              <span>{group.apps.length}</span>
            </button>
          ))}
        </div>
        <div className={styles.panel} key={chosen.id} aria-live="polite">
          <p>{isWebsite(chosen) ? 'Opens in your browser' : 'For your Android phone'}</p>
          {chosen.apps.slice(0, MAX_ROWS).map((app) => <ToolRow key={app.id} app={app} />)}
          {chosen.apps.length > MAX_ROWS && (
            <Link to={`/tools?category=${chosen.id}`} className={styles.all}>See all {chosen.apps.length}</Link>
          )}
        </div>
      </div>
    </section>
  );
}
