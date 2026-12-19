import { Trash2 } from 'lucide-react';
import { sizeInCode } from '../../../shared/places';
import UploadButton from '../UploadButton';
import { Badge, Checkbox, CopyBlock, Field } from '../ui';
import SizeField from './SizeField';
import { ACCEPT, KINDS, hasContent } from './sizes';
import styles from '../Admin.module.css';
import own from './Monetization.module.css';

function AdFields({ ad, isWholePage, onChange, onBusy }) {
  const set = (key) => (event) => onChange({ [key]: event.target.value });

  function handleCode(event) {
    const code = event.target.value;
    const size = !isWholePage && sizeInCode(code);
    onChange({ code, ...(size && { width: size[0], height: size[1] }) });
  }

  return (
    <>
      {!isWholePage && (
        <div className={styles.columns}>
          <Field label="Ad type">
            <select value={ad.kind} onChange={set('kind')}>
              {KINDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          <div><SizeField width={ad.width} height={ad.height} onChange={onChange} /></div>
        </div>
      )}
      {ad.kind === 'code' ? (
        <Field label="Ad code" hint={isWholePage ? undefined : 'If the code says its size, the size above changes by itself.'}>
          <textarea className={styles.code} rows={4} value={ad.code} onChange={handleCode} spellCheck={false} placeholder="Paste the code from your ad network" />
        </Field>
      ) : (
        <>
          <Field label={ad.kind === 'image' ? 'Image link' : 'Video link (MP4, WebM or YouTube)'}>
            <input type="url" value={ad.mediaUrl} onChange={set('mediaUrl')} placeholder="https://" />
          </Field>
          <div className={styles.thumbs}>
            <UploadButton
              key={ad.kind}
              path="/api/admin/placements/upload"
              accept={ACCEPT[ad.kind]}
              onBusy={onBusy}
              onUploaded={({ url }) => onChange({ mediaUrl: url })}
            >
              {ad.kind === 'image' ? 'Upload image' : 'Upload video (up to 50 MB)'}
            </UploadButton>
          </div>
          {ad.kind === 'image' && /^https?:/.test(ad.mediaUrl) && <img src={ad.mediaUrl} alt="Ad preview" className={own.preview} />}
          <Field label="Opens when clicked (optional)">
            <input type="url" value={ad.clickUrl} onChange={set('clickUrl')} placeholder="https://" />
          </Field>
          <Field label="Description (optional)" hint="Read aloud to people who cannot see the ad.">
            <input value={ad.altText} onChange={set('altText')} maxLength={200} />
          </Field>
        </>
      )}
      {hasContent(ad) && <Checkbox label="Show this ad" checked={ad.isActive} onChange={(isActive) => onChange({ isActive })} />}
    </>
  );
}

/** One ad place with its ad for the chosen device. */
export default function PlaceCard({ place, site, slot, ad, pcAd, onChange, onBusy, onDelete }) {
  const isManual = place.placement === 'manual';
  const isFound = site.found.includes(place.key);
  const canCopy = slot.device !== 'desktop' && pcAd && hasContent(pcAd) && !hasContent(ad);

  function copyPcAd() {
    const { kind, code, mediaUrl, clickUrl, altText, width, height } = pcAd;
    onChange({ kind, code, mediaUrl, clickUrl, altText, width, height });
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
        {slot.ad && <p>Last 30 days: views {slot.views.toLocaleString()}{slot.ad.kind !== 'code' && `, clicks ${slot.clicks.toLocaleString()}`}</p>}
        {canCopy && <button type="button" className={own.linkButton} onClick={copyPcAd}>Use the PC ad here too</button>}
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
      </div>
    </section>
  );
}
