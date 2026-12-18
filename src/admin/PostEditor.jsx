import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { postMeta } from '../../shared/seo';
import { useSite } from '../common/context/useContent';
import { api, useApi } from '../common/api';
import { MediaArea } from './mediaArea';
import { ContentFields, ImageField } from './fields';
import MarkdownEditor from './MarkdownEditor';
import SeoFields from './SeoFields';
import { Checkbox, Field, Loaded, PageHeader } from './ui';
import styles from './Admin.module.css';

const EMPTY = {
  title: '', slug: '', summary: '', content: '', coverImage: '', coverAlt: '', author: '', topic: '', productIds: [], faqs: [],
  metaTitle: '', metaDescription: '', shareImage: '', isNoindex: false, isPublished: false, publishedAt: null,
};

const FAQS = [{
  type: 'list', key: 'faqs', label: 'Questions and answers', item: 'question', max: 40, hint: 'Shown at the end of the post.',
  fields: [
    { type: 'line', key: 'question', label: 'Question', max: 300 },
    { type: 'long', key: 'answer', label: 'Answer', required: true, rows: 3 },
  ],
}];

/** A date for a datetime-local input, in the visitor's own time zone. */
function toLocalInput(date) {
  if (!date) return '';
  const local = new Date(date);
  local.setMinutes(local.getMinutes() - local.getTimezoneOffset());
  return local.toISOString().slice(0, 16);
}

const rankingChecks = (post) => [
  ['300 words or more', post.content.split(/\s+/).filter(Boolean).length >= 300],
  ['Two headings or more', (post.content.match(/^#{2,3} /gm) ?? []).length >= 2],
  ['A summary', Boolean(post.summary)],
  ['Cover image with a description', Boolean(post.coverImage && post.coverAlt)],
  ['Links to one of your products', post.productIds.length > 0 || post.content.includes('](/app/')],
  ['Own search title and description', Boolean(post.metaTitle && post.metaDescription)],
];

function Editor({ initial }) {
  const site = useSite();
  const navigate = useNavigate();
  const { data: apps } = useApi('/api/apps');
  const [post, setPost] = useState(initial);
  // '', 'saving' or a message. A new post gets its own address after saving, so the message moves along.
  const [status, setStatus] = useState(useLocation().state?.message ?? '');
  const [error, setError] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (!isDirty) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  function update(changes) {
    setPost((current) => ({ ...current, ...changes }));
    setIsDirty(true);
    setStatus('');
  }
  const set = (key) => (event) => update({ [key]: event.target.value });

  async function save(isPublished) {
    setStatus('saving');
    setError('');
    try {
      const saved = await api(post.id ? `/api/admin/posts/${post.id}` : '/api/admin/posts', {
        method: post.id ? 'PUT' : 'POST',
        body: { ...post, isPublished },
      });
      setPost(saved);
      setIsDirty(false);
      const message = saved.isPublished ? 'Saved.' : 'Saved as a draft. Visitors cannot see it.';
      setStatus(message);
      if (!post.id) navigate(`/admin/blog/${saved.id}`, { replace: true, state: { message } });
    } catch (err) {
      setError(err.message);
      setStatus('');
    }
  }

  const isSaving = status === 'saving';
  return (
    <form onSubmit={(event) => { event.preventDefault(); save(true); }}>
      <div className={styles.actions}>
        <button className="btn-primary" disabled={isSaving}>{post.isPublished ? 'Save' : 'Publish'}</button>
        <button type="button" className="btn-secondary" disabled={isSaving || !post.title.trim()} onClick={() => save(false)}>
          {post.isPublished ? 'Take offline' : 'Save draft'}
        </button>
        {post.id && post.isPublished && <a href={`/blog/${post.slug}`} target="_blank" rel="noopener">View post <ExternalLink size={15} /></a>}
        <span role="status">{isSaving ? 'Saving…' : status}</span>
      </div>
      {error && <p role="alert" className="error-message" style={{ marginBottom: 20 }}>{error}</p>}

      <div className={styles.postLayout}>
        <div>
          <Field label="Title" hint="This is the main heading (H1) of the page."><input value={post.title} onChange={set('title')} required maxLength={200} /></Field>
          <MarkdownEditor label="Text" rows={24} value={post.content} onChange={(content) => update({ content })} />
          <ContentFields fields={FAQS} values={post} onChange={update} />
          <SeoFields
            value={post}
            prefix="/blog/"
            slugKey="slug"
            automatic={postMeta(site, { ...post, title: post.title || 'Title', publishedAt: null, metaTitle: '', metaDescription: '' })}
            checks={rankingChecks(post)}
            onChange={update}
          />
        </div>
        <aside className={`panel ${styles.postSide}`}>
          <Field label="Summary" hint="Shown under the title and in lists."><textarea rows={3} value={post.summary} onChange={set('summary')} maxLength={500} /></Field>
          <ImageField label="Cover image" value={post.coverImage} onChange={(coverImage) => update({ coverImage })} />
          {post.coverImage && (
            <Field label="Cover image description"><input value={post.coverAlt} onChange={set('coverAlt')} required maxLength={300} /></Field>
          )}
          <Field label="Topic (optional)"><input value={post.topic} onChange={set('topic')} maxLength={60} placeholder="Guides" /></Field>
          <Field label="Author (optional)"><input value={post.author} onChange={set('author')} maxLength={100} /></Field>
          <Field label="Publishing date" hint="Empty uses the moment you publish. A later date publishes it then.">
            <input
              type="datetime-local"
              value={toLocalInput(post.publishedAt)}
              onChange={(e) => update({ publishedAt: e.target.value ? new Date(e.target.value).toISOString() : null })}
            />
          </Field>
          <p className="field-label" style={{ marginBottom: 6 }}>Products shown below the post</p>
          <div className={styles.picks}>
            {apps?.map((app) => (
              <Checkbox
                key={app.id}
                label={app.name}
                checked={post.productIds.includes(app.id)}
                onChange={(isOn) => update({ productIds: isOn ? [...post.productIds, app.id] : post.productIds.filter((id) => id !== app.id) })}
              />
            ))}
            {apps?.length === 0 && <p className={styles.hint}>No products yet.</p>}
          </div>
        </aside>
      </div>
    </form>
  );
}

function ExistingPost({ id }) {
  const request = useApi(`/api/admin/posts/${id}`);
  return <Loaded request={request}>{request.data && <Editor initial={request.data} />}</Loaded>;
}

export default function PostEditor() {
  const { id } = useParams();
  return (
    <MediaArea value="blog">
      <PageHeader title={id === 'new' ? 'Write post' : 'Edit post'} />
      {id === 'new' ? <Editor initial={EMPTY} /> : <ExistingPost key={id} id={id} />}
    </MediaArea>
  );
}
