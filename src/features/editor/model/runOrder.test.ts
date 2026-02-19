import { buildExecutionOrder } from "./runOrder";
import type { WorkflowEdge, WorkflowNode } from "./types";

function makeNode(id: string, x: number, y: number): WorkflowNode {
  return {
    id,
    type: "makeStyleNode",
    position: { x, y },
    data: {
      kind: "http",
      title: id,
      subtitle: id,
      icon: "HT",
      color: "#3b82f6"
    }
  };
}

describe("buildExecutionOrder", () => {
  it("returns topological order for linked nodes", () => {
    const nodes = [makeNode("a", 0, 0), makeNode("b", 120, 0), makeNode("c", 240, 0)];
    const edges: WorkflowEdge[] = [
      { id: "ab", source: "a", target: "b" },
      { id: "bc", source: "b", target: "c" }
    ];

    expect(buildExecutionOrder(nodes, edges)).toEqual(["a", "b", "c"]);
  });

  it("falls back to layout order when cycle exists", () => {
    const nodes = [makeNode("c", 300, 0), makeNode("a", 100, 0), makeNode("b", 200, 0)];
    const edges: WorkflowEdge[] = [
      { id: "ab", source: "a", target: "b" },
      { id: "bc", source: "b", target: "c" },
      { id: "ca", source: "c", target: "a" }
    ];

    expect(buildExecutionOrder(nodes, edges)).toEqual(["a", "b", "c"]);
  });
});
