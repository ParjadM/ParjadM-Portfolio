import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronRight, ExternalLink, Eye, Mail, Store, TriangleAlert, Users } from 'lucide-react';
import { useAdmin } from './AdminContext.jsx';
import { AdminQuickActions } from './AdminQuickActions.jsx';
import { AdminTrafficPanel } from './AdminTrafficPanel.jsx';
import './AdminOverview.css';

const trafficMetrics = [
  { key: 'pageviews', label: 'Total pageviews', icon: Eye },
  { key: 'uniqueVisitors', label: 'Unique visitors', icon: Users },
  { key: 'todayPageviews', label: 'Today’s pageviews', icon: CalendarDays },
];

const attentionItems = [
  { key: 'pendingApps', label: 'Pending app submissions', tab: 'app_store', icon: Store },
  { key: 'unreadContacts', label: 'Unread contact messages', tab: 'contact', icon: Mail },
  { key: 'openErrors', label: 'Open client errors', tab: 'analytics', icon: TriangleAlert },
];

const countFormatter = new Intl.NumberFormat('en-CA');
const tabletQuery = '(min-width: 768px)';

function Count({ value, loading, className }) {
  if (loading) return <span className={`${className} admin-overview-count-placeholder`} aria-hidden="true" />;
  return <span className={className}>{Number.isFinite(value) ? countFormatter.format(value) : '—'}</span>;
}

export function AdminOverview({ onNavigate }) {
  const { overview: { data, loading }, refreshBadges } = useAdmin();
  const [phoneLayout, setPhoneLayout] = useState(() => typeof window !== 'undefined' && !window.matchMedia(tabletQuery).matches);

  useEffect(() => {
    const query = window.matchMedia(tabletQuery);
    const updateLayout = () => setPhoneLayout(!query.matches);
    updateLayout();
    query.addEventListener('change', updateLayout);
    return () => query.removeEventListener('change', updateLayout);
  }, []);

  const panels = [
    <AdminTrafficPanel key="traffic" onOpenAnalytics={() => onNavigate('analytics')} />,
    <section key="attention" className="admin-overview-panel" aria-labelledby="admin-attention-title">
      <h2 id="admin-attention-title" className="admin-overview-section-title">Needs attention</h2>
      <ul className="admin-attention-list" aria-busy={loading}>
        {attentionItems.map(({ key, label, tab, icon: Icon }) => (
          <li key={key}>
            <button type="button" className="admin-attention-item" onClick={() => onNavigate(tab)}>
              <Icon aria-hidden="true" />
              <span>{label}</span>
              <Count value={data?.[key]} loading={loading} className={data?.[key] > 0 ? 'admin-attention-count is-positive' : 'admin-attention-count'} />
              <ChevronRight className="admin-attention-chevron" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>,
  ];

  return (
    <div className="admin-overview">
      <header className="admin-overview-header">
        <h1>Overview</h1>
        <Link to="/" className="admin-overview-site-link">
          <ExternalLink aria-hidden="true" /> Back to site
        </Link>
      </header>
      {!loading && !data && (
        <div className="admin-overview-feedback" role="status">
          <span>Could not load overview.</span>
          <button type="button" className="admin-overview-text-button" onClick={refreshBadges}>Retry overview</button>
        </div>
      )}
      <section aria-label="Site traffic totals" aria-busy={loading} className="admin-overview-metrics">
        {trafficMetrics.map(({ key, label, icon: Icon }) => (
          <button key={key} type="button" className="admin-overview-metric" onClick={() => onNavigate('analytics')}>
            <Icon aria-hidden="true" />
            <span className="admin-overview-metric-label">{label}</span>
            <Count value={data?.[key]} loading={loading} className="admin-overview-metric-value" />
          </button>
        ))}
      </section>
      <div className="admin-overview-panels">{phoneLayout ? panels.reverse() : panels}</div>
      <AdminQuickActions />
    </div>
  );
}
