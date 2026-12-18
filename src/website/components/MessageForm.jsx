import { useState } from 'react';
import { CircleCheck } from 'lucide-react';
import { api } from '../../common/api';
import { useCaptcha } from './useCaptcha';

/**
 * Sends a message to the admin inbox. Input names match the API:
 * name, email, subject and body.
 */
export default function MessageForm({ kind, children, submitLabel, successTitle, successText, className }) {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const { start, placeBox, getToken, reset } = useCaptcha();

  async function handleSubmit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setStatus('sending');
    setError('');
    try {
      await api('/api/messages', { method: 'POST', body: { ...fields, kind, captcha: await getToken(kind) } });
      setStatus('sent');
    } catch (err) {
      setError(err.message);
      setStatus('idle');
      reset();
    }
  }

  if (status === 'sent') {
    return (
      <div role="status" className="notice">
        <CircleCheck size={36} color="var(--success)" />
        <h3>{successTitle}</h3>
        <p>{successText}</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} onFocus={start} className={className}>
      {children}
      {/* Trap for bots. People never see or reach this field. */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="visually-hidden" />
      {placeBox && <div ref={placeBox} style={{ minHeight: 78, marginBottom: 16 }} />}
      {error && <p role="alert" className="error-message" style={{ marginBottom: 16 }}>{error}</p>}
      <button type="submit" className="btn-primary" disabled={status === 'sending'}>
        {status === 'sending' ? 'Sending…' : submitLabel}
      </button>
    </form>
  );
}
