import { use, useState } from 'react';
import { useApi } from '../common/api';
import { MediaArea } from './mediaArea';
import { Loaded, Modal } from './ui';
import styles from './Admin.module.css';

const isVideo = (url) => /\.(mp4|webm)$/.test(url);

/** Picks from earlier uploads to the same bucket. onSelect receives a list of links. */
export default function MediaLibrary({ onClose, onSelect, multiple = false, withVideos = false }) {
  const request = useApi(`/api/admin/media/${use(MediaArea)}`);
  const items = request.data?.filter((item) => withVideos || !isVideo(item.url));
  const [selected, setSelected] = useState([]);

  function toggle(url) {
    if (!multiple) setSelected([url]);
    else setSelected(selected.includes(url) ? selected.filter((u) => u !== url) : [...selected, url]);
  }

  return (
    <Modal title={withVideos ? 'Uploaded images and videos' : 'Uploaded images'} onClose={onClose} wide>
      <Loaded request={request}>
        {items?.length === 0 && <p className="notice">Nothing uploaded yet.</p>}
        <div className={styles.media}>
          {items?.map((item) => (
            <button key={item.key} type="button" aria-pressed={selected.includes(item.url)} onClick={() => toggle(item.url)}>
              {isVideo(item.url) ? <video src={item.url} aria-label={item.key} muted preload="metadata" /> : <img src={item.url} alt={item.key} loading="lazy" />}
            </button>
          ))}
        </div>
      </Loaded>
      <div className={styles.modalActions}>
        <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
        <button
          type="button"
          className="btn-primary"
          disabled={selected.length === 0}
          onClick={() => { onSelect(selected); onClose(); }}
        >
          {multiple && selected.length > 0 ? `Use ${selected.length} selected` : 'Use selected'}
        </button>
      </div>
    </Modal>
  );
}
