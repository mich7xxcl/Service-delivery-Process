import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { PHASES, PROCESS_NODES, SWIMLANES } from '../data/processData';

interface PhaseIndexViewProps {
  onSelectAndOpenDiagram: (nodeId: string) => void;
}

export const PhaseIndexView: React.FC<PhaseIndexViewProps> = ({
  onSelectAndOpenDiagram,
}) => {
  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-slate-900">
            Lifecycle Phase Breakdown
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Structured index of all 7 operational phases and 37 workflow elements across the service delivery lifecycle.
          </p>
        </div>

        <div className="space-y-8">
          {PHASES.map((phase) => {
            const phaseNodes = PROCESS_NODES.filter((n) => n.phaseId === phase.id);
            return (
              <section
                key={phase.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      0{phase.order}. {phase.label}
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">{phase.summary}</p>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                    {phaseNodes.length} nodes
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                        <th className="py-3 px-6">Step / Element</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">Owning Swimlane(s)</th>
                        <th className="py-3 px-4">Primary Deliverables</th>
                        <th className="py-3 px-6 text-right">Canvas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {phaseNodes.map((node) => {
                        const laneNames = node.swimlanes
                          .map((id) => SWIMLANES.find((s) => s.id === id)?.label)
                          .filter(Boolean)
                          .join(', ');
                        const typeLabel =
                          node.shape === 'decision'
                            ? 'Decision Gate'
                            : node.shape === 'database'
                            ? 'Database'
                            : node.shape === 'start'
                            ? 'Start Event'
                            : node.shape === 'end'
                            ? 'End Event'
                            : 'Process Step';

                        return (
                          <tr
                            key={node.id}
                            className="hover:bg-slate-50 transition-colors"
                          >
                            <td className="py-3 px-6 font-medium text-slate-900">
                              {node.label}
                            </td>
                            <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                              {typeLabel}
                            </td>
                            <td className="py-3 px-4 text-slate-600">{laneNames}</td>
                            <td className="py-3 px-4 text-slate-600">
                              {node.deliverables.join(' · ')}
                            </td>
                            <td className="py-3 px-6 text-right">
                              <button
                                type="button"
                                onClick={() => onSelectAndOpenDiagram(node.id)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0"
                              >
                                <span>Locate</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
