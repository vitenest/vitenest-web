import { Fragment, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { homeMeta } from '../../../shared/seo';
import { byImportance, inSentence, isComingSoon } from '../../../shared/types';
import AdNetwork from '../components/home/AdNetwork';
import BrowserWindow from '../components/home/BrowserWindow';
import Cards from '../components/home/Cards';
import CategoryExplorer from '../components/home/CategoryExplorer';
import Ideas from '../components/home/Ideas';
import PhoneScreen from '../components/home/PhoneScreen';
import Steps from '../components/home/Steps';
import MessageForm from '../components/MessageForm';
import Nest from '../components/Nest';
import PostGrid from '../components/PostGrid';
import Rich from '../../common/components/Rich';
import SmartLink from '../../common/components/SmartLink';
import { useContent, useSite } from '../../common/context/useContent';
import { useSeo } from '../useSeo';
import { useApi } from '../../common/api';
import styles from './Home.module.css';

function Questions() {
  const t = useContent('homeQuestions');
  return (
    <section className={`container ${styles.section} ${styles.columns}`}>
      <div>
        <h2 className="section-title">{t.title}</h2>
        {t.questions.map(({ question, answer }, index) => (
          <details key={index} className={styles.faq}>
            <summary>{question} <Plus size={18} /></summary>
            <Rich text={answer} />
          </details>
        ))}
      </div>
      <div className={styles.newsletter}>
        <h2>{t.mailTitle}</h2>
        <p>{t.mailText}</p>
        <MessageForm
          kind="newsletter"
          submitLabel={t.mailButton}
          successTitle={t.mailDoneTitle}
          successText={t.mailDoneText}
        >
          <label className="field">
            <span>Email</span>
            <input type="email" name="email" required autoComplete="email" placeholder="you@example.com" />
          </label>
        </MessageForm>
      </div>
    </section>
  );
}

/** One product type: on a browser window, a phone screen or cards. */
function TypeSection({ type, apps, text }) {
  const View = { browser: BrowserWindow, phone: PhoneScreen, cards: Cards }[type.display];
  const t = text ?? {
    title: type.plural,
    soonTitle: `${type.plural} on the way`,
    text: type.intro,
    soonText: type.intro,
    all: `See all ${inSentence(type.plural)}`,
  };
  return <View type={type} apps={apps} t={t} />;
}

// These product types have their own texts under Page content. Others use the texts of the type.
const OWN_TEXT = { Website: 'homeWebsites', 'Android App': 'homeAndroid' };

function KnownType({ typeKey, apps }) {
  const text = useContent(OWN_TEXT[typeKey]);
  const type = useSite().types.find((item) => item.key === typeKey);
  return apps && type && <TypeSection type={type} apps={apps.filter((app) => app.section === typeKey)} text={text} />;
}

function OtherTypes({ apps }) {
  return useSite().types.filter((type) => !OWN_TEXT[type.key]).map((type) => {
    const group = apps?.filter((app) => app.section === type.key) ?? [];
    return group.length > 0 && <TypeSection key={type.key} type={type} apps={group} />;
  });
}

function LatestPosts() {
  const t = useContent('homeBlog');
  const { data: posts } = useApi('/api/posts');
  return posts?.length > 0 && (
    <section className={`container ${styles.section}`}>
      <header className={styles.heading}>
        <h2 className="section-title">{t.title}</h2>
        <Link to="/blog">{t.all}</Link>
      </header>
      <PostGrid posts={posts.slice(0, 3)} />
    </section>
  );
}

// By the names in the "layout" group of shared/content.js.
const SECTIONS = {
  categories: ({ apps, categories }) => apps && <CategoryExplorer apps={apps} categories={categories ?? []} />,
  websites: ({ apps }) => <KnownType typeKey="Website" apps={apps} />,
  android: ({ apps }) => <KnownType typeKey="Android App" apps={apps} />,
  more: ({ apps }) => <OtherTypes apps={apps} />,
  ads: () => <AdNetwork />,
  steps: () => <Steps />,
  ideas: () => <Ideas />,
  blog: () => <LatestPosts />,
  questions: () => <Questions />,
};

export default function Home() {
  const site = useSite();
  const navigate = useNavigate();
  const t = useContent('hero');
  const words = useContent('words');
  const { sections } = useContent('layout');
  const { data, error } = useApi('/api/apps');
  const { data: categories } = useApi('/api/categories');
  const [highlight, setHighlight] = useState();

  const apps = data && [...data].sort(byImportance);
  useSeo(homeMeta(site, apps?.filter((app) => !app.isNoindex)));

  const ideasShown = sections.some((section) => section.id === 'ideas' && section.show);
  const legend = [
    ...site.types.filter((type) => apps?.some((app) => app.section === type.key))
      .map((type) => ({ kind: type.key, label: type.plural, target: `/tools/${type.slug}`, tone: type.tone })),
    { kind: 'idea', label: words.idea, target: ideasShown ? '#ideas' : '/request' },
  ];

  function handleSearch(event) {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get('q').trim();
    navigate(query ? `/tools?q=${encodeURIComponent(query)}` : '/tools');
  }

  return (
    <main>
      <section className={styles.hero}>
        <div className={`container ${styles.heroGrid}`}>
          <div className={styles.heroText}>
            <h1><span><span>{t.line1}</span></span> <span><span>{t.line2}</span></span></h1>
            <p>
              {t.text} {apps && (apps.every(isComingSoon) ? t.soon : t.ready)}
            </p>
            <form role="search" className={styles.search} onSubmit={handleSearch}>
              <Search size={18} aria-hidden="true" />
              <input name="q" type="search" aria-label="Search tools and apps" placeholder={t.placeholder} />
              <button className="btn-primary">{t.button}</button>
            </form>
          </div>
          <div>
            <div className={styles.nest}>{(apps || error) && <Nest apps={apps ?? []} highlight={highlight} />}</div>
            <nav className={styles.legend} aria-label="What the colors mean">
              {legend.map(({ kind, label, target, tone }) => (
                <SmartLink
                  key={kind}
                  to={target}
                  className={tone && `tone-${tone}`}
                  onPointerEnter={() => setHighlight(kind)}
                  onPointerLeave={() => setHighlight()}
                  onFocus={() => setHighlight(kind)}
                  onBlur={() => setHighlight()}
                >
                  {label}
                </SmartLink>
              ))}
            </nav>
          </div>
        </div>
      </section>

      {error && <p role="alert" className="container error-message" style={{ marginTop: 32 }}>{error}</p>}

      {sections.map(({ id, show }) => show && (
        <Fragment key={id}>{SECTIONS[id]?.({ apps, categories })}</Fragment>
      ))}
    </main>
  );
}
