import { ArrowUpRight, Download, Play } from 'lucide-react';

const ICONS = { file: Download, playStore: Play, link: ArrowUpRight, appStore: ArrowUpRight };

/** One of the buttons from buttonsOf() in shared/types.js. */
export default function ProductButton({ button, className = 'btn-primary', onClick }) {
  const Icon = ICONS[button.kind];
  // The server sends files as a download, so they do not need a new tab.
  const tab = button.kind !== 'file' && { target: '_blank', rel: 'noopener' };
  return (
    <a href={button.href} {...tab} className={className} onClick={onClick}>
      {button.label}{button.note && ` (${button.note})`} <Icon size={18} aria-hidden="true" />
    </a>
  );
}
