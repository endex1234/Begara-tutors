import React, { useEffect, useRef, useState } from 'react';
import {
  PenTool,
  Eraser,
  Undo2,
  Trash2,
  Download,
  Send,
  Grid,
  AlignJustify,
  Square,
} from 'lucide-react';

interface WhiteboardPanelProps {
  onSendToHints?: (dataUrl: string) => void;
}

type PaperStyle = 'grid' | 'lined' | 'blank';

const COLORS = [
  { label: 'Teal', value: '#1D4ED8' },
  { label: 'Slate', value: '#0F172A' },
  { label: 'Coral', value: '#C2410C' },
  { label: 'Blue', value: '#1D4ED8' },
];

export const WhiteboardPanel: React.FC<WhiteboardPanelProps> = ({ onSendToHints }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<string[]>([]);

  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState<string>('#1D4ED8');
  const [lineWidth, setLineWidth] = useState<number>(3);
  const [paper, setPaper] = useState<PaperStyle>('grid');
  const [historyLen, setHistoryLen] = useState<number>(0);

  const paintPaper = (ctx: CanvasRenderingContext2D, w: number, h: number, style: PaperStyle) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    if (style === 'grid') {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      for (let x = 28; x < w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 28; y < h; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    } else if (style === 'lined') {
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      for (let y = 36; y < h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = '#FECACA';
      ctx.beginPath();
      ctx.moveTo(56, 0);
      ctx.lineTo(56, h);
      ctx.stroke();
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    paintPaper(ctx, canvas.width, canvas.height, paper);
    historyRef.current = [];
    setHistoryLen(0);
  }, [paper]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const pushSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const snap = canvas.toDataURL('image/png');
      historyRef.current = [...historyRef.current.slice(-14), snap];
      setHistoryLen(historyRef.current.length);
    } catch {
      // Ignore canvas serialization error
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pushSnapshot();
    drawingRef.current = true;
    const pt = getCoords(e);
    lastPointRef.current = pt;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.beginPath();
    ctx.fillStyle = tool === 'eraser' ? '#FFFFFF' : color;
    ctx.arc(pt.x, pt.y, (tool === 'eraser' ? lineWidth * 4 : lineWidth) / 2, 0, Math.PI * 2);
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const prev = lastPointRef.current;
    if (!canvas || !ctx || !prev) return;

    const pt = getCoords(e);
    ctx.strokeStyle = tool === 'eraser' ? '#FFFFFF' : color;
    ctx.lineWidth = tool === 'eraser' ? lineWidth * 4 : lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || historyRef.current.length === 0) return;
    const lastSnap = historyRef.current.pop();
    setHistoryLen(historyRef.current.length);
    if (!lastSnap) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = lastSnap;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    pushSnapshot();
    paintPaper(ctx, canvas.width, canvas.height, paper);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `birhan-whiteboard-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSendSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas || !onSendToHints) return;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    onSendToHints(dataUrl);
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <PenTool className="h-5 w-5 text-[#1D4ED8] dark:text-blue-400" />
            Scratchpad Whiteboard &amp; Homework Check-In
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Work out math steps, draw science diagrams, save a snapshot, or send straight to Homework Hints.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyLen === 0}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Save PNG
          </button>
          {onSendToHints && (
            <button
              type="button"
              onClick={handleSendSnapshot}
              className="inline-flex items-center gap-1 rounded-md bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
            >
              <Send className="h-3.5 w-3.5" />
              Send to Hints
            </button>
          )}
        </div>
      </div>

      {/* Tool Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTool('pen')}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold ${
              tool === 'pen'
                ? 'bg-[#1D4ED8] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            Pen
          </button>
          <button
            type="button"
            onClick={() => setTool('eraser')}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold ${
              tool === 'eraser'
                ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            Eraser
          </button>

          <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

          <div className="flex items-center gap-1.5">
            {COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                title={c.label}
                onClick={() => {
                  setTool('pen');
                  setColor(c.value);
                }}
                className={`h-5 w-5 rounded-full border-2 transition ${
                  color === c.value && tool === 'pen'
                    ? 'border-slate-900 dark:border-white scale-110'
                    : 'border-transparent'
                }`}
                style={{ backgroundColor: c.value }}
              />
            ))}
          </div>

          <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span>Size</span>
            <input
              type="range"
              min={2}
              max={10}
              value={lineWidth}
              onChange={(e) => setLineWidth(Number(e.target.value))}
              className="w-20 accent-[#1D4ED8]"
            />
          </label>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPaper('grid')}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold ${
              paper === 'grid'
                ? 'bg-slate-900 dark:bg-slate-200 text-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <Grid className="h-3 w-3" />
            Grid
          </button>
          <button
            type="button"
            onClick={() => setPaper('lined')}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold ${
              paper === 'lined'
                ? 'bg-slate-900 dark:bg-slate-200 text-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <AlignJustify className="h-3 w-3" />
            Lined
          </button>
          <button
            type="button"
            onClick={() => setPaper('blank')}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold ${
              paper === 'blank'
                ? 'bg-slate-900 dark:bg-slate-200 text-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <Square className="h-3 w-3" />
            Blank
          </button>
        </div>
      </div>

      {/* Canvas wrapper stays pure white like real graph paper for crisp ink visibility in both themes */}
      <div className="overflow-hidden rounded-lg border-2 border-slate-300 dark:border-slate-700 bg-white">
        <canvas
          ref={canvasRef}
          width={960}
          height={420}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block w-full h-auto touch-none cursor-crosshair"
        />
      </div>
    </div>
  );
};
