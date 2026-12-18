import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

export default function NotFound({ message = 'This page does not exist or has moved.' }) {
  return (
    <main className="page notice">
      <Helmet>
        <title>Not found | ViteNest</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <h1>Nothing here</h1>
      <p>{message}</p>
      <Link to="/tools" className="btn-primary">See all tools</Link>
    </main>
  );
}
