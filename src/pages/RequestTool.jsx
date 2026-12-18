import MessageForm from '../components/MessageForm';
import Page from '../components/Page';

export default function RequestTool() {
  return (
    <Page title="Request a tool" intro="Tell us what you need. We read every request and choose what to build from them.">
      <div className="panel" style={{ maxWidth: 620, padding: 28 }}>
        <MessageForm
          kind="request"
          submitLabel="Send request"
          successTitle="Request received"
          successText="Thank you. If you left an email, we will write when it is built."
        >
          <label className="field">
            <span>Tool name or idea</span>
            <input name="subject" required maxLength={200} placeholder="PDF to Word converter" />
          </label>
          <label className="field">
            <span>What would it help you do?</span>
            <textarea name="body" rows={5} required maxLength={5000} />
          </label>
          <label className="field">
            <span>Email (optional)</span>
            <input type="email" name="email" autoComplete="email" />
          </label>
        </MessageForm>
      </div>
    </Page>
  );
}
