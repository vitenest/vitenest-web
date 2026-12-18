import { Link } from 'react-router-dom';
import Page from '../components/Page';

export default function Support() {
  return (
    <Page title="Support" intro="Quick answers to the most common problems.">
      <div className="topics">
        <h2>A tool is not working</h2>
        <p>Reload the page first. If that does not help, try another browser or turn off extensions for that page. Still stuck? <Link to="/contact">Tell us</Link> which tool it is and what you see.</p>
        <h2>I cannot install an Android app</h2>
        <p>Check that your phone has free space and a current Android version. If the app comes as an APK file, Android asks you to allow installs from your browser.</p>
        <h2>An ad is inappropriate or broken</h2>
        <p>Send us the page address and a screenshot through the <Link to="/contact">contact form</Link>, and we will look into it.</p>
        <h2>I have an idea for a tool</h2>
        <p>Great! Send it through the <Link to="/request">request form</Link>.</p>
      </div>
    </Page>
  );
}
