import MessageForm from '../components/MessageForm';
import Page from '../components/Page';

export default function Contact() {
  return (
    <Page title="Contact us" intro="Questions, problems or advertising: write to us here or at hello@vitenest.com.">
      <div className="panel" style={{ maxWidth: 620, padding: 28 }}>
        <MessageForm
          kind="contact"
          submitLabel="Send message"
          successTitle="Message sent"
          successText="Thank you. We will reply to the email address you gave."
        >
          <label className="field">
            <span>Name</span>
            <input name="name" required maxLength={120} autoComplete="name" />
          </label>
          <label className="field">
            <span>Email</span>
            <input type="email" name="email" required autoComplete="email" />
          </label>
          <label className="field">
            <span>Message</span>
            <textarea name="body" rows={6} required maxLength={5000} />
          </label>
        </MessageForm>
      </div>
    </Page>
  );
}
