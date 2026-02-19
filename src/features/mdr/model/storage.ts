import type { MdrFlowDefinition, MdrRunInstance } from "./types";

export const MDR_FLOWS_STORAGE_KEY = "mdr_flows_v1";
export const MDR_INSTANCES_STORAGE_KEY = "mdr_instances_v1";

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function safeParseArray<T>(value: string | null): T[] {
  if (!value) {
    return [];
  }

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function safeSetItem(key: string, value: string) {
  if (!canUseStorage()) {
    return;
  }

  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage quota and serialization errors in prototype mode
  }
}

export function loadMdrFlows(): MdrFlowDefinition[] {
  if (!canUseStorage()) {
    return [];
  }

  return safeParseArray<MdrFlowDefinition>(window.localStorage.getItem(MDR_FLOWS_STORAGE_KEY));
}

export function saveMdrFlows(flows: MdrFlowDefinition[]) {
  safeSetItem(MDR_FLOWS_STORAGE_KEY, JSON.stringify(flows));
}

export function loadMdrRunInstances(): MdrRunInstance[] {
  if (!canUseStorage()) {
    return [];
  }

  return safeParseArray<MdrRunInstance>(window.localStorage.getItem(MDR_INSTANCES_STORAGE_KEY));
}

export function saveMdrRunInstances(instances: MdrRunInstance[]) {
  safeSetItem(MDR_INSTANCES_STORAGE_KEY, JSON.stringify(instances));
}

export function upsertMdrFlow(flow: MdrFlowDefinition): MdrFlowDefinition[] {
  const currentFlows = loadMdrFlows();
  const index = currentFlows.findIndex((item) => item.id === flow.id);

  if (index < 0) {
    const next = [flow, ...currentFlows];
    saveMdrFlows(next);
    return next;
  }

  const next = [...currentFlows];
  next[index] = flow;
  saveMdrFlows(next);
  return next;
}

export function deleteMdrFlow(mdrId: string): MdrFlowDefinition[] {
  const next = loadMdrFlows().filter((flow) => flow.id !== mdrId);
  saveMdrFlows(next);
  return next;
}

export function appendMdrRunInstance(instance: MdrRunInstance): MdrRunInstance[] {
  const next = [instance, ...loadMdrRunInstances()];
  saveMdrRunInstances(next);
  return next;
}
