import { useMemo, useState } from "react";
import { appendMdrRunInstance, loadMdrFlows } from "./model/storage";
import { DEMO_ROLE_OPTIONS } from "./model/types";
import { evaluateFormStepView, simulateMdrRun } from "./model/engine";
import "./styles/mdr.css";

interface MdrPublicPreviewPageProps {
  slug: string;
  onBackToList: () => void;
}

export default function MdrPublicPreviewPage({ slug, onBackToList }: MdrPublicPreviewPageProps) {
  const flow = useMemo(() => {
    return (
      loadMdrFlows().find((currentFlow) => currentFlow.slug === slug && currentFlow.status === "published") ??
      null
    );
  }, [slug]);
  const [role, setRole] = useState<string>("Requester");
  const [stepIndex, setStepIndex] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const sortedSteps = useMemo(() => {
    if (!flow) {
      return [];
    }

    return flow.formSteps.slice().sort((left, right) => left.order - right.order);
  }, [flow]);

  const currentStep = sortedSteps[stepIndex] ?? null;
  const resolvedFields = useMemo(() => {
    if (!currentStep) {
      return [];
    }

    return evaluateFormStepView(currentStep, role, {
      request_title: "Urgent supplier masterdata",
      budget: 2000
    }).filter((field) => field.visible);
  }, [currentStep, role]);

  if (!flow) {
    return (
      <main className="mdr-shell mdr-public-shell">
        <section className="mdr-card">
          <h1>Publish edilmis MDR bulunamadi</h1>
          <p>Bu link aktif bir MDR formuna ait degil.</p>
          <button type="button" onClick={onBackToList}>
            MDR List'e Don
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="mdr-shell mdr-public-shell">
      <section className="mdr-card mdr-public-card">
        <header className="mdr-public-header">
          <div>
            <h1>{flow.publish?.title || flow.name}</h1>
            <p>{flow.publish?.description || "Public preview mode"}</p>
          </div>
          <div className="mdr-inline-row">
            <label className="mdr-label" htmlFor={`mdr_public_role_${flow.id}`}>
              Role
            </label>
            <select
              id={`mdr_public_role_${flow.id}`}
              className="mdr-input"
              value={role}
              onChange={(event) => setRole(event.target.value)}
            >
              {DEMO_ROLE_OPTIONS.map((roleOption) => (
                <option key={roleOption} value={roleOption}>
                  {roleOption}
                </option>
              ))}
            </select>
          </div>
        </header>

        {currentStep ? (
          <>
            <div className="mdr-public-stephead">
              <h2>
                Step {stepIndex + 1} / {sortedSteps.length}: {currentStep.name}
              </h2>
              <p>Role-based visible fields are rendered below.</p>
            </div>

            <div className="mdr-public-fields">
              {resolvedFields.length > 0 ? (
                resolvedFields.map((field) => (
                  <div key={field.id} className="mdr-public-field">
                    <label>{field.label}</label>
                    {field.sourceKind === "static_table" ? (
                      <div className="mdr-table-wrap">
                        <table className="mdr-table">
                          <thead>
                            <tr>
                              {(field.staticTableColumns ?? []).map((column) => (
                                <th key={column}>{column}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {(field.staticTableRows ?? []).map((row, rowIndex) => (
                              <tr key={`${field.id}_row_${rowIndex}`}>
                                {(field.staticTableColumns ?? []).map((column) => (
                                  <td key={`${field.id}_${rowIndex}_${column}`}>
                                    {String(row[column] ?? "")}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : field.sourceKind === "datasource_field" ||
                      field.sourceKind === "integration_field" ? (
                      <input
                        type="text"
                        className="mdr-input"
                        readOnly
                        value={JSON.stringify(field.sourceRef ?? {})}
                      />
                    ) : (
                      <input
                        type="text"
                        className="mdr-input"
                        readOnly={field.readonly}
                        placeholder={field.required ? "required" : "optional"}
                        defaultValue={typeof field.defaultValue === "string" ? field.defaultValue : ""}
                      />
                    )}
                    <small>
                      key: {field.key} • required: {String(field.required)} • readonly: {String(field.readonly)}
                    </small>
                  </div>
                ))
              ) : (
                <p className="mdr-muted">Bu rolde gosterilecek field yok.</p>
              )}
            </div>

            <div className="mdr-inline-actions">
              <button
                type="button"
                onClick={() => setStepIndex((current) => Math.max(0, current - 1))}
                disabled={stepIndex <= 0}
              >
                Onceki
              </button>
              <button
                type="button"
                onClick={() => setStepIndex((current) => Math.min(sortedSteps.length - 1, current + 1))}
                disabled={stepIndex >= sortedSteps.length - 1}
              >
                Sonraki
              </button>
              <button
                type="button"
                className="mdr-primary-button"
                onClick={() => {
                  appendMdrRunInstance(
                    simulateMdrRun(flow, {
                      actorRole: role,
                      input: {
                        request_title: "Submitted from public preview"
                      }
                    })
                  );
                  setIsSubmitted(true);
                }}
              >
                Submit (simulate)
              </button>
              <button type="button" onClick={onBackToList}>
                MDR List'e Don
              </button>
            </div>

            {isSubmitted ? (
              <p className="mdr-success-note">Submit simule edildi. Instance loglarina eklendi.</p>
            ) : null}
          </>
        ) : (
          <p className="mdr-muted">Form step bulunamadi.</p>
        )}
      </section>
    </main>
  );
}
