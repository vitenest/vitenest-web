import { useState } from 'react';
import { X } from 'lucide-react';
import AppIcon from '../../components/AppIcon';
import { api } from '../../lib/api';
import MediaLibrary from './MediaLibrary';
import UploadButton from './UploadButton';
import { Checkbox, Field, FormModal } from './ui';
import styles from './Admin.module.css';

const IMAGE_TYPES = 'image/jpeg,image/png,image/gif,image/webp,image/avif';
const NEW_CATEGORY = '__new__';

const emptyApp = (section) => ({
  name: '', description: '', section, categoryId: '', isFeatured: false, link: '', icon: '', appSlug: '', hasLegal: false,
  termsOfService: { title: 'Terms of Service', slug: 'terms', headline: '', content: '' },
  privacyPolicy: { title: 'Privacy Policy', slug: 'privacy', headline: '', content: '' },
  images: [],
});

function LegalFields({ label, doc, onChange }) {
  const set = (key) => (event) => onChange({ ...doc, [key]: event.target.value });
  return (
    <fieldset className={styles.fieldset}>
      <legend>{label}</legend>
      <div className={styles.columns}>
        <Field label="Title"><input value={doc.title} onChange={set('title')} /></Field>
        <Field label="Address ending"><input value={doc.slug} onChange={set('slug')} /></Field>
      </div>
      <Field label="Summary"><input value={doc.headline} onChange={set('headline')} maxLength={500} /></Field>
      <Field label="Text"><textarea rows={6} value={doc.content} onChange={set('content')} /></Field>
    </fieldset>
  );
}

/** Adds a listing, or edits one when `app` is given. */
export default function AppForm({ app, section, categories, onClose, onSaved }) {
  const [form, setForm] = useState(() => {
    const empty = emptyApp(section);
    if (!app) return empty;
    return {
      ...empty,
      ...app,
      categoryId: app.categoryId ?? '',
      termsOfService: { ...empty.termsOfService, ...app.termsOfService },
      privacyPolicy: { ...empty.privacyPolicy, ...app.privacyPolicy },
    };
  });
  const [newCategory, setNewCategory] = useState('');
  const [library, setLibrary] = useState(null);
  const [comingSoon, setComingSoon] = useState(Boolean(app) && !app.link);

  const update = (changes) => setForm((current) => ({ ...current, ...changes }));
  const set = (key) => (event) => update({ [key]: event.target.value });
  const addImages = (urls) => setForm((current) => ({ ...current, images: [...new Set([...current.images, ...urls])] }));

  async function handleSave() {
    let { categoryId } = form;
    if (categoryId === NEW_CATEGORY) {
      const created = await api('/api/admin/categories', {
        method: 'POST',
        body: { name: newCategory, section: form.section },
      });
      categoryId = created.id;
      // If saving the listing fails, the next try must not add the category again.
      update({ categoryId });
    }
    await api(app ? `/api/admin/apps/${app.id}` : '/api/admin/apps', {
      method: app ? 'PUT' : 'POST',
      body: { ...form, categoryId, link: comingSoon ? '' : form.link },
    });
    onSaved();
  }

  return (
    <>
      <FormModal title={app ? `Edit ${app.name}` : 'Add listing'} onClose={onClose} onSave={handleSave} wide>
        <Field label="Name"><input value={form.name} onChange={set('name')} required maxLength={200} /></Field>
        <Checkbox
          label="Coming soon"
          hint="Shows the listing without a link, so visitors can see what you are making."
          checked={comingSoon}
          onChange={setComingSoon}
        />
        {!comingSoon && (
          <Field label="Link"><input type="url" value={form.link} onChange={set('link')} required placeholder="https://" /></Field>
        )}
        <Field label="Description"><textarea rows={4} value={form.description} onChange={set('description')} /></Field>

        <div className={styles.columns}>
          <Field label="Type">
            <select value={form.section} onChange={(e) => update({ section: e.target.value, categoryId: '' })}>
              <option value="Website">Website</option>
              <option value="Android App">Android app</option>
            </select>
          </Field>
          <Field label="Category">
            <select value={form.categoryId} onChange={set('categoryId')}>
              <option value="">None</option>
              {categories.filter((c) => c.section === form.section).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
              <option value={NEW_CATEGORY}>New category…</option>
            </select>
          </Field>
        </div>
        {form.categoryId === NEW_CATEGORY && (
          <Field label="New category name">
            <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} required maxLength={80} />
          </Field>
        )}

        <Field label="Icon" hint="Upload an image, or type an icon name from lucide.dev/icons, such as Zap.">
          <span className={styles.inline}>
            <span className={styles.iconPreview}><AppIcon icon={form.icon} /></span>
            <input value={form.icon} onChange={set('icon')} />
          </span>
        </Field>
        <div className={styles.thumbs}>
          <UploadButton accept={IMAGE_TYPES} onUploaded={({ url }) => update({ icon: url })}>Upload icon</UploadButton>
          <button type="button" className="btn-secondary" onClick={() => setLibrary('icon')}>Choose uploaded</button>
        </div>

        <p className="field-label" style={{ margin: '20px 0 10px' }}>Screenshots</p>
        <div className={styles.thumbs}>
          {form.images.map((url, index) => (
            <div key={url} className={styles.thumb}>
              <img src={url} alt={`Screenshot ${index + 1}`} />
              <button
                type="button"
                onClick={() => update({ images: form.images.filter((u) => u !== url) })}
                aria-label={`Remove screenshot ${index + 1}`}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
        <div className={styles.thumbs} style={{ marginBottom: 24 }}>
          <UploadButton accept={IMAGE_TYPES} multiple onUploaded={({ url }) => addImages([url])}>Upload screenshots</UploadButton>
          <button type="button" className="btn-secondary" onClick={() => setLibrary('images')}>Choose uploaded</button>
        </div>

        <Checkbox label="Feature on the home page" checked={form.isFeatured} onChange={(isFeatured) => update({ isFeatured })} />
        <Checkbox
          label="Add legal pages"
          hint="Terms and privacy pages for this listing, for example for the Play Store."
          checked={form.hasLegal}
          onChange={(hasLegal) => update({ hasLegal })}
        />
        {form.hasLegal && (
          <>
            <Field label="Page address" hint={`vitenest.com/app/${form.appSlug || '…'}`}>
              <input value={form.appSlug} onChange={set('appSlug')} placeholder="Made from the name if left empty" />
            </Field>
            <LegalFields label="Terms of Service" doc={form.termsOfService} onChange={(termsOfService) => update({ termsOfService })} />
            <LegalFields label="Privacy Policy" doc={form.privacyPolicy} onChange={(privacyPolicy) => update({ privacyPolicy })} />
          </>
        )}
      </FormModal>

      {library && (
        <MediaLibrary
          multiple={library === 'images'}
          onClose={() => setLibrary(null)}
          onSelect={(urls) => (library === 'icon' ? update({ icon: urls[0] }) : addImages(urls))}
        />
      )}
    </>
  );
}
