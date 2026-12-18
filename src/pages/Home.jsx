import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Plus, Search } from 'lucide-react';
import AdNetwork from '../components/home/AdNetwork';
import AndroidApps from '../components/home/AndroidApps';
import CategoryExplorer from '../components/home/CategoryExplorer';
import Ideas from '../components/home/Ideas';
import Steps from '../components/home/Steps';
import Websites from '../components/home/Websites';
import MessageForm from '../components/MessageForm';
import Nest from '../components/Nest';
import { useApi } from '../lib/api';
import { isComingSoon, isWebsite } from '../lib/kind';
import styles from './Home.module.css';

const LEGEND = [
  ['website', 'Website', '#websites'],
  ['android', 'Android app', '#android-apps'],
  ['idea', 'Your idea', '#ideas'],
];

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

  const [highlight, setHighlight] = useState();

  // Finished tools come first in every section, then featured ones.
  const ordered = [...(apps ?? [])].sort((a, b) => isComingSoon(a) - isComingSoon(b) || b.isFeatured - a.isFeatured);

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

      <section className={`container ${styles.hero}`}>
        <div className={styles.heroText}>
          <h1><span><span>Free tools,</span></span> <span><span>all in one nest.</span></span></h1>
          <p>
            We make websites, online tools and Android apps that anyone can use.{' '}
            {ordered.every(isComingSoon) ? 'See what is coming and tell us what you need.' : 'Open one and start.'}
          </p>
          <form role="search" className={styles.search} onSubmit={handleSearch}>
            <Search size={18} aria-hidden="true" />
            <input name="q" type="search" aria-label="Search tools and apps" placeholder="What do you need to do?" />
            <button className="btn-primary">Search</button>
          </form>
        </div>
        <div>
          <div className={styles.nest}>{(apps || error) && <Nest apps={ordered} highlight={highlight} />}</div>
          <nav className={styles.legend} aria-label="What the colors mean">
            {LEGEND.map(([kind, label, target]) => (
              <a
                key={kind}
                href={target}
                data-kind={kind}
                onPointerEnter={() => setHighlight(kind)}
                onPointerLeave={() => setHighlight()}
                onFocus={() => setHighlight(kind)}
                onBlur={() => setHighlight()}
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </section>

      {error && <p role="alert" className="container error-message" style={{ marginTop: 32 }}>{error}</p>}

      {apps && (
        <>
          <CategoryExplorer apps={ordered} categories={categories ?? []} />
          <Websites apps={ordered.filter(isWebsite)} />
          <AndroidApps apps={ordered.filter((app) => !isWebsite(app))} />
        </>
      )}
      <AdNetwork />
      <Steps />
      <Ideas />

      <section className={`container ${styles.section} ${styles.columns}`}>
        <div>
          <h2 className="section-title">Questions</h2>
          {FAQS.map(([question, answer]) => (
            <details key={question} className={styles.faq}>
              <summary>{question} <Plus size={18} /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
        <div className={styles.newsletter}>
          <h2>New tools by email</h2>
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
