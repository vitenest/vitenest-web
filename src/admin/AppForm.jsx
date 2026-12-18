import { useState } from 'react';
import { FileDown, X } from 'lucide-react';
import { adaptedPolicy } from '../../shared/legal';
import { productMeta } from '../../shared/seo';
import { fileSize, inSentence, isComingSoon } from '../../shared/types';
import AppIcon from '../common/components/AppIcon';
import { useSite } from '../common/context/useContent';
import { api } from '../common/api';
import { ContentFields, IMAGE_TYPES } from './fields';
import MarkdownEditor from './MarkdownEditor';
import { MediaArea } from './mediaArea';
import MediaLibrary from './MediaLibrary';
import SeoFields from './SeoFields';
import UploadButton from './UploadButton';
import { Checkbox, Field, FormModal } from './ui';
import styles from './Admin.module.css';

const FILE_TYPES = '.apk,.aab,.xapk,.ipa,.exe,.msi,.dmg,.pkg,.deb,.rpm,.appimage,.zip,.7z,.rar,.pdf';
const NEW_CATEGORY = '__new__';

const emptyApp = (section) => ({
  name: '', description: '', section, categoryId: '', isFeatured: false, link: '', file: null, links: [], icon: '', appSlug: '',
  content: '', features: [], faqs: [], version: '', requirements: '', images: [],
  metaTitle: '', metaDescription: '', shareImage: '', isNoindex: false,
  hasLegal: false, termsOfService: null, privacyPolicy: null,
});

const LINKS = [{
  type: 'list', key: 'links', label: 'More links', item: 'link', max: 10, hint: 'For example the website of an app, or a second store.',
  fields: [
    { type: 'line', key: 'label', label: 'Button text', max: 60 },
    { type: 'link', key: 'url', label: 'Link', hint: 'A full address starting with https://' },
  ],
}];
const DETAILS = [
  { type: 'lines', key: 'features', label: 'Features', hint: 'One per line. Say what people can do with it.' },
  {
    type: 'list', key: 'faqs', label: 'Questions and answers', item: 'question', max: 40, hint: 'Use the questions people type into Google.',
    fields: [
      { type: 'line', key: 'question', label: 'Question', max: 300 },
      { type: 'long', key: 'answer', label: 'Answer', required: true, rows: 3 },
    ],
  },
];

const countWords = (text) => text.split(/\s+/).filter(Boolean).length;

const rankingChecks = (form, isPlanned) => [
  ['Has a link or a file, so it is not “coming soon”', !isPlanned && !isComingSoon(form)],
  ['Short description of 50 characters or more', form.description.length >= 50],
  ['Full description of 200 words or more', countWords(form.content) >= 200],
  ['Three features or more', form.features.filter(Boolean).length >= 3],
  ['Two questions or more', form.faqs.length >= 2],
  ['At least one screenshot', form.images.length > 0],
  ['Is in a category', Boolean(form.categoryId)],
  ['Own search title and description', Boolean(form.metaTitle && form.metaDescription)],
];

function LegalFields({ label, doc, original, onChange }) {
  const set = (key) => (event) => onChange({ ...doc, [key]: event.target.value });
  return (
    <fieldset className={styles.fieldset}>
      <legend>{label}</legend>
      <div className={styles.columns}>
        <Field label="Title"><input value={doc.title} onChange={set('title')} /></Field>
        <Field label="Address ending"><input value={doc.slug} onChange={set('slug')} /></Field>
      </div>
      <Field label="Summary"><input value={doc.headline} onChange={set('headline')} maxLength={500} /></Field>
      <Field label="Text" hint="If this is empty, the website’s text is used."><textarea rows={12} value={doc.content} onChange={set('content')} /></Field>
      <button type="button" className={`btn-secondary ${styles.addItem}`} onClick={() => onChange(original)}>Start again from the website’s text</button>
    </fieldset>
  );
}

/** Adds a product, or edits one when `app` is given. */
export default function AppForm({ app, type, categories, onClose, onSaved }) {
  const site = useSite();
  const [form, setForm] = useState({ ...emptyApp(type.key), ...app, categoryId: app?.categoryId ?? '' });
  const [newCategory, setNewCategory] = useState('');
  const [library, setLibrary] = useState(null);
  const [comingSoon, setComingSoon] = useState(Boolean(app) && isComingSoon(app));
  const [isUploading, setIsUploading] = useState(false);

  const update = (changes) => setForm((current) => ({ ...current, ...changes }));
  const set = (key) => (event) => update({ [key]: event.target.value });
  const addImages = (urls) => setForm((current) => ({ ...current, images: [...new Set([...current.images, ...urls])] }));

  const policyFor = (page) => adaptedPolicy(site.content, page, form.name || type.name);
  const category = categories.find((c) => c.id === form.categoryId);

  function toggleLegal(hasLegal) {
    update({
      hasLegal,
      privacyPolicy: form.privacyPolicy?.content ? form.privacyPolicy : policyFor('privacy'),
      termsOfService: form.termsOfService?.content ? form.termsOfService : policyFor('terms'),
    });
  }

  async function handleSave() {
    if (isUploading) throw new Error('Wait until the file is uploaded, then save.');
    let { categoryId } = form;
    if (categoryId === NEW_CATEGORY) {
      const created = await api('/api/admin/categories', { method: 'POST', body: { name: newCategory, section: form.section, isFeatured: true } });
      categoryId = created.id;
      // If saving the product fails, the next try must not add the category again.
      update({ categoryId });
    }
    await api(app ? `/api/admin/apps/${app.id}` : '/api/admin/apps', {
      method: app ? 'PUT' : 'POST',
      body: { ...form, categoryId, link: comingSoon ? '' : form.link, file: comingSoon ? null : form.file },
    });
    onSaved();
  }

  return (
    <MediaArea value="products">
      <FormModal title={app ? `Edit ${app.name}` : `Add ${inSentence(type.name)}`} onClose={onClose} onSave={handleSave} wide>
        <Field label="Name"><input value={form.name} onChange={set('name')} required maxLength={200} /></Field>
        <div className={styles.columns}>
          <Field label="Type">
            <select value={form.section} onChange={(e) => update({ section: e.target.value, categoryId: '' })}>
              {site.types.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}
            </select>
          </Field>
          <Field label="Category">
            <select value={form.categoryId} onChange={set('categoryId')}>
              <option value="">None</option>
              {categories.filter((c) => c.section === form.section).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              <option value={NEW_CATEGORY}>New category…</option>
            </select>
          </Field>
        </div>
        {form.categoryId === NEW_CATEGORY && (
          <Field label="New category name">
            <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} required maxLength={80} />
          </Field>
        )}
        <Checkbox label="Feature on the home page" hint="Featured products come first everywhere." checked={form.isFeatured} onChange={(isFeatured) => update({ isFeatured })} />

        <h3 className={styles.sectionTitle}>Links</h3>
        <Checkbox
          label="Coming soon"
          hint="Shows the product without a link or file, so visitors can see what you are making."
          checked={comingSoon}
          onChange={setComingSoon}
        />
        {!comingSoon && (
          <>
            <Field
              label={form.file ? 'App or website link (optional)' : 'App or website link'}
              hint="The website, or the page in a store. A Google Play link gets the button “Download from Play Store”."
            >
              <input type="url" value={form.link} onChange={set('link')} required={!form.file} placeholder="https://" />
            </Field>
            <div className="field">
              <span>File to download (optional)</span>
              {form.file && (
                <div className={styles.file}>
                  <FileDown size={20} aria-hidden="true" />
                  <a href={form.file.url}>{form.file.name}</a> {fileSize(form.file.size)}
                  <button type="button" className={styles.iconButton} onClick={() => update({ file: null })} aria-label="Remove file"><X size={18} /></button>
                </div>
              )}
              <div className={styles.thumbs}>
                <UploadButton path="/api/admin/upload/file" accept={FILE_TYPES} onBusy={setIsUploading} onUploaded={(file) => update({ file })}>
                  {form.file ? 'Upload a newer file' : 'Upload file'}
                </UploadButton>
              </div>
              <small>For example an APK, EXE, ZIP or PDF, up to 200 MB. The download button shows only when there is a file.</small>
            </div>
          </>
        )}
        <ContentFields fields={LINKS} values={form} onChange={update} />

        <h3 className={styles.sectionTitle}>Product page</h3>
        <Field label="Short description" hint="One or two sentences, shown on cards and at the top of the page.">
          <textarea rows={2} value={form.description} onChange={set('description')} />
        </Field>
        <MarkdownEditor label="Full description" rows={10} value={form.content} onChange={(content) => update({ content })} />
        <ContentFields fields={DETAILS} values={form} onChange={update} />
        <div className={styles.columns}>
          <Field label="Runs on (optional)" hint="For example: Android 8 or newer">
            <input value={form.requirements} onChange={set('requirements')} maxLength={200} />
          </Field>
          <Field label="Version (optional)"><input value={form.version} onChange={set('version')} maxLength={60} /></Field>
        </div>

        <h3 className={styles.sectionTitle}>Images</h3>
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

        <SeoFields
          value={form}
          prefix="/app/"
          slugKey="appSlug"
          automatic={productMeta(site, { ...form, name: form.name || 'Name', link: '', file: null, metaTitle: '', metaDescription: '' }, category)}
          checks={rankingChecks(form, comingSoon)}
          onChange={update}
        />

        <h3 className={styles.sectionTitle}>Privacy policy and terms</h3>
        <p className={styles.hint}>
          Every product has both pages already. They use the website’s own texts with the name of the product.
          {app && <> <a href={`/legal/${app.appSlug}/privacy`} target="_blank" rel="noopener">See the privacy policy</a></>}
        </p>
        <Checkbox label="Write my own for this product" checked={form.hasLegal} onChange={toggleLegal} />
        {form.hasLegal && (
          <>
            <LegalFields label="Privacy policy" doc={form.privacyPolicy} original={policyFor('privacy')} onChange={(privacyPolicy) => update({ privacyPolicy })} />
            <LegalFields label="Terms of service" doc={form.termsOfService} original={policyFor('terms')} onChange={(termsOfService) => update({ termsOfService })} />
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
    </MediaArea>
  );
}
