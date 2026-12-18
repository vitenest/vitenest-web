import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown } from 'lucide-react';
import Slider from '../Slider';
import ToolRow from '../ToolRow';
import { inSentence } from '../../../../shared/types';
import { useContent, useTypeOf } from '../../../common/context/useContent';
import styles from './CategoryExplorer.module.css';

/** A list that scrolls inside its panel and says so while there is more below. */
function ScrollList({ label, children }) {
  const list = useRef(null);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    const node = list.current;
    const update = () => setHasMore(node.scrollHeight - node.scrollTop - node.clientHeight > 12);
    const observer = new ResizeObserver(update);
    observer.observe(node);
    node.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      node.removeEventListener('scroll', update);
    };
  }, []);

  return (
    <div className={styles.scroll} data-more={hasMore || undefined}>
      <div ref={list} className={styles.rows}>{children}</div>
      <button
        className={styles.more}
        tabIndex={hasMore ? undefined : -1}
        aria-hidden={!hasMore}
        onClick={() => list.current.scrollBy({ top: list.current.clientHeight * 0.8, behavior: 'smooth' })}
      >
        {label} <ArrowDown size={16} />
      </button>
    </div>
  );
}

/** Find a tool by the kind of job: the featured categories, with the tools of the chosen one. */
export default function CategoryExplorer({ apps, categories }) {
  const t = useContent('homeCategories');
  const typeOf = useTypeOf();
  const [chosenId, setChosenId] = useState(null);
  const groups = categories
    .filter((category) => category.isFeatured)
    .map((category) => ({ ...category, apps: apps.filter((app) => app.categoryId === category.id) }))
    .sort((a, b) => b.apps.length - a.apps.length);
  if (groups.length === 0) return null;
  const chosen = groups.find((group) => group.id === chosenId) ?? groups[0];

  const type = typeOf(chosen);

  return (
    <section className={`container ${styles.section}`}>
      <header>
        <h2 className="section-title">{t.title}</h2>
        {t.text && <p>{t.text}</p>}
      </header>
      <div className={`${styles.explorer} tone-${type.tone}`}>
        <Slider outerClass={styles.slider} className={styles.list} role="group" aria-label={t.title}>
          {groups.map((group) => (
            <button
              key={group.id}
              className={`tone-${typeOf(group).tone}`}
              aria-pressed={group === chosen}
              onClick={() => setChosenId(group.id)}
            >
              <strong>{group.name}</strong>
              <span>{group.apps.length}</span>
            </button>
          ))}
        </Slider>
        <div className={styles.panel} key={chosen.id}>
          <div className={styles.top}>
            <p>{type.note}</p>
            <Link to={`/category/${chosen.slug}`}>{t.all.replace('{type}', inSentence(type.plural))}</Link>
          </div>
          {chosen.apps.length > 0 ? (
            <ScrollList label={t.scroll}>
              {chosen.apps.map((app) => <ToolRow key={app.id} app={app} />)}
            </ScrollList>
          ) : (
            <p className={styles.empty}>{t.empty}</p>
          )}
        </div>
      </div>
    </section>
  );
}
