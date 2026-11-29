import React from 'react';
import { PHASES, PROCESS_NODES, SWIMLANES } from '../data/processData';

interface DepartmentMatrixViewProps {
  onSelectAndOpenDiagram: (nodeId: string) => void;
}

export const DepartmentMatrixView: React.FC<DepartmentMatrixViewProps> = ({
  onSelectAndOpenDiagram,
}) => {
  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-slate-900">
            Cross-Functional Responsibility Matrix
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Departmental involvement mapped across all seven operational phases. Select any step to inspect it on the diagram.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[980px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="py-3.5 px-4 text-xs font-semibold text-slate-700 w-44">
                    Department / Lane
                  </th>
                  {PHASES.map((phase) => (
                    <th
                      key={phase.id}
                      className="py-3.5 px-3 text-xs font-semibold text-slate-700 border-l border-slate-200"
                    >
                      <div className="font-mono text-[11px] text-slate-400 mb-0.5 tabular-nums">
                        Phase {phase.order}
                      </div>
                      <div>{phase.label}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {SWIMLANES.map((lane) => (
                  <tr key={lane.id} className="align-top">
                    <td className="py-4 px-4 bg-slate-50/60">
                      <div className="text-sm font-semibold text-slate-900">
                        {lane.label}
                      </div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        {lane.roleSummary}
                      </p>
                    </td>
                    {PHASES.map((phase) => {
                      const matchingNodes = PROCESS_NODES.filter(
                        (n) => n.phaseId === phase.id && n.swimlanes.includes(lane.id)
                      );
                      return (
                        <td
                          key={`${lane.id}-${phase.id}`}
                          className="py-3 px-2.5 border-l border-slate-200"
                        >
                          {matchingNodes.length === 0 ? (
                            <span className="text-slate-300">—</span>
                          ) : (
                            <div className="space-y-1.5">
                              {matchingNodes.map((node) => (
                                <button
                                  key={node.id}
                                  type="button"
                                  onClick={() => onSelectAndOpenDiagram(node.id)}
                                  className="w-full text-left px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-900 text-slate-800 font-medium transition-colors"
                                >
                                  {node.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
