import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { KeyRound, Trash2, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useApi } from '../hooks/useApi';
import { useUiStore } from '../store/ui';
import { useAuthStore } from '../store/auth';
import { PageSkeleton } from '../components/LoadingSpinner';
import { PageHeader } from '../components/PageHeader';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { formatDateTime } from '../utils/dates';
import type { TeamUser } from '../types';

export function AdminUsersPage() {
  const { addToast } = useUiStore();
  const { user: currentUser } = useAuthStore();
  const { data: users, loading, refetch } = useApi<TeamUser[]>('/api/users');

  const [resettingUser, setResettingUser] = useState<TeamUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const [removingUser, setRemovingUser] = useState<TeamUser | null>(null);
  const [removing, setRemoving] = useState(false);

  const handleResetPassword = async () => {
    if (!resettingUser || newPassword.length < 6) return;
    setResetting(true);
    try {
      await api.put(`/api/users/${resettingUser.id}/password`, { password: newPassword });
      addToast(`Password reset for ${resettingUser.name}`, 'success');
      setResettingUser(null);
      setNewPassword('');
    } catch (e) {
      addToast(e instanceof Error ? e.message : 'Failed to reset password', 'error');
    } finally {
      setResetting(false);
    }
  };

  const handleRemove = async () => {
    if (!removingUser) return;
    setRemoving(true);
    try {
      await api.delete(`/api/users/${removingUser.id}`);
      addToast(`${removingUser.name} removed`, 'success');
      setRemovingUser(null);
      await refetch();
    } catch (e) {
      addToast(e instanceof Error ? e.message : 'Failed to remove user', 'error');
    } finally {
      setRemoving(false);
    }
  };

  if (currentUser?.role !== 'owner') return <Navigate to="/" replace />;
  if (loading) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage users"
        description="Only your account can see this page. Teammates create their own login from the Login screen’s Register link using the invite code you share with them."
      />

      <ul className="panel rows overflow-hidden">
        {users?.map((u) => (
          <li key={u.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div>
              <p className="flex items-center gap-2 font-medium">
                {u.name}
                {u.role === 'owner' && (
                  <Badge variant="active">
                    <ShieldCheck className="h-3 w-3" />
                    Owner
                  </Badge>
                )}
              </p>
              <p className="text-sm text-muted">Joined {formatDateTime(u.created_at)}</p>
            </div>
            {u.role !== 'owner' && (
              <div className="-ml-3 flex items-center sm:ml-0">
                <button type="button" onClick={() => { setResettingUser(u); setNewPassword(''); }} className="btn btn-quiet">
                  <KeyRound className="h-4 w-4" />
                  Reset password
                </button>
                <button type="button" onClick={() => setRemovingUser(u)} className="btn btn-danger-quiet">
                  <Trash2 className="h-4 w-4" />
                  Remove
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      <Modal
        open={!!resettingUser}
        onClose={() => { setResettingUser(null); setNewPassword(''); }}
        title="Reset password"
      >
        {resettingUser && (
          <div className="space-y-5">
            <p className="text-sm">
              Set a new password for <span className="font-medium">{resettingUser.name}</span>. They’ll need
              to use it the next time they sign in.
            </p>
            <div>
              <label htmlFor="new-password" className="field-label">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="field"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setResettingUser(null); setNewPassword(''); }}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleResetPassword}
                disabled={resetting || newPassword.length < 6}
                className="btn btn-primary"
              >
                {resetting ? 'Saving…' : 'Set password'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={!!removingUser}
        onClose={() => setRemovingUser(null)}
        title="Remove user"
      >
        {removingUser && (
          <div className="space-y-5">
            <p className="text-sm">
              <span className="font-medium">{removingUser.name}</span> will lose access immediately. They
              can register again later with the invite code if needed.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRemovingUser(null)}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleRemove}
                disabled={removing}
                className="btn btn-danger"
              >
                {removing ? 'Removing…' : 'Remove user'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
