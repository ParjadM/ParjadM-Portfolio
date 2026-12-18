import React, { useState, useEffect } from 'react';
import { adminJson } from '../../utils/adminApi.js';
import { useAdmin } from './AdminContext.jsx';
import { AdminPanelSkeleton } from './components/AdminSkeleton.jsx';

const MAX_BYTES = 32_000;

export const AdminAIManager = ({ interview = false }) => {
  const { showToast } = useAdmin();
  const endpoint = interview ? '/api/admin/ai-knowledge?key=interview' : '/api/admin/ai-knowledge';
  const title = interview ? 'Interview knowledge base' : 'AI knowledge base';
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const bytes = new TextEncoder().encode(content).byteLength;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setLoadError('');
    adminJson(endpoint, { signal })
      .then((data) => {
        if (typeof data?.content !== 'string') throw new Error('Could not read the knowledge base.');
        if (!signal.aborted) setContent(data.content);
      })
      .catch((e) => {
        if (!signal.aborted) setLoadError(e.message || 'Could not load the knowledge base.');
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [endpoint, retry]);

  const save = async () => {
    setSaving(true);
    try {
      await adminJson(endpoint, { method: 'PUT', body: JSON.stringify({ content }) });
      showToast(interview ? 'Interview knowledge saved' : 'Knowledge saved');
    } catch (e) {
      showToast(e.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <AdminPanelSkeleton />;
  if (loadError) return (
    <div className="space-y-3">
      <p role="alert" className="text-red-300">{loadError}</p>
      <button type="button" onClick={() => setRetry(n => n + 1)} className="px-4 py-2 rounded-lg bg-white/10 text-white">Retry</button>
    </div>
  );

  return (
    <div className="text-gray-300">
      <h3 id="knowledge-title" className="text-xl text-white font-bold mb-4">{title}</h3>
      <p id="knowledge-help" className="mb-4 text-sm text-gray-400">
        {interview ? 'Mock interviews and debriefs' : 'Chat and job fit checks'} may send these facts to Google Gemini.
        Include only details suitable for public answers.
      </p>
      <div className="space-y-4">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={15}
          readOnly={saving}
          aria-labelledby="knowledge-title"
          aria-describedby="knowledge-help knowledge-size"
          aria-invalid={bytes > MAX_BYTES}
          placeholder={interview ? 'Add public résumé highlights…' : 'Hi, I am Parjad…'}
          className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg font-sans"
        />
        <p id="knowledge-size" className={bytes > MAX_BYTES ? 'text-red-300' : 'text-sm text-gray-400'}>
          {bytes} / {MAX_BYTES} bytes{bytes > MAX_BYTES && ' — shorten the text to save.'}
        </p>
        <button type="button" onClick={save} disabled={saving || bytes > MAX_BYTES} className="px-4 py-2 rounded-lg bg-emerald-600/80 disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>
      </div>
    </div>
  );
};
