interface TopToolbarProps {
  nodeCount: number;
  edgeCount: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  onClearCanvas: () => void;
  onDeleteSelection: () => void;
  onOpenExternalDatasourceMenu: () => void;
  onOpenMdr: () => void;
  onOpenTemplates: () => void;
  canDeleteSelection: boolean;
}

export default function TopToolbar({
  nodeCount,
  edgeCount,
  onZoomIn,
  onZoomOut,
  onFitView,
  onClearCanvas,
  onDeleteSelection,
  onOpenExternalDatasourceMenu,
  onOpenMdr,
  onOpenTemplates,
  canDeleteSelection
}: TopToolbarProps) {
  return (
    <header className="editor-toolbar">
      <div className="toolbar-brand">
        <span className="brand-mark">MK</span>
        <div>
          <h1>Docyrus Automations</h1>
          <p>Make-style visual workflow prototype</p>
        </div>
      </div>

      <div className="toolbar-stats" aria-label="graph statistics">
        <span>Nodes {nodeCount}</span>
        <span>Edges {edgeCount}</span>
      </div>

      <div className="toolbar-actions">
        <button type="button" onClick={onZoomOut}>
          Zoom -
        </button>
        <button type="button" onClick={onZoomIn}>
          Zoom +
        </button>
        <button type="button" onClick={onFitView}>
          Fit View
        </button>
        <button type="button" onClick={onOpenExternalDatasourceMenu}>
          External Datasource
        </button>
        <button type="button" onClick={onOpenMdr}>
          MDR
        </button>
        <button type="button" onClick={onOpenTemplates}>
          Templates
        </button>
        <button type="button" onClick={onDeleteSelection} disabled={!canDeleteSelection}>
          Delete
        </button>
        <button type="button" className="danger" onClick={onClearCanvas}>
          Clear
        </button>
      </div>
    </header>
  );
}
