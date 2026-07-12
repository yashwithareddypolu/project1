import { useRef, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Pencil,
  Paintbrush,
  Square,
  Circle,
  ArrowRight,
  Type,
  Eraser,
  Undo2,
  Redo2,
  Trash2,
  ZoomIn,
  ZoomOut,
  Move,
  Download,
  Palette,
  Minus
} from 'lucide-react';
import { useWhiteboardStore, useAuthStore } from '@/store';
import { useNavigate } from 'react-router-dom';

const tools = [
  { id: 'pen', icon: Pencil, label: 'Pen' },
  { id: 'brush', icon: Paintbrush, label: 'Brush' },
  { id: 'rectangle', icon: Square, label: 'Rectangle' },
  { id: 'circle', icon: Circle, label: 'Circle' },
  { id: 'arrow', icon: ArrowRight, label: 'Arrow' },
  { id: 'text', icon: Type, label: 'Text' },
  { id: 'eraser', icon: Eraser, label: 'Eraser' },
] as const;

const colors = [
  '#000000', '#ffffff', '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899', '#64748b', '#141414'
];

const strokeWidths = [2, 4, 6, 8, 12, 16];

export function WhiteboardPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [lastPoint, setLastPoint] = useState<{ x: number; y: number } | null>(null);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showStrokePicker, setShowStrokePicker] = useState(false);

  const navigate = useNavigate();
  const { user } = useAuthStore();

  const {
    tool,
    color,
    strokeWidth,
    zoom,
    pan,
    setTool,
    setColor,
    setStrokeWidth,
    addAction,
    undo,
    redo,
    clear,
    setZoom,
    setPan
  } = useWhiteboardStore();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    // Set canvas size
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * window.devicePixelRatio;
      canvas.height = rect.height * window.devicePixelRatio;
      context.scale(window.devicePixelRatio, window.devicePixelRatio);
      context.lineCap = 'round';
      context.lineJoin = 'round';
      contextRef.current = context;
    };

    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const getMousePos = (e: React.MouseEvent | React.TouchEvent): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom
    };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const context = contextRef.current;
    if (!context) return;

    const pos = getMousePos(e);
    setLastPoint(pos);

    context.beginPath();
    context.moveTo(pos.x, pos.y);
    context.strokeStyle = tool === 'eraser' ? '#ffffff' : color;
    context.lineWidth = tool === 'eraser' ? strokeWidth * 3 : strokeWidth;
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !contextRef.current) return;

    const context = contextRef.current;
    const pos = getMousePos(e);

    if (tool === 'pen' || tool === 'brush' || tool === 'eraser') {
      context.lineTo(pos.x, pos.y);
      context.stroke();
      setLastPoint(pos);
    }
  };

  const stopDrawing = () => {
    if (isDrawing && lastPoint) {
      addAction({
        action_type: tool,
        action_data: {
          color: tool === 'eraser' ? '#ffffff' : color,
          strokeWidth: tool === 'eraser' ? strokeWidth * 3 : strokeWidth,
          points: [lastPoint]
        }
      });
    }
    setIsDrawing(false);
    setLastPoint(null);
  };

  const handleClear = () => {
    const context = contextRef.current;
    if (!context) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    clear();
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const link = document.createElement('a');
    link.download = 'whiteboard.png';
    link.href = canvas.toDataURL();
    link.click();
  };

  return (
    <div className="h-screen flex flex-col bg-gradient-to-br from-secondary-50 to-primary-50/20 dark:from-secondary-950 dark:to-secondary-900">
      {/* Toolbar */}
      <div className="flex-shrink-0 bg-white/80 dark:bg-secondary-900/80 backdrop-blur-xl border-b border-secondary-200 dark:border-secondary-800 px-4 py-3">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/')}
              className="p-2 rounded-lg hover:bg-secondary-100 dark:hover:bg-secondary-800 text-secondary-600 dark:text-secondary-400"
            >
              <ArrowRight className="w-5 h-5 rotate-180" />
            </button>
            <h1 className="text-lg font-semibold text-secondary-900 dark:text-white">Whiteboard</h1>
          </div>

          <div className="flex items-center gap-1">
            {tools.map((t) => (
              <button
                key={t.id}
                onClick={() => setTool(t.id)}
                className={`whiteboard-tool ${tool === t.id ? 'whiteboard-tool-active' : ''}`}
                title={t.label}
              >
                <t.icon className="w-5 h-5" />
              </button>
            ))}

            <div className="w-px h-6 bg-secondary-300 dark:bg-secondary-700 mx-2" />

            {/* Color picker */}
            <div className="relative">
              <button
                onClick={() => setShowColorPicker(!showColorPicker)}
                className="whiteboard-tool flex items-center gap-1"
              >
                <div
                  className="w-5 h-5 rounded-full border-2 border-secondary-300"
                  style={{ backgroundColor: color }}
                />
              </button>
              {showColorPicker && (
                <div className="absolute top-full left-0 mt-2 p-2 bg-white dark:bg-secondary-800 rounded-lg shadow-lg border border-secondary-200 dark:border-secondary-700 grid grid-cols-6 gap-1 z-10">
                  {colors.map((c) => (
                    <button
                      key={c}
                      onClick={() => {
                        setColor(c);
                        setShowColorPicker(false);
                      }}
                      className={`w-6 h-6 rounded-full border-2 ${color === c ? 'border-primary-500' : 'border-secondary-300'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Stroke width */}
            <div className="relative">
              <button
                onClick={() => setShowStrokePicker(!showStrokePicker)}
                className="whiteboard-tool"
              >
                <Minus className="w-5 h-5" style={{ strokeWidth }} />
              </button>
              {showStrokePicker && (
                <div className="absolute top-full left-0 mt-2 p-2 bg-white dark:bg-secondary-800 rounded-lg shadow-lg border border-secondary-200 dark:border-secondary-700 z-10">
                  {strokeWidths.map((sw) => (
                    <button
                      key={sw}
                      onClick={() => {
                        setStrokeWidth(sw);
                        setShowStrokePicker(false);
                      }}
                      className={`block w-24 h-8 flex items-center justify-center ${strokeWidth === sw ? 'bg-primary-100 dark:bg-primary-900/30' : 'hover:bg-secondary-100 dark:hover:bg-secondary-700'}`}
                    >
                      <div className="w-16 h-px bg-current rounded" style={{ height: sw }} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="w-px h-6 bg-secondary-300 dark:bg-secondary-700 mx-2" />

            <button onClick={undo} className="whiteboard-tool" title="Undo">
              <Undo2 className="w-5 h-5" />
            </button>
            <button onClick={redo} className="whiteboard-tool" title="Redo">
              <Redo2 className="w-5 h-5" />
            </button>

            <div className="w-px h-6 bg-secondary-300 dark:bg-secondary-700 mx-2" />

            <button onClick={handleClear} className="whiteboard-tool text-error-500" title="Clear all">
              <Trash2 className="w-5 h-5" />
            </button>

            <button onClick={handleDownload} className="whiteboard-tool" title="Download">
              <Download className="w-5 h-5" />
            </button>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setZoom(zoom - 0.25)}
              className="p-2 rounded-lg hover:bg-secondary-100 dark:hover:bg-secondary-800 text-secondary-600 dark:text-secondary-400"
            >
              <ZoomOut className="w-5 h-5" />
            </button>
            <span className="text-sm text-secondary-600 dark:text-secondary-400 w-12 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom(zoom + 0.25)}
              className="p-2 rounded-lg hover:bg-secondary-100 dark:hover:bg-secondary-800 text-secondary-600 dark:text-secondary-400"
            >
              <ZoomIn className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 relative overflow-hidden">
        <canvas
          ref={canvasRef}
          className="w-full h-full bg-white cursor-crosshair touch-none"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0'
          }}
        />

        {/* Pan indicator */}
        <div className="absolute bottom-4 left-4 flex items-center gap-2 px-3 py-2 bg-white/80 dark:bg-secondary-800/80 backdrop-blur rounded-lg text-sm text-secondary-600 dark:text-secondary-400">
          <Move className="w-4 h-4" />
          Drag to pan (Space + drag)
        </div>
      </div>
    </div>
  );
}
