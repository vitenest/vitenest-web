import { Link } from 'react-router-dom';
import styles from './PostGrid.module.css';

const showDate = (date) => new Date(date).toLocaleDateString(undefined, { dateStyle: 'long' });

/** Blog posts as cards. `headingLevel` fits them under the heading of the page. */
export default function PostGrid({ posts, headingLevel: Heading = 'h3' }) {
  return (
    <ul className={styles.grid}>
      {posts.map((post) => (
        <li key={post.id}>
          <Link to={`/blog/${post.slug}`} className={styles.card}>
            {post.coverImage && <img src={post.coverImage} alt="" loading="lazy" />}
            <Heading>{post.title}</Heading>
            {post.summary && <p>{post.summary}</p>}
            <small>{post.topic && `${post.topic}, `}<time dateTime={post.publishedAt}>{showDate(post.publishedAt)}</time></small>
          </Link>
        </li>
      ))}
    </ul>
  );
}
