import { createNodeFromTemplate, resetNodeCounterForTests } from "./nodeFactory";
import { getNodeTemplate } from "./nodeTemplates";

describe("createNodeFromTemplate", () => {
  beforeEach(() => {
    resetNodeCounterForTests();
  });

  it("creates unique ids on sequential calls", () => {
    const triggerNode = createNodeFromTemplate(getNodeTemplate("trigger"), { x: 10, y: 20 });
    const routerNode = createNodeFromTemplate(getNodeTemplate("router"), { x: 30, y: 40 });

    expect(triggerNode.id).not.toBe(routerNode.id);
  });

  it("maps template fields into node data", () => {
    const httpTemplate = getNodeTemplate("http");
    const node = createNodeFromTemplate(httpTemplate, { x: 200, y: 300 });

    expect(node.type).toBe("makeStyleNode");
    expect(node.position).toEqual({ x: 200, y: 300 });
    expect(node.data).toMatchObject({
      kind: "http",
      title: httpTemplate.label,
      subtitle: httpTemplate.description,
      icon: httpTemplate.icon,
      color: httpTemplate.color
    });
  });

  it("adds default script fields for code nodes", () => {
    const codeTemplate = getNodeTemplate("code");
    const node = createNodeFromTemplate(codeTemplate, { x: 24, y: 36 });

    expect(node.data.kind).toBe("code");
    expect(node.data.codePrompt).toBe("");
    expect(typeof node.data.codeScript).toBe("string");
    expect((node.data.codeScript as string).length).toBeGreaterThan(0);
  });

  it("sets datasource resource type by default for crm nodes", () => {
    const crmTemplate = getNodeTemplate("crm");
    const node = createNodeFromTemplate(crmTemplate, { x: 12, y: 18 });

    expect(node.data.kind).toBe("crm");
    expect(node.data.crmResourceType).toBe("datasource");
    expect(node.data.crmOperation).toBe("read");
  });

  it("adds default model fields for ai nodes", () => {
    const aiTemplate = getNodeTemplate("ai");
    const node = createNodeFromTemplate(aiTemplate, { x: 64, y: 72 });

    expect(node.data.kind).toBe("ai");
    expect(node.data.aiModel).toBe("gpt-4.1-mini");
    expect(typeof node.data.aiSystemPrompt).toBe("string");
    expect(typeof node.data.aiOutputSchema).toBe("string");
    expect(node.data.aiTemperature).toBe(0.2);
  });

  it("adds default wait configuration fields for wait nodes", () => {
    const waitTemplate = getNodeTemplate("wait");
    const node = createNodeFromTemplate(waitTemplate, { x: 16, y: 18 });

    expect(node.data.kind).toBe("wait");
    expect(node.data.waitMode).toBe("duration");
    expect(node.data.waitDurationValue).toBe(1);
    expect(node.data.waitDurationUnit).toBe("days");
    expect(node.data.waitEventName).toBe("external_approval");
  });
});
