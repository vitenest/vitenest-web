import { useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import TabBar from './components/TabBar';
import Home from './pages/Home';
import ToolCatalog from './pages/ToolCatalog';
import Categories from './pages/Categories';
import AppDetail from './pages/AppDetail';
import LegalPage from './pages/LegalPage';
import RequestTool from './pages/RequestTool';
import Contact from './pages/Contact';
import Blog from './pages/Blog';
import BlogPost from './pages/BlogPost';
import TextPage from './pages/TextPage';
import NotFound from './pages/NotFound';
import { contentOf } from '../../shared/content';
import { useSite } from '../common/context/useContent';
import { registerTools } from './webmcp';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would call as a cleanup.
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function PublicLayout() {
  const { types, content } = useSite();
  const navigate = useNavigate();
  const { nameStart, nameEnd } = contentOf(content, 'brand');
  const name = nameStart + nameEnd;
  useEffect(() => registerTools({ types, name, navigate }), [types, name, navigate]);
  return (
    <>
      <Navbar />
      <Outlet />
      <Footer />
      <TabBar />
    </>
  );
}

function OldToolLink() {
  return <Navigate to={`/app/${useParams().id}`} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/tools" element={<ToolCatalog />} />
          <Route path="/tools/:typeSlug" element={<ToolCatalog />} />
          <Route path="/category/:categorySlug" element={<ToolCatalog />} />
          <Route path="/tool/:id" element={<OldToolLink />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/app/:appSlug" element={<AppDetail />} />
          <Route path="/legal/:appSlug/:docSlug" element={<LegalPage />} />
          <Route path="/request" element={<RequestTool />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          <Route path="/about" element={<TextPage key="about" content="about" />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/support" element={<TextPage content="support" />} />
          <Route path="/advertise" element={<TextPage content="advertise" />} />
          <Route path="/privacy" element={<TextPage content="privacy" layout="prose" />} />
          <Route path="/terms" element={<TextPage content="terms" layout="prose" />} />
          <Route path="/disclaimer" element={<TextPage content="disclaimer" layout="prose" />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
