import { Link } from 'react-router-dom';
import Page from '../components/Page';

export default function About() {
  return (
    <Page title="About ViteNest" intro="ViteNest is the home of our free websites, online tools and Android apps.">
      <div className="topics">
        <h2>How it stays free</h2>
        <p>Ads on our websites and apps cover the cost of building and running them. We do not charge for the tools.</p>
        <h2>How we choose what to build</h2>
        <p>Many ideas come from visitors. If something is missing, <Link to="/request">request a tool</Link>.</p>
        <h2>Work with us</h2>
        <p>To promote your product on our websites and apps, see <Link to="/advertise">advertising</Link>. For anything else, <Link to="/contact">contact us</Link>.</p>
      </div>
    </Page>
  );
}
