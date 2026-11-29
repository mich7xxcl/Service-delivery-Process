import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DIAGRAM_HEIGHT,
  DIAGRAM_WIDTH,
  HEADER_HEIGHT,
  LANE_COL_WIDTH,
  PHASES,
  PROCESS_EDGES,
  PROCESS_NODES,
  PhaseId,
  ProcessEdge,
  ProcessNode,
  SWIMLANES,
  SwimlaneId,
} from '../data/processData';

interface ProcessDiagramProps {
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  activePhaseFilter: PhaseId | null;
  onTogglePhaseFilter: (phaseId: PhaseId) => void;
  activeLaneFilter: SwimlaneId | null;
  onToggleLaneFilter: (laneId: SwimlaneId) => void;
  searchQuery: string;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  pan: { x: number; y: number };
  onPanChange: (pan: { x: number; y: number }) => void;
  onFitView: () => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
}

function buildPolylinePoints(points: Array<[number, number]>): string {
  return points.map(([x, y]) => `${x},${y}`).join(' ');
}

function getDiamondPoints(node: ProcessNode): string {
  const cx = node.x + node.width / 2;
  const cy = node.y + node.height / 2;
  const rx = node.width / 2;
  const ry = node.height / 2;
  return `${cx},${cy - ry} ${cx + rx},${cy} ${cx},${cy + ry} ${cx - rx},${cy}`;
}

export const ProcessDiagram: React.FC<ProcessDiagramProps> = ({
  selectedNodeId,
  onSelectNode,
  activePhaseFilter,
  onTogglePhaseFilter,
  activeLaneFilter,
  onToggleLaneFilter,
  searchQuery,
  zoom,
  onZoomChange,
  pan,
  onPanChange,
  onFitView,
  svgRef,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number } | null>(null);
  const didDragRef = useRef(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  // Compute connected neighborhood when a node is selected or hovered
  const focusNodeId = selectedNodeId ?? hoveredNodeId;

  const { connectedNodeIds, connectedEdgeIds } = useMemo(() => {
    const nodeIds = new Set<string>();
    const edgeIds = new Set<string>();
    if (!focusNodeId) {
      return { connectedNodeIds: nodeIds, connectedEdgeIds: edgeIds };
    }
    nodeIds.add(focusNodeId);
    for (const edge of PROCESS_EDGES) {
      if (edge.from === focusNodeId || edge.to === focusNodeId) {
        edgeIds.add(edge.id);
        nodeIds.add(edge.from);
        nodeIds.add(edge.to);
      }
    }
    return { connectedNodeIds: nodeIds, connectedEdgeIds: edgeIds };
  }, [focusNodeId]);

  const hasActiveFilter = Boolean(
    selectedNodeId || activePhaseFilter || activeLaneFilter || normalizedQuery.length > 0
  );

  const isNodeHighlighted = useCallback(
    (node: ProcessNode): boolean => {
      if (normalizedQuery.length > 0) {
        return node.label.toLowerCase().includes(normalizedQuery);
      }
      if (activePhaseFilter && node.phaseId !== activePhaseFilter) {
        return false;
      }
      if (activeLaneFilter && !node.swimlanes.includes(activeLaneFilter)) {
        return false;
      }
      if (selectedNodeId) {
        return connectedNodeIds.has(node.id);
      }
      return true;
    },
    [normalizedQuery, activePhaseFilter, activeLaneFilter, selectedNodeId, connectedNodeIds]
  );

  const isEdgeHighlighted = useCallback(
    (edge: ProcessEdge): boolean => {
      if (selectedNodeId) {
        return connectedEdgeIds.has(edge.id);
      }
      if (hoveredNodeId) {
        return connectedEdgeIds.has(edge.id);
      }
      if (activePhaseFilter || activeLaneFilter || normalizedQuery.length > 0) {
        const fromNode = PROCESS_NODES.find((n) => n.id === edge.from);
        const toNode = PROCESS_NODES.find((n) => n.id === edge.to);
        return Boolean(fromNode && toNode && isNodeHighlighted(fromNode) && isNodeHighlighted(toNode));
      }
      return true;
    },
    [selectedNodeId, hoveredNodeId, connectedEdgeIds, activePhaseFilter, activeLaneFilter, normalizedQuery, isNodeHighlighted]
  );

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (!containerRef.current) return;
      e.preventDefault();
      const rect = containerRef.current.getBoundingClientRect();
      const cursorX = e.clientX - rect.left;
      const cursorY = e.clientY - rect.top;

      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const nextZoom = Math.min(2.6, Math.max(0.45, Number((zoom * factor).toFixed(3))));
      const scaleRatio = nextZoom / zoom;

      const nextPanX = cursorX - (cursorX - pan.x) * scaleRatio;
      const nextPanY = cursorY - (cursorY - pan.y) * scaleRatio;

      onZoomChange(nextZoom);
      onPanChange({ x: nextPanX, y: nextPanY });
    },
    [zoom, pan, onZoomChange, onPanChange]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement;
      if (target.closest('[data-interactive="true"]')) return;
      setIsPanning(true);
      didDragRef.current = false;
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
    },
    [pan]
  );

  useEffect(() => {
    if (!isPanning) return;

    const handleMove = (e: PointerEvent) => {
      if (!panStartRef.current) return;
      const dx = e.clientX - panStartRef.current.clientX;
      const dy = e.clientY - panStartRef.current.clientY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        didDragRef.current = true;
      }
      onPanChange({
        x: panStartRef.current.panX + dx,
        y: panStartRef.current.panY + dy,
      });
    };

    const handleUp = () => {
      setIsPanning(false);
      panStartRef.current = null;
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [isPanning, onPanChange]);

  const handleBackgroundClick = () => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    if (selectedNodeId) {
      onSelectNode(null);
    }
  };

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onClick={handleBackgroundClick}
      onDoubleClick={(e) => {
        const target = e.target as HTMLElement;
        if (!target.closest('[data-interactive="true"]')) {
          onFitView();
        }
      }}
      className={`relative w-full h-full overflow-hidden bg-slate-100 select-none ${
        isPanning ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
          width: DIAGRAM_WIDTH,
          height: DIAGRAM_HEIGHT,
        }}
        className="will-change-transform shadow-sm bg-white border border-slate-300"
      >
        <svg
          ref={svgRef}
          xmlns="http://www.w3.org/2000/svg"
          width={DIAGRAM_WIDTH}
          height={DIAGRAM_HEIGHT}
          viewBox={`0 0 ${DIAGRAM_WIDTH} ${DIAGRAM_HEIGHT}`}
          className="block w-full h-full"
        >
          <defs>
            {/* Process node gradient matching classic steel blue */}
            <linearGradient id="steelBlueGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#5284C1" />
              <stop offset="100%" stopColor="#4271AC" />
            </linearGradient>

            {/* Selected process node gradient */}
            <linearGradient id="steelBlueActiveGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>

            {/* Purple decision diamond gradient */}
            <linearGradient id="purpleDiamondGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#7C569D" />
              <stop offset="100%" stopColor="#644282" />
            </linearGradient>

            {/* Green start circle gradient */}
            <linearGradient id="startGreenGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#94BD52" />
              <stop offset="100%" stopColor="#779F38" />
            </linearGradient>

            {/* Red end circle gradient */}
            <linearGradient id="endRedGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#CC5956" />
              <stop offset="100%" stopColor="#B24340" />
            </linearGradient>

            {/* Subtle drop shadow for nodes matching the original diagram */}
            <filter id="nodeShadow" x="-12%" y="-8%" width="128%" height="122%">
              <feDropShadow dx="1.5" dy="2.5" stdDeviation="1.8" floodColor="#0F172A" floodOpacity="0.22" />
            </filter>

            {/* Crisp arrowheads */}
            <marker
              id="arrowDefault"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#1E293B" />
            </marker>

            <marker
              id="arrowActive"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#1D4ED8" />
            </marker>
          </defs>

          {/* Base White Canvas */}
          <rect x={0} y={0} width={DIAGRAM_WIDTH} height={DIAGRAM_HEIGHT} fill="#FFFFFF" />

          {/* Swimlane Rows Background & Horizontal Separators */}
          {SWIMLANES.map((lane, idx) => {
            const isLaneSelected = activeLaneFilter === lane.id;
            return (
              <g key={lane.id}>
                <rect
                  x={LANE_COL_WIDTH}
                  y={lane.y}
                  width={DIAGRAM_WIDTH - LANE_COL_WIDTH}
                  height={lane.height}
                  fill={isLaneSelected ? '#EFF6FF' : idx % 2 === 1 ? '#FAFBFD' : '#FFFFFF'}
                />
                {/* Left Swimlane Header Cell */}
                <g
                  data-interactive="true"
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLaneFilter(lane.id);
                  }}
                >
                  <rect
                    x={0}
                    y={lane.y}
                    width={LANE_COL_WIDTH}
                    height={lane.height}
                    fill={isLaneSelected ? '#93C5FD' : '#BDD0E8'}
                    stroke="#6B85A6"
                    strokeWidth={1.2}
                  />
                  <text
                    x={LANE_COL_WIDTH / 2}
                    y={lane.y + lane.height / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    transform={`rotate(-90 ${LANE_COL_WIDTH / 2} ${lane.y + lane.height / 2})`}
                    fill="#0F172A"
                    fontSize="13.5"
                    fontWeight={isLaneSelected ? 700 : 600}
                    fontFamily="'Plus Jakarta Sans', sans-serif"
                  >
                    {lane.label}
                  </text>
                </g>
                {/* Horizontal Swimlane Border Line */}
                <line
                  x1={LANE_COL_WIDTH}
                  y1={lane.y + lane.height}
                  x2={DIAGRAM_WIDTH}
                  y2={lane.y + lane.height}
                  stroke="#7087A3"
                  strokeWidth={1.25}
                />
              </g>
            );
          })}

          {/* Top-Left Corner Cell */}
          <rect
            x={0}
            y={0}
            width={LANE_COL_WIDTH}
            height={HEADER_HEIGHT}
            fill="#BDD0E8"
            stroke="#6B85A6"
            strokeWidth={1.2}
          />

          {/* Phase Header Cells & Vertical Dashed Phase Dividers */}
          {PHASES.map((phase, index) => {
            const isPhaseSelected = activePhaseFilter === phase.id;
            const centerX = phase.x + phase.width / 2;
            const centerY = HEADER_HEIGHT / 2;
            return (
              <g key={phase.id}>
                {/* Subtle tint if phase filter active */}
                {isPhaseSelected && (
                  <rect
                    x={phase.x}
                    y={HEADER_HEIGHT}
                    width={phase.width}
                    height={DIAGRAM_HEIGHT - HEADER_HEIGHT}
                    fill="#3B82F6"
                    fillOpacity={0.045}
                  />
                )}
                {/* Phase Header Box */}
                <g
                  data-interactive="true"
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePhaseFilter(phase.id);
                  }}
                >
                  <rect
                    x={phase.x}
                    y={0}
                    width={phase.width}
                    height={HEADER_HEIGHT}
                    fill={isPhaseSelected ? '#93C5FD' : '#BDD0E8'}
                    stroke="#6B85A6"
                    strokeWidth={1.2}
                  />
                  {phase.lines.length === 1 ? (
                    <text
                      x={centerX}
                      y={centerY}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#0F172A"
                      fontSize="13.5"
                      fontWeight={700}
                      fontFamily="'Plus Jakarta Sans', sans-serif"
                    >
                      {phase.lines[0]}
                    </text>
                  ) : (
                    <text
                      x={centerX}
                      y={centerY - 8}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#0F172A"
                      fontSize="12.5"
                      fontWeight={700}
                      fontFamily="'Plus Jakarta Sans', sans-serif"
                    >
                      {phase.lines.map((line, i) => (
                        <tspan key={line} x={centerX} dy={i === 0 ? 0 : 16}>
                          {line}
                        </tspan>
                      ))}
                    </text>
                  )}
                </g>

                {/* Vertical Dashed Phase Divider (between columns) */}
                {index > 0 && (
                  <line
                    x1={phase.x}
                    y1={HEADER_HEIGHT}
                    x2={phase.x}
                    y2={DIAGRAM_HEIGHT}
                    stroke="#4F79A7"
                    strokeWidth={1.4}
                    strokeDasharray="6 4"
                  />
                )}
              </g>
            );
          })}

          {/* Outer Frame Border */}
          <rect
            x={0.5}
            y={0.5}
            width={DIAGRAM_WIDTH - 1}
            height={DIAGRAM_HEIGHT - 1}
            fill="none"
            stroke="#6B85A6"
            strokeWidth={1.5}
          />

          {/* Connector Edges */}
          <g>
            {PROCESS_EDGES.map((edge) => {
              const highlighted = isEdgeHighlighted(edge);
              const isFocusEdge = Boolean(focusNodeId && connectedEdgeIds.has(edge.id));
              const opacity = hasActiveFilter || hoveredNodeId ? (highlighted ? 1 : 0.18) : 1;

              return (
                <g key={edge.id} style={{ opacity, transition: 'opacity 160ms ease' }}>
                  <polyline
                    points={buildPolylinePoints(edge.points)}
                    fill="none"
                    stroke={isFocusEdge ? '#1D4ED8' : '#1E293B'}
                    strokeWidth={isFocusEdge ? 2.2 : 1.35}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    markerEnd={isFocusEdge ? 'url(#arrowActive)' : 'url(#arrowDefault)'}
                  />
                  {edge.label && edge.labelPos && (
                    <text
                      x={edge.labelPos[0]}
                      y={edge.labelPos[1]}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={isFocusEdge ? '#1D4ED8' : '#0F172A'}
                      fontSize="11.5"
                      fontWeight={600}
                      fontFamily="'DM Sans', sans-serif"
                    >
                      {edge.label}
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          {/* Process Nodes */}
          <g>
            {PROCESS_NODES.map((node) => {
              const isSelected = selectedNodeId === node.id;
              const isHovered = hoveredNodeId === node.id;
              const highlighted = isNodeHighlighted(node);
              const isNeighbor = Boolean(focusNodeId && connectedNodeIds.has(node.id));
              const opacity =
                hasActiveFilter || hoveredNodeId
                  ? highlighted || isNeighbor
                    ? 1
                    : 0.28
                  : 1;

              const cx = node.x + node.width / 2;
              const cy = node.y + node.height / 2;

              return (
                <g
                  key={node.id}
                  data-interactive="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectNode(isSelected ? null : node.id);
                  }}
                  onMouseEnter={() => setHoveredNodeId(node.id)}
                  onMouseLeave={() => setHoveredNodeId((prev) => (prev === node.id ? null : prev))}
                  className="cursor-pointer"
                  style={{ opacity, transition: 'opacity 160ms ease' }}
                >
                  {/* Start Circle */}
                  {node.shape === 'start' && (
                    <g filter="url(#nodeShadow)">
                      <circle
                        cx={cx}
                        cy={cy}
                        r={node.width / 2}
                        fill="url(#startGreenGrad)"
                        stroke={isSelected || isHovered ? '#0F172A' : '#FFFFFF'}
                        strokeWidth={isSelected ? 2.8 : 2.2}
                      />
                    </g>
                  )}

                  {/* End Circle */}
                  {node.shape === 'end' && (
                    <g filter="url(#nodeShadow)">
                      <circle
                        cx={cx}
                        cy={cy}
                        r={node.width / 2}
                        fill="url(#endRedGrad)"
                        stroke={isSelected || isHovered ? '#0F172A' : '#FFFFFF'}
                        strokeWidth={isSelected ? 2.8 : 2.2}
                      />
                    </g>
                  )}

                  {/* Rounded Process Rectangle */}
                  {node.shape === 'process' && (
                    <g filter="url(#nodeShadow)">
                      <rect
                        x={node.x}
                        y={node.y}
                        width={node.width}
                        height={node.height}
                        rx={10}
                        ry={10}
                        fill={isSelected ? 'url(#steelBlueActiveGrad)' : 'url(#steelBlueGrad)'}
                        stroke={isSelected ? '#0F172A' : isHovered ? '#1E40AF' : '#FFFFFF'}
                        strokeWidth={isSelected ? 2.5 : isHovered ? 2 : 1.5}
                      />
                      <text
                        x={cx}
                        y={cy - ((node.lines.length - 1) * 14) / 2}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#FFFFFF"
                        fontSize="11.5"
                        fontWeight={500}
                        fontFamily="'DM Sans', sans-serif"
                      >
                        {node.lines.map((line, i) => (
                          <tspan key={`${node.id}-${i}`} x={cx} dy={i === 0 ? 0 : 14}>
                            {line}
                          </tspan>
                        ))}
                      </text>
                    </g>
                  )}

                  {/* Decision Diamond */}
                  {node.shape === 'decision' && (
                    <g filter="url(#nodeShadow)">
                      <polygon
                        points={getDiamondPoints(node)}
                        fill="url(#purpleDiamondGrad)"
                        stroke={isSelected ? '#0F172A' : isHovered ? '#4C1D95' : '#FFFFFF'}
                        strokeWidth={isSelected ? 2.5 : 1.6}
                        strokeLinejoin="round"
                      />
                      <text
                        x={cx}
                        y={cy - ((node.lines.length - 1) * 13) / 2}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#FFFFFF"
                        fontSize="11"
                        fontWeight={600}
                        fontFamily="'DM Sans', sans-serif"
                      >
                        {node.lines.map((line, i) => (
                          <tspan key={`${node.id}-${i}`} x={cx} dy={i === 0 ? 0 : 13}>
                            {line}
                          </tspan>
                        ))}
                      </text>
                    </g>
                  )}

                  {/* E-Portal Database Cylinder */}
                  {node.shape === 'database' && (
                    <g filter="url(#nodeShadow)">
                      {/* Cylinder body */}
                      <path
                        d={`
                          M ${node.x},${node.y + 11}
                          L ${node.x},${node.y + node.height - 11}
                          A ${node.width / 2} 11 0 0 0 ${node.x + node.width},${node.y + node.height - 11}
                          L ${node.x + node.width},${node.y + 11}
                          Z
                        `}
                        fill="#FFFFFF"
                        stroke={isSelected ? '#1D4ED8' : '#1E293B'}
                        strokeWidth={isSelected ? 2.2 : 1.3}
                      />
                      {/* Top cap ellipse */}
                      <ellipse
                        cx={cx}
                        cy={node.y + 11}
                        rx={node.width / 2}
                        ry={11}
                        fill="#F8FAFC"
                        stroke={isSelected ? '#1D4ED8' : '#1E293B'}
                        strokeWidth={isSelected ? 2.2 : 1.3}
                      />
                      <text
                        x={cx}
                        y={cy + 3}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#0F172A"
                        fontSize="11"
                        fontWeight={500}
                        fontFamily="'DM Sans', sans-serif"
                      >
                        {node.lines.map((line, i) => (
                          <tspan key={`${node.id}-${i}`} x={cx} dy={i === 0 ? 0 : 13}>
                            {line}
                          </tspan>
                        ))}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
};
