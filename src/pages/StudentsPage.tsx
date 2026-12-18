import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, Archive, RotateCcw, Pencil, Trash2, AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';
import { useApi } from '../hooks/useApi';
import { useUiStore } from '../store/ui';
import { PageSkeleton } from '../components/LoadingSpinner';
import { Badge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { StudentForm } from '../components/StudentForm';
import { PageHeader } from '../components/PageHeader';
import { GroupToggle } from '../components/GroupToggle';
import { displayName, initials, groupLabel, editableNameFields } from '../utils/students';
import { BY_LEVELS } from '../types';
import type { Student, StudentFormData, GroupName } from '../types';

type GroupFilter = 'ALL' | GroupName;

export function StudentsPage() {
  const { addToast } = useUiStore();
  const [showArchived, setShowArchived] = useState(false);
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('ALL');
  const [levelFilter, setLevelFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const params = new URLSearchParams();
  if (showArchived) params.set('includeArchived', 'true');
  if (groupFilter !== 'ALL') params.set('group', groupFilter);
  if (levelFilter) params.set('level', levelFilter);
  const url = `/api/students?${params.toString()}`;
  const { data: students, loading, refetch } = useApi<Student[]>(url);

  const filtered = (students || []).filter((s) => {
    const matchesSearch =
      (s.english_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (s.chinese_name || '').includes(search);
    if (showArchived) return matchesSearch && s.active === 0;
    return matchesSearch && s.active === 1;
  });

  const handleGroupFilterChange = (group: GroupFilter) => {
    setGroupFilter(group);
    setLevelFilter('');
  };

  const handleAdd = async (data: StudentFormData) => {
    await api.post('/api/students', data);
    addToast('Student added', 'success');
    setShowAddModal(false);
    await refetch();
  };

  const handleEdit = async (data: StudentFormData) => {
    if (!editingStudent) return;
    await api.put(`/api/students/${editingStudent.id}`, data);
    addToast('Student updated', 'success');
    setEditingStudent(null);
    await refetch();
  };

  const handleArchive = async (student: Student) => {
    await api.post(`/api/students/${student.id}/archive`);
    addToast(`${displayName(student)} archived`, 'success');
    await refetch();
  };

  const handleRestore = async (student: Student) => {
    await api.post(`/api/students/${student.id}/restore`);
    addToast(`${displayName(student)} restored`, 'success');
    await refetch();
  };

  const DELETE_CONFIRM_PHRASE = 'ICONFIRM';

  const handleDelete = async () => {
    if (!deletingStudent || deleteConfirmText !== DELETE_CONFIRM_PHRASE) return;
    setDeleting(true);
    try {
      await api.delete(`/api/students/${deletingStudent.id}`, { confirm: deleteConfirmText });
      addToast(`${displayName(deletingStudent)} permanently deleted`, 'success');
      setDeletingStudent(null);
      setDeleteConfirmText('');
      await refetch();
    } catch (e) {
      addToast(e instanceof Error ? e.message : 'Failed to delete', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students"
        description={showArchived ? `${filtered.length} archived` : `${filtered.length} enrolled`}
        actions={
          <button
            onClick={() => setShowAddModal(true)}
            className="btn btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add student
          </button>
        }
      />

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              name="student-search"
              autoComplete="off"
              aria-label="Search students"
              placeholder="Search students"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="field pl-9"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowArchived(!showArchived)}
            aria-pressed={showArchived}
            className={`btn ${showArchived ? 'bg-accent-soft text-ink' : 'btn-secondary'}`}
          >
            <Archive className="h-4 w-4" />
            Archived
          </button>
        </div>
        <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          <GroupToggle value={groupFilter} onChange={handleGroupFilterChange} />
          {groupFilter === 'BY' && (
            <>
              <button type="button" onClick={() => setLevelFilter('')} aria-pressed={levelFilter === ''} className="chip ml-2">
                All levels
              </button>
              {BY_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  aria-pressed={levelFilter === lvl}
                  className="chip"
                >
                  {lvl}
                </button>
              ))}
            </>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={search ? 'No matches' : 'No students yet'}
          description={search ? 'Try a different search term' : 'Add your first student to get started'}
          action={
            !search && (
              <button
                onClick={() => setShowAddModal(true)}
                className="btn btn-primary"
              >
                Add student
              </button>
            )
          }
        />
      ) : (
        <ul className="panel rows overflow-hidden">
          {filtered.map((student) => (
            <li key={student.id} className="flex items-center pr-1 transition-colors hover:bg-paper-2 sm:pr-2">
              {/* The whole name block is the link, not just the name text. */}
              <Link
                to={`/students/${student.id}`}
                className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-4 -outline-offset-2"
              >
                <span className="hidden h-9 w-9 flex-none items-center justify-center rounded-pill bg-paper-3 text-xs font-medium text-ink-2 sm:flex">
                  {initials(student)}
                </span>
                <span className="min-w-0 flex-1 md:flex md:items-center">
                  <span className="block min-w-0 truncate font-medium text-ink md:flex-1">{displayName(student)}</span>
                  <span className="flex flex-wrap gap-x-3 text-sm text-muted md:flex-none md:flex-nowrap">
                    <span className="md:w-12">{student.level}</span>
                    <span className={`md:w-14 ${student.age ? '' : 'hidden md:block'}`}>
                      {!!student.age && `Age ${student.age}`}
                    </span>
                    <span className="md:w-16">{student.gender}</span>
                    <span className="hidden w-32 lg:block">{student.phone}</span>
                  </span>
                </span>
              </Link>
              <div className="flex flex-none items-center">
                <Badge variant={groupLabel(student) === 'JDY' ? 'JDY' : 'BY'} className="mx-1 w-11 justify-center sm:mx-3">
                  {groupLabel(student)}
                </Badge>
                {/* Only the exception is labelled: an "Active" pill on every
                    row of an active list is noise. */}
                {!student.active && <Badge variant="archived">Archived</Badge>}
                <button
                  type="button"
                  onClick={() => setEditingStudent(student)}
                  className="btn btn-icon"
                  aria-label={`Edit ${displayName(student)}`}
                  title="Edit"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                {student.active ? (
                  <button
                    type="button"
                    onClick={() => handleArchive(student)}
                    className="btn btn-icon"
                    aria-label={`Archive ${displayName(student)}`}
                    title="Archive"
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleRestore(student)}
                      className="btn btn-icon"
                      aria-label={`Restore ${displayName(student)}`}
                      title="Restore"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => { setDeletingStudent(student); setDeleteConfirmText(''); }}
                      className="btn btn-danger-quiet"
                      aria-label={`Delete ${displayName(student)}`}
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={showAddModal} onClose={() => setShowAddModal(false)} title="Add student">
        <StudentForm onSubmit={handleAdd} onCancel={() => setShowAddModal(false)} submitLabel="Add student" />
      </Modal>

      <Modal
        open={!!editingStudent}
        onClose={() => setEditingStudent(null)}
        title="Edit student"
      >
        {editingStudent && (
          <StudentForm
            initial={{
              ...editableNameFields(editingStudent),
              group_name: editingStudent.group_name,
              level: editingStudent.level,
              age: editingStudent.age || '',
              gender: editingStudent.gender,
              birthday: editingStudent.birthday ?? '',
              phone: editingStudent.phone ?? '',
              description: editingStudent.description ?? '',
            }}
            onSubmit={handleEdit}
            onCancel={() => setEditingStudent(null)}
            submitLabel="Update"
          />
        )}
      </Modal>

      <Modal
        open={!!deletingStudent}
        onClose={() => { setDeletingStudent(null); setDeleteConfirmText(''); }}
        title="Permanently delete student"
      >
        {deletingStudent && (
          <div className="space-y-5">
            <div className="flex gap-3 rounded-input bg-danger-soft p-4">
              <AlertTriangle className="h-5 w-5 flex-none text-danger" />
              <p className="text-sm">
                This will permanently delete <span className="font-medium">{displayName(deletingStudent)}</span>{' '}
                and all of their attendance and forecast history. This action cannot be undone.
              </p>
            </div>
            <div>
              <label htmlFor="delete-confirm" className="field-label">
                Type <span className="font-medium text-ink">{DELETE_CONFIRM_PHRASE}</span> to confirm
              </label>
              <input
                id="delete-confirm"
                type="text"
                autoComplete="off"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="field"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setDeletingStudent(null); setDeleteConfirmText(''); }}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting || deleteConfirmText !== DELETE_CONFIRM_PHRASE}
                className="btn btn-danger"
              >
                {deleting ? 'Deleting…' : 'Permanently delete'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
