import { Background, Controls, MarkerType, Position, ReactFlow, type Edge, type Node } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { SiteWorkflow } from '../../data/workflowModel';

interface Props {
  workflow: SiteWorkflow;
  animate: boolean;
  selected: string | null;
  onSelect: (id: string) => void;
}

const TONE = { planned: 'partial', manual: 'manual', automated: 'live', decision: 'info', available: 'live' };
const PREFIX = { manual: 'Manual · ', automated: 'Automated · ', planned: 'Planned · ', decision: '', available: '' };

export default function WorkflowDiagram({ workflow, animate, selected, onSelect }: Props) {
  const nodes: Node[] = Object.entries(workflow.steps).map(([id, step], i) => ({
    id,
    position: { x: step.position[0] * 276, y: step.position[1] * 126 },
    className: `flow-node flow-${TONE[step.kind ?? 'available']}`,
    style: { width: 224 },
    sourcePosition: Position.Bottom,
    targetPosition: Position.Top,
    data: { label: (
      <button type="button" className="workflow-node-button nodrag" aria-pressed={selected === id} onClick={() => onSelect(id)}>
        <strong>{i + 1}. {step.title}</strong><small>{PREFIX[step.kind ?? 'available']}{step.actor}</small>
      </button>
    ) },
  }));
  const edges: Edge[] = workflow.connections.map(([source, target, label]) => {
    const planned = workflow.steps[target].kind === 'planned';
    const color = planned ? '#ad7e14' : 'var(--navy-ink)';
    return {
      id: `${source}-${target}`, source, target, label, type: 'smoothstep', animated: animate,
      markerEnd: { type: MarkerType.ArrowClosed, color },
      style: { stroke: color, strokeWidth: 2, ...(planned && { strokeDasharray: '6 4' }) },
      labelStyle: { fill: 'var(--ink)', fontSize: 13 },
      labelBgStyle: { fill: 'var(--surface)' },
    };
  });
  return (
    <div className="site-flow-canvas workflow-canvas" role="group" aria-label={`${workflow.title} process diagram`}>
      <ReactFlow
        nodes={nodes} edges={edges} fitView fitViewOptions={{ padding: 0.12, maxZoom: 1 }}
        minZoom={0.2} zoomOnScroll={false} nodesDraggable={false} nodesConnectable={false}
        nodesFocusable={false} edgesFocusable={false} elementsSelectable={false}
      >
        <Background gap={24} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
