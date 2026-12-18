import { textMeta } from '../../../shared/seo';
import Page from '../components/Page';
import PostGrid from '../components/PostGrid';
import { useContent, useSite } from '../../common/context/useContent';
import { useApi } from '../../common/api';

export default function Blog() {
  const site = useSite();
  const t = useContent('blog');
  const { data: posts, error, isLoading } = useApi('/api/posts');
  const items = (posts ?? []).map((post) => [post.title, `/blog/${post.slug}`]);
  return (
    <Page meta={textMeta(site, 'blog', '/blog', { items, noindex: posts?.length === 0 })} title={t.title} intro={t.intro}>
      {isLoading && <p className="notice">Loading posts…</p>}
      {error && <p role="alert" className="error-message">{error}</p>}
      {posts?.length === 0 && <p className="panel notice">{t.empty}</p>}
      {posts?.length > 0 && <PostGrid posts={posts} headingLevel="h2" />}
    </Page>
  );
}
