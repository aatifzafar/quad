import { useMemo, useState } from 'react';
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import type { GraphNodeData, RelationshipIntelligenceOutput } from '../../shared/types';

interface RelationshipGraphProps {
  relationship: RelationshipIntelligenceOutput;
  heightClass?: string;
}

const NODE_COLORS: Record<GraphNodeData['riskTag'], { border: string; bg: string; badge: string }> = {
  high: { border: '#EF4444', bg: '#FEF2F2', badge: '#DC2626' },
  medium: { border: '#F59E0B', bg: '#FFFBEB', badge: '#D97706' },
  low: { border: '#10B981', bg: '#ECFDF5', badge: '#059669' },
};

export function RelationshipGraph({
  relationship,
  heightClass = 'h-[420px]',
}: RelationshipGraphProps) {
  const [selectedNode, setSelectedNode] = useState<GraphNodeData | null>(null);

  const { nodes, edges } = useMemo(() => {
    const rawNodes = relationship.nodes || [];
    const others = rawNodes.slice(1);
    const radiusX = Math.max(210, others.length * 26);
    const radiusY = Math.max(150, others.length * 18);

    const rfNodes: Node[] = rawNodes.map((n, index) => {
      let x = 280;
      let y = 200;
      if (index > 0) {
        const angle = ((index - 1) / Math.max(1, others.length)) * Math.PI * 2 - Math.PI / 2;
        x = 280 + Math.cos(angle) * radiusX;
        y = 200 + Math.sin(angle) * radiusY;
      }
      const palette = NODE_COLORS[n.riskTag] || NODE_COLORS.medium;

      return {
        id: n.id,
        position: { x, y },
        data: {
          label: (
            <div className="text-left">
              <div
                style={{ color: palette.badge }}
                className="text-[10px] font-extrabold uppercase tracking-wider"
              >
                {n.nodeType}
              </div>
              <div className="mt-0.5 truncate text-xs font-bold text-slate-900">{n.label}</div>
            </div>
          ),
        },
        style: {
          background: palette.bg,
          color: '#0F172A',
          border: `2px solid ${palette.border}`,
          borderRadius: 10,
          padding: '8px 12px',
          width: 195,
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
          cursor: 'pointer',
        },
      };
    });

    const rfEdges: Edge[] = (relationship.edges || []).map((e) => {
      const isVerified = e.relationshipKind === 'verified';
      return {
        id: e.id,
        source: e.source,
        target: e.target,
        label: `${e.label} (${e.relationshipKind})`,
        animated: !isVerified,
        style: {
          stroke: isVerified ? '#10B981' : '#F59E0B',
          strokeWidth: 2,
          strokeDasharray: isVerified ? undefined : '5,5',
        },
        labelStyle: { fill: '#334155', fontSize: 10, fontWeight: 600 },
        labelBgStyle: { fill: '#FFFFFF', fillOpacity: 0.92 },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: isVerified ? '#10B981' : '#F59E0B',
        },
      };
    });

    return { nodes: rfNodes, edges: rfEdges };
  }, [relationship]);

  const relatedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return (relationship.edges || []).filter(
      (e) => e.source === selectedNode.id || e.target === selectedNode.id
    );
  }, [relationship.edges, selectedNode]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>Click any node to inspect evidence and relationships.</span>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 border-b-2 border-dashed border-amber-500" />
            Extracted
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-emerald-500" />
            Verified
          </span>
        </div>
      </div>

      <div
        className={`${heightClass} w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50`}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          onNodeClick={(_event, node) => {
            const found = relationship.nodes.find((n) => n.id === node.id) || null;
            setSelectedNode(found);
          }}
        >
          <Background color="#CBD5E1" gap={22} />
          <Controls />
          <MiniMap
            nodeColor={(n) => {
              const found = relationship.nodes.find((item) => item.id === n.id);
              if (found?.riskTag === 'high') return '#EF4444';
              if (found?.riskTag === 'low') return '#10B981';
              return '#F59E0B';
            }}
            maskColor="rgba(241, 245, 249, 0.75)"
          />
        </ReactFlow>
      </div>

      {selectedNode && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {selectedNode.nodeType} • {selectedNode.riskTag} risk
              </span>
              <h4 className="mt-0.5 font-bold text-slate-900">{selectedNode.label}</h4>
            </div>
            <button
              type="button"
              onClick={() => setSelectedNode(null)}
              className="rounded px-2 py-1 text-xs text-slate-500 hover:bg-slate-200 hover:text-slate-900"
            >
              Close
            </button>
          </div>
          <p className="mt-2 text-slate-700">{selectedNode.details}</p>
          <p className="mt-1 text-xs text-slate-500">Source: {selectedNode.sourceRef}</p>
          {relatedEdges.length > 0 && (
            <div className="mt-3 border-t border-slate-200 pt-2">
              <p className="text-xs font-semibold text-slate-700">Connected Relationships:</p>
              <ul className="mt-1 space-y-1 text-xs text-slate-600">
                {relatedEdges.map((edge) => (
                  <li key={edge.id}>
                    • {edge.label} ({edge.relationshipKind}) — ref: {edge.evidenceRef}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
