import { isNew } from '../../../shared/types';
import { useContent } from '../../common/context/useContent';
import styles from './NewBadge.module.css';

/** "New" on the corner of a product's icon, for its first 7 days. */
export default function NewBadge({ app }) {
  const words = useContent('words');
  return isNew(app) && <b className={styles.badge}>{words.new}</b>;
}
