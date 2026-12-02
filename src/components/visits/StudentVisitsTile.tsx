import React, { useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { fetchVisits, type VisitRow } from '../../services/visitsDb';
import { visitNeedsAction } from './VisitsPanel';
import { todayISO } from '../../services/scheduling';

/** Dashboard tile: "Student visits today: 3 · Needs your action: 1" → opens Concerns › Student visits. */
export const StudentVisitsTile: React.FC<{ isTl: boolean; onOpen: () => void }> = ({ isTl, onOpen }) => {
  const [visits, setVisits] = useState<VisitRow[] | null>(null);
  useEffect(() => {
    const load = () => void fetchVisits().then((v) => v && setVisits(v));
    load();
    const t = window.setInterval(() => document.visibilityState === 'visible' && load(), 30_000);
    return () => window.clearInterval(t);
  }, []);
  if (!visits) return null;
  const today = todayISO();
  const todayCount = visits.filter((v) => v.date === today && (v.status === 'waiting' || v.status === 'confirmed')).length;
  const action = visits.filter((v) => visitNeedsAction(v)).length;
  if (todayCount === 0 && action === 0) return null; // nothing to do: keep the dashboard calm

  return (
    <button
      type="button"
      data-visits-tile
      onClick={onOpen}
      title={isTl ? 'Buksan ang Pagbisita sa office' : 'Open Student visits'}
      className="w-full mb-5 panel-2026 px-5 py-3 flex items-center gap-4 text-left hover:ring-2 hover:ring-[#007AFF]/30 transition-shadow"
    >
      <CalendarClock className="w-5 h-5 text-[#007AFF] shrink-0" aria-hidden />
      <p className="min-w-0 flex-1 text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
        {isTl ? 'Pagbisita ng estudyante ngayon' : 'Student visits today'}: {todayCount}
        {' · '}
        <span className={action > 0 ? 'text-[#C2410C] dark:text-[#FDBA74]' : ''}>
          {isTl ? 'Kailangan ng aksyon mo' : 'Needs your action'}: {action}
        </span>
      </p>
      <span className="text-xs font-semibold text-[#007AFF] dark:text-[#0A84FF] shrink-0">{isTl ? 'Buksan ›' : 'Open ›'}</span>
    </button>
  );
};
