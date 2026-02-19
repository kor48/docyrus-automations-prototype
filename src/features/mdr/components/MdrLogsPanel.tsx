import { useMemo, useState } from "react";
import type { MdrRunInstance } from "../model/types";

interface MdrLogsPanelProps {
  instances: MdrRunInstance[];
}

function toDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString();
}

export default function MdrLogsPanel({ instances }: MdrLogsPanelProps) {
  const [instanceFilter, setInstanceFilter] = useState<string>("all");
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [channelFilter, setChannelFilter] = useState<string>("all");

  const currentInstance = useMemo(() => {
    if (instanceFilter === "all") {
      return instances[0] ?? null;
    }

    return instances.find((instance) => instance.id === instanceFilter) ?? null;
  }, [instanceFilter, instances]);

  const timelineEvents = useMemo(() => {
    if (!currentInstance) {
      return [];
    }

    return currentInstance.events.filter((eventItem) => {
      if (eventFilter !== "all" && eventItem.type !== eventFilter) {
        return false;
      }

      if (channelFilter !== "all" && eventItem.channel !== channelFilter) {
        return false;
      }

      return true;
    });
  }, [channelFilter, currentInstance, eventFilter]);

  const allEventTypes = useMemo(() => {
    const set = new Set<string>();
    instances.forEach((instance) => {
      instance.events.forEach((eventItem) => {
        set.add(eventItem.type);
      });
    });
    return Array.from(set).sort();
  }, [instances]);

  return (
    <section className="mdr-card mdr-logs-panel">
      <header className="mdr-logs-header">
        <h3>Loglar</h3>
        <p>Instance timeline + event stream</p>
      </header>

      <div className="mdr-inline-row">
        <select
          className="mdr-input"
          value={instanceFilter}
          onChange={(event) => setInstanceFilter(event.target.value)}
        >
          <option value="all">Latest instance</option>
          {instances.map((instance) => (
            <option key={instance.id} value={instance.id}>
              {instance.id} ({instance.status})
            </option>
          ))}
        </select>
        <select
          className="mdr-input"
          value={eventFilter}
          onChange={(event) => setEventFilter(event.target.value)}
        >
          <option value="all">All events</option>
          {allEventTypes.map((eventType) => (
            <option key={eventType} value={eventType}>
              {eventType}
            </option>
          ))}
        </select>
        <select
          className="mdr-input"
          value={channelFilter}
          onChange={(event) => setChannelFilter(event.target.value)}
        >
          <option value="all">All channels</option>
          <option value="push">push</option>
          <option value="email">email</option>
          <option value="integration">integration</option>
        </select>
      </div>

      {currentInstance ? (
        <>
          <div className="mdr-instance-summary">
            <div>
              <span>Instance</span>
              <strong>{currentInstance.id}</strong>
            </div>
            <div>
              <span>Status</span>
              <strong>{currentInstance.status}</strong>
            </div>
            <div>
              <span>Started</span>
              <strong>{toDateTime(currentInstance.startedAt)}</strong>
            </div>
            <div>
              <span>Ended</span>
              <strong>{currentInstance.endedAt ? toDateTime(currentInstance.endedAt) : "-"}</strong>
            </div>
          </div>

          <div className="mdr-step-timeline">
            {currentInstance.stepStates.map((stepState) => (
              <div key={`${currentInstance.id}_${stepState.stepId}`} className="mdr-step-item-timeline">
                <div>
                  <strong>{stepState.stepName}</strong>
                  <small>{stepState.stepId}</small>
                </div>
                <span className={`mdr-status-chip is-${stepState.status}`}>{stepState.status}</span>
                <small>{stepState.detail ?? "-"}</small>
              </div>
            ))}
          </div>

          <div className="mdr-events-list">
            {timelineEvents.map((eventItem) => (
              <article key={eventItem.id} className="mdr-event-item">
                <header>
                  <strong>{eventItem.type}</strong>
                  <span>{toDateTime(eventItem.at)}</span>
                </header>
                <p>{eventItem.message}</p>
                <small>
                  node: {eventItem.nodeId ?? "-"} | step: {eventItem.stepId ?? "-"} | channel: {eventItem.channel ?? "-"}
                </small>
              </article>
            ))}
            {timelineEvents.length === 0 ? (
              <p className="mdr-muted">Filtreye uygun event bulunamadi.</p>
            ) : null}
          </div>
        </>
      ) : (
        <p className="mdr-muted">Henuz run instance yok.</p>
      )}
    </section>
  );
}
