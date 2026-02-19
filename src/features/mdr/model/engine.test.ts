import { createDefaultMdrFlow } from "./sample";
import { evaluateFormStepView, simulateMdrRun } from "./engine";

describe("mdr engine", () => {
  it("simulates a completed mdr instance", () => {
    const flow = createDefaultMdrFlow("Flow A");
    const instance = simulateMdrRun(flow, {
      actorRole: "Requester",
      input: {
        request_title: "urgent new vendor"
      }
    });

    expect(instance.mdrId).toBe(flow.id);
    expect(instance.status).toBe("completed");
    expect(instance.events.some((eventItem) => eventItem.type === "instance_started")).toBe(true);
    expect(instance.events.some((eventItem) => eventItem.type === "instance_completed")).toBe(true);
  });

  it("applies visibility rules by role and input", () => {
    const flow = createDefaultMdrFlow("Flow B");
    const step = flow.formSteps[0];
    if (!step) {
      throw new Error("Missing form step");
    }

    const hiddenKey = step.fields[1]?.key ?? "request_reason";
    step.rules.push({
      id: "rule_1",
      whenPath: "request_title",
      operator: "contains",
      value: "urgent",
      action: "hide",
      targetFieldKey: hiddenKey,
      roles: ["Requester"]
    });

    const resolved = evaluateFormStepView(step, "Requester", {
      request_title: "urgent ticket"
    });

    const target = resolved.find((field) => field.key === hiddenKey);
    expect(target?.visible).toBe(false);
  });
});
