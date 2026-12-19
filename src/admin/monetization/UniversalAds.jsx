import { Code, Pause, Pencil, Play, Trash2, Video } from 'lucide-react';
import { AD_DEVICES, AD_PLACES } from '../../../shared/places';
import { Badge } from '../ui';
import { sizeLabel } from './sizes';
import styles from '../Admin.module.css';
import own from './Monetization.module.css';

const namesOf = (pairs, keys) => pairs.filter(([key]) => keys.includes(key)).map(([, name]) => name).join(', ');

function whereOf(ad) {
  if (ad.match === 'size') return ad.fillEmpty ? 'Every place of this size' : 'Places of this size with an ad';
  return namesOf(AD_PLACES.map(({ key, name }) => [key, name]), ad.places);
}

/** The list of ads that run on many websites at once. */
export default function UniversalAds({ ads, sites, onAdd, onEdit, onToggle, onDelete }) {
  if (ads.length === 0) {
    return (
      <div className="panel notice">
        <h2>One ad on all your websites</h2>
        <p>It replaces the ads in the places you choose. Pause or delete it, and every website shows its own ads again.</p>
        {sites.length > 0
          ? <button className="btn-primary" onClick={onAdd}>Add universal ad</button>
          : <p>Add a website first.</p>}
      </div>
    );
  }

  return (
    <div className={`panel ${styles.tableWrap}`}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th><span className="visually-hidden">Type</span></th><th>Ad</th><th>Status</th><th>Size</th><th>Where</th><th>Websites</th><th>Views</th><th>Clicks</th>
            <th><span className="visually-hidden">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {ads.map((ad) => (
            <tr key={ad.id}>
              <td>
                <span className={own.thumb}>
                  {ad.kind === 'image' ? <img src={ad.mediaUrl} alt="" loading="lazy" /> : ad.kind === 'video' ? <Video size={20} /> : <Code size={20} />}
                </span>
              </td>
              <td>{ad.name}</td>
              <td><Badge tone={ad.isActive && ad.siteIds.length ? 'success' : 'neutral'}>{!ad.isActive ? 'Paused' : ad.siteIds.length ? 'Running' : 'No websites'}</Badge></td>
              <td className={styles.number}>{sizeLabel(ad)}</td>
              <td>{whereOf(ad)}{ad.match === 'places' && <small>{namesOf(AD_DEVICES, ad.devices)}</small>}</td>
              <td>{sites.filter((site) => ad.siteIds.includes(site.id)).map((site) => site.name).join(', ')}</td>
              <td className={styles.number}>{ad.views.toLocaleString()}</td>
              <td className={styles.number}>{ad.kind === 'code' ? 'See network' : ad.clicks.toLocaleString()}</td>
              <td>
                <div className={styles.rowActions}>
                  <button
                    className={styles.iconButton}
                    onClick={() => onToggle(ad)}
                    aria-label={`${ad.isActive ? 'Pause' : 'Start'} ${ad.name}`}
                    title={ad.isActive ? 'Pause' : 'Start'}
                  >
                    {ad.isActive ? <Pause size={18} /> : <Play size={18} />}
                  </button>
                  <button className={styles.iconButton} onClick={() => onEdit(ad)} aria-label={`Edit ${ad.name}`} title="Edit"><Pencil size={18} /></button>
                  <button className={`${styles.iconButton} ${styles.dangerButton}`} onClick={() => onDelete(ad)} aria-label={`Delete ${ad.name}`} title="Delete">
                    <Trash2 size={18} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
