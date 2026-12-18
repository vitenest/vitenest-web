import { Fragment } from 'react';
import { textMeta } from '../../../shared/seo';
import Page from '../components/Page';
import Rich from '../../common/components/Rich';
import SmartLink from '../../common/components/SmartLink';
import { useContent, useSite } from '../../common/context/useContent';

/** A page made only of titled sections. `layout` is "topics" for short pages and "prose" for long ones. */
export default function TextPage({ content, layout = 'topics' }) {
  const site = useSite();
  const { title, intro, sections, button, buttonLink } = useContent(content);
  return (
    <Page meta={textMeta(site, content, `/${content}`)} title={title} intro={intro}>
      <div className={layout}>
        {sections.map(({ heading, text }, index) => (
          <Fragment key={index}>
            <h2>{heading}</h2>
            <div><Rich text={text} /></div>
          </Fragment>
        ))}
        {button && buttonLink && <p><SmartLink to={buttonLink} className="btn-primary">{button}</SmartLink></p>}
      </div>
    </Page>
  );
}
