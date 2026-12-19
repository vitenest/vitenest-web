import { useState } from 'react';
import { AD_DEVICES, AD_PLACES, coversSlot } from '../../../shared/places';
import { api } from '../../common/api';
import { Checkbox, Field, FormModal } from '../ui';
import AdFields from './AdFields';
import { hasRunningAd } from './sizes';
import styles from '../Admin.module.css';
import own from './Monetization.module.css';

const EMPTY = {
  name: '', kind: 'code', code: '', mediaUrl: '', clickUrl: '', altText: '', isActive: true, width: 300, height: 250,
  match: 'size', fillEmpty: true, places: [], devices: AD_DEVICES.map(([key]) => key), siteIds: [],
};

const toggled = (list, item) => (list.includes(item) ? list.filter((other) => other !== item) : [...list, item]);

/** One ad for many websites. While it runs, it replaces their own ads in the places it fits. */
export default function UniversalForm({ ad, sites, creatives, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({ ...EMPTY, ...ad, devices: ad?.devices.length ? ad.devices : EMPTY.devices }));
  const [uploads, setUploads] = useState(0); // running ones
  const update = (changes) => setForm((current) => ({ ...current, ...changes }));
  const bySize = form.match === 'size';
  const isCode = form.kind === 'code';
  const places = AD_PLACES.filter(({ key }) => isCode || key !== 'whole-page'); // images have no spot there
  const target = { ...form, places: form.places.filter((key) => places.some((place) => place.key === key)) };
  const countOf = (site) => site.slots.filter((slot) => coversSlot(target, slot, hasRunningAd(slot, creatives))).length;
  const total = sites.filter((site) => form.siteIds.includes(site.id)).reduce((sum, site) => sum + countOf(site), 0);
  const isCutOff = !bySize && isCode && form.width > 360 && form.devices.includes('mobile');

  return (
    <FormModal
      wide
      title={ad ? `Edit ${ad.name}` : 'Add a universal ad'}
      saveLabel={ad ? 'Save' : 'Start ad'}
      onClose={onClose}
      onSave={async () => {
        if (uploads > 0) throw new Error('Wait until the upload is finished');
        await api(`/api/admin/placements/universal${ad ? `/${ad.id}` : ''}`, { method: ad ? 'PUT' : 'POST', body: target });
        onSaved();
      }}
    >
      <Field label="Name" hint="Only you see this.">
        <input value={form.name} onChange={(event) => update({ name: event.target.value })} required maxLength={120} placeholder="Summer campaign" />
      </Field>

      <AdFields ad={form} onChange={update} onBusy={(isBusy) => setUploads((count) => count + (isBusy ? 1 : -1))} />

      <fieldset className={styles.fieldset}>
        <legend>Where it shows</legend>
        <Field label="Places" hint={bySize ? undefined : 'The ad shows in its own size there, whatever size the place has now.'}>
          <select value={form.match} onChange={(event) => update({ match: event.target.value })}>
            <option value="size">Every place of this size</option>
            <option value="places">Places I choose</option>
          </select>
        </Field>
        {bySize ? (
          <Checkbox
            label="Use empty places too"
            hint="Off: it only replaces ads that are running now."
            checked={form.fillEmpty}
            onChange={(fillEmpty) => update({ fillEmpty })}
          />
        ) : (
          <>
            <div className={own.choices}>
              {places.map(({ key, name }) => (
                <Checkbox key={key} label={name} checked={form.places.includes(key)} onChange={() => update({ places: toggled(form.places, key) })} />
              ))}
            </div>
            <p className="field-label">Devices</p>
            <div className={own.choices}>
              {AD_DEVICES.map(([key, label]) => (
                <Checkbox key={key} label={label} checked={form.devices.includes(key)} onChange={() => update({ devices: toggled(form.devices, key) })} />
              ))}
            </div>
            {isCutOff && <p className={own.hint}>This ad is {form.width} px wide, so a part of it is cut off on phones. Add a smaller universal ad for Mobile instead.</p>}
          </>
        )}
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend>Websites</legend>
        {sites.length > 1 && (
          <Checkbox
            label="All websites"
            checked={sites.every((site) => form.siteIds.includes(site.id))}
            onChange={(isOn) => update({ siteIds: isOn ? sites.map((site) => site.id) : [] })}
          />
        )}
        <div className={own.choices}>
          {sites.map((site) => {
            const count = countOf(site);
            return (
              <Checkbox
                key={site.id}
                label={site.name}
                hint={count ? `${count} ${count === 1 ? 'place fits' : 'places fit'}` : 'No place fits'}
                checked={form.siteIds.includes(site.id)}
                onChange={() => update({ siteIds: toggled(form.siteIds, site.id) })}
              />
            );
          })}
        </div>
      </fieldset>

      {form.siteIds.length > 0 && total === 0 && (
        <p className={own.hint}>
          {bySize ? 'None of the chosen websites has a place of this size. Pick another size or “Places I choose”.' : 'Choose at least one place and one device.'}
        </p>
      )}
    </FormModal>
  );
}
