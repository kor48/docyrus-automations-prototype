import { useEffect, useMemo, useState } from "react";
import MdrFormDesigner from "../../mdr/components/MdrFormDesigner";
import MdrLogsPanel from "../../mdr/components/MdrLogsPanel";
import MdrPublishPanel from "../../mdr/components/MdrPublishPanel";
import type { MdrFlowDefinition, MdrRunInstance } from "../../mdr/model/types";
import type { MdrApprovalMode, MdrNotificationChannel } from "../model/types";
import "../../mdr/styles/mdr.css";

type MdrStudioTab = "form" | "orchestration" | "publish" | "logs";

export interface MdrCanvasBlueprintConfig {
  approvalMode: MdrApprovalMode;
  approvalRoles: string[];
  minApprovals: number;
  revisionWaitMinutes: number;
  includeRevisionBranch: boolean;
  includeRejectBranch: boolean;
  notificationChannels: MdrNotificationChannel[];
}

interface MdrStudioModalProps {
  isOpen: boolean;
  flow: MdrFlowDefinition;
  roleOptions: string[];
  instances: MdrRunInstance[];
  onClose: () => void;
  onChangeFlow: (nextFlow: MdrFlowDefinition) => void;
  onSimulateRun: () => void;
  onOpenPublicPreview: (slug: string) => void;
  onApplyBlueprint: (config: MdrCanvasBlueprintConfig) => void;
}

function toStepRolesText(roles: string[]): string {
  if (roles.length === 0) {
    return "Tum roller";
  }

  return roles.join(", ");
}

export default function MdrStudioModal({
  isOpen,
  flow,
  roleOptions,
  instances,
  onClose,
  onChangeFlow,
  onSimulateRun,
  onOpenPublicPreview,
  onApplyBlueprint
}: MdrStudioModalProps) {
  const [activeTab, setActiveTab] = useState<MdrStudioTab>("form");
  const [approvalMode, setApprovalMode] = useState<MdrApprovalMode>("sequential");
  const [approvalRoles, setApprovalRoles] = useState<string[]>(["Team Lead", "Finance"]);
  const [minApprovals, setMinApprovals] = useState(1);
  const [revisionWaitMinutes, setRevisionWaitMinutes] = useState(30);
  const [includeRevisionBranch, setIncludeRevisionBranch] = useState(true);
  const [includeRejectBranch, setIncludeRejectBranch] = useState(true);
  const [notificationChannels, setNotificationChannels] = useState<MdrNotificationChannel[]>([
    "push",
    "email"
  ]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setActiveTab("form");
  }, [isOpen]);

  const orderedFormSteps = useMemo(
    () => flow.formSteps.slice().sort((left, right) => left.order - right.order),
    [flow.formSteps]
  );

  if (!isOpen) {
    return null;
  }

  return (
    <div className="overlay-backdrop mdr-studio-backdrop" onClick={onClose}>
      <div
        className="overlay-card mdr-studio-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="mdr-studio-header">
          <div>
            <h2>MDR Studio</h2>
            <p>
              Form builder + node orchestration ayni otomasyon ekraninda.
            </p>
          </div>
          <div className="mdr-inline-actions">
            <button type="button" onClick={onSimulateRun}>
              Simulate Run
            </button>
            <button type="button" onClick={onClose}>
              Kapat
            </button>
          </div>
        </header>

        <nav className="mdr-tabs mdr-studio-tabs" aria-label="MDR studio tabs">
          <button
            type="button"
            className={activeTab === "form" ? "is-active" : ""}
            onClick={() => setActiveTab("form")}
          >
            Form Build
          </button>
          <button
            type="button"
            className={activeTab === "orchestration" ? "is-active" : ""}
            onClick={() => setActiveTab("orchestration")}
          >
            Flow Orchestration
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

        <section className="mdr-studio-content">
          {activeTab === "form" ? (
            <>
              <section className="mdr-card mdr-step-canvas-card">
                <header className="mdr-step-canvas-header">
                  <h3>Step Canvas</h3>
                  <p>Step'ler burada sirayla ilerler; her step farkli rol ve kural gorebilir.</p>
                </header>

                {orderedFormSteps.length > 0 ? (
                  <div className="mdr-step-canvas-track">
                    {orderedFormSteps.map((step, index) => (
                      <article key={step.id} className="mdr-step-canvas-item">
                        <strong>
                          {index + 1}. {step.name}
                        </strong>
                        <small>{step.fields.length} field</small>
                        <small>Roles: {toStepRolesText(step.allowedRoles)}</small>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="mdr-muted">
                    Henuz step yok. Alttaki form designer ile ilk step'i ekleyebilirsin.
                  </p>
                )}
              </section>

              <MdrFormDesigner
                flow={flow}
                roleOptions={roleOptions}
                onChange={onChangeFlow}
              />
            </>
          ) : null}

          {activeTab === "orchestration" ? (
            <section className="mdr-card mdr-orchestration-card">
              <header className="mdr-flow-designer-header">
                <h3>Node Tabanli MDR Kurulumu</h3>
                <p>
                  Bu ayarlar ile akisi otomasyon canvas'ina node + edge olarak yerlestir.
                </p>
              </header>

              <div className="mdr-node-config-grid">
                <label className="mdr-label" htmlFor={`mdr_blueprint_mode_${flow.id}`}>
                  Approval Mode
                </label>
                <select
                  id={`mdr_blueprint_mode_${flow.id}`}
                  className="mdr-input"
                  value={approvalMode}
                  onChange={(event) => setApprovalMode(event.target.value as MdrApprovalMode)}
                >
                  <option value="sequential">Sequential</option>
                  <option value="parallel">Parallel</option>
                </select>

                <label className="mdr-label" htmlFor={`mdr_blueprint_min_${flow.id}`}>
                  Min Approvals
                </label>
                <input
                  id={`mdr_blueprint_min_${flow.id}`}
                  className="mdr-input"
                  type="number"
                  min={1}
                  max={20}
                  value={minApprovals}
                  onChange={(event) =>
                    setMinApprovals(Math.max(1, Math.min(20, Number(event.target.value) || 1)))
                  }
                />

                <label className="mdr-label" htmlFor={`mdr_blueprint_wait_${flow.id}`}>
                  Revision Wait (minute)
                </label>
                <input
                  id={`mdr_blueprint_wait_${flow.id}`}
                  className="mdr-input"
                  type="number"
                  min={1}
                  max={10080}
                  value={revisionWaitMinutes}
                  onChange={(event) =>
                    setRevisionWaitMinutes(
                      Math.max(1, Math.min(10080, Number(event.target.value) || 1))
                    )
                  }
                />
              </div>

              <div className="mdr-subsection">
                <h4>Approval Roles</h4>
                <div className="mdr-role-row">
                  {roleOptions.map((roleOption) => {
                    const isChecked = approvalRoles.includes(roleOption);
                    return (
                      <label key={roleOption} className="mdr-checkbox-item">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(event) =>
                            setApprovalRoles((currentRoles) => {
                              if (event.target.checked) {
                                return Array.from(new Set([...currentRoles, roleOption]));
                              }

                              return currentRoles.filter((role) => role !== roleOption);
                            })
                          }
                        />
                        {roleOption}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="mdr-subsection">
                <h4>Notification Channels</h4>
                <div className="mdr-role-row">
                  {(["push", "email", "integration"] as MdrNotificationChannel[]).map((channel) => {
                    const isChecked = notificationChannels.includes(channel);
                    return (
                      <label key={channel} className="mdr-checkbox-item">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(event) =>
                            setNotificationChannels((currentChannels) => {
                              if (event.target.checked) {
                                return Array.from(new Set([...currentChannels, channel]));
                              }

                              const next = currentChannels.filter((item) => item !== channel);
                              return next.length > 0 ? next : ["push"];
                            })
                          }
                        />
                        {channel}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="mdr-subsection">
                <h4>Branching</h4>
                <div className="mdr-role-row">
                  <label className="mdr-checkbox-item">
                    <input
                      type="checkbox"
                      checked={includeRevisionBranch}
                      onChange={(event) => setIncludeRevisionBranch(event.target.checked)}
                    />
                    Revision branch
                  </label>
                  <label className="mdr-checkbox-item">
                    <input
                      type="checkbox"
                      checked={includeRejectBranch}
                      onChange={(event) => setIncludeRejectBranch(event.target.checked)}
                    />
                    Reject branch
                  </label>
                </div>
              </div>

              <p className="mdr-muted">
                Sonrasinda node popup'lariyla form step, onay, SLA ve edge filtre kurallarini detayli
                duzenleyebilirsin.
              </p>

              <div className="mdr-inline-actions">
                <button
                  type="button"
                  className="mdr-primary-button"
                  onClick={() =>
                    onApplyBlueprint({
                      approvalMode,
                      approvalRoles: approvalRoles.length > 0 ? approvalRoles : ["Team Lead"],
                      minApprovals,
                      revisionWaitMinutes,
                      includeRevisionBranch,
                      includeRejectBranch,
                      notificationChannels
                    })
                  }
                >
                  MDR Akisini Canvasa Ekle
                </button>
              </div>
            </section>
          ) : null}

          {activeTab === "publish" ? (
            <MdrPublishPanel
              flow={flow}
              onChange={onChangeFlow}
              onOpenPreview={(slug) => onOpenPublicPreview(slug)}
            />
          ) : null}

          {activeTab === "logs" ? <MdrLogsPanel instances={instances} /> : null}
        </section>
      </div>
    </div>
  );
}
