import { useState } from 'react';
import { api } from '../../common/api';
import UploadButton from '../UploadButton';
import { Checkbox, Field, FormModal } from '../ui';
import { sizeLabel } from './sizes';
import styles from '../Admin.module.css';
import own from './Monetization.module.css';

const EMPTY = {
  name: '', kind: 'code', code: '', renderMode: 'iframe', mediaUrl: '', clickUrl: '', altText: '',
  weight: 1, isActive: true, startsAt: '', endsAt: '', slotIds: [],
};
const KINDS = [['code', 'Ad code'], ['image', 'Image'], ['video', 'Video']];
const ACCEPT = { image: 'image/jpeg,image/png,image/gif,image/webp,image/avif', video: 'video/mp4,video/webm' };

/** The server sends UTC; date inputs need local time without a zone. */
function toInputTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
const toIso = (value) => (value ? new Date(value).toISOString() : null);

function MediaPreview({ kind, url, alt }) {
  if (!/^https?:\/\//.test(url)) return null;
  if (kind === 'image') return <img src={url} alt={alt || 'Ad preview'} className={own.preview} />;
  if (/youtu\.?be/.test(url)) return <p className={own.hint}>This YouTube video plays muted inside the slot. A click link does not work on it.</p>;
  return <video src={url} className={own.preview} controls muted />;
}

export default function CreativeForm({ creative, sites, slotId, onClose, onSaved }) {
  const [form, setForm] = useState(() => {
    if (!creative) return { ...EMPTY, slotIds: slotId ? [slotId] : [] };
    return { ...creative, startsAt: toInputTime(creative.startsAt), endsAt: toInputTime(creative.endsAt) };
  });
  const [previewCode, setPreviewCode] = useState('');
  const update = (changes) => setForm((current) => ({ ...current, ...changes }));
  const set = (key) => (event) => update({ [key]: event.target.value });
  const hasSlots = sites.some((site) => site.slots.length > 0);

  const toggleSlot = (id) => update({
    slotIds: form.slotIds.includes(id) ? form.slotIds.filter((s) => s !== id) : [...form.slotIds, id],
  });

  return (
    <FormModal
      wide
      title={creative ? `Edit ${creative.name}` : 'Add an ad'}
      saveLabel={creative ? 'Save' : 'Add ad'}
      onClose={onClose}
      onSave={async () => {
        await api(`/api/admin/placements/creatives${creative ? `/${creative.id}` : ''}`, {
          method: creative ? 'PUT' : 'POST',
          body: { ...form, startsAt: toIso(form.startsAt), endsAt: toIso(form.endsAt) },
        });
        onSaved();
      }}
    >
      <Field label="Ad name" hint="Only you see this.">
        <input value={form.name} onChange={set('name')} required maxLength={120} placeholder="Adsterra banner 300×250" />
      </Field>

      <div className={own.kinds} role="radiogroup" aria-label="Ad type">
        {KINDS.map(([value, label]) => (
          <label key={value}>
            <input type="radio" name="kind" checked={form.kind === value} onChange={() => update({ kind: value })} /> {label}
          </label>
        ))}
      </div>

      {form.kind === 'code' ? (
        <>
          <Field label="Code from your ad network">
            <textarea
              className={styles.code}
              rows={8}
              value={form.code}
              onChange={set('code')}
              required
              spellCheck={false}
              placeholder={'<script src="https://…"></script>'}
            />
          </Field>
          <Field
            label="How to load it"
            hint={form.renderMode === 'iframe'
              ? 'The ad loads in its own frame. Works for most banner codes.'
              : 'The code runs in the page itself. Google AdSense, popunders and social bars need this.'}
          >
            <select value={form.renderMode} onChange={set('renderMode')}>
              <option value="iframe">In its own frame (best for banners)</option>
              <option value="direct">Directly in the page (AdSense, popunder, social bar)</option>
            </select>
          </Field>
          <button type="button" className="btn-secondary" disabled={!form.code} onClick={() => setPreviewCode(form.code)}>
            Preview code
          </button>
          {previewCode && (
            <iframe
              title="Ad preview"
              className={own.codePreview}
              sandbox="allow-scripts allow-popups"
              srcDoc={previewCode}
            />
          )}
          <p className={own.hint}>Some networks only fill ads on an approved domain, so the preview can stay empty.</p>
        </>
      ) : (
        <>
          <Field
            label={form.kind === 'image' ? 'Image link' : 'Video link'}
            hint={form.kind === 'image' ? 'JPG, PNG, GIF, WebP or AVIF.' : 'MP4, WebM or a YouTube link. Videos play muted.'}
          >
            <input type="url" value={form.mediaUrl} onChange={set('mediaUrl')} required placeholder="https://" />
          </Field>
          <div className={styles.thumbs}>
            <UploadButton
              key={form.kind}
              path="/api/admin/placements/upload"
              accept={ACCEPT[form.kind]}
              onUploaded={({ url }) => update({ mediaUrl: url })}
            >
              {form.kind === 'image' ? 'Upload image' : 'Upload video (up to 50 MB)'}
            </UploadButton>
          </div>
          <MediaPreview kind={form.kind} url={form.mediaUrl} alt={form.altText} />
          <Field label="Opens when clicked (optional)">
            <input type="url" value={form.clickUrl} onChange={set('clickUrl')} placeholder="https://" />
          </Field>
          <Field label="Description" hint="Read aloud to people who cannot see the ad.">
            <input value={form.altText} onChange={set('altText')} maxLength={200} />
          </Field>
        </>
      )}

      <fieldset className={styles.fieldset} style={{ marginTop: 24 }}>
        <legend>Where it shows</legend>
        {!hasSlots && <p className={own.hint}>No slots yet. Save the ad now and choose its slots later.</p>}
        {sites.filter((site) => site.slots.length > 0).map((site) => (
          <div key={site.id} className={own.slotGroup}>
            <p className="field-label">{site.name}</p>
            {site.slots.map((slot) => (
              <Checkbox
                key={slot.id}
                label={slot.name}
                hint={sizeLabel(slot)}
                checked={form.slotIds.includes(slot.id)}
                onChange={() => toggleSlot(slot.id)}
              />
            ))}
          </div>
        ))}
      </fieldset>

      <div className={styles.columns}>
        <Field label="Start (optional)"><input type="datetime-local" value={form.startsAt} onChange={set('startsAt')} /></Field>
        <Field label="End (optional)"><input type="datetime-local" value={form.endsAt} onChange={set('endsAt')} /></Field>
      </div>
      <Field label="Share of views" hint="If a slot has several ads, one with 3 shows three times as often as one with 1.">
        <input type="number" min={1} max={100} value={form.weight} onChange={set('weight')} required />
      </Field>
      <Checkbox label="Ad is on" checked={form.isActive} onChange={(isActive) => update({ isActive })} />
    </FormModal>
  );
}
