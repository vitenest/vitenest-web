import { useSearchParams } from 'react-router-dom';
import { textMeta } from '../../../shared/seo';
import MessageForm from '../components/MessageForm';
import Page from '../components/Page';
import Rich from '../../common/components/Rich';
import { useContent, useSite } from '../../common/context/useContent';

export default function RequestTool() {
  const [params] = useSearchParams();
  const t = useContent('request');
  return (
    <Page meta={textMeta(useSite(), 'request', '/request')} title={t.title} intro={t.intro}>
      <div className="split">
        <div>
          <h2>{t.sideTitle}</h2>
          <Rich text={t.sideText} />
        </div>
        <div className="panel">
          <MessageForm kind="request" submitLabel={t.button} successTitle={t.doneTitle} successText={t.doneText}>
            <label className="field">
              <span>{t.ideaLabel}</span>
              <input name="subject" required maxLength={200} defaultValue={params.get('idea') ?? ''} placeholder={t.ideaPlaceholder} />
            </label>
            <label className="field">
              <span>{t.detailLabel}</span>
              <textarea name="body" rows={5} required maxLength={5000} />
            </label>
            <label className="field">
              <span>{t.emailLabel}</span>
              <input type="email" name="email" autoComplete="email" />
            </label>
          </MessageForm>
        </div>
      </div>
    </Page>
  );
}
