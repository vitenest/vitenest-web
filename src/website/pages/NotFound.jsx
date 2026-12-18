import { Link, useLocation } from 'react-router-dom';
import { textMeta } from '../../../shared/seo';
import { useContent, useSite } from '../../common/context/useContent';
import { useSeo } from '../useSeo';

export default function NotFound({ message }) {
  const t = useContent('notFound');
  useSeo({ ...textMeta(useSite(), 'notFound', useLocation().pathname, { noindex: true }), schema: [] });
  return (
    <main className="page notice">
      <h1>{t.title}</h1>
      <p>{message ?? t.text}</p>
      <Link to="/tools" className="btn-primary">{t.button}</Link>
    </main>
  );
}
