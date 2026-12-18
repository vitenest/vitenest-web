import { textMeta } from '../../../shared/seo';
import MessageForm from '../components/MessageForm';
import Page from '../components/Page';
import Rich from '../../common/components/Rich';
import { useContent, useSite } from '../../common/context/useContent';

export default function Contact() {
  const t = useContent('contact');
  return (
    <Page meta={textMeta(useSite(), 'contact', '/contact')} title={t.title} intro={t.intro}>
      <div className="split">
        <div>
          <h2>{t.sideTitle}</h2>
          <Rich text={t.sideText} />
        </div>
        <div className="panel">
          <MessageForm kind="contact" submitLabel={t.button} successTitle={t.doneTitle} successText={t.doneText}>
            <label className="field">
              <span>{t.nameLabel}</span>
              <input name="name" required maxLength={120} autoComplete="name" />
            </label>
            <label className="field">
              <span>{t.emailLabel}</span>
              <input type="email" name="email" required autoComplete="email" />
            </label>
            <label className="field">
              <span>{t.messageLabel}</span>
              <textarea name="body" rows={6} required maxLength={5000} />
            </label>
          </MessageForm>
        </div>
      </div>
    </Page>
  );
}
