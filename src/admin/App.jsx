import { lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { useSite } from '../common/context/useContent';
import AdminLogin from './AdminLogin';
import AdminLayout from './AdminLayout';
import AdminDashboard from './AdminDashboard';

const AdminTypes = lazy(() => import('./AdminTypes'));
const AdminPosts = lazy(() => import('./AdminPosts'));
const PostEditor = lazy(() => import('./PostEditor'));
const AdminSettings = lazy(() => import('./AdminSettings'));
const AdminApps = lazy(() => import('./AdminApps'));
const AdminCategories = lazy(() => import('./AdminCategories'));
const AdminContent = lazy(() => import('./AdminContent'));
const AdminMessages = lazy(() => import('./AdminMessages'));
const AdminUsers = lazy(() => import('./AdminUsers'));
const Monetization = lazy(() => import('./monetization/Monetization'));

function AdminProducts() {
  const { typeSlug } = useParams();
  const type = useSite().types.find((item) => item.slug === typeSlug);
  return type ? <AdminApps key={type.key} type={type} /> : <Navigate to="/admin/types" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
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
    </BrowserRouter>
  );
}
