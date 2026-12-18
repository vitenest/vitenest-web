import { createElement } from 'react';
import { FileText, icons } from 'lucide-react';

export default function NamedIcon({ name, size }) {
  return createElement(Object.hasOwn(icons, name) ? icons[name] : FileText, { size });
}
