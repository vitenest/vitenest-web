import { useSeo } from '../context/useSeo';
import Breadcrumbs from './Breadcrumbs';
import styles from './Page.module.css';

/** Standard public page. `meta` comes from shared/seo.js, `trail` is a list of [label, address]. */
export default function Page({ meta, title, intro, trail, children }) {
  useSeo(meta);
  return (
    <main>
      <header className={`container ${styles.header}`}>
        {trail && <Breadcrumbs trail={trail} />}
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
      </header>
      <div className="container page">{children}</div>
    </main>
  );
}
