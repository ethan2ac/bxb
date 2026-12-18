import { useState, useEffect } from 'react';
import { Save } from 'lucide-react';
import { useUiStore } from '../store/ui';
import { useApi } from '../hooks/useApi';
import { api } from '../lib/api';
import { formatDateTime } from '../utils/dates';
import { LoadingSpinner, PageSkeleton } from '../components/LoadingSpinner';
import { PageHeader } from '../components/PageHeader';
import type { AppSettings, AuditLog } from '../types';

const ACTION_LABELS: Record<string, string> = {
  create: 'created',
  update: 'updated',
  archive: 'archived',
  restore: 'restored',
  delete: 'deleted',
  attendance_save: 'saved attendance for',
  forecast_save: 'saved a forecast for',
  register: 'registered as a new',
  reset_password: 'reset the password for',
  auto_absent: 'recorded unmarked students as absent for past',
};

export function SettingsPage() {
  const { addToast } = useUiStore();
  const { data: settings, loading: loadingSettings, refetch } = useApi<AppSettings>('/api/settings');
  const { data: logs, loading: loadingLogs, refetch: refetchLogs } = useApi<AuditLog[]>('/api/audit-logs?limit=15');

  const [startTime, setStartTime] = useState('09:00');
  const [noShowThreshold, setNoShowThreshold] = useState(3);
  const [saving, setSaving] = useState(false);
  const [timezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone);

  useEffect(() => {
    if (settings) {
      setStartTime(settings.default_start_time);
      setNoShowThreshold(parseInt(settings.no_show_threshold, 10));
    }
  }, [settings]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/api/settings', {
        default_start_time: startTime,
        no_show_threshold: noShowThreshold,
      });
      addToast('Settings saved', 'success');
      await Promise.all([refetch(), refetchLogs()]);
    } catch (e) {
      addToast(e instanceof Error ? e.message : 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loadingSettings) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Configure your attendance program" />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-16">
        <div className="space-y-10">
          <section>
            <h2>Class configuration</h2>
            <div className="mt-4 space-y-5">
              <div>
                <label htmlFor="startTime" className="field-label">
                  Default class start time
                </label>
                <input
                  id="startTime"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="field"
                />
                <p className="field-hint">New events default to this start time.</p>
              </div>

              <div>
                <label htmlFor="noShowThreshold" className="field-label">
                  No-show threshold (sessions)
                </label>
                <input
                  id="noShowThreshold"
                  type="number"
                  min={1}
                  max={20}
                  value={noShowThreshold}
                  onChange={(e) => setNoShowThreshold(parseInt(e.target.value, 10) || 3)}
                  className="field"
                />
                <p className="field-hint">
                  A student is flagged after this many consecutive absences (excused absences don’t count)
                </p>
              </div>

              <div>
                <p className="field-label">Your timezone</p>
                <p>{timezone}</p>
                <p className="field-hint">Detected from your browser. Timestamps are stored in UTC.</p>
              </div>

              <button type="button" onClick={handleSave} disabled={saving} className="btn btn-primary">
                <Save className="h-4 w-4" />
                {saving ? 'Saving…' : 'Save settings'}
              </button>
            </div>
          </section>

          <section>
            <h2>About</h2>
            <dl className="rows mt-3 border-y border-rule text-sm">
              {[
                ['App', 'PYB Attendance'],
                ['Version', '1.0.0'],
                ['Platform', 'Cloudflare Pages + D1'],
              ].map(([term, value]) => (
                <div key={term} className="flex justify-between py-2.5">
                  <dt className="text-muted">{term}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <section>
          <h2>Recent activity</h2>
          {loadingLogs ? (
            <LoadingSpinner className="py-8" />
          ) : !logs || logs.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No activity recorded yet</p>
          ) : (
            <ul className="rows mt-3 border-y border-rule">
              {logs.map((log) => (
                <li key={log.id} className="flex flex-col py-2.5 text-sm sm:flex-row sm:justify-between sm:gap-6">
                  <p>
                    <span className="font-medium">{log.actor_name || 'System'}</span>{' '}
                    {ACTION_LABELS[log.action] || log.action} <span className="font-medium">{log.entity_type}</span>
                  </p>
                  <p className="flex-none text-muted">{formatDateTime(log.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
