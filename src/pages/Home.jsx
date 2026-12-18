import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, ChevronDown, Search } from 'lucide-react';
import AppCard from '../components/AppCard';
import MessageForm from '../components/MessageForm';
import { useApi } from '../lib/api';
import styles from './Home.module.css';

const FAQS = [
  ['Is everything really free?', 'Yes. Ads on our websites and apps pay for them, so there is nothing to buy.'],
  ['Do I need an account?', 'No. ViteNest has no visitor accounts. Open a tool and use it.'],
  ['Can you build a tool I need?', 'Maybe! Send it through the request form. We read every request and pick what to build from them.'],
];

function SectionHeading({ title, to, linkText }) {
  return (
    <div className={styles.sectionHeading}>
      <h2>{title}</h2>
      <Link to={to}>{linkText} <ArrowRight size={16} /></Link>
    </div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const { data: apps, error, isLoading } = useApi('/api/apps');
  const { data: categories } = useApi('/api/categories');

  const featured = apps?.filter((app) => app.isFeatured) ?? [];
  const newest = apps?.filter((app) => !app.isFeatured).slice(0, 6) ?? [];
  const usedCategories = (categories ?? [])
    .map((category) => ({ ...category, count: apps?.filter((app) => app.categoryId === category.id).length ?? 0 }))
    .filter((category) => category.count > 0);

  function handleSearch(event) {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get('q').trim();
    navigate(query ? `/tools?q=${encodeURIComponent(query)}` : '/tools');
  }

  return (
    <main>
      <Helmet>
        <title>ViteNest | Free websites, tools and Android apps</title>
        <meta name="description" content="Free websites, online tools and Android apps from ViteNest. No account needed." />
      </Helmet>

      <section className={styles.hero}>
        <div className="container">
          <h1>Free tools and apps, ready when you are</h1>
          <p>Websites, online tools and Android apps made by ViteNest. No account, no payment.</p>
          <form role="search" className={styles.search} onSubmit={handleSearch}>
            <Search size={20} aria-hidden="true" />
            <input name="q" type="search" aria-label="Search tools and apps" placeholder="What do you need to do?" />
            <button className="btn-primary">Search</button>
          </form>
        </div>
      </section>

      <div className={`container ${styles.sections}`}>
        {isLoading && <p className="notice">Loading tools…</p>}
        {error && <p role="alert" className="error-message">{error}</p>}
        {apps?.length === 0 && (
          <div className="panel notice">
            <h2>The first tools are on their way</h2>
            <p>Tell us what you would like to see here.</p>
            <Link to="/request" className="btn-primary">Request a tool</Link>
          </div>
        )}

        {featured.length > 0 && (
          <section>
            <SectionHeading title="Featured" to="/tools" linkText="See all tools" />
            <div className="card-grid">{featured.map((app) => <AppCard key={app.id} app={app} />)}</div>
          </section>
        )}

        {newest.length > 0 && (
          <section>
            <SectionHeading title="Newest" to="/tools" linkText="See all tools" />
            <div className="card-grid">{newest.map((app) => <AppCard key={app.id} app={app} />)}</div>
          </section>
        )}

        {usedCategories.length > 0 && (
          <section>
            <SectionHeading title="Browse by category" to="/categories" linkText="See all categories" />
            <div className={styles.categories}>
              {usedCategories.map((category) => (
                <Link key={category.id} to={`/tools?category=${category.id}`}>
                  {category.name} <span>{category.count}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className={styles.columns}>
          <div>
            <h2>Common questions</h2>
            {FAQS.map(([question, answer]) => (
              <details key={question} className={styles.faq}>
                <summary>{question} <ChevronDown size={18} /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
          <div className={`panel ${styles.newsletter}`}>
            <h2>Hear about new tools</h2>
            <p>Leave your email and we will write when something new is out.</p>
            <MessageForm
              kind="newsletter"
              submitLabel="Keep me posted"
              successTitle="You are on the list"
              successText="We will email you when a new tool is ready."
            >
              <label className="field">
                <span>Email</span>
                <input type="email" name="email" required autoComplete="email" placeholder="you@example.com" />
              </label>
            </MessageForm>
          </div>
        </section>
      </div>
    </main>
  );
}
