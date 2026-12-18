import { Helmet } from 'react-helmet-async';
import styles from './Page.module.css';

/** Blue band with the nest pattern that opens every page. */
export function Band({ children }) {
  return <header className={styles.band}><div className="container">{children}</div></header>;
}

/** Standard public page: browser title, heading, intro and content. */
export default function Page({ title, heading = title, intro, description = intro, children }) {
  return (
    <main>
      <Helmet>
        <title>{`${title} | ViteNest`}</title>
        {description && <meta name="description" content={description} />}
      </Helmet>
      <Band>
        <h1>{heading}</h1>
        {intro && <p>{intro}</p>}
      </Band>
      <div className="container page">{children}</div>
    </main>
  );
}
