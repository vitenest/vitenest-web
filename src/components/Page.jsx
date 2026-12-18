import { Helmet } from 'react-helmet-async';
import styles from './Page.module.css';

/** Standard public page: browser title, heading, intro and content. */
export default function Page({ title, heading = title, intro, description = intro, children }) {
  return (
    <main>
      <Helmet>
        <title>{`${title} | ViteNest`}</title>
        {description && <meta name="description" content={description} />}
      </Helmet>
      <header className={`container ${styles.header}`}>
        <h1>{heading}</h1>
        {intro && <p>{intro}</p>}
      </header>
      <div className="container page">{children}</div>
    </main>
  );
}
