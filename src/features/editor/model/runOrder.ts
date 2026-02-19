import type { WorkflowEdge, WorkflowNode } from "./types";

function compareByLayout(
  leftId: string,
  rightId: string,
  nodeById: Map<string, { node: WorkflowNode; index: number }>
): number {
  const left = nodeById.get(leftId);
  const right = nodeById.get(rightId);

  if (!left || !right) {
    return 0;
  }

  if (left.node.position.x !== right.node.position.x) {
    return left.node.position.x - right.node.position.x;
  }

  if (left.node.position.y !== right.node.position.y) {
    return left.node.position.y - right.node.position.y;
  }

  return left.index - right.index;
}

export function buildExecutionOrder(nodes: WorkflowNode[], edges: WorkflowEdge[]): string[] {
  const nodeById = new Map<string, { node: WorkflowNode; index: number }>();
  nodes.forEach((node, index) => {
    nodeById.set(node.id, { node, index });
  });

  const indegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  nodes.forEach((node) => {
    indegree.set(node.id, 0);
    adjacency.set(node.id, []);
  });

  edges.forEach((edge) => {
    if (!nodeById.has(edge.source) || !nodeById.has(edge.target) || edge.source === edge.target) {
      return;
    }

    adjacency.get(edge.source)?.push(edge.target);
    indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1);
  });

  const queue = Array.from(indegree.entries())
    .filter(([, degree]) => degree === 0)
    .map(([nodeId]) => nodeId)
    .sort((left, right) => compareByLayout(left, right, nodeById));

  const executionOrder: string[] = [];

  while (queue.length > 0) {
    const currentId = queue.shift();
    if (!currentId) {
      continue;
    }

    executionOrder.push(currentId);

    const neighbors = adjacency.get(currentId) ?? [];
    neighbors.forEach((neighborId) => {
      const nextIndegree = (indegree.get(neighborId) ?? 0) - 1;
      indegree.set(neighborId, nextIndegree);
      if (nextIndegree === 0) {
        queue.push(neighborId);
      }
    });

    queue.sort((left, right) => compareByLayout(left, right, nodeById));
  }

  if (executionOrder.length < nodes.length) {
    const unresolved = nodes
      .map((node) => node.id)
      .filter((nodeId) => !executionOrder.includes(nodeId))
      .sort((left, right) => compareByLayout(left, right, nodeById));

    executionOrder.push(...unresolved);
  }

  return executionOrder;
}
