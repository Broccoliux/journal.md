import { Circle, Eraser, Minus, PenTool, Square, Trash2, Undo2, X } from 'lucide-react';
import { useRef, useState } from 'react';

type Tool = 'pen' | 'line' | 'rect' | 'circle' | 'eraser';

interface DrawShape {
  id: string;
  tool: Tool;
  color: string;
  strokeWidth: number;
  points?: Array<{ x: number; y: number }>;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
}

const SWATCHES = ['#f59e0b', '#eceef4', '#34d399', '#60a5fa', '#f472b6', '#c084fc'];

interface SketchModalProps {
  open: boolean;
  onClose: () => void;
  onSaveSvg: (svg: string) => Promise<void>;
}

export function SketchModal({ open, onClose, onSaveSvg }: SketchModalProps) {
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(SWATCHES[0]);
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [shapes, setShapes] = useState<DrawShape[]>([]);
  const [draft, setDraft] = useState<DrawShape | null>(null);
  const [saving, setSaving] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  if (!open) return null;

  const getCoords = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * 760),
      y: Math.round(((e.clientY - rect.top) / rect.height) * 420),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCoords(e);
    const id = Math.random().toString(36).slice(2, 8);
    if (tool === 'pen' || tool === 'eraser') {
      setDraft({
        id,
        tool,
        color: tool === 'eraser' ? '#12141b' : color,
        strokeWidth: tool === 'eraser' ? 16 : strokeWidth,
        points: [pt],
      });
    } else {
      setDraft({
        id,
        tool,
        color,
        strokeWidth,
        x1: pt.x,
        y1: pt.y,
        x2: pt.x,
        y2: pt.y,
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draft) return;
    const pt = getCoords(e);
    if (draft.tool === 'pen' || draft.tool === 'eraser') {
      setDraft({ ...draft, points: [...(draft.points ?? []), pt] });
    } else {
      setDraft({ ...draft, x2: pt.x, y2: pt.y });
    }
  };

  const handlePointerUp = () => {
    if (!draft) return;
    setShapes((prev) => [...prev, draft]);
    setDraft(null);
  };

  const renderShape = (s: DrawShape) => {
    if ((s.tool === 'pen' || s.tool === 'eraser') && s.points && s.points.length > 0) {
      const d = s.points
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
        .join(' ');
      return (
        <path
          key={s.id}
          d={d}
          fill="none"
          stroke={s.color}
          strokeWidth={s.strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    }
    if (s.tool === 'line' && s.x1 !== undefined && s.y1 !== undefined && s.x2 !== undefined && s.y2 !== undefined) {
      return (
        <line
          key={s.id}
          x1={s.x1}
          y1={s.y1}
          x2={s.x2}
          y2={s.y2}
          stroke={s.color}
          strokeWidth={s.strokeWidth}
          strokeLinecap="round"
        />
      );
    }
    if (s.tool === 'rect' && s.x1 !== undefined && s.y1 !== undefined && s.x2 !== undefined && s.y2 !== undefined) {
      const x = Math.min(s.x1, s.x2);
      const y = Math.min(s.y1, s.y2);
      const w = Math.abs(s.x2 - s.x1);
      const h = Math.abs(s.y2 - s.y1);
      return (
        <rect
          key={s.id}
          x={x}
          y={y}
          width={w}
          height={h}
          rx={6}
          fill="none"
          stroke={s.color}
          strokeWidth={s.strokeWidth}
        />
      );
    }
    if (s.tool === 'circle' && s.x1 !== undefined && s.y1 !== undefined && s.x2 !== undefined && s.y2 !== undefined) {
      const r = Math.round(Math.hypot(s.x2 - s.x1, s.y2 - s.y1));
      return (
        <circle
          key={s.id}
          cx={s.x1}
          cy={s.y1}
          r={r}
          fill="none"
          stroke={s.color}
          strokeWidth={s.strokeWidth}
        />
      );
    }
    return null;
  };

  const handleSave = async () => {
    if (!svgRef.current || shapes.length === 0) return;
    setSaving(true);
    try {
      const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('viewBox', '0 0 760 420');
      clone.removeAttribute('class');
      clone.removeAttribute('style');
      await onSaveSvg(clone.outerHTML);
      setShapes([]);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div
        className="w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2">
            <PenTool className="h-4 w-4" style={{ color: 'var(--accent-text)' }} />
            <span className="font-semibold text-sm">Creative Vector Sketchpad</span>
            <span className="font-code text-xs" style={{ color: 'var(--text-muted)' }}>
              Saves as clean .svg asset
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-white/10 cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'pen', icon: PenTool, label: 'Freehand' },
                { id: 'line', icon: Minus, label: 'Line' },
                { id: 'rect', icon: Square, label: 'Box' },
                { id: 'circle', icon: Circle, label: 'Circle' },
                { id: 'eraser', icon: Eraser, label: 'Eraser' },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTool(item.id)}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {SWATCHES.map((sw) => (
              <button
                key={sw}
                type="button"
                onClick={() => {
                  setColor(sw);
                  if (tool === 'eraser') setTool('pen');
                }}
                className="h-5 w-5 rounded-full border-2 transition-transform hover:scale-110 cursor-pointer"
                style={{
                  backgroundColor: sw,
                  borderColor: color === sw ? '#ffffff' : 'transparent',
                }}
                aria-label={`Color ${sw}`}
              />
            ))}

            <select
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(Number(e.target.value))}
              className="ml-2 rounded-md border px-2 py-1 text-xs font-code"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <option value={2}>2px</option>
              <option value={3}>3px</option>
              <option value={5}>5px</option>
              <option value={8}>8px</option>
            </select>

            <button
              type="button"
              onClick={() => setShapes((prev) => prev.slice(0, -1))}
              disabled={shapes.length === 0}
              className="rounded-lg p-1.5 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
              title="Undo"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShapes([])}
              disabled={shapes.length === 0}
              className="rounded-lg p-1.5 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
              title="Clear canvas"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-4">
          <svg
            ref={svgRef}
            viewBox="0 0 760 420"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="w-full aspect-[760/420] rounded-xl border cursor-crosshair touch-none"
            style={{
              backgroundColor: '#12141b',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <defs>
              <pattern id="dotgrid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1" fill="#282d3d" />
              </pattern>
            </defs>
            <rect width="760" height="420" fill="#12141b" />
            <rect width="760" height="420" fill="url(#dotgrid)" />
            {shapes.map(renderShape)}
            {draft && renderShape(draft)}
          </svg>
        </div>

        <div
          className="flex items-center justify-end gap-2 border-t px-4 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border px-3.5 py-1.5 text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={shapes.length === 0 || saving}
            onClick={handleSave}
            className="rounded-lg px-4 py-1.5 text-xs font-semibold text-black disabled:opacity-40 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {saving ? 'Saving SVG…' : 'Insert Sketch into Entry'}
          </button>
        </div>
      </div>
    </div>
  );
}
