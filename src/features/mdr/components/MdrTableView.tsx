import { useMemo } from "react";
import type { MdrFlowDefinition, MdrRunInstance } from "../model/types";

interface MdrTableViewProps {
  flows: MdrFlowDefinition[];
  instances: MdrRunInstance[];
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  onCreate: () => void;
  onOpen: (mdrId: string) => void;
  onDuplicate: (mdrId: string) => void;
  onDelete: (mdrId: string) => void;
  onSimulateRun: (mdrId: string) => void;
}

function formatDateTime(value?: string): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleString();
}

export default function MdrTableView({
  flows,
  instances,
  searchTerm,
  onSearchTermChange,
  onCreate,
  onOpen,
  onDuplicate,
  onDelete,
  onSimulateRun
}: MdrTableViewProps) {
  const instanceByMdrId = useMemo(() => {
    const map = new Map<string, MdrRunInstance>();
    instances.forEach((instance) => {
      if (!map.has(instance.mdrId)) {
        map.set(instance.mdrId, instance);
      }
    });

    return map;
  }, [instances]);

  const filteredFlows = useMemo(() => {
    const normalizedTerm = searchTerm.trim().toLowerCase();
    if (!normalizedTerm) {
      return flows;
    }

    return flows.filter((flow) => {
      return (
        flow.name.toLowerCase().includes(normalizedTerm) ||
        flow.slug.toLowerCase().includes(normalizedTerm) ||
        flow.status.toLowerCase().includes(normalizedTerm)
      );
    });
  }, [flows, searchTerm]);

  return (
    <section className="mdr-card mdr-list-card">
      <header className="mdr-list-toolbar">
        <div>
          <h2>MDR List</h2>
          <p>Masterdata request flow definitions</p>
        </div>
        <button type="button" className="mdr-primary-button" onClick={onCreate}>
          Yeni MDR Olustur
        </button>
      </header>

      <div className="mdr-list-filters">
        <input
          type="text"
          value={searchTerm}
          onChange={(event) => onSearchTermChange(event.target.value)}
          placeholder="Ara: name / slug / status"
          className="mdr-input"
        />
      </div>

      <div className="mdr-table-wrap">
        <table className="mdr-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
              <th>Version</th>
              <th>Updated At</th>
              <th>Last Run</th>
              <th>Published URL</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredFlows.length > 0 ? (
              filteredFlows.map((flow) => {
                const lastRun = instanceByMdrId.get(flow.id);
                return (
                  <tr key={flow.id}>
                    <td>
                      <strong>{flow.name}</strong>
                      <small>{flow.slug}</small>
                    </td>
                    <td>
                      <span className={`mdr-status-chip is-${flow.status}`}>{flow.status}</span>
                    </td>
                    <td>v{flow.version}</td>
                    <td>{formatDateTime(flow.updatedAt)}</td>
                    <td>
                      {lastRun ? (
                        <>
                          <span>{formatDateTime(lastRun.startedAt)}</span>
                          <small>{lastRun.status}</small>
                        </>
                      ) : (
                        <span>-</span>
                      )}
                    </td>
                    <td>
                      {flow.status === "published" ? (
                        <code>/mdr/public/{flow.slug}</code>
                      ) : (
                        <span>-</span>
                      )}
                    </td>
                    <td>
                      <div className="mdr-table-actions">
                        <button type="button" onClick={() => onOpen(flow.id)}>
                          Ac
                        </button>
                        <button type="button" onClick={() => onDuplicate(flow.id)}>
                          Kopyala
                        </button>
                        <button type="button" onClick={() => onSimulateRun(flow.id)}>
                          Simulate Run
                        </button>
                        <button type="button" className="danger" onClick={() => onDelete(flow.id)}>
                          Sil
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} className="mdr-empty-cell">
                  MDR kaydi bulunamadi.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
