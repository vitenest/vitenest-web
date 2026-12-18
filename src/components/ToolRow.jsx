import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import HexIcon from './HexIcon';
import { isComingSoon, kindClass } from '../lib/kind';
import styles from './ToolRow.module.css';

/** One tool in a list. Extra props go to the link. */
export default function ToolRow({ app, ...props }) {
  return (
    <Link to={`/app/${app.appSlug}`} className={`${styles.row} ${kindClass(app)}`} {...props}>
      <HexIcon icon={app.icon} size={48} />
      <span className={styles.text}>
        <strong>{app.name}{isComingSoon(app) && <em>Coming soon</em>}</strong>
        {app.description && <span>{app.description}</span>}
      </span>
      <ArrowRight size={18} className={styles.arrow} />
    </Link>
  );
}
