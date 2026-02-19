import { useMemo, useState } from "react";
import MdrFlowDesigner from "./components/MdrFlowDesigner";
import MdrFormDesigner from "./components/MdrFormDesigner";
import MdrLogsPanel from "./components/MdrLogsPanel";
import MdrPublishPanel from "./components/MdrPublishPanel";
import { simulateMdrRun } from "./model/engine";
import { DEMO_ROLE_OPTIONS, type MdrFlowDefinition } from "./model/types";
import {
  appendMdrRunInstance,
  loadMdrFlows,
  loadMdrRunInstances,
  upsertMdrFlow
} from "./model/storage";
import "./styles/mdr.css";

type MdrWorkspaceTab = "form" | "flow" | "publish" | "logs";

interface MdrDetailPageProps {
  mdrId: string;
  onBackToList: () => void;
  onOpenAutomation: () => void;
  onOpenPublicPreview: (slug: string) => void;
}

function findFlowById(mdrId: string): MdrFlowDefinition | null {
  return loadMdrFlows().find((flow) => flow.id === mdrId) ?? null;
}

export default function MdrDetailPage({
  mdrId,
  onBackToList,
  onOpenAutomation,
  onOpenPublicPreview
}: MdrDetailPageProps) {
  const [flow, setFlow] = useState<MdrFlowDefinition | null>(() => findFlowById(mdrId));
  const [instances, setInstances] = useState(() =>
    loadMdrRunInstances().filter((instance) => instance.mdrId === mdrId)
  );
  const [activeTab, setActiveTab] = useState<MdrWorkspaceTab>("form");

  const handleChangeFlow = (nextFlow: MdrFlowDefinition) => {
    setFlow(nextFlow);
    upsertMdrFlow(nextFlow);
  };

  const handleSimulateRun = () => {
    if (!flow) {
      return;
    }

    const nextInstance = simulateMdrRun(flow, {
      actorRole: "Requester",
      input: {
        request_title: "Urgent supplier masterdata",
        request_reason: "Need supplier for payment run",
        budget: 1800
      }
    });

    const nextInstances = appendMdrRunInstance(nextInstance).filter(
      (instance) => instance.mdrId === flow.id
    );
    setInstances(nextInstances);
  };

  const formStepOptions = useMemo(() => {
    if (!flow) {
      return [];
    }

    return flow.formSteps
      .slice()
      .sort((left, right) => left.order - right.order)
      .map((step) => ({
        id: step.id,
        name: step.name
      }));
  }, [flow]);

  if (!flow) {
    return (
      <main className="mdr-shell">
        <header className="mdr-topbar">
          <div>
            <h1>MDR not found</h1>
            <p>Bu MDR kaydi bulunamadi veya silinmis olabilir.</p>
          </div>
          <button type="button" onClick={onBackToList}>
            MDR List'e Don
          </button>
        </header>
      </main>
    );
  }

  return (
    <main className="mdr-shell">
      <header className="mdr-topbar">
        <div>
          <h1>{flow.name}</h1>
          <p>
            {flow.slug} • v{flow.version}
          </p>
        </div>
        <div className="mdr-inline-row">
          <button type="button" onClick={onBackToList}>
            MDR List'e Don
          </button>
          <button type="button" onClick={onOpenAutomation}>
            Automation'a Don
          </button>
          <button type="button" className="mdr-primary-button" onClick={handleSimulateRun}>
            Simulate Run
          </button>
        </div>
      </header>

      <nav className="mdr-tabs" aria-label="MDR workspace tabs">
        <button
          type="button"
          className={activeTab === "form" ? "is-active" : ""}
          onClick={() => setActiveTab("form")}
        >
          Form Tasarimi
        </button>
        <button
          type="button"
          className={activeTab === "flow" ? "is-active" : ""}
          onClick={() => setActiveTab("flow")}
        >
          Flow Tasarimi
        </button>
        <button
          type="button"
          className={activeTab === "publish" ? "is-active" : ""}
          onClick={() => setActiveTab("publish")}
        >
          Publish
        </button>
        <button
          type="button"
          className={activeTab === "logs" ? "is-active" : ""}
          onClick={() => setActiveTab("logs")}
        >
          Loglar
        </button>
      </nav>

      <section className="mdr-content">
        {activeTab === "form" ? (
          <MdrFormDesigner
            flow={flow}
            roleOptions={[...DEMO_ROLE_OPTIONS]}
            onChange={handleChangeFlow}
          />
        ) : null}

        {activeTab === "flow" ? (
          <MdrFlowDesigner
            flow={flow}
            formStepOptions={formStepOptions}
            roleOptions={[...DEMO_ROLE_OPTIONS]}
            onChange={handleChangeFlow}
          />
        ) : null}

        {activeTab === "publish" ? (
          <MdrPublishPanel
            flow={flow}
            onChange={handleChangeFlow}
            onOpenPreview={(slug) => onOpenPublicPreview(slug)}
          />
        ) : null}

        {activeTab === "logs" ? <MdrLogsPanel instances={instances} /> : null}
      </section>
    </main>
  );
}
