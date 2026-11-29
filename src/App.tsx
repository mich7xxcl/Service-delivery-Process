import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Maximize2,
  RotateCcw,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DepartmentMatrixView } from './components/DepartmentMatrixView';
import { NodeInspector } from './components/NodeInspector';
import { PhaseIndexView } from './components/PhaseIndexView';
import { ProcessDiagram } from './components/ProcessDiagram';
import {
  DIAGRAM_HEIGHT,
  DIAGRAM_WIDTH,
  PHASES,
  PROCESS_NODES,
  PhaseId,
  SWIMLANES,
  SwimlaneId,
} from './data/processData';

type ActiveTab = 'diagram' | 'phases' | 'matrix';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('diagram');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activePhaseFilter, setActivePhaseFilter] = useState<PhaseId | null>(null);
  const [activeLaneFilter, setActiveLaneFilter] = useState<SwimlaneId | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [zoom, setZoom] = useState(0.82);
  const [pan, setPan] = useState({ x: 24, y: 16 });

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const selectedNode = selectedNodeId
    ? PROCESS_NODES.find((n) => n.id === selectedNodeId) ?? null
    : null;

  const fitToViewport = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const padding = 28;
    const availW = Math.max(200, rect.width - padding * 2);
    const availH = Math.max(200, rect.height - padding * 2);
    const scale = Math.min(availW / DIAGRAM_WIDTH, availH / DIAGRAM_HEIGHT, 1.15);
    const clampedZoom = Math.max(0.42, Number(scale.toFixed(3)));

    const scaledW = DIAGRAM_WIDTH * clampedZoom;
    const scaledH = DIAGRAM_HEIGHT * clampedZoom;

    setZoom(clampedZoom);
    setPan({
      x: Math.round((rect.width - scaledW) / 2),
      y: Math.round((rect.height - scaledH) / 2),
    });
  }, []);

  useEffect(() => {
    if (activeTab !== 'diagram') return;
    const frame = requestAnimationFrame(() => {
      fitToViewport();
    });
    return () => cancelAnimationFrame(frame);
  }, [activeTab, fitToViewport]);

  useEffect(() => {
    const handleResize = () => {
      if (activeTab === 'diagram') {
        fitToViewport();
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [activeTab, fitToViewport]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedNodeId(null);
        setActivePhaseFilter(null);
        setActiveLaneFilter(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleTogglePhaseFilter = useCallback((phaseId: PhaseId) => {
    setActivePhaseFilter((prev) => (prev === phaseId ? null : phaseId));
  }, []);

  const handleToggleLaneFilter = useCallback((laneId: SwimlaneId) => {
    setActiveLaneFilter((prev) => (prev === laneId ? null : laneId));
  }, []);

  const handleClearFilters = useCallback(() => {
    setSelectedNodeId(null);
    setActivePhaseFilter(null);
    setActiveLaneFilter(null);
    setSearchQuery('');
  }, []);

  const handleSelectAndOpenDiagram = useCallback((nodeId: string) => {
    setSelectedNodeId(nodeId);
    setActivePhaseFilter(null);
    setActiveLaneFilter(null);
    setActiveTab('diagram');
  }, []);

  const handleStepZoom = useCallback(
    (direction: 'in' | 'out') => {
      const el = viewportRef.current;
      const factor = direction === 'in' ? 1.18 : 1 / 1.18;
      const nextZoom = Math.min(2.6, Math.max(0.45, Number((zoom * factor).toFixed(3))));
      if (!el) {
        setZoom(nextZoom);
        return;
      }
      const rect = el.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const ratio = nextZoom / zoom;
      setZoom(nextZoom);
      setPan({
        x: cx - (cx - pan.x) * ratio,
        y: cy - (cy - pan.y) * ratio,
      });
    },
    [zoom, pan]
  );

  const handleExportSvg = useCallback(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const rawSvg = serializer.serializeToString(svgEl);
    const fullSvg = `<?xml version="1.0" encoding="UTF-8"?>\n${rawSvg}`;
    const blob = new Blob([fullSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'service-delivery-process-map.svg';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }, []);

  const activePhaseLabel = activePhaseFilter
    ? PHASES.find((p) => p.id === activePhaseFilter)?.label
    : null;
  const activeLaneLabel = activeLaneFilter
    ? SWIMLANES.find((l) => l.id === activeLaneFilter)?.label
    : null;
  const hasFilters = Boolean(
    selectedNodeId || activePhaseFilter || activeLaneFilter || searchQuery.trim().length > 0
  );

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* Top Navigation Bar (Strict 3-zone contract) */}
      <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('diagram');
          }}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
        >
          Service Delivery Process Map
        </a>

        <nav aria-label="Primary" className="flex items-center gap-6 text-sm font-medium">
          <button
            type="button"
            onClick={() => setActiveTab('diagram')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              activeTab === 'diagram'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Full Diagram
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('phases')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              activeTab === 'phases'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Phase Index
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('matrix')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              activeTab === 'matrix'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Department Matrix
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={handleExportSvg}
            disabled={activeTab !== 'diagram'}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export SVG</span>
          </button>
        </div>
      </header>

      {/* Workspace Toolbar (Diagram Mode) */}
      {activeTab === 'diagram' && (
        <div className="shrink-0 bg-white border-b border-slate-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
          {/* Left: Search & Active Context */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find step or gate..."
                aria-label="Find workflow step"
                className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {hasFilters ? (
              <div className="flex items-center gap-2 text-xs text-slate-600 min-w-0">
                {activePhaseLabel && (
                  <>
                    <span className="truncate">Phase: {activePhaseLabel}</span>
                    {(activeLaneLabel || selectedNode) && <span aria-hidden="true">·</span>}
                  </>
                )}
                {activeLaneLabel && (
                  <>
                    <span className="truncate">Lane: {activeLaneLabel}</span>
                    {selectedNode && <span aria-hidden="true">·</span>}
                  </>
                )}
                {selectedNode && (
                  <span className="truncate font-medium text-slate-900">
                    Selected: {selectedNode.label}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-medium whitespace-nowrap shrink-0 ml-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            ) : (
              <p className="hidden lg:block text-xs text-slate-500">
                Click any step, phase header, or department lane to trace dependencies.
              </p>
            )}
          </div>

          {/* Right: Legend & Zoom Controls */}
          <div className="flex items-center gap-5 shrink-0">
            <div className="hidden xl:flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#84AC46] inline-block" />
                Start
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2.5 rounded-sm bg-[#4A7BB5] inline-block" />
                Process
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#704C91] rotate-45 inline-block" />
                Decision
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs border border-slate-700 bg-white inline-block" />
                E-Portal DB
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#C0504D] inline-block" />
                End
              </span>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => handleStepZoom('out')}
                aria-label="Zoom out"
                className="p-1.5 rounded-md text-slate-700 hover:bg-white hover:text-slate-900 transition-colors"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-xs font-mono tabular-nums text-slate-700 min-w-[48px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => handleStepZoom('in')}
                aria-label="Zoom in"
                className="p-1.5 rounded-md text-slate-700 hover:bg-white hover:text-slate-900 transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={fitToViewport}
                aria-label="Fit diagram to screen"
                title="Fit to screen"
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-white hover:text-slate-900 rounded-md transition-colors whitespace-nowrap"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Fit</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 flex overflow-hidden">
        {activeTab === 'diagram' && (
          <>
            <div ref={viewportRef} className="flex-1 min-w-0 h-full">
              <ProcessDiagram
                selectedNodeId={selectedNodeId}
                onSelectNode={setSelectedNodeId}
                activePhaseFilter={activePhaseFilter}
                onTogglePhaseFilter={handleTogglePhaseFilter}
                activeLaneFilter={activeLaneFilter}
                onToggleLaneFilter={handleToggleLaneFilter}
                searchQuery={searchQuery}
                zoom={zoom}
                onZoomChange={setZoom}
                pan={pan}
                onPanChange={setPan}
                onFitView={fitToViewport}
                svgRef={svgRef}
              />
            </div>

            {selectedNode && (
              <NodeInspector
                node={selectedNode}
                onClose={() => setSelectedNodeId(null)}
                onSelectNode={(id) => setSelectedNodeId(id)}
              />
            )}
          </>
        )}

        {activeTab === 'phases' && (
          <div className="flex-1 min-w-0 h-full">
            <PhaseIndexView onSelectAndOpenDiagram={handleSelectAndOpenDiagram} />
          </div>
        )}

        {activeTab === 'matrix' && (
          <div className="flex-1 min-w-0 h-full">
            <DepartmentMatrixView onSelectAndOpenDiagram={handleSelectAndOpenDiagram} />
          </div>
        )}
      </main>
    </div>
  );
}
