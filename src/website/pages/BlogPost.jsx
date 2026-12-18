import { useParams } from 'react-router-dom';
import { parse, plain } from '../../../shared/markdown';
import { postMeta } from '../../../shared/seo';
import AppGrid from '../components/AppGrid';
import Breadcrumbs from '../components/Breadcrumbs';
import Rich from '../../common/components/Rich';
import { useContent, useSite } from '../../common/context/useContent';
import { useSeo } from '../useSeo';
import { useApi } from '../../common/api';
import NotFound from './NotFound';
import styles from './BlogPost.module.css';

const MIN_CONTENTS = 3; // shorter posts do not need a table of contents

function Post({ post }) {
  const t = useContent('blog');
  const words = useContent('words');
  const { data: apps } = useApi('/api/apps');
  useSeo(postMeta(useSite(), post));

  const headings = parse(post.content).filter((block) => block.type === 'heading' && block.level === 2);
  const products = apps?.filter((app) => post.productIds.includes(app.id)) ?? [];

  return (
    <main className="page">
      <article className={`container ${styles.post}`}>
        <Breadcrumbs trail={[[t.title, '/blog']]} />
        <h1>{post.title}</h1>
        {post.summary && <p className={styles.summary}>{post.summary}</p>}
        <p className={styles.byline}>
          {post.author && <>By {post.author}, </>}
          <time dateTime={post.publishedAt}>{new Date(post.publishedAt).toLocaleDateString(undefined, { dateStyle: 'long' })}</time>
        </p>
        {post.coverImage && <img src={post.coverImage} alt={post.coverAlt} className={styles.cover} fetchPriority="high" />}

        {headings.length >= MIN_CONTENTS && (
          <nav aria-label="On this page" className={styles.contents}>
            <ul>{headings.map(({ id, children }) => <li key={id}><a href={`#${id}`}>{plain(children)}</a></li>)}</ul>
          </nav>
        )}
        <div className={`prose ${styles.text}`}>
          <Rich text={post.content} />
          {post.faqs.length > 0 && (
            <>
              <h2>{words.questions}</h2>
              {post.faqs.map(({ question, answer }) => (
                <section key={question}><h3>{question}</h3><Rich text={answer} /></section>
              ))}
            </>
          )}
        </div>
      </article>
      {products.length > 0 && (
        <section className={`container ${styles.products}`}>
          <h2>{t.products}</h2>
          <AppGrid apps={products} />
        </section>
      )}
    </main>
  );
}

export default function BlogPost() {
  const { slug } = useParams();
  const { data: post, error, isLoading } = useApi(`/api/posts/${encodeURIComponent(slug)}`);
  if (isLoading) return <main className="page"><p className="notice">Loading…</p></main>;
  if (error) return <NotFound message={error} />;
  return <Post key={post.id} post={post} />;
}
