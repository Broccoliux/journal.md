import type { EnergyLevel, FlowState } from '@shared/types';
import { Flame, Sparkles, Trophy } from 'lucide-react';
import { useMemo } from 'react';

interface HeatmapPoint {
  date: string;
  wordCount: number;
  energy: EnergyLevel;
  flow: FlowState;
}

interface HeatmapCalendarProps {
  heatmap: HeatmapPoint[];
  selectedDate: string;
  today: string;
  currentStreak: number;
  longestStreak: number;
  totalShipped: number;
  onSelectDate: (date: string) => void;
}

function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

export function HeatmapCalendar({
  heatmap,
  selectedDate,
  today,
  currentStreak,
  longestStreak,
  totalShipped,
  onSelectDate,
}: HeatmapCalendarProps) {
  const pointMap = useMemo(() => {
    const map = new Map<string, HeatmapPoint>();
    for (const p of heatmap) map.set(p.date, p);
    return map;
  }, [heatmap]);

  // Build 14 weeks (98 days) ending today, grouped in 7-day columns
  const weeks = useMemo(() => {
    const totalDays = 14 * 7;
    const endDt = new Date(`${today}T00:00:00Z`);
    const endDow = endDt.getUTCDay(); // 0=Sun..6=Sat
    const gridEnd = addDays(today, 6 - endDow);
    const gridStart = addDays(gridEnd, -(totalDays - 1));

    const cols: Array<Array<{ date: string; point?: HeatmapPoint; isFuture: boolean }>> = [];
    for (let w = 0; w < 14; w++) {
      const col: Array<{ date: string; point?: HeatmapPoint; isFuture: boolean }> = [];
      for (let d = 0; d < 7; d++) {
        const dtStr = addDays(gridStart, w * 7 + d);
        col.push({
          date: dtStr,
          point: pointMap.get(dtStr),
          isFuture: dtStr > today,
        });
      }
      cols.push(col);
    }
    return cols;
  }, [pointMap, today]);

  const getCellStyle = (point: HeatmapPoint | undefined, isSelected: boolean, isFuture: boolean) => {
    if (isFuture) {
      return {
        backgroundColor: 'transparent',
        borderColor: 'transparent',
      };
    }
    if (!point) {
      return {
        backgroundColor: 'var(--bg-elevated)',
        borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
      };
    }

    const intensity =
      point.wordCount > 220 ? 1 : point.wordCount > 110 ? 0.72 : point.wordCount > 40 ? 0.48 : 0.3;

    return {
      backgroundColor: `color-mix(in srgb, var(--accent) ${Math.round(intensity * 100)}%, var(--bg-elevated))`,
      borderColor: isSelected ? 'var(--text-primary)' : 'transparent',
    };
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-3 gap-1.5 text-center">
        <div
          className="rounded-lg border px-1.5 py-1.5"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            <Flame className="h-3 w-3" style={{ color: 'var(--accent-text)' }} />
            Streak
          </div>
          <div className="font-code text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            {currentStreak}d
          </div>
        </div>
        <div
          className="rounded-lg border px-1.5 py-1.5"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            <Trophy className="h-3 w-3" style={{ color: 'var(--accent-text)' }} />
            Best
          </div>
          <div className="font-code text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            {longestStreak}d
          </div>
        </div>
        <div
          className="rounded-lg border px-1.5 py-1.5"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            <Sparkles className="h-3 w-3" style={{ color: 'var(--accent-text)' }} />
            Shipped
          </div>
          <div className="font-code text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            {totalShipped}
          </div>
        </div>
      </div>

      <div
        className="rounded-xl border p-2.5"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="mb-1.5 flex items-center justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <span className="font-code uppercase tracking-wider">98-Day Rhythm</span>
          <span className="font-code">{heatmap.length} logs</span>
        </div>
        <div className="grid grid-cols-14 gap-1">
          {weeks.map((col, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1">
              {col.map((cell) => {
                const isSelected = cell.date === selectedDate;
                return (
                  <button
                    key={cell.date}
                    type="button"
                    disabled={cell.isFuture}
                    onClick={() => onSelectDate(cell.date)}
                    title={
                      cell.isFuture
                        ? cell.date
                        : cell.point
                          ? `${cell.date} · ${cell.point.wordCount} words · Energy ${cell.point.energy}/5`
                          : `${cell.date} · No entry yet`
                    }
                    className="h-2.5 w-full rounded-[3px] border transition-transform hover:scale-125 disabled:pointer-events-none cursor-pointer"
                    style={getCellStyle(cell.point, isSelected, cell.isFuture)}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
