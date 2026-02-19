import { buildWorkflowEdge, canCreateEdge } from "./graphUtils";

describe("graph edge rules", () => {
  it("rejects self-loop connections", () => {
    expect(
      canCreateEdge({
        source: "node_1",
        sourceHandle: "out",
        target: "node_1",
        targetHandle: "in"
      })
    ).toBe(false);
  });

  it("creates filter-enabled edge for valid connection", () => {
    const edge = buildWorkflowEdge({
      source: "node_1",
      sourceHandle: "out",
      target: "node_2",
      targetHandle: "in"
    });

    expect(edge).not.toBeNull();
    expect(edge).toMatchObject({
      source: "node_1",
      sourceHandle: "out",
      target: "node_2",
      targetHandle: "in",
      type: "filterEdge",
      animated: false,
      data: {
        filter: {
          isEnabled: false,
          sourcePath: "",
          operator: "equals",
          value: "",
          priority: 1
        }
      }
    });
  });
});
