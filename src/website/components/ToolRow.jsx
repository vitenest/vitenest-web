import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { isComingSoon } from '../../../shared/types';
import { useContent, useTypeOf } from '../../common/context/useContent';
import HexIcon from '../../common/components/HexIcon';
import NewBadge from './NewBadge';
import styles from './ToolRow.module.css';

/** One tool in a list. Extra props go to the link. */
export default function ToolRow({ app, ...props }) {
  const { comingSoon } = useContent('words');
  const typeOf = useTypeOf();
  return (
    <Link to={`/app/${app.appSlug}`} className={`${styles.row} tone-${typeOf(app).tone}`} {...props}>
      <HexIcon icon={app.icon} size={50}><NewBadge app={app} /></HexIcon>
      <span className={styles.text}>
        <strong>{app.name}{isComingSoon(app) && <em>{comingSoon}</em>}</strong>
        {app.description && <span>{app.description}</span>}
      </span>
      <ArrowRight size={18} className={styles.arrow} />
    </Link>
  );
}
