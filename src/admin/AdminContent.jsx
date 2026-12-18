import { useContext, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { CONTENT, contentOf } from '../../shared/content';
import { ContentContext } from '../common/context/useContent';
import { api, useApi } from '../common/api';
import { ContentFields } from './fields';
import { SearchPreview } from './SeoFields';
import { Loaded, PageHeader } from './ui';
import styles from './Admin.module.css';

const AREAS = [...new Set(CONTENT.map((group) => group.area))];

/** The form for one group. It starts again with a new key when another group is opened. */
function GroupForm({ group, isEdited, initial, onDirty, onSaved }) {
  const [values, setValues] = useState(initial);
  const [status, setStatus] = useState(''); // '', 'saving' or 'saved'
  const [error, setError] = useState('');

  async function run(request) {
    setStatus('saving');
    setError('');
    try {
      onSaved(await request());
      return true;
    } catch (err) {
      setError(err.message);
      setStatus('');
      return false;
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    const url = `/api/admin/content/${group.key}`;
    if (await run(async () => {
      const saved = await api(url, { method: 'PUT', body: values });
      setValues(saved);
      return saved;
    })) setStatus('saved');
  }

  function handleRestore() {
    if (!window.confirm(`Bring back the original text of "${group.label}"? Your changes to it will be lost.`)) return;
    run(async () => {
      await api(`/api/admin/content/${group.key}`, { method: 'DELETE' });
      setValues(contentOf({}, group.key));
      setStatus('');
      return undefined;
    });
  }

  return (
    <form className="panel" onSubmit={handleSave}>
      <header className={styles.contentHeader}>
        <h2>{group.label}</h2>
        <a href={group.path} target="_blank" rel="noopener">View on website <ExternalLink size={15} /></a>
      </header>
      <div className={styles.contentBody}>
        {group.note && <p className={styles.hint}>{group.note}</p>}
        <ContentFields
          fields={group.fields}
          values={values}
          onChange={(next) => {
            setValues(next);
            setStatus('');
            onDirty();
          }}
        />
        {'metaTitle' in values && (
          <SearchPreview path={group.path} title={values.metaTitle || values.title} description={values.metaDescription || values.intro || values.text} />
        )}
      </div>
      <footer className={styles.contentFooter}>
        {error && <p role="alert" className="error-message">{error}</p>}
        <span role="status">{status === 'saved' && 'Saved. The website shows it now.'}</span>
        {isEdited && <button type="button" className="btn-secondary" onClick={handleRestore} disabled={status === 'saving'}>Restore original</button>}
        <button className="btn-primary" disabled={status === 'saving'}>{status === 'saving' ? 'Saving…' : 'Save'}</button>
      </footer>
    </form>
  );
}

export default function AdminContent() {
  const [params, setParams] = useSearchParams();
  const { update: updateSite } = useContext(ContentContext);
  const request = useApi('/api/content');
  const [changes, setChanges] = useState({}); // saved since this page was opened
  const [isDirty, setIsDirty] = useState(false);
  const group = CONTENT.find((g) => g.key === params.get('part')) ?? CONTENT[0];
  const saved = { ...request.data, ...changes };

  useEffect(() => {
    if (!isDirty) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  function open(key) {
    if (key === group.key) return;
    if (isDirty && !window.confirm(`Leave "${group.label}" without saving your changes?`)) return;
    setIsDirty(false);
    setParams({ part: key });
  }

  function handleSaved(content) {
    setIsDirty(false);
    setChanges({ ...changes, [group.key]: content });
    updateSite({ content: { ...saved, [group.key]: content } });
  }

  return (
    <>
      <PageHeader title="Page content" description="Change the text, menus and sections of the website." />
      <Loaded request={request}>
        <div className={styles.content}>
          <nav className={styles.contentNav} aria-label="Parts of the website">
            {AREAS.map((area) => (
              <div key={area}>
                <h2>{area}</h2>
                {CONTENT.filter((g) => g.area === area).map((g) => (
                  <button key={g.key} aria-current={g === group ? 'page' : undefined} onClick={() => open(g.key)}>
                    {g.label}
                    {saved[g.key] && <small>Edited</small>}
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <label className={`field ${styles.contentSelect}`}>
            <span>Part of the website</span>
            <select value={group.key} onChange={(e) => open(e.target.value)}>
              {AREAS.map((area) => (
                <optgroup key={area} label={area}>
                  {CONTENT.filter((g) => g.area === area).map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          {request.data && (
            <GroupForm
              key={group.key}
              group={group}
              isEdited={Boolean(saved[group.key])}
              initial={contentOf(saved, group.key)}
              onDirty={() => setIsDirty(true)}
              onSaved={handleSaved}
            />
          )}
        </div>
      </Loaded>
    </>
  );
}
