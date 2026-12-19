import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Code, Megaphone, Pause, Pencil, Play, Plus, Trash2, Video } from 'lucide-react';
import { AD_DEVICES } from '../../../shared/places';
import { api, useApi } from '../../common/api';
import { Badge, Loaded, PageHeader } from '../ui';
import CreativeForm from './CreativeForm';
import InstallCode from './InstallCode';
import SiteForm from './SiteForm';
import SitePlaces from './SitePlaces';
import SlotForm from './SlotForm';
import UniversalAds from './UniversalAds';
import UniversalForm from './UniversalForm';
import { DEVICES, placementLabel, placesOf, sizeLabel } from './sizes';
import styles from '../Admin.module.css';
import own from './Monetization.module.css';

const BASE = '/api/admin/placements';

function RowButtons({ name, onEdit, onDelete, children }) {
  return (
    <>
      {children}
      <button className={styles.iconButton} onClick={onEdit} aria-label={`Edit ${name}`} title="Edit"><Pencil size={18} /></button>
      <button
        className={`${styles.iconButton} ${styles.dangerButton}`}
        onClick={onDelete}
        aria-label={`Delete ${name}`}
        title="Delete"
      >
        <Trash2 size={18} />
      </button>
    </>
  );
}

function Site({ site, creatives, open, remove, openPlaces }) {
  const isApp = site.kind === 'app';
  const places = isApp ? [] : placesOf(site);
  const slots = site.slots.filter((slot) => isApp || !slot.place); // ad places have their own screen
  const running = (device) => places.filter((place) => place.slots.some((slot) => slot.device === device && slot.ad?.isActive)).length;

  return (
    <section className={`panel ${own.site}`}>
      <div className={own.siteHeader}>
        <div>
          <h2>{site.name} {!site.isActive && <Badge>Paused</Badge>}</h2>
          <p>{site.kind === 'website' ? site.domain : `Mobile app${site.domain ? `, ${site.domain}` : ''}`}</p>
        </div>
        <button className="btn-secondary" onClick={() => open({ type: 'install', siteId: site.id })}><Code size={16} /> Get code</button>
        {isApp
          ? <button className="btn-secondary" onClick={() => open({ type: 'slot', siteId: site.id })}><Plus size={16} /> Add slot</button>
          : <button className="btn-primary" onClick={openPlaces}><Megaphone size={16} /> Manage ads</button>}
        <div className={styles.rowActions}>
          <RowButtons
            name={site.name}
            onEdit={() => open({ type: 'site', site })}
            onDelete={() => remove(`sites/${site.id}`, `Delete ${site.name} with its slots and statistics? Ads stop showing there.`)}
          />
        </div>
      </div>

      {!isApp && (
        <p className={own.empty}>
          {places.length} ad places. Ads running: {AD_DEVICES.map(([device, label]) => `${label} ${running(device)}`).join(', ')}.
        </p>
      )}
      {isApp && slots.length === 0 && (
        <p className={own.empty}>No slots yet. A slot sets where an ad shows and how big it is.</p>
      )}
      {slots.length > 0 && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Slot</th><th>Size</th><th>Where</th><th>Ads</th><th>Views</th><th>Clicks</th><th><span className="visually-hidden">Actions</span></th></tr>
            </thead>
            <tbody>
              {slots.map((slot) => {
                const ads = creatives.filter((ad) => ad.slotIds.includes(slot.id));
                return (
                  <tr key={slot.id}>
                    <td>{slot.name} {!slot.isActive && <Badge>Off</Badge>}</td>
                    <td className={styles.number}>{sizeLabel(slot)}</td>
                    <td>
                      {site.kind === 'app' ? 'In the app' : placementLabel(slot)}
                      {slot.device !== 'all' && <small>{DEVICES[slot.device]}</small>}
                    </td>
                    <td>
                      {ads.map((ad) => ad.name).join(', ')}
                      {ads.length > 0 && <br />}
                      <button className={own.linkButton} onClick={() => open({ type: 'creative', slotId: slot.id })}>Add ad</button>
                    </td>
                    <td className={styles.number}>{slot.views.toLocaleString()}</td>
                    <td className={styles.number}>{slot.clicks.toLocaleString()}</td>
                    <td>
                      <div className={styles.rowActions}>
                        <RowButtons
                          name={slot.name}
                          onEdit={() => open({ type: 'slot', siteId: site.id, slot })}
                          onDelete={() => remove(`slots/${slot.id}`, `Delete the slot "${slot.name}" and its statistics?`)}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function statusOf(ad, now) {
  if (!ad.isActive) return ['neutral', 'Off'];
  if (ad.startsAt && new Date(ad.startsAt) > now) return ['accent', 'Scheduled'];
  if (ad.endsAt && new Date(ad.endsAt) <= now) return ['neutral', 'Ended'];
  if (ad.slotIds.length === 0) return ['neutral', 'No slots'];
  return ['success', 'Running'];
}

function Creatives({ creatives, sites, open, remove, toggle }) {
  const [now] = useState(() => new Date());
  if (creatives.length === 0) {
    return <div className="panel notice"><h2>No ads yet</h2><p>Add ad code, an image or a video, then choose where it shows.</p></div>;
  }
  const slots = sites.flatMap((site) => site.slots.map((slot) => ({ id: slot.id, label: `${site.name}: ${slot.name}` })));

  return (
    <div className={`panel ${styles.tableWrap}`}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th><span className="visually-hidden">Type</span></th><th>Ad</th><th>Status</th><th>Shows on</th><th>Views</th><th>Clicks</th>
            <th><span className="visually-hidden">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {creatives.map((ad) => {
            const [tone, label] = statusOf(ad, now);
            return (
              <tr key={ad.id}>
                <td>
                  <span className={own.thumb}>
                    {ad.kind === 'image' ? <img src={ad.mediaUrl} alt="" loading="lazy" /> : ad.kind === 'video' ? <Video size={20} /> : <Code size={20} />}
                  </span>
                </td>
                <td>{ad.name}</td>
                <td><Badge tone={tone}>{label}</Badge></td>
                <td>{slots.filter((slot) => ad.slotIds.includes(slot.id)).map((slot) => <div key={slot.id}>{slot.label}</div>)}</td>
                <td className={styles.number}>{ad.views.toLocaleString()}</td>
                <td className={styles.number}>{ad.kind === 'code' ? 'See network' : ad.clicks.toLocaleString()}</td>
                <td>
                  <div className={styles.rowActions}>
                    <RowButtons
                      name={ad.name}
                      onEdit={() => open({ type: 'creative', creative: ad })}
                      onDelete={() => remove(`creatives/${ad.id}`, `Delete the ad "${ad.name}" and its statistics?`)}
                    >
                      <button
                        className={styles.iconButton}
                        onClick={() => toggle(ad)}
                        aria-label={`${ad.isActive ? 'Turn off' : 'Turn on'} ${ad.name}`}
                        title={ad.isActive ? 'Turn off' : 'Turn on'}
                      >
                        {ad.isActive ? <Pause size={18} /> : <Play size={18} />}
                      </button>
                    </RowButtons>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function Monetization() {
  const request = useApi(BASE);
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState('sites');
  const [dialog, setDialog] = useState(null);
  const { sites = [], creatives = [], universal = [] } = request.data ?? {};
  const close = () => setDialog(null);
  const dialogSite = sites.find((site) => site.id === dialog?.siteId);

  // Ads made by hand are for apps, and for slots from before websites had ad places.
  const hasOwnAds = creatives.length > 0 || sites.some((site) => site.kind === 'app' || site.slots.some((slot) => !slot.place));
  const openSite = sites.find((site) => site.id === params.get('site') && site.kind === 'website');
  const openPlaces = (id) => setParams({ site: id });

  async function run(path, options) {
    try {
      await api(`${BASE}/${path}`, options);
      request.reload();
    } catch (err) {
      window.alert(err.message);
    }
  }
  const remove = (path, question) => window.confirm(question) && run(path, { method: 'DELETE' });
  const toggle = (ad) => run(`creatives/${ad.id}`, { method: 'PUT', body: { ...ad, isActive: !ad.isActive } });

  if (openSite) return <SitePlaces key={openSite.id} site={openSite} universal={universal} onBack={() => setParams({})} reload={request.reload} />;

  return (
    <>
      <PageHeader title="Ad manager" description="Control the ads on all your websites and apps. Views and clicks cover the last 30 days.">
        {tab === 'creatives' && <button className="btn-secondary" onClick={() => setDialog({ type: 'creative' })}><Plus size={18} /> Add ad</button>}
        {tab === 'universal' && sites.length > 0 && (
          <button className="btn-primary" onClick={() => setDialog({ type: 'universal' })}><Plus size={18} /> Add universal ad</button>
        )}
        {tab === 'sites' && <button className="btn-primary" onClick={() => setDialog({ type: 'site' })}><Plus size={18} /> Add website or app</button>}
      </PageHeader>

      <div className={own.tabs} role="tablist">
        <button role="tab" aria-selected={tab === 'sites'} onClick={() => setTab('sites')}>Websites and apps ({sites.length})</button>
        <button role="tab" aria-selected={tab === 'universal'} onClick={() => setTab('universal')}>Universal ads ({universal.length})</button>
        {hasOwnAds && <button role="tab" aria-selected={tab === 'creatives'} onClick={() => setTab('creatives')}>Ads for slots ({creatives.length})</button>}
      </div>

      <Loaded request={request}>
        {tab === 'creatives' && <Creatives creatives={creatives} sites={sites} open={setDialog} remove={remove} toggle={toggle} />}
        {tab === 'universal' && (
          <UniversalAds
            ads={universal}
            sites={sites}
            onAdd={() => setDialog({ type: 'universal' })}
            onEdit={(ad) => setDialog({ type: 'universal', ad })}
            onToggle={(ad) => run(`universal/${ad.id}/running`, { method: 'PUT', body: { isActive: !ad.isActive } })}
            onDelete={(ad) => remove(`creatives/${ad.id}`, `Delete the universal ad "${ad.name}" and its statistics? The websites show their own ads again.`)}
          />
        )}
        {tab === 'sites' && sites.map((site) => (
          <Site key={site.id} site={site} creatives={creatives} open={setDialog} remove={remove} openPlaces={() => openPlaces(site.id)} />
        ))}
        {tab === 'sites' && sites.length === 0 && (
          <div className="panel notice">
            <h2>Add your first website</h2>
            <p>Its ad places appear by themselves. Paste one line of code on the website and your ad codes here.</p>
            <button className="btn-primary" onClick={() => setDialog({ type: 'site' })}>Add website</button>
          </div>
        )}
      </Loaded>

      {dialog?.type === 'site' && (
        <SiteForm
          site={dialog.site}
          onClose={close}
          onSaved={(saved) => {
            request.reload();
            if (!dialog.site) openPlaces(saved.id);
          }}
        />
      )}
      {dialog?.type === 'slot' && dialogSite && (
        <SlotForm site={dialogSite} slot={dialog.slot} onClose={close} onSaved={request.reload} />
      )}
      {dialog?.type === 'creative' && (
        <CreativeForm creative={dialog.creative} sites={sites} slotId={dialog.slotId} onClose={close} onSaved={request.reload} />
      )}
      {dialog?.type === 'universal' && (
        <UniversalForm ad={dialog.ad} sites={sites} creatives={creatives} onClose={close} onSaved={request.reload} />
      )}
      {dialog?.type === 'install' && dialogSite && (
        <InstallCode site={dialogSite} onClose={close} onChanged={request.reload} />
      )}
    </>
  );
}
