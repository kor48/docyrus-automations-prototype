import {
  getAutomationTemplatePreviewNodes,
  type AutomationTemplateDefinition
} from "../model/automationTemplates";

interface TemplatesModalProps {
  isOpen: boolean;
  templates: AutomationTemplateDefinition[];
  onClose: () => void;
  onApplyTemplate: (templateId: string) => void;
}

export default function TemplatesModal({
  isOpen,
  templates,
  onClose,
  onApplyTemplate
}: TemplatesModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div
        className="overlay-card templates-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="templates-modal-header">
          <div>
            <h2>Enterprise Templates</h2>
            <p>Choose a ready enterprise workflow and load it directly to canvas.</p>
          </div>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </header>

        <section className="templates-grid">
          {templates.map((template) => {
            const previewNodes = getAutomationTemplatePreviewNodes(template);
            return (
              <article key={template.id} className="template-card">
                <div className="template-card-head">
                  <h3>{template.name}</h3>
                  <span>{previewNodes.length} nodes</span>
                </div>
                <p>{template.description}</p>
                <div className="template-node-preview">
                  {previewNodes.map((previewNode) => (
                    <span key={previewNode.id} className="template-node-chip">
                      <em>{previewNode.icon}</em>
                      <strong>{previewNode.label}</strong>
                    </span>
                  ))}
                </div>
                <div className="template-card-actions">
                  <button type="button" onClick={() => onApplyTemplate(template.id)}>
                    Load Template
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </div>
  );
}
