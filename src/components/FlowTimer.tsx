import { Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

type TimerPreset = { label: string; minutes: number };

const PRESETS: TimerPreset[] = [
  { label: '25m Sprint', minutes: 25 },
  { label: '50m Deep', minutes: 50 },
  { label: '10m Break', minutes: 10 },
];

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.14);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.14 + 0.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.75);
    });
  } catch {
    // Audio playback optional
  }
}

export function FlowTimer() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(PRESETS[0].minutes * 60);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      return;
    }

    intervalRef.current = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playSoftChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [running]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const cyclePreset = () => {
    const next = (presetIdx + 1) % PRESETS.length;
    setPresetIdx(next);
    setRunning(false);
    setSecondsLeft(PRESETS[next].minutes * 60);
  };

  const reset = () => {
    setRunning(false);
    setSecondsLeft(PRESETS[presetIdx].minutes * 60);
  };

  return (
    <div
      className="flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-xs whitespace-nowrap"
      style={{
        borderColor: running ? 'var(--accent)' : 'var(--border-subtle)',
        backgroundColor: running ? 'var(--accent-soft)' : 'var(--bg-elevated)',
      }}
      title="Deep-Work Flow Timer (click preset to switch)"
    >
      <button
        type="button"
        onClick={cyclePreset}
        className="flex items-center gap-1 font-code text-[11px] transition-colors hover:opacity-80 cursor-pointer whitespace-nowrap"
        style={{ color: 'var(--text-secondary)' }}
      >
        <Timer className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
        <span className="hidden lg:inline">{PRESETS[presetIdx].label}</span>
      </button>

      <span
        className="font-code font-semibold tabular-nums px-1"
        style={{ color: running ? 'var(--accent-text)' : 'var(--text-primary)' }}
      >
        {mins}:{secs}
      </span>

      <button
        type="button"
        onClick={() => setRunning((r) => !r)}
        className="rounded p-0.5 hover:bg-black/15 cursor-pointer"
        style={{ color: 'var(--text-primary)' }}
        aria-label={running ? 'Pause timer' : 'Start timer'}
      >
        {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      </button>

      <button
        type="button"
        onClick={reset}
        className="rounded p-0.5 hover:bg-black/15 cursor-pointer"
        style={{ color: 'var(--text-muted)' }}
        aria-label="Reset timer"
      >
        <RotateCcw className="h-3 w-3" />
      </button>
    </div>
  );
}
