import React from 'react';
import { ArrowLeft, ArrowRight, Database, GitBranch, PlayCircle, StopCircle, Square, X } from 'lucide-react';
import {
  PHASES,
  PROCESS_EDGES,
  PROCESS_NODES,
  ProcessNode,
  SWIMLANES,
} from '../data/processData';

interface NodeInspectorProps {
  node: ProcessNode;
  onClose: () => void;
  onSelectNode: (nodeId: string) => void;
}

const SHAPE_LABEL_MAP: Record<ProcessNode['shape'], string> = {
  start: 'Start Event',
  end: 'End Event',
  process: 'Process Step',
  decision: 'Decision Gate',
  database: 'Data Repository',
};

function renderShapeIcon(shape: ProcessNode['shape']) {
  switch (shape) {
    case 'start':
      return <PlayCircle className="w-4 h-4 text-emerald-700 shrink-0" />;
    case 'end':
      return <StopCircle className="w-4 h-4 text-rose-700 shrink-0" />;
    case 'decision':
      return <GitBranch className="w-4 h-4 text-purple-700 shrink-0" />;
    case 'database':
      return <Database className="w-4 h-4 text-slate-700 shrink-0" />;
    default:
      return <Square className="w-4 h-4 text-blue-700 shrink-0" />;
  }
}

export const NodeInspector: React.FC<NodeInspectorProps> = ({
  node,
  onClose,
  onSelectNode,
}) => {
  const phase = PHASES.find((p) => p.id === node.phaseId);
  const ownerLabels = node.swimlanes
    .map((id) => SWIMLANES.find((s) => s.id === id)?.label)
    .filter(Boolean)
    .join(', ');

  const incomingEdges = PROCESS_EDGES.filter((e) => e.to === node.id);
  const outgoingEdges = PROCESS_EDGES.filter((e) => e.from === node.id);

  const getNodeById = (id: string) => PROCESS_NODES.find((n) => n.id === id);

  return (
    <aside
      aria-label="Process step details"
      className="w-full sm:w-96 shrink-0 bg-white border-t sm:border-t-0 sm:border-l border-slate-200 flex flex-col h-full overflow-y-auto"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 p-5 border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
            {renderShapeIcon(node.shape)}
            <span>{SHAPE_LABEL_MAP[node.shape]}</span>
            <span aria-hidden="true">·</span>
            <span>Phase {phase?.order}</span>
          </div>
          <h2 className="text-lg font-semibold text-slate-900 leading-snug">
            {node.label}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close step details"
          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Metadata & Description */}
      <div className="p-5 space-y-6">
        <div className="grid grid-cols-1 gap-3 text-sm">
          <div>
            <div className="text-xs font-medium text-slate-500 mb-0.5">Lifecycle Phase</div>
            <div className="text-slate-900 font-medium">{phase?.label}</div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 mb-0.5">
              Responsible {node.swimlanes.length > 1 ? 'Departments' : 'Department'}
            </div>
            <div className="text-slate-900 font-medium">{ownerLabels}</div>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5">
          <h3 className="text-xs font-medium text-slate-500 mb-2">Operational Scope</h3>
          <p className="text-sm text-slate-700 leading-relaxed">{node.description}</p>
        </div>

        {node.deliverables.length > 0 && (
          <div className="border-t border-slate-100 pt-5">
            <h3 className="text-xs font-medium text-slate-500 mb-2.5">Key Artifacts & Outputs</h3>
            <ul className="space-y-1.5">
              {node.deliverables.map((item) => (
                <li key={item} className="text-sm text-slate-800 flex items-baseline gap-2">
                  <span className="text-slate-400" aria-hidden="true">—</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Upstream Inputs */}
        <div className="border-t border-slate-100 pt-5">
          <h3 className="text-xs font-medium text-slate-500 mb-2.5">
            Upstream Inputs ({incomingEdges.length})
          </h3>
          {incomingEdges.length === 0 ? (
            <p className="text-xs text-slate-500">Initial workflow entry point.</p>
          ) : (
            <div className="space-y-2">
              {incomingEdges.map((edge) => {
                const source = getNodeById(edge.from);
                if (!source) return null;
                return (
                  <button
                    key={edge.id}
                    type="button"
                    onClick={() => onSelectNode(source.id)}
                    className="w-full text-left px-3 py-2.5 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate group-hover:text-blue-700">
                        {source.label}
                      </div>
                      {edge.label && (
                        <div className="text-xs text-slate-500 mt-0.5">
                          Condition: {edge.label}
                        </div>
                      )}
                    </div>
                    <ArrowLeft className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Downstream Outputs */}
        <div className="border-t border-slate-100 pt-5">
          <h3 className="text-xs font-medium text-slate-500 mb-2.5">
            Downstream Transitions ({outgoingEdges.length})
          </h3>
          {outgoingEdges.length === 0 ? (
            <p className="text-xs text-slate-500">Terminal workflow endpoint.</p>
          ) : (
            <div className="space-y-2">
              {outgoingEdges.map((edge) => {
                const target = getNodeById(edge.to);
                if (!target) return null;
                return (
                  <button
                    key={edge.id}
                    type="button"
                    onClick={() => onSelectNode(target.id)}
                    className="w-full text-left px-3 py-2.5 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate group-hover:text-blue-700">
                        {target.label}
                      </div>
                      {edge.label && (
                        <div className="text-xs text-slate-500 mt-0.5">
                          Branch: {edge.label}
                        </div>
                      )}
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
