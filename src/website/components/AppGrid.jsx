import { Link } from 'react-router-dom';
import { isComingSoon } from '../../../shared/types';
import { useContent, useTypeOf } from '../../common/context/useContent';
import HexIcon from '../../common/components/HexIcon';
import NewBadge from './NewBadge';
import styles from './AppGrid.module.css';

export default function AppGrid({ apps }) {
  const words = useContent('words');
  const typeOf = useTypeOf();
  return (
    <div className={styles.grid}>
      {apps.map((app) => {
        const type = typeOf(app);
        return (
          <Link key={app.id} to={`/app/${app.appSlug}`} className={`${styles.card} tone-${type.tone}`}>
            <HexIcon icon={app.icon}><NewBadge app={app} /></HexIcon>
            <h3>{app.name}</h3>
            {app.description && <p>{app.description}</p>}
            <span className={styles.kind}>{type.name}{isComingSoon(app) && `, ${words.comingSoon.toLowerCase()}`}</span>
          </Link>
        );
      })}
    </div>
  );
}
