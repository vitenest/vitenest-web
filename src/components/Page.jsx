import { Helmet } from 'react-helmet-async';

/** Standard public page: browser title, heading, intro and content. */
export default function Page({ title, heading = title, intro, description = intro, children }) {
  return (
    <main className="page">
      <Helmet>
        <title>{`${title} | ViteNest`}</title>
        {description && <meta name="description" content={description} />}
      </Helmet>
      <div className="container">
        <header className="page-header">
          <h1>{heading}</h1>
          {intro && <p>{intro}</p>}
        </header>
        {children}
      </div>
    </main>
  );
}
