/**
 * New Case, Step 1: the selected students (chips) and the student list.
 * Rows are memoized, so typing in Step 2 (story, place, time) never re-draws the list.
 */
import React, { memo } from 'react';
import { Check, X } from 'lucide-react';
import type { StudentRecord } from '../../data/stage3MockData';

type Toggle = (studentNumber: string) => void;

const Row = memo(function Row({ stu, checked, onToggle, isTl }: { stu: StudentRecord; checked: boolean; onToggle: Toggle; isTl: boolean }) {
  const hasRecord = stu.majorOffenseCount > 0 || stu.minorOffenseCount > 0;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onToggle(stu.studentNumber)}
      className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#007AFF] ${
        checked ? 'bg-[#EAF3FF] dark:bg-[#1E3A5F]/60' : 'hover:bg-[#F5F7FB] dark:hover:bg-[#13203B]'
      }`}
    >
      <span className="flex items-center gap-3 min-w-0">
        <span
          className={`w-5 h-5 shrink-0 rounded-md flex items-center justify-center border ${
            checked ? 'bg-[#007AFF] border-[#007AFF] text-white' : 'border-[#94A8D0] bg-white dark:bg-transparent'
          }`}
        >
          {checked && <Check className="w-3.5 h-3.5" strokeWidth={3} aria-hidden />}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-[#1D1D1F] dark:text-white leading-snug truncate">{stu.fullName}</span>
          <span className="block text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] truncate">
            #{stu.studentNumber} · {stu.gradeSection}
          </span>
        </span>
      </span>
      {hasRecord && (
        <span
          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 ${
            stu.majorOffenseCount > 0
              ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
              : stu.minorOffenseCount >= 2
              ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
              : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#A1A1A6]'
          }`}
          title={isTl ? 'Mga dating case ng estudyante' : "Student's past cases"}
        >
          {stu.majorOffenseCount > 0 ? `${stu.majorOffenseCount} ${isTl ? 'malubha' : 'serious'}` : `${stu.minorOffenseCount} minor`}
        </span>
      )}
    </button>
  );
});

/** Chips of the picked students, each with a remove button. */
export const SelectedChips = memo(function SelectedChips({ picked, onToggle, isTl }: { picked: StudentRecord[]; onToggle: Toggle; isTl: boolean }) {
  if (picked.length === 0) {
    return (
      <p className="text-[12px] text-[#6E6E73] dark:text-[#A1A1A6]">
        {isTl ? 'Wala pang napili. Hanapin at i-check ang estudyante sa ibaba.' : 'No one picked yet. Search and tick the student below.'}
      </p>
    );
  }
  return (
    <div className="flex flex-wrap gap-1.5" aria-label={isTl ? 'Mga napili' : 'Picked students'}>
      {picked.map((s) => (
        <span key={s.studentNumber} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-[#007AFF] text-white text-[12px] font-semibold max-w-full">
          <span className="truncate">{s.fullName}</span>
          <span className="opacity-80 font-normal">#{s.studentNumber}</span>
          <button
            type="button"
            onClick={() => onToggle(s.studentNumber)}
            aria-label={isTl ? `Alisin si ${s.fullName}` : `Remove ${s.fullName}`}
            className="ml-0.5 w-5 h-5 rounded-full inline-flex items-center justify-center hover:bg-white/20 outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="w-3.5 h-3.5" aria-hidden />
          </button>
        </span>
      ))}
    </div>
  );
});

/** The list (max 50 rows drawn; picked ones first). */
export const StudentPickList = memo(function StudentPickList({
  rows, selected, total, query, onToggle, isTl,
}: { rows: StudentRecord[]; selected: ReadonlySet<string>; total: number; query: string; onToggle: Toggle; isTl: boolean }) {
  return (
    <div className="min-h-0 flex-initial max-h-[290px] xl:max-h-none overflow-y-auto clean-scroll divide-y divide-[#E5E5EA] dark:divide-[#38383A] rounded-xl border border-[#E5E5EA] dark:border-[#38383A]">
      {rows.map((stu) => (
        <Row key={stu.studentNumber} stu={stu} checked={selected.has(stu.studentNumber)} onToggle={onToggle} isTl={isTl} />
      ))}
      {total === 0 && (
        <p className="px-4 py-6 text-center text-[13px] text-[#6E6E73] dark:text-[#A1A1A6]">
          {isTl
            ? `Walang tugma sa "${query}". Subukan ang ibang spelling o ang student no.`
            : `No student matches "${query}". Try another spelling or the student no.`}
        </p>
      )}
      {total > rows.length && (
        <p className="px-4 py-2.5 text-center text-[12px] text-[#6E6E73] dark:text-[#A1A1A6] bg-[#F8FAFE] dark:bg-[#2C2C2E]">
          {isTl
            ? `Ipinapakita ang ${rows.length} sa ${total}. Mag-type ng pangalan para mahanap ang iba.`
            : `Showing ${rows.length} of ${total}. Type a name to find the others.`}
        </p>
      )}
    </div>
  );
});
