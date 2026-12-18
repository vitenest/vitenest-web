import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, Plus, Search } from 'lucide-react';
import AppGrid from '../components/AppGrid';
import MessageForm from '../components/MessageForm';
import Nest from '../components/Nest';
import { useApi } from '../lib/api';
import styles from './Home.module.css';

const PROMISE = 'You never pay for a tool here, and you never sign up. Ads cover the bill, and your ideas decide what we build next.';

const FAQS = [
  ['Is everything really free?', 'Yes. Ads on our websites and apps pay for them, so there is nothing to buy.'],
  ['Do I need an account?', 'No. ViteNest has no visitor accounts. Open a tool and use it.'],
  ['Can you build a tool I need?', 'Maybe! Send it through the request form. We read every request and pick what to build from them.'],
  ['Where do I get the Android apps?', 'Each app has its own page here with a button that takes you to the download.'],
];

export default function Home() {
  const navigate = useNavigate();
  const { data: apps, error } = useApi('/api/apps');
  const { data: categories } = useApi('/api/categories');

  // Featured apps come first, both in the nest and in the grid.
  const ordered = [...(apps ?? [])].sort((a, b) => b.isFeatured - a.isFeatured);
  const usedCategories = (categories ?? []).filter((category) => apps?.some((app) => app.categoryId === category.id));

  function go(event, name, path) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get(name).trim();
    navigate(value ? `${path}?${name}=${encodeURIComponent(value)}` : path);
  }

  return (
    <main>
      <Helmet>
        <title>ViteNest | Free websites, tools and Android apps</title>
        <meta name="description" content="Free websites, online tools and Android apps from ViteNest. No account needed." />
      </Helmet>

      <section className={styles.hero}>
        <div className={`container ${styles.heroGrid}`}>
          <div className={styles.heroText}>
            <h1>Free tools, all in one nest.</h1>
            <p>We make websites, online tools and Android apps that anyone can use. Open one and start.</p>
            <form role="search" className={styles.search} onSubmit={(event) => go(event, 'q', '/tools')}>
              <Search size={22} aria-hidden="true" />
              <input name="q" type="search" aria-label="Search tools and apps" placeholder="What do you need to do?" />
              <button className="btn-yolk">Search</button>
            </form>
          </div>
          <div className={styles.nest}>{(apps || error) && <Nest apps={ordered} />}</div>
        </div>
      </section>

      {error && <p role="alert" className="container error-message" style={{ marginTop: 32 }}>{error}</p>}

      {ordered.length > 0 && (
        <section className={`container ${styles.section}`}>
          <div className={styles.heading}>
            <h2>In the nest</h2>
            <Link to="/tools">See all {apps.length} <ArrowRight size={20} /></Link>
          </div>
          <AppGrid apps={ordered.slice(0, 5)} lead />
          {usedCategories.length > 0 && (
            <nav className={styles.categories} aria-label="Categories">
              {usedCategories.map((category) => (
                <Link key={category.id} to={`/tools?category=${category.id}`}>{category.name}</Link>
              ))}
            </nav>
          )}
        </section>
      )}

      <section className={`container ${styles.section}`}>
        <p className={styles.promise}>
          {PROMISE.split(' ').map((word, index) => <span key={index}>{word} </span>)}
        </p>
      </section>

      <section className={styles.idea}>
        <div className="container">
          <h2>What should we build next?</h2>
          <form onSubmit={(event) => go(event, 'idea', '/request')}>
            <input name="idea" aria-label="Your idea" maxLength={200} placeholder="A tool that…" />
            <button className="btn-primary">Send your idea <ArrowRight size={20} /></button>
          </form>
        </div>
      </section>

      <section className={`container ${styles.section} ${styles.columns}`}>
        <div>
          <h2>Good to know</h2>
          {FAQS.map(([question, answer]) => (
            <details key={question} className={styles.faq}>
              <summary>{question} <Plus size={24} /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
        <div className={styles.newsletter}>
          <h2>First to know</h2>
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
    </main>
  );
}
