import Page from '../components/Page';
import { LEGAL } from '../data/legal';

/** ViteNest's own legal pages. The text is in src/data/legal.js. */
export default function Legal({ document }) {
  const { title, intro, sections } = LEGAL[document];
  return (
    <Page title={title} intro={intro}>
      <div className="prose">
        {sections.map(([heading, ...paragraphs]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </section>
        ))}
      </div>
    </Page>
  );
}
