import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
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
import { contentOf } from '../shared/content';
import { useSite } from './context/useContent';
import { registerTools } from './lib/webmcp';

// Visitors never download the admin panel.
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminTypes = lazy(() => import('./pages/admin/AdminTypes'));
const AdminPosts = lazy(() => import('./pages/admin/AdminPosts'));
const PostEditor = lazy(() => import('./pages/admin/PostEditor'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));
const AdminApps = lazy(() => import('./pages/admin/AdminApps'));
const AdminCategories = lazy(() => import('./pages/admin/AdminCategories'));
const AdminContent = lazy(() => import('./pages/admin/AdminContent'));
const AdminMessages = lazy(() => import('./pages/admin/AdminMessages'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const Monetization = lazy(() => import('./pages/admin/monetization/Monetization'));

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
    </>
  );
}

function OldToolLink() {
  return <Navigate to={`/app/${useParams().id}`} replace />;
}

function AdminProducts() {
  const { typeSlug } = useParams();
  const type = useSite().types.find((item) => item.slug === typeSlug);
  return type ? <AdminApps key={type.key} type={type} /> : <Navigate to="/admin/types" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={<p className="notice">Loading…</p>}>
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

          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="products/:typeSlug" element={<AdminProducts />} />
            <Route path="types" element={<AdminTypes />} />
            <Route path="blog" element={<AdminPosts />} />
            <Route path="blog/:id" element={<PostEditor />} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="content" element={<AdminContent />} />
            <Route path="messages/:kind" element={<AdminMessages />} />
            <Route path="monetization" element={<Monetization />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
