import { Link } from 'react-router-dom';
import Page from '../components/Page';

export default function Advertise() {
  return (
    <Page title="Advertise with us" intro="Show your product on the free websites and Android apps in the ViteNest family.">
      <div className="topics">
        <h2>What you can run</h2>
        <ul>
          <li>Image banners in standard sizes, such as 728×90, 300×250 and 320×50</li>
          <li>Short video ads, muted by default</li>
          <li>Ad tags from your own ad server</li>
        </ul>
        <h2>Where it can show</h2>
        <p>Choose one website, one app or several. We can set start and end dates, and report views and clicks.</p>
        <p><Link to="/contact" className="btn-primary">Ask about advertising</Link></p>
      </div>
    </Page>
  );
}
