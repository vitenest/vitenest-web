import { useState } from 'react';
import { useApi } from '../common/api';
import { Loaded, Modal } from './ui';
import styles from './Admin.module.css';

/** Picks from images already uploaded. onSelect receives a list of links. */
export default function MediaLibrary({ onClose, onSelect, multiple = false }) {
  const request = useApi('/api/admin/media');
  const [selected, setSelected] = useState([]);

  function toggle(url) {
    if (!multiple) setSelected([url]);
    else setSelected(selected.includes(url) ? selected.filter((u) => u !== url) : [...selected, url]);
  }

  return (
    <Modal title="Uploaded images" onClose={onClose} wide>
      <Loaded request={request}>
        {request.data?.length === 0 && <p className="notice">No images uploaded yet.</p>}
        <div className={styles.media}>
          {request.data?.map((item) => (
            <button key={item.key} type="button" aria-pressed={selected.includes(item.url)} onClick={() => toggle(item.url)}>
              <img src={item.url} alt={item.key} loading="lazy" />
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
