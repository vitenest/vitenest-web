import { Link, useOutletContext } from 'react-router-dom';
import { useApi } from '../common/api';
import { Loaded, PageHeader } from './ui';
import styles from './Admin.module.css';

export default function AdminDashboard() {
  const user = useOutletContext();
  const request = useApi('/api/admin/stats');
  const stats = request.data;

  const tiles = stats && [
    ...(user.role === 'admin' ? [
      ['/admin/monetization', stats.adViews, 'ad views in 30 days'],
      ['/admin/monetization', stats.adClicks, 'ad clicks in 30 days'],
      ['/admin/monetization', stats.activeAds, 'active ads'],
      ['/admin/monetization', stats.adSites, 'connected sites and apps'],
    ] : []),
    ['/admin/messages/request', stats.unreadRequest, 'new tool requests'],
    ['/admin/messages/contact', stats.unreadContact, 'new contact messages'],
    ['/admin/messages/newsletter', stats.unreadNewsletter, 'new subscribers'],
    ['/admin/types', stats.apps, 'products'],
    ['/admin/blog', stats.posts, 'published posts'],
    ['/admin/categories', stats.categories, 'categories'],
  ];

  return (
    <>
      <PageHeader title="Dashboard" description={`Welcome back, ${user.name}.`} />
      <Loaded request={request}>
        <div className={styles.stats}>
          {tiles?.map(([to, value, label]) => (
            <Link key={label} to={to} className={`panel ${styles.stat}`}>
              <strong>{value.toLocaleString()}</strong> {label}
            </Link>
          ))}
        </div>
      </Loaded>
    </>
  );
}
