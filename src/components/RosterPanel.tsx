import { useRef, useState } from 'react';
import { Check, X as XIcon, CalendarOff, AlertTriangle, Lock } from 'lucide-react';
import { displayName } from '../utils/students';
import { formatTime } from '../utils/dates';
import type { Student } from '../types';

// 'yes' is here / expected, 'no' is the resting state of an unmarked student.
export type RosterMark = 'yes' | 'excused' | 'no';

export interface RosterPanelRow {
  student: Student;
  mark: RosterMark;
  check_in_timestamp?: string | null;
  notes: string;
}

interface RosterPanelProps {
  title?: string;
  rows: RosterPanelRow[];
  // What is being marked ("attendance", "forecast") and the word for each mark.
  subject: string;
  markLabels: Record<RosterMark, string>;
  reasonLabels: Record<'excused' | 'no', string>;
  onCycle: (studentId: string) => void;
  onNotesChange: (studentId: string, value: string) => void;
  emptyMessage?: string;
  locked?: boolean;
  // Student IDs to call out as "said yes on the forecast, not here": the only
  // red on the screen, so it reads at a glance.
  flaggedIds?: Set<string>;
}

const MARK_STYLE: Record<RosterMark, string> = {
  yes: 'bg-accent text-accent-ink',
  excused: 'bg-info text-accent-ink',
  no: 'border border-edge bg-surface text-muted',
};
const MARK_ICON = { yes: Check, excused: CalendarOff, no: XIcon };
const WORD_STYLE: Record<RosterMark, string> = { yes: 'text-accent', excused: 'text-info', no: 'text-muted' };

// The register: one line per student, the whole line is the control.
// Attendance and Forecast both mark people on it.
export function RosterPanel({
  title,
  rows,
  subject,
  markLabels,
  reasonLabels,
  onCycle,
  onNotesChange,
  emptyMessage = 'No students match',
  locked = false,
  flaggedIds,
}: RosterPanelProps) {
  // The reason field stays folded until it is asked for or has something in
  // it; one under every unmarked student hid most of the roster.
  const [reasonOpen, setReasonOpen] = useState<ReadonlySet<string>>(new Set());
  const openReason = (id: string) => setReasonOpen((prev) => new Set(prev).add(id));
  // Set by a tap on "Reason" only, so a field that merely reappears never takes focus.
  const focusNext = useRef<string | null>(null);

  return (
    <section className="min-w-0 flex-1">
      {title && (
        <div className="flex items-baseline justify-between px-1 pb-2">
          <h2>{title}</h2>
          <span className="text-sm text-muted">{rows.length} students</span>
        </div>
      )}
      <div className="panel overflow-hidden">
        {rows.length === 0 ? (
          <p className="px-4 py-8 text-sm text-muted">{emptyMessage}</p>
        ) : (
          <ul className="rows">
            {rows.map(({ student, mark, check_in_timestamp, notes }) => {
              const name = displayName(student);
              const flagged = flaggedIds?.has(student.id) ?? false;
              const showReason = mark !== 'yes' && (!!notes || (!locked && reasonOpen.has(student.id)));
              const Icon = MARK_ICON[mark];
              return (
                <li key={student.id} className={flagged ? 'bg-danger-soft' : undefined}>
                  <div className="flex items-center pr-2">
                    <button
                      type="button"
                      onClick={() => onCycle(student.id)}
                      disabled={locked}
                      aria-label={`Toggle ${subject} for ${name}, now ${markLabels[mark]}`}
                      className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-3 text-left -outline-offset-2 transition-colors enabled:hover:bg-paper-2 enabled:active:bg-paper-3 disabled:cursor-not-allowed"
                    >
                      <span className={`flex h-9 w-9 flex-none items-center justify-center rounded-pill ${MARK_STYLE[mark]}`}>
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block font-medium leading-snug [word-break:keep-all] ${flagged ? 'text-danger' : 'text-ink'}`}>{name}</span>
                        <span className="flex flex-wrap gap-x-3 text-sm leading-snug text-muted">
                          {student.level && <span>{student.level}</span>}
                          {check_in_timestamp && <span>Checked in {formatTime(check_in_timestamp)}</span>}
                        </span>
                        {flagged && (
                          <span className="mt-0.5 flex items-center gap-1 text-sm font-medium leading-snug text-danger">
                            <AlertTriangle className="h-3.5 w-3.5 flex-none" />
                            Said yes on Forecast, no-show
                          </span>
                        )}
                      </span>
                      <span className={`flex-none px-1 text-sm font-medium ${WORD_STYLE[mark]}`}>{markLabels[mark]}</span>
                    </button>
                    {locked ? (
                      <Lock className="mx-2 h-4 w-4 flex-none text-muted" aria-hidden="true" />
                    ) : (
                      mark !== 'yes' &&
                      !showReason && (
                        <button
                          type="button"
                          onClick={() => {
                            focusNext.current = student.id;
                            openReason(student.id);
                          }}
                          className="btn btn-quiet underline decoration-edge underline-offset-4"
                          aria-label={`Add a reason for ${name}`}
                        >
                          Reason
                        </button>
                      )
                    )}
                  </div>
                  {showReason && (
                    <div className="px-3 pb-3 pl-[60px]">
                      <input
                        type="text"
                        name={`reason-${student.id}`}
                        ref={(el) => {
                          if (el && focusNext.current === student.id) {
                            focusNext.current = null;
                            el.focus();
                          }
                        }}
                        value={notes}
                        onFocus={() => openReason(student.id)}
                        onChange={(e) => onNotesChange(student.id, e.target.value)}
                        readOnly={locked}
                        aria-label={`Reason for ${name}`}
                        placeholder={reasonLabels[mark]}
                        className="field"
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
