import type { WorkflowEdge, WorkflowNode } from "./types";
import { getNodeTemplate } from "./nodeTemplates";
import { createDefaultEdgeFilterConfig } from "./graphUtils";

export function createSeedNodes(): WorkflowNode[] {
  const triggerTemplate = getNodeTemplate("trigger");
  const integrationTemplate = getNodeTemplate("integration");
  const routerTemplate = getNodeTemplate("router");
  const httpTemplate = getNodeTemplate("http");

  return [
    {
      id: "seed_trigger",
      type: "makeStyleNode",
      position: { x: 80, y: 150 },
      data: {
        kind: triggerTemplate.kind,
        title: triggerTemplate.label,
        subtitle: triggerTemplate.description,
        icon: triggerTemplate.icon,
        color: triggerTemplate.color,
        runStatus: "idle"
      }
    },
    {
      id: "seed_integration",
      type: "makeStyleNode",
      position: { x: 390, y: 150 },
      data: {
        kind: integrationTemplate.kind,
        title: integrationTemplate.label,
        subtitle: integrationTemplate.description,
        icon: integrationTemplate.icon,
        color: integrationTemplate.color,
        runStatus: "idle"
      }
    },
    {
      id: "seed_router",
      type: "makeStyleNode",
      position: { x: 700, y: 150 },
      data: {
        kind: routerTemplate.kind,
        title: routerTemplate.label,
        subtitle: routerTemplate.description,
        icon: routerTemplate.icon,
        color: routerTemplate.color,
        runStatus: "idle"
      }
    },
    {
      id: "seed_http",
      type: "makeStyleNode",
      position: { x: 1010, y: 150 },
      data: {
        kind: httpTemplate.kind,
        title: httpTemplate.label,
        subtitle: httpTemplate.description,
        icon: httpTemplate.icon,
        color: httpTemplate.color,
        runStatus: "idle"
      }
    }
  ];
}

export function createSeedEdges(): WorkflowEdge[] {
  return [
    {
      id: "edge_seed_trigger_out_seed_integration_in",
      source: "seed_trigger",
      target: "seed_integration",
      sourceHandle: "out",
      targetHandle: "in",
      type: "filterEdge",
      animated: false,
      data: {
        filter: createDefaultEdgeFilterConfig()
      }
    },
    {
      id: "edge_seed_integration_out_seed_router_in",
      source: "seed_integration",
      target: "seed_router",
      sourceHandle: "out",
      targetHandle: "in",
      type: "filterEdge",
      animated: false,
      data: {
        filter: createDefaultEdgeFilterConfig()
      }
    },
    {
      id: "edge_seed_router_out_seed_http_in",
      source: "seed_router",
      target: "seed_http",
      sourceHandle: "out",
      targetHandle: "in",
      type: "filterEdge",
      animated: false,
      data: {
        filter: createDefaultEdgeFilterConfig()
      }
    }
  ];
}
