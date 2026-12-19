import { useState } from 'react';
import { api } from '../../common/api';
import { CopyBlock, Modal } from '../ui';
import styles from '../Admin.module.css';
import own from './Monetization.module.css';

function WebsiteSteps({ site, origin }) {
  const manual = site.slots.filter((slot) => !slot.place && slot.placement === 'manual');
  return (
    <>
      <h3>Paste this once on {site.domain}</h3>
      <p className={own.hint}>Put it before &lt;/body&gt; on every page, usually in the shared layout or footer file. After that, you control everything from here.</p>
      <CopyBlock label="website code" text={`<script async src="${origin}/embed.js" data-site="${site.siteKey}"></script>`} />

      {manual.length > 0 && (
        <>
          <h3>Tags for slots you place yourself</h3>
          <p className={own.hint}>Paste each tag where that ad should appear.</p>
          {manual.map((slot) => (
            <CopyBlock key={slot.id} label={`tag for ${slot.name}`} text={`<div data-vitenest-slot="${slot.slotKey}"></div>`} />
          ))}
        </>
      )}
      <p className={own.hint}>Changes reach visitors in about a minute. If the website has a Content-Security-Policy, allow {origin} in it.</p>
    </>
  );
}

function AppSteps({ site, origin }) {
  const slotKey = site.slots[0]?.slotKey ?? 'your-slot';
  const url = `${origin}/embed/${site.siteKey}/${slotKey}`;
  return (
    <>
      {site.slots.length === 0 && <p className={own.hint}>Add a slot first. The examples then show its real address.</p>}
      <h3>Show a slot in a WebView</h3>
      <p className={own.hint}>Each slot has its own address. Make the WebView the same size as the slot.</p>
      <CopyBlock
        label="Kotlin code"
        text={`webView.settings.javaScriptEnabled = true\nwebView.settings.mediaPlaybackRequiresUserGesture = false\nwebView.loadUrl("${url}")`}
      />
      {site.slots.length > 1 && (
        <CopyBlock label="slot addresses" text={site.slots.map((slot) => `${slot.name}: ${origin}/embed/${site.siteKey}/${slot.slotKey}`).join('\n')} />
      )}
      <h3>Or load the ads as JSON</h3>
      <p className={own.hint}>For apps that draw image and video ads themselves.</p>
      <CopyBlock label="JSON address" text={`${origin}/embed/${site.siteKey}`} />
      <p className={own.hint}>Google does not allow plain AdSense code inside apps. Use the AdMob SDK for Google ads in an app.</p>
    </>
  );
}

export default function InstallCode({ site, onClose, onChanged }) {
  const [error, setError] = useState('');

  async function handleNewKey() {
    if (!window.confirm(`Make a new key for ${site.name}? Ads stop there until you replace the old code.`)) return;
    try {
      await api(`/api/admin/placements/sites/${site.id}/new-key`, { method: 'POST' });
      onChanged();
    } catch (err) {
      setError(err.message);
    }
  }

  const Steps = site.kind === 'app' ? AppSteps : WebsiteSteps;
  return (
    <Modal title={`Connect ${site.name}`} onClose={onClose} wide>
      <div className={styles.modalBody}>
        <Steps site={site} origin={window.location.origin} />
        <h3>Site key</h3>
        <CopyBlock label="site key" text={site.siteKey} />
        {error && <p role="alert" className="error-message">{error}</p>}
      </div>
      <div className={styles.modalActions}>
        <button type="button" className="btn-secondary" onClick={handleNewKey}>Make a new key</button>
        <button type="button" className="btn-primary" onClick={onClose}>Done</button>
      </div>
    </Modal>
  );
}
