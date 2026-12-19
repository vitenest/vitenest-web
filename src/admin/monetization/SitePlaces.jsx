import { useEffect, useState } from 'react';
import { ArrowLeft, Monitor, Plus, Search, Smartphone, Tablet } from 'lucide-react';
import { AD_DEVICES } from '../../../shared/places';
import { api } from '../../common/api';
import { CopyBlock, PageHeader } from '../ui';
import PlaceCard from './PlaceCard';
import PlaceForm from './PlaceForm';
import { hasContent, placesOf } from './sizes';
import own from './Monetization.module.css';

const ICONS = { desktop: Monitor, tablet: Tablet, mobile: Smartphone };
const EMPTY = { kind: 'code', code: '', mediaUrl: '', clickUrl: '', altText: '', isActive: true };

/** All ad places of one website, with a separate ad for PC, tablet and mobile. */
export default function SitePlaces({ site, onBack, reload }) {
  const [device, setDevice] = useState('desktop');
  const [changes, setChanges] = useState({}); // by slot id, until they are saved
  const [isAdding, setIsAdding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [uploads, setUploads] = useState(0); // running ones
  const [message, setMessage] = useState(null);
  const places = placesOf(site);
  const changed = Object.keys(changes).length;
  const adOf = (slot) => ({ ...EMPTY, ...slot.ad, width: slot.width, height: slot.height, ...changes[slot.id] });
  const slotOf = (place, key) => place.slots.find((slot) => slot.device === key);
  const countOf = (key) => places.filter((place) => hasContent(adOf(slotOf(place, key)))).length;

  // Coming back from "Find ad places" shows what was found.
  useEffect(() => {
    window.addEventListener('focus', reload);
    return () => window.removeEventListener('focus', reload);
  }, [reload]);

  useEffect(() => {
    if (!changed) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed]);

  const showError = (text) => setMessage({ isError: true, text });

  function change(slot, values) {
    setMessage(null);
    setChanges((now) => ({ ...now, [slot.id]: { ...now[slot.id], ...values } }));
  }

  async function save() {
    setIsSaving(true);
    setMessage(null);
    let current;
    try {
      for (const place of places) {
        for (const slot of place.slots.filter(({ id }) => changes[id])) {
          current = `${place.name}, ${AD_DEVICES.find(([key]) => key === slot.device)[1]}`;
          await api(`/api/admin/placements/slots/${slot.id}/ad`, { method: 'PUT', body: adOf(slot) });
        }
      }
      setChanges({});
      setMessage({ text: 'Saved. Visitors see the change in about a minute.' });
    } catch (err) {
      showError(`${current}: ${err.message}`);
    }
    reload();
    setIsSaving(false);
  }

  async function findPlaces() {
    // Opened before the request, because browsers block windows that open later.
    const tab = window.open('', '_blank');
    try {
      if (!tab) throw new Error('Your browser blocked the new tab. Allow pop-ups for this page and try again.');
      const { url } = await api(`/api/admin/placements/sites/${site.id}/scan`, { method: 'POST' });
      tab.opener = null;
      tab.location.replace(url);
      setMessage(null);
    } catch (err) {
      tab?.close();
      showError(err.message);
    }
  }

  async function removePlace(place) {
    if (!window.confirm(`Delete "${place.name}" with its ads for PC, tablet and mobile?`)) return;
    try {
      await api(`/api/admin/placements/sites/${site.id}/places/${place.key}`, { method: 'DELETE' });
      const gone = place.slots.map((slot) => slot.id);
      setChanges((now) => Object.fromEntries(Object.entries(now).filter(([id]) => !gone.includes(id))));
      reload();
    } catch (err) {
      showError(err.message);
    }
  }

  return (
    <>
      <button type="button" className={own.back} onClick={() => (!changed || window.confirm('Leave without saving your changes?')) && onBack()}>
        <ArrowLeft size={16} /> All websites
      </button>
      <PageHeader title={site.name} description="Choose a device, then paste your ad code into the places you want to use. Empty places show nothing.">
        <button className="btn-secondary" onClick={() => setIsAdding(true)}><Plus size={18} /> Add your own place</button>
        <button className="btn-secondary" onClick={findPlaces}><Search size={18} /> Find ad places</button>
      </PageHeader>

      {site.found.length === 0 && (
        <section className={`panel ${own.install}`}>
          <h2>Connect {site.domain}</h2>
          <p>Paste this line once on every page, before &lt;/body&gt;. Then click “Find ad places” to see on your website where each ad goes.</p>
          <CopyBlock label="website code" text={`<script async src="${window.location.origin}/embed.js" data-site="${site.siteKey}"></script>`} />
        </section>
      )}

      <div className={own.devices} role="tablist" aria-label="Device">
        {AD_DEVICES.map(([key, label]) => {
          const Icon = ICONS[key];
          return (
            <button key={key} role="tab" aria-selected={device === key} onClick={() => setDevice(key)}>
              <Icon size={18} aria-hidden="true" /> {label} <small>{countOf(key)} of {places.length}</small>
            </button>
          );
        })}
      </div>

      {places.map((place) => {
        const slot = slotOf(place, device);
        return (
          <PlaceCard
            key={slot.id}
            place={place}
            site={site}
            slot={slot}
            ad={adOf(slot)}
            pcAd={adOf(slotOf(place, 'desktop'))}
            onChange={(values) => change(slot, values)}
            onBusy={(isBusy) => setUploads((count) => count + (isBusy ? 1 : -1))}
            onDelete={() => removePlace(place)}
          />
        );
      })}

      <div className={own.saveBar}>
        {message
          ? <p role={message.isError ? 'alert' : 'status'} className={message.isError ? 'error-message' : undefined}>{message.text}</p>
          : <p>{changed ? `${changed} ${changed === 1 ? 'change' : 'changes'} not saved yet` : 'Everything is saved'}</p>}
        <button className="btn-primary" onClick={save} disabled={!changed || isSaving || uploads > 0}>
          {isSaving ? 'Saving…' : uploads > 0 ? 'Uploading…' : 'Save ads'}
        </button>
      </div>

      {isAdding && <PlaceForm site={site} onClose={() => setIsAdding(false)} onSaved={reload} />}
    </>
  );
}
