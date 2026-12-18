import { lazy, Suspense } from 'react';
import { FileText } from 'lucide-react';

// The full icon set is large, so it only loads when an app uses a named icon.
const NamedIcon = lazy(() => import('./NamedIcon'));

// eslint-disable-next-line react-refresh/only-export-components
export const isImage = (icon) => Boolean(icon) && /^(https?:\/)?\//.test(icon);

/** Shows an app's icon, which is either an image link or the name of a Lucide icon. */
export default function AppIcon({ icon, size = 28 }) {
  if (isImage(icon)) return <img src={icon} alt="" loading="lazy" />;
  if (!icon || icon === 'FileText') return <FileText size={size} />;
  return (
    <Suspense fallback={<FileText size={size} />}>
      <NamedIcon name={icon} size={size} />
    </Suspense>
  );
}
