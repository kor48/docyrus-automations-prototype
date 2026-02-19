import { useEffect, useMemo, useState } from "react";
import type {
  MdrFieldSourceKind,
  MdrFlowDefinition,
  MdrRuleAction,
  MdrRuleOperator
} from "../model/types";

interface MdrFormDesignerProps {
  flow: MdrFlowDefinition;
  roleOptions: string[];
  onChange: (nextFlow: MdrFlowDefinition) => void;
}

function buildId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

const FIELD_SOURCE_OPTIONS: Array<{ value: MdrFieldSourceKind; label: string }> = [
  { value: "text", label: "Text" },
  { value: "static_table", label: "Static Table" },
  { value: "datasource_field", label: "Datasource Field" },
  { value: "integration_field", label: "Integration Field" }
];

const RULE_OPERATOR_OPTIONS: MdrRuleOperator[] = [
  "equals",
  "not_equals",
  "contains",
  "starts_with",
  "ends_with",
  "gt",
  "lt",
  "exists"
];

const RULE_ACTION_OPTIONS: MdrRuleAction[] = ["show", "hide", "require", "readonly"];

function toJsonString(value: unknown): string {
  if (!value) {
    return "";
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "";
  }
}

function parseJsonRows(raw: string): Array<Record<string, unknown>> {
  if (!raw.trim()) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
      : [];
  } catch {
    return [];
  }
}

export default function MdrFormDesigner({ flow, roleOptions, onChange }: MdrFormDesignerProps) {
  const [selectedStepId, setSelectedStepId] = useState<string>(flow.formSteps[0]?.id ?? "");

  useEffect(() => {
    if (!flow.formSteps.some((step) => step.id === selectedStepId)) {
      setSelectedStepId(flow.formSteps[0]?.id ?? "");
    }
  }, [flow.formSteps, selectedStepId]);

  const selectedStep = useMemo(
    () => flow.formSteps.find((step) => step.id === selectedStepId) ?? null,
    [flow.formSteps, selectedStepId]
  );

  const updateStep = (stepId: string, updater: (step: MdrFlowDefinition["formSteps"][number]) => MdrFlowDefinition["formSteps"][number]) => {
    onChange({
      ...flow,
      updatedAt: new Date().toISOString(),
      formSteps: flow.formSteps
        .map((step) => (step.id === stepId ? updater(step) : step))
        .sort((left, right) => left.order - right.order)
    });
  };

  const addStep = () => {
    const nextStepId = buildId("mdr_step");
    const nextOrder = flow.formSteps.length + 1;
    const nextSteps = [
      ...flow.formSteps,
      {
        id: nextStepId,
        name: `Step ${nextOrder}`,
        order: nextOrder,
        allowedRoles: ["Requester"],
        fields: [],
        rules: []
      }
    ];

    onChange({
      ...flow,
      updatedAt: new Date().toISOString(),
      formSteps: nextSteps
    });
    setSelectedStepId(nextStepId);
  };

  const removeStep = (stepId: string) => {
    if (flow.formSteps.length <= 1) {
      return;
    }

    const nextSteps = flow.formSteps
      .filter((step) => step.id !== stepId)
      .map((step, index) => ({ ...step, order: index + 1 }));

    onChange({
      ...flow,
      updatedAt: new Date().toISOString(),
      formSteps: nextSteps
    });

    if (selectedStepId === stepId) {
      setSelectedStepId(nextSteps[0]?.id ?? "");
    }
  };

  if (!selectedStep) {
    return (
      <section className="mdr-card">
        <p>Form step bulunamadi.</p>
      </section>
    );
  }

  return (
    <section className="mdr-card mdr-form-designer">
      <header className="mdr-form-designer-header">
        <div>
          <h3>Form Tasarimi</h3>
          <p>Datasource-independent step + field + rule designer</p>
        </div>
        <button type="button" className="mdr-primary-button" onClick={addStep}>
          Step Ekle
        </button>
      </header>

      <div className="mdr-form-layout">
        <aside className="mdr-step-list">
          {flow.formSteps
            .slice()
            .sort((left, right) => left.order - right.order)
            .map((step) => (
              <button
                type="button"
                key={step.id}
                className={`mdr-step-item ${step.id === selectedStepId ? "is-active" : ""}`}
                onClick={() => setSelectedStepId(step.id)}
              >
                <span>{step.order}. {step.name}</span>
                <small>{step.fields.length} fields</small>
              </button>
            ))}
        </aside>

        <div className="mdr-step-config">
          <div className="mdr-section-grid">
            <label className="mdr-label" htmlFor={`mdr_step_name_${selectedStep.id}`}>
              Step Name
            </label>
            <input
              id={`mdr_step_name_${selectedStep.id}`}
              className="mdr-input"
              value={selectedStep.name}
              onChange={(event) =>
                updateStep(selectedStep.id, (step) => ({
                  ...step,
                  name: event.target.value
                }))
              }
            />

            <label className="mdr-label">Allowed Roles</label>
            <div className="mdr-role-row">
              {roleOptions.map((roleOption) => {
                const isChecked = selectedStep.allowedRoles.includes(roleOption);
                return (
                  <label key={roleOption} className="mdr-checkbox-item">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(event) => {
                        const nextRoles = event.target.checked
                          ? [...selectedStep.allowedRoles, roleOption]
                          : selectedStep.allowedRoles.filter((role) => role !== roleOption);
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          allowedRoles: Array.from(new Set(nextRoles))
                        }));
                      }}
                    />
                    {roleOption}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="mdr-subsection">
            <div className="mdr-subsection-head">
              <h4>Fields</h4>
              <button
                type="button"
                onClick={() => {
                  updateStep(selectedStep.id, (step) => ({
                    ...step,
                    fields: [
                      ...step.fields,
                      {
                        id: buildId("mdr_field"),
                        key: `field_${step.fields.length + 1}`,
                        label: `Field ${step.fields.length + 1}`,
                        type: "text",
                        sourceKind: "text",
                        required: false,
                        readonly: false,
                        defaultValue: ""
                      }
                    ]
                  }));
                }}
              >
                Field Ekle
              </button>
            </div>

            {selectedStep.fields.length > 0 ? (
              selectedStep.fields.map((field) => (
                <article key={field.id} className="mdr-field-card">
                  <div className="mdr-field-grid">
                    <input
                      className="mdr-input"
                      value={field.key}
                      onChange={(event) =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          fields: step.fields.map((currentField) =>
                            currentField.id === field.id
                              ? { ...currentField, key: event.target.value }
                              : currentField
                          )
                        }))
                      }
                      placeholder="key"
                    />
                    <input
                      className="mdr-input"
                      value={field.label}
                      onChange={(event) =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          fields: step.fields.map((currentField) =>
                            currentField.id === field.id
                              ? { ...currentField, label: event.target.value }
                              : currentField
                          )
                        }))
                      }
                      placeholder="label"
                    />
                    <input
                      className="mdr-input"
                      value={field.type}
                      onChange={(event) =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          fields: step.fields.map((currentField) =>
                            currentField.id === field.id
                              ? { ...currentField, type: event.target.value }
                              : currentField
                          )
                        }))
                      }
                      placeholder="type"
                    />
                    <select
                      className="mdr-input"
                      value={field.sourceKind}
                      onChange={(event) =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          fields: step.fields.map((currentField) =>
                            currentField.id === field.id
                              ? {
                                  ...currentField,
                                  sourceKind: event.target.value as MdrFieldSourceKind
                                }
                              : currentField
                          )
                        }))
                      }
                    >
                      {FIELD_SOURCE_OPTIONS.map((sourceOption) => (
                        <option key={sourceOption.value} value={sourceOption.value}>
                          {sourceOption.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mdr-field-grid">
                    <input
                      className="mdr-input"
                      placeholder="sourceRef key"
                      value={field.sourceRef?.key ?? ""}
                      onChange={(event) =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          fields: step.fields.map((currentField) =>
                            currentField.id === field.id
                              ? {
                                  ...currentField,
                                  sourceRef: {
                                    ...(currentField.sourceRef ?? {}),
                                    key: event.target.value
                                  }
                                }
                              : currentField
                          )
                        }))
                      }
                    />
                    <input
                      className="mdr-input"
                      placeholder="sourceRef value"
                      value={field.sourceRef?.value ?? ""}
                      onChange={(event) =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          fields: step.fields.map((currentField) =>
                            currentField.id === field.id
                              ? {
                                  ...currentField,
                                  sourceRef: {
                                    ...(currentField.sourceRef ?? {}),
                                    value: event.target.value
                                  }
                                }
                              : currentField
                          )
                        }))
                      }
                    />
                    <label className="mdr-checkbox-item">
                      <input
                        type="checkbox"
                        checked={field.required}
                        onChange={(event) =>
                          updateStep(selectedStep.id, (step) => ({
                            ...step,
                            fields: step.fields.map((currentField) =>
                              currentField.id === field.id
                                ? {
                                    ...currentField,
                                    required: event.target.checked
                                  }
                                : currentField
                            )
                          }))
                        }
                      />
                      required
                    </label>
                    <label className="mdr-checkbox-item">
                      <input
                        type="checkbox"
                        checked={field.readonly}
                        onChange={(event) =>
                          updateStep(selectedStep.id, (step) => ({
                            ...step,
                            fields: step.fields.map((currentField) =>
                              currentField.id === field.id
                                ? {
                                    ...currentField,
                                    readonly: event.target.checked
                                  }
                                : currentField
                            )
                          }))
                        }
                      />
                      readonly
                    </label>
                  </div>

                  <input
                    className="mdr-input"
                    placeholder="default value"
                    value={typeof field.defaultValue === "string" ? field.defaultValue : toJsonString(field.defaultValue)}
                    onChange={(event) =>
                      updateStep(selectedStep.id, (step) => ({
                        ...step,
                        fields: step.fields.map((currentField) =>
                          currentField.id === field.id
                            ? {
                                ...currentField,
                                defaultValue: event.target.value
                              }
                            : currentField
                        )
                      }))
                    }
                  />

                  {field.sourceKind === "static_table" ? (
                    <div className="mdr-field-static-table">
                      <input
                        className="mdr-input"
                        placeholder="columns (comma separated)"
                        value={(field.staticTableColumns ?? []).join(",")}
                        onChange={(event) =>
                          updateStep(selectedStep.id, (step) => ({
                            ...step,
                            fields: step.fields.map((currentField) =>
                              currentField.id === field.id
                                ? {
                                    ...currentField,
                                    staticTableColumns: event.target.value
                                      .split(",")
                                      .map((item) => item.trim())
                                      .filter(Boolean)
                                  }
                                : currentField
                            )
                          }))
                        }
                      />
                      <textarea
                        className="mdr-textarea"
                        rows={4}
                        placeholder='rows JSON: [{"col":"value"}]'
                        value={toJsonString(field.staticTableRows)}
                        onChange={(event) =>
                          updateStep(selectedStep.id, (step) => ({
                            ...step,
                            fields: step.fields.map((currentField) =>
                              currentField.id === field.id
                                ? {
                                    ...currentField,
                                    staticTableRows: parseJsonRows(event.target.value)
                                  }
                                : currentField
                            )
                          }))
                        }
                      />
                    </div>
                  ) : null}

                  <div className="mdr-inline-actions">
                    <button
                      type="button"
                      className="danger"
                      onClick={() =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          fields: step.fields.filter((currentField) => currentField.id !== field.id)
                        }))
                      }
                    >
                      Field Sil
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <p className="mdr-muted">Bu step icin field eklenmedi.</p>
            )}
          </div>

          <div className="mdr-subsection">
            <div className="mdr-subsection-head">
              <h4>Rules (if/then)</h4>
              <button
                type="button"
                onClick={() =>
                  updateStep(selectedStep.id, (step) => ({
                    ...step,
                    rules: [
                      ...step.rules,
                      {
                        id: buildId("mdr_rule"),
                        whenPath: "request_title",
                        operator: "contains",
                        value: "urgent",
                        action: "show",
                        targetFieldKey: step.fields[0]?.key ?? "",
                        roles: []
                      }
                    ]
                  }))
                }
              >
                Rule Ekle
              </button>
            </div>

            {selectedStep.rules.length > 0 ? (
              selectedStep.rules.map((rule) => (
                <article key={rule.id} className="mdr-rule-card">
                  <div className="mdr-field-grid">
                    <input
                      className="mdr-input"
                      value={rule.whenPath}
                      onChange={(event) =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          rules: step.rules.map((currentRule) =>
                            currentRule.id === rule.id
                              ? { ...currentRule, whenPath: event.target.value }
                              : currentRule
                          )
                        }))
                      }
                      placeholder="when path"
                    />
                    <select
                      className="mdr-input"
                      value={rule.operator}
                      onChange={(event) =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          rules: step.rules.map((currentRule) =>
                            currentRule.id === rule.id
                              ? {
                                  ...currentRule,
                                  operator: event.target.value as MdrRuleOperator
                                }
                              : currentRule
                          )
                        }))
                      }
                    >
                      {RULE_OPERATOR_OPTIONS.map((operatorOption) => (
                        <option key={operatorOption} value={operatorOption}>
                          {operatorOption}
                        </option>
                      ))}
                    </select>
                    <input
                      className="mdr-input"
                      value={rule.value}
                      onChange={(event) =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          rules: step.rules.map((currentRule) =>
                            currentRule.id === rule.id
                              ? { ...currentRule, value: event.target.value }
                              : currentRule
                          )
                        }))
                      }
                      placeholder="value"
                    />
                  </div>
                  <div className="mdr-field-grid">
                    <select
                      className="mdr-input"
                      value={rule.action}
                      onChange={(event) =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          rules: step.rules.map((currentRule) =>
                            currentRule.id === rule.id
                              ? { ...currentRule, action: event.target.value as MdrRuleAction }
                              : currentRule
                          )
                        }))
                      }
                    >
                      {RULE_ACTION_OPTIONS.map((actionOption) => (
                        <option key={actionOption} value={actionOption}>
                          {actionOption}
                        </option>
                      ))}
                    </select>
                    <input
                      className="mdr-input"
                      value={rule.targetFieldKey}
                      onChange={(event) =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          rules: step.rules.map((currentRule) =>
                            currentRule.id === rule.id
                              ? { ...currentRule, targetFieldKey: event.target.value }
                              : currentRule
                          )
                        }))
                      }
                      placeholder="target field key"
                    />
                    <input
                      className="mdr-input"
                      value={(rule.roles ?? []).join(",")}
                      onChange={(event) =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          rules: step.rules.map((currentRule) =>
                            currentRule.id === rule.id
                              ? {
                                  ...currentRule,
                                  roles: event.target.value
                                    .split(",")
                                    .map((item) => item.trim())
                                    .filter(Boolean)
                                }
                              : currentRule
                          )
                        }))
                      }
                      placeholder="roles (comma separated)"
                    />
                  </div>
                  <div className="mdr-inline-actions">
                    <button
                      type="button"
                      className="danger"
                      onClick={() =>
                        updateStep(selectedStep.id, (step) => ({
                          ...step,
                          rules: step.rules.filter((currentRule) => currentRule.id !== rule.id)
                        }))
                      }
                    >
                      Rule Sil
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <p className="mdr-muted">Rule eklenmedi.</p>
            )}
          </div>

          <div className="mdr-inline-actions">
            <button type="button" className="danger" onClick={() => removeStep(selectedStep.id)}>
              Step Sil
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
