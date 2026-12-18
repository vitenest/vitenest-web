import { Link } from 'react-router-dom';
import MessageForm from '../components/MessageForm';
import Page from '../components/Page';

export default function Contact() {
  return (
    <Page title="Contact us" intro="Questions, problems or advertising: write to us here or at hello@vitenest.com.">
      <div className="split">
        <div>
          <h2>There may be a faster way</h2>
          <ul>
            <li>Something is broken? <Link to="/support">See quick fixes</Link></li>
            <li>Want a new tool? <Link to="/request">Request it</Link></li>
            <li>Have a product to promote? <Link to="/advertise">See ad options</Link></li>
          </ul>
        </div>
        <div className="panel">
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
      </div>
    </Page>
  );
}
