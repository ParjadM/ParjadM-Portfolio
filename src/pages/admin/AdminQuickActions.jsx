import React, { useState } from 'react';
import { Database, Download, ExternalLink, FileText, Network } from 'lucide-react';
import { useAdmin } from './AdminContext.jsx';
import { adminFetch, adminJson } from '../../utils/adminApi.js';
import { SITE_URL } from '../../config/site.js';

const siteLinks = [
  { label: 'View live site', href: SITE_URL, icon: ExternalLink },
  { label: 'View blog', href: `${SITE_URL}/blog`, icon: FileText },
  { label: 'View sitemap', href: `${SITE_URL}/sitemap.xml`, icon: Network },
];

export const AdminQuickActions = () => {
  const { showToast } = useAdmin();
  const [clearingCache, setClearingCache] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  const clearCache = async () => {
    setClearingCache(true);
    try {
      await adminJson('/api/admin/actions/clear-ai-cache', { method: 'POST' });
      showToast('AI cache cleared');
    } catch (error) {
      showToast(error.message || 'Could not clear AI cache', 'error');
    } finally {
      setClearingCache(false);
    }
  };

  const exportCsv = async () => {
    setExportingCsv(true);
    try {
      const response = await adminFetch('/api/admin/metrics/export?range=7');
      if (!response.ok) {
        const { error } = await response.json().catch(() => ({}));
        throw new Error(error || 'Export failed');
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = 'analytics-7d.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
      showToast('Analytics exported');
    } catch (error) {
      showToast(error.message || 'Export failed', 'error');
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <section className="admin-overview-panel admin-quick-actions" aria-labelledby="admin-quick-actions-title">
      <h2 id="admin-quick-actions-title" className="admin-overview-section-title">Quick actions</h2>
      <div className="admin-quick-actions-grid">
        <button
          type="button"
          onClick={clearCache}
          className="admin-quick-action"
          disabled={clearingCache}
          aria-busy={clearingCache}
        >
          <Database aria-hidden="true" />
          <span>Clear AI cache</span>
        </button>
        <button
          type="button"
          onClick={exportCsv}
          className="admin-quick-action"
          disabled={exportingCsv}
          aria-busy={exportingCsv}
        >
          <Download aria-hidden="true" />
          <span>Export analytics CSV</span>
        </button>
        {siteLinks.map(({ label, href, icon: Icon }) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="admin-quick-action"
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </a>
        ))}
      </div>
    </section>
  );
};
