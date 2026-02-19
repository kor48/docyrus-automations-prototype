import { useMemo, useState } from "react";
import MdrTableView from "./components/MdrTableView";
import { simulateMdrRun } from "./model/engine";
import { createDefaultMdrFlow, duplicateMdrFlow } from "./model/sample";
import {
  appendMdrRunInstance,
  deleteMdrFlow,
  loadMdrFlows,
  loadMdrRunInstances,
  saveMdrFlows
} from "./model/storage";
import type { MdrFlowDefinition } from "./model/types";
import "./styles/mdr.css";

interface MdrListPageProps {
  onOpenAutomation: () => void;
  onOpenMdrDetail: (mdrId: string) => void;
}

export default function MdrListPage({ onOpenAutomation, onOpenMdrDetail }: MdrListPageProps) {
  const [flows, setFlows] = useState<MdrFlowDefinition[]>(() => loadMdrFlows());
  const [instances, setInstances] = useState(() => loadMdrRunInstances());
  const [searchTerm, setSearchTerm] = useState("");

  const flowCount = flows.length;
  const latestRunAt = useMemo(() => {
    const latest = instances[0];
    if (!latest) {
      return "-";
    }

    return new Date(latest.startedAt).toLocaleString();
  }, [instances]);

  const handleCreate = () => {
    const nameInput = window.prompt("Yeni MDR adi", "Masterdata Request Flow");
    if (!nameInput) {
      return;
    }

    const nextFlow = createDefaultMdrFlow(nameInput);
    const nextFlows = [nextFlow, ...flows];
    setFlows(nextFlows);
    saveMdrFlows(nextFlows);
    onOpenMdrDetail(nextFlow.id);
  };

  const handleOpen = (mdrId: string) => {
    onOpenMdrDetail(mdrId);
  };

  const handleDuplicate = (mdrId: string) => {
    const flow = flows.find((item) => item.id === mdrId);
    if (!flow) {
      return;
    }

    const nextFlow = duplicateMdrFlow(flow);
    const nextFlows = [nextFlow, ...flows];
    setFlows(nextFlows);
    saveMdrFlows(nextFlows);
  };

  const handleDelete = (mdrId: string) => {
    const flow = flows.find((item) => item.id === mdrId);
    if (!flow) {
      return;
    }

    const shouldDelete = window.confirm(`MDR kaydi silinsin mi?\n${flow.name}`);
    if (!shouldDelete) {
      return;
    }

    const nextFlows = deleteMdrFlow(mdrId);
    setFlows(nextFlows);
  };

  const handleSimulateRun = (mdrId: string) => {
    const flow = flows.find((item) => item.id === mdrId);
    if (!flow) {
      return;
    }

    const nextInstance = simulateMdrRun(flow, {
      actorRole: "Requester",
      input: {
        request_title: "Urgent vendor onboarding",
        request_reason: "Need to process invoice flow"
      }
    });

    const nextInstances = appendMdrRunInstance(nextInstance);
    setInstances(nextInstances);
  };

  return (
    <main className="mdr-shell">
      <header className="mdr-topbar">
        <div>
          <h1>MDR Workspace</h1>
          <p>Masterdata request flow design and lifecycle</p>
        </div>
        <div className="mdr-inline-row">
          <div className="mdr-kpi">
            <span>Total MDR</span>
            <strong>{flowCount}</strong>
          </div>
          <div className="mdr-kpi">
            <span>Latest Run</span>
            <strong>{latestRunAt}</strong>
          </div>
          <button type="button" onClick={onOpenAutomation}>
            Automation'a Don
          </button>
        </div>
      </header>

      <MdrTableView
        flows={flows}
        instances={instances}
        searchTerm={searchTerm}
        onSearchTermChange={setSearchTerm}
        onCreate={handleCreate}
        onOpen={handleOpen}
        onDuplicate={handleDuplicate}
        onDelete={handleDelete}
        onSimulateRun={handleSimulateRun}
      />
    </main>
  );
}
