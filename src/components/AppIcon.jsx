import { lazy, Suspense } from 'react';
import { FileText } from 'lucide-react';

// The full icon set is large, so it only loads when an app uses a named icon.
const NamedIcon = lazy(() => import('./NamedIcon'));

/** Shows an app's icon, which is either an image link or the name of a Lucide icon. */
export default function AppIcon({ icon, size = 28 }) {
  if (icon && /^(https?:\/)?\//.test(icon)) return <img src={icon} alt="" loading="lazy" />;
  if (!icon || icon === 'FileText') return <FileText size={size} />;
  return (
    <Suspense fallback={<FileText size={size} />}>
      <NamedIcon name={icon} size={size} />
    </Suspense>
  );
}
