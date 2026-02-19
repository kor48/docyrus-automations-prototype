import type { MdrFlowDefinition } from "../model/types";

interface MdrPublishPanelProps {
  flow: MdrFlowDefinition;
  onChange: (nextFlow: MdrFlowDefinition) => void;
  onOpenPreview: (slug: string) => void;
}

export default function MdrPublishPanel({ flow, onChange, onOpenPreview }: MdrPublishPanelProps) {
  const publishConfig = flow.publish ?? {
    title: flow.name,
    description: "",
    accessMode: "public_demo" as const
  };

  const updatePublishConfig = (nextConfig: typeof publishConfig) => {
    onChange({
      ...flow,
      publish: nextConfig,
      updatedAt: new Date().toISOString()
    });
  };

  const handlePublish = () => {
    onChange({
      ...flow,
      status: "published",
      version: flow.version + 1,
      updatedAt: new Date().toISOString(),
      publish: {
        ...publishConfig,
        title: publishConfig.title.trim() || flow.name,
        publishedAt: new Date().toISOString()
      }
    });
  };

  const handleUnpublish = () => {
    onChange({
      ...flow,
      status: "draft",
      updatedAt: new Date().toISOString(),
      publish: {
        ...publishConfig,
        publishedAt: undefined
      }
    });
  };

  return (
    <section className="mdr-card mdr-publish-panel">
      <header className="mdr-publish-header">
        <div>
          <h3>Publish</h3>
          <p>Publish flow and open public preview link</p>
        </div>
        <span className={`mdr-status-chip is-${flow.status}`}>{flow.status}</span>
      </header>

      <label className="mdr-label" htmlFor={`mdr_publish_title_${flow.id}`}>
        Public Title
      </label>
      <input
        id={`mdr_publish_title_${flow.id}`}
        className="mdr-input"
        value={publishConfig.title}
        onChange={(event) => updatePublishConfig({ ...publishConfig, title: event.target.value })}
      />

      <label className="mdr-label" htmlFor={`mdr_publish_desc_${flow.id}`}>
        Description
      </label>
      <textarea
        id={`mdr_publish_desc_${flow.id}`}
        className="mdr-textarea"
        rows={4}
        value={publishConfig.description}
        onChange={(event) =>
          updatePublishConfig({
            ...publishConfig,
            description: event.target.value
          })
        }
      />

      <label className="mdr-label" htmlFor={`mdr_publish_access_${flow.id}`}>
        Access Mode
      </label>
      <select
        id={`mdr_publish_access_${flow.id}`}
        className="mdr-input"
        value={publishConfig.accessMode}
        onChange={(event) =>
          updatePublishConfig({
            ...publishConfig,
            accessMode: event.target.value as "public_demo"
          })
        }
      >
        <option value="public_demo">Public demo</option>
      </select>

      <div className="mdr-publish-preview-url">
        <span>Public URL</span>
        <code>/mdr/public/{flow.slug}</code>
      </div>

      <div className="mdr-inline-actions">
        <button type="button" className="mdr-primary-button" onClick={handlePublish}>
          Publish
        </button>
        <button type="button" onClick={handleUnpublish}>
          Unpublish
        </button>
        <button
          type="button"
          onClick={() => onOpenPreview(flow.slug)}
          disabled={flow.status !== "published"}
        >
          Open Public Preview
        </button>
      </div>
    </section>
  );
}
