import { lazy, Suspense } from 'react';
import { FileText } from 'lucide-react';
import { useSite } from '../context/useContent';

// All 1,700 icons. Only the admin panel needs them: pages come with the shapes of the icons they show.
const NamedIcon = lazy(() => import('./NamedIcon'));

// eslint-disable-next-line react-refresh/only-export-components
export const isImage = (icon) => Boolean(icon) && /^(https?:\/)?\//.test(icon);

/** Shows an app's icon, which is either an image link or the name of a Lucide icon. */
export default function AppIcon({ icon, size = 28 }) {
  const { icons } = useSite();
  if (isImage(icon)) return <img src={icon} alt="" loading="lazy" />;
  if (!icon || icon === 'FileText') return <FileText size={size} />;
  if (icons && Object.hasOwn(icons, icon)) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: icons[icon] }} // from the icon library, see server/icons.js
      />
    );
  }
  return (
    <Suspense fallback={<FileText size={size} />}>
      <NamedIcon name={icon} size={size} />
    </Suspense>
  );
}
