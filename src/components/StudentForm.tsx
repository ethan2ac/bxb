import { useState } from 'react';
import { BY_LEVELS, JDY_LEVEL } from '../types';
import type { StudentFormData, GroupName } from '../types';

interface StudentFormProps {
  initial?: Partial<StudentFormData>;
  onSubmit: (data: StudentFormData) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
}

export function StudentForm({ initial, onSubmit, onCancel, submitLabel = 'Save' }: StudentFormProps) {
  const [form, setForm] = useState<StudentFormData>({
    english_name: initial?.english_name || '',
    chinese_name: initial?.chinese_name || '',
    group_name: initial?.group_name || 'BY',
    level: initial?.level || (initial?.group_name === 'JDY' ? JDY_LEVEL : ''),
    age: initial?.age ?? '',
    gender: initial?.gender || '',
    birthday: initial?.birthday || '',
    phone: initial?.phone || '',
    description: initial?.description || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleGroupChange = (group_name: GroupName) => {
    setForm({
      ...form,
      group_name,
      level: group_name === 'JDY' ? JDY_LEVEL : '',
      age: group_name === 'JDY' ? '' : form.age,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSubmit(form);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div role="alert" className="rounded-input bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="group_name" className="field-label">
            Group
          </label>
          <select
            id="group_name"
            required
            value={form.group_name}
            onChange={(e) => handleGroupChange(e.target.value as GroupName)}
            className="field"
          >
            <option value="BY">BY</option>
            <option value="JDY">JDY</option>
          </select>
        </div>
        {form.group_name === 'BY' && (
          <div>
            <label htmlFor="level" className="field-label">
              Level
            </label>
            <select
              id="level"
              required
              value={form.level}
              onChange={(e) => setForm({ ...form, level: e.target.value })}
              className="field"
            >
              <option value="">Select…</option>
              {BY_LEVELS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="english_name" className="field-label">
            English name {form.group_name === 'JDY' && <span className="font-normal text-muted">(optional)</span>}
          </label>
          <input
            id="english_name"
            type="text"
            required={form.group_name === 'BY'}
            value={form.english_name}
            onChange={(e) => setForm({ ...form, english_name: e.target.value })}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="chinese_name" className="field-label">
            Chinese name {form.group_name === 'BY' && <span className="font-normal text-muted">(optional)</span>}
          </label>
          <input
            id="chinese_name"
            type="text"
            required={form.group_name === 'JDY'}
            value={form.chinese_name}
            onChange={(e) => setForm({ ...form, chinese_name: e.target.value })}
            className="field"
          />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {form.group_name === 'BY' && (
          <div>
            <label htmlFor="age" className="field-label">
              Age
            </label>
            <input
              id="age"
              type="number"
              min={1}
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value ? parseInt(e.target.value, 10) : '' })}
              className="field"
            />
          </div>
        )}
        <div>
          <label htmlFor="gender" className="field-label">
            Gender
          </label>
          <select
            id="gender"
            required
            value={form.gender}
            onChange={(e) => setForm({ ...form, gender: e.target.value })}
            className="field"
          >
            <option value="">Select…</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="birthday" className="field-label">
            Birthday <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="birthday"
            type="date"
            value={form.birthday}
            onChange={(e) => setForm({ ...form, birthday: e.target.value })}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="phone" className="field-label">
            Phone <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="phone"
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="field"
            placeholder="+65 9123 4567"
          />
        </div>
      </div>
      <div>
        <label htmlFor="description" className="field-label">
          Description
        </label>
        <textarea
          id="description"
          rows={3}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="field"
        />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="btn btn-secondary"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="btn btn-primary"
        >
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
