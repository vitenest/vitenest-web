import { useState } from 'react';
import { api } from '../../../lib/api';
import { Checkbox, Field, FormModal } from '../ui';

const EMPTY = { name: '', kind: 'website', domain: '', allowLocalhost: false, isActive: true };

export default function SiteForm({ site, onClose, onSaved }) {
  const [form, setForm] = useState(site ?? EMPTY);
  const update = (changes) => setForm({ ...form, ...changes });
  const isWebsite = form.kind === 'website';

  return (
    <FormModal
      title={site ? `Edit ${site.name}` : 'Connect a website or app'}
      saveLabel={site ? 'Save' : 'Create and get key'}
      onClose={onClose}
      onSave={async () => {
        const saved = await api(`/api/admin/placements/sites${site ? `/${site.id}` : ''}`, {
          method: site ? 'PUT' : 'POST',
          body: form,
        });
        onSaved(saved);
      }}
    >
      <Field label="Type">
        <select value={form.kind} onChange={(e) => update({ kind: e.target.value })}>
          <option value="website">Website</option>
          <option value="app">Mobile app</option>
        </select>
      </Field>
      <Field label="Name"><input value={form.name} onChange={(e) => update({ name: e.target.value })} required maxLength={120} /></Field>
      {isWebsite ? (
        <>
          <Field label="Domain" hint="Ads only load on this domain and its subdomains, so nobody can copy your key.">
            <input value={form.domain} onChange={(e) => update({ domain: e.target.value })} required placeholder="xyz.com" />
          </Field>
          <Checkbox
            label="Also allow localhost"
            hint="For testing on your own computer. Turn it off when you are done."
            checked={form.allowLocalhost}
            onChange={(allowLocalhost) => update({ allowLocalhost })}
          />
        </>
      ) : (
        <Field label="Package name (optional)" hint="Only a note for you.">
          <input value={form.domain} onChange={(e) => update({ domain: e.target.value })} placeholder="com.vitenest.scanner" />
        </Field>
      )}
      <Checkbox
        label="Show ads"
        hint="Turn off to pause every ad here at once."
        checked={form.isActive}
        onChange={(isActive) => update({ isActive })}
      />
    </FormModal>
  );
}
