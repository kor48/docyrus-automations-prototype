import { createDefaultMdrFlow } from "./sample";
import {
  appendMdrRunInstance,
  loadMdrFlows,
  loadMdrRunInstances,
  saveMdrFlows,
  saveMdrRunInstances
} from "./storage";

describe("mdr storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("persists and reads flows", () => {
    const flow = createDefaultMdrFlow("Vendor Request");

    saveMdrFlows([flow]);
    const loaded = loadMdrFlows();

    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.name).toBe("Vendor Request");
    expect(loaded[0]?.slug).toBe("vendor-request");
  });

  it("appends run instances", () => {
    saveMdrRunInstances([]);

    appendMdrRunInstance({
      id: "run_1",
      mdrId: "mdr_1",
      status: "completed",
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString(),
      stepStates: [],
      events: []
    });

    const loaded = loadMdrRunInstances();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.id).toBe("run_1");
  });
});
