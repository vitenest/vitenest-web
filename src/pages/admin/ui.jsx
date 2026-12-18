import { useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Check, Copy, X } from 'lucide-react';
import styles from './Admin.module.css';

export function PageHeader({ title, description, children }) {
  return (
    <header className={styles.pageHeader}>
      <Helmet><title>{`${title} | ViteNest Admin`}</title></Helmet>
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className={styles.headerActions}>{children}</div>}
    </header>
  );
}

/** Shows loading and error states, then the children once data has arrived. */
export function Loaded({ request, children }) {
  if (request.isLoading) return <p className="notice">Loading…</p>;
  if (request.error) return <p role="alert" className="error-message">{request.error}</p>;
  return children;
}

/** Native dialog: traps focus, closes on Escape and stacks above other dialogs. */
export function Modal({ title, onClose, wide, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`${styles.modal} ${wide ? styles.modalWide : ''}`}
      aria-label={title}
      onCancel={(event) => {
        // File pickers inside the dialog also fire "cancel".
        if (event.target !== ref.current) return;
        event.preventDefault();
        onClose();
      }}
    >
      <div className={styles.modalHeader}>
        <h2>{title}</h2>
        <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close"><X size={20} /></button>
      </div>
      {children}
    </dialog>
  );
}

/** A modal with a form. onSave may throw: its message is shown and the form stays open. */
export function FormModal({ title, onClose, onSave, saveLabel = 'Save', wide, children }) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSaving(true);
    setError('');
    try {
      await onSave();
      onClose();
    } catch (err) {
      setError(err.message);
      setIsSaving(false);
    }
  }

  return (
    <Modal title={title} onClose={onClose} wide={wide}>
      <form onSubmit={handleSubmit}>
        <div className={styles.modalBody}>{children}</div>
        {error && <p role="alert" className={`error-message ${styles.modalError}`}>{error}</p>}
        <div className={styles.modalActions}>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={isSaving}>{isSaving ? 'Saving…' : saveLabel}</button>
        </div>
      </form>
    </Modal>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Checkbox({ label, hint, checked, onChange }) {
  return (
    <label className={styles.checkbox}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}{hint && <small>{hint}</small>}</span>
    </label>
  );
}

export function Badge({ tone = 'neutral', children }) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}

export function CopyBlock({ text, label }) {
  const [isCopied, setIsCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 1500);
  }

  return (
    <div className={styles.copyBlock}>
      <pre>{text}</pre>
      <button type="button" className="btn-secondary" onClick={copy} aria-label={`Copy ${label}`}>
        {isCopied ? <Check size={16} /> : <Copy size={16} />} {isCopied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
