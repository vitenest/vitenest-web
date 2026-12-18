import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import ToolCatalog from './pages/ToolCatalog';
import Categories from './pages/Categories';
import AppDetail from './pages/AppDetail';
import LegalPage from './pages/LegalPage';
import Legal from './pages/Legal';
import RequestTool from './pages/RequestTool';
import About from './pages/About';
import Contact from './pages/Contact';
import Support from './pages/Support';
import Advertise from './pages/Advertise';
import NotFound from './pages/NotFound';

// Visitors never download the admin panel.
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminApps = lazy(() => import('./pages/admin/AdminApps'));
const AdminCategories = lazy(() => import('./pages/admin/AdminCategories'));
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

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={<p className="notice">Loading…</p>}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/tools" element={<ToolCatalog />} />
            <Route path="/tool/:id" element={<OldToolLink />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/app/:appSlug" element={<AppDetail />} />
            <Route path="/legal/:appSlug/:docSlug" element={<LegalPage />} />
            <Route path="/request" element={<RequestTool />} />
            <Route path="/blog" element={<Navigate to="/" replace />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/support" element={<Support />} />
            <Route path="/advertise" element={<Advertise />} />
            <Route path="/privacy" element={<Legal document="privacy" />} />
            <Route path="/terms" element={<Legal document="terms" />} />
            <Route path="/disclaimer" element={<Legal document="disclaimer" />} />
            <Route path="*" element={<NotFound />} />
          </Route>

          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="websites" element={<AdminApps key="websites" section="Website" />} />
            <Route path="android-apps" element={<AdminApps key="android" section="Android App" />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="messages" element={<AdminMessages />} />
            <Route path="monetization" element={<Monetization />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
