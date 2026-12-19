import { Trash2 } from 'lucide-react';
import { Badge, CopyBlock } from '../ui';
import AdFields from './AdFields';
import { copyOf, hasContent, isSameAd } from './sizes';
import styles from '../Admin.module.css';
import own from './Monetization.module.css';

// The widest ad that fits on the screen of these devices.
const WIDEST = { tablet: 768, mobile: 360 };

/** One ad place with its ad for the chosen device. "others" holds the ads of the other two: [{ label, ad }], "universal" the names of the ads that replace it now. */
export default function PlaceCard({ place, site, slot, ad, others, universal, onChange, onBusy, onDelete }) {
  const isManual = place.placement === 'manual';
  const isFound = site.found.includes(place.key);
  const sources = others.filter((other) => hasContent(other.ad) && !isSameAd(other.ad, ad));
  const isTooWide = hasContent(ad) && ad.kind === 'code' && ad.width > WIDEST[slot.device];

  function copy({ label, ad: source }) {
    if (hasContent(ad) && !window.confirm(`Replace the ad in "${place.name}" with the ${label} ad?`)) return;
    onChange(copyOf(source));
  }

  return (
    <section className={`panel ${own.place}`} aria-label={place.name}>
      <div className={own.placeText}>
        <h2>{place.name}</h2>
        <p>{place.standard?.hint ?? (isManual ? 'Shows where you paste its tag:' : `Shows next to ${place.selector}`)}</p>
        {isManual && <CopyBlock label={`tag for ${place.name}`} text={`<div data-vitenest-slot="${place.key}"></div>`} />}
        <p className={own.badges}>
          {hasContent(ad) && <Badge tone={ad.isActive ? 'success' : 'neutral'}>{ad.isActive ? 'Ad on' : 'Ad off'}</Badge>}
          {site.found.length > 0 && <Badge tone={isFound ? 'accent' : 'neutral'}>{isFound ? 'Found on your website' : 'Not found yet'}</Badge>}
        </p>
        {universal.length > 0 && <p>Now shows the universal ad {universal.map((name) => `“${name}”`).join(', ')}. This place's own ad comes back when you pause it.</p>}
        {slot.ad && <p>Last 30 days: views {slot.views.toLocaleString()}{slot.ad.kind !== 'code' && `, clicks ${slot.clicks.toLocaleString()}`}</p>}
        {sources.length > 0 && (
          <div className={own.copy}>
            {sources.map((source) => (
              <button key={source.label} type="button" className={own.linkButton} onClick={() => copy(source)}>Use the {source.label} ad</button>
            ))}
          </div>
        )}
        {!place.standard && (
          <button
            type="button"
            className={`${styles.iconButton} ${styles.dangerButton}`}
            onClick={onDelete}
            aria-label={`Delete ${place.name}`}
            title="Delete"
          >
            <Trash2 size={18} />
          </button>
        )}
      </div>
      <div>
        <AdFields ad={ad} isWholePage={place.key === 'whole-page'} onChange={onChange} onBusy={onBusy} />
        {isTooWide && <p className={own.hint}>This ad is {ad.width} px wide, so a part of it is cut off on {slot.device === 'mobile' ? 'phones' : 'tablets'}. Use a smaller ad here.</p>}
      </div>
    </section>
  );
}
