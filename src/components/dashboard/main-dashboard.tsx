import { useEffect, useState } from "react";

type SessionStatus = "active" | "paused" | "complete" | "archived";

type SessionSummary = {
  session: {
    id: string;
    title: string;
    status: SessionStatus;
    start_time: string;
    end_time?: string | null;
    notes?: string;
    location?: {
      venue?: string;
      address?: string;
      description?: string;
      latitude?: number;
      longitude?: number;
    };
    environmental?: {
      temperature?: number;
      humidity?: number;
      pressure?: number;
      emf_level?: number;
      light_level?: number;
      noise_level?: number;
    };
  };
  evps?: Array<{
    id: string;
    timestamp: string;
    duration?: number;
    quality?: string;
    detection_level?: number;
    annotations?: string[];
  }>;
  vox_events?: Array<{
    id: string;
    timestamp: string;
    generated_text?: string;
    phonetic_bank?: string;
    trigger_strength?: number;
    language_pack?: string;
    user_response?: string;
  }>;
  radar_events?: Array<{
    id: string;
    timestamp: string;
    strength?: number;
    source_type?: string;
    emf_reading?: number;
    audio_anomaly?: number;
    duration?: number;
    position?: { x?: number; y?: number; z?: number };
  }>;
  sls_detections?: Array<{
    id: string;
    timestamp: string;
    confidence?: number;
    duration?: number;
    filter_applied?: string[];
    movement?: { pattern?: string; speed?: number };
  }>;
  interactions?: Array<{
    id: string;
    timestamp: string;
    type?: string;
    content?: string;
    response?: string;
  }>;
  statistics?: {
    total_evps?: number;
    total_vox_events?: number;
    total_radar_events?: number;
    total_sls_detections?: number;
    total_interactions?: number;
    high_quality_evps?: number;
    medium_quality_evps?: number;
    average_anomaly_strength?: number;
  };
};

type ApiListResponse = {
  sessions: SessionSummary[];
  total?: number;
};

type ActivityItem = {
  id: string;
  kind: string;
  label: string;
  timestamp: string;
  details: string;
};

const API_BASE = "/api/v1";

function formatTime(value?: string | null) {
  if (!value) {
    return "n/a";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "n/a";
  }

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    day: "numeric",
  }).format(date);
}

function formatDuration(startTime?: string, endTime?: string | null) {
  if (!startTime) {
    return "n/a";
  }

  const start = new Date(startTime);
  const end = endTime ? new Date(endTime) : new Date();

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "n/a";
  }

  const seconds = Math.max(0, Math.floor((end.getTime() - start.getTime()) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  return `${hours.toString().padStart(2, "0")}:${minutes
    .toString()
    .padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`;
}

function formatPercent(value?: number) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return "n/a";
  }

  return `${Math.round(value * 100)}%`;
}

function clampCount(value?: number) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return 0;
  }

  return value;
}

function buildActivityFeed(summary?: SessionSummary): ActivityItem[] {
  if (!summary) {
    return [];
  }

  const items: ActivityItem[] = [];

  for (const evp of summary.evps || []) {
    items.push({
      id: `evp-${evp.id}`,
      kind: "EVP",
      label: "EVP recording",
      timestamp: evp.timestamp,
      details: `${evp.quality || "unknown"} quality · ${formatPercent(evp.detection_level)}`,
    });
  }

  for (const vox of summary.vox_events || []) {
    items.push({
      id: `vox-${vox.id}`,
      kind: "VOX",
      label: vox.generated_text || "VOX event",
      timestamp: vox.timestamp,
      details: `${vox.phonetic_bank || "unknown"} bank · ${formatPercent(vox.trigger_strength)}`,
    });
  }

  for (const radar of summary.radar_events || []) {
    items.push({
      id: `radar-${radar.id}`,
      kind: "Radar",
      label: `Radar ${radar.source_type || "event"}`,
      timestamp: radar.timestamp,
      details: `${formatPercent(radar.strength)} strength · ${radar.duration ?? 0}s`,
    });
  }

  for (const sls of summary.sls_detections || []) {
    items.push({
      id: `sls-${sls.id}`,
      kind: "SLS",
      label: "SLS detection",
      timestamp: sls.timestamp,
      details: `${formatPercent(sls.confidence)} confidence · ${sls.movement?.pattern || "unknown"} pattern`,
    });
  }

  for (const interaction of summary.interactions || []) {
    items.push({
      id: `interaction-${interaction.id}`,
      kind: "Log",
      label: interaction.type || "interaction",
      timestamp: interaction.timestamp,
      details: interaction.response || interaction.content || "No details",
    });
  }

  return items.sort(
    (a, b) =>
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  );
}

function statusTone(status?: SessionStatus) {
  switch (status) {
    case "active":
      return "bg-emerald-400/15 text-emerald-200 ring-1 ring-emerald-300/30";
    case "paused":
      return "bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/30";
    case "complete":
      return "bg-sky-400/15 text-sky-200 ring-1 ring-sky-300/30";
    case "archived":
      return "bg-zinc-400/15 text-zinc-200 ring-1 ring-zinc-300/30";
    default:
      return "bg-white/10 text-white/70 ring-1 ring-white/10";
  }
}

function MetricCard({
  label,
  value,
  subtext,
}: {
  label: string;
  value: string;
  subtext: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-[0_20px_80px_rgba(0,0,0,0.25)] backdrop-blur">
      <div className="text-[11px] uppercase tracking-[0.28em] text-white/45">
        {label}
      </div>
      <div className="mt-3 text-3xl font-semibold tracking-tight text-white">
        {value}
      </div>
      <div className="mt-2 text-sm text-white/50">{subtext}</div>
    </div>
  );
}

function MiniStat({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-2">
      <div className="text-[10px] uppercase tracking-[0.2em] text-white/35">
        {label}
      </div>
      <div className="mt-1 text-sm font-medium text-white">{value}</div>
    </div>
  );
}

export default function MainDashboard() {
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [apiState, setApiState] = useState<"loading" | "online" | "offline">(
    "loading",
  );
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function loadDashboard() {
      try {
        const response = await fetch(`${API_BASE}/sessions?limit=12`);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = (await response.json()) as ApiListResponse;
        if (!mounted) {
          return;
        }

        const nextSessions = data.sessions || [];
        setSessions(nextSessions);
        setApiState("online");
        setError(null);
        setLastUpdated(new Date().toISOString());

        if (!selectedId && nextSessions.length > 0) {
          const activeSession = nextSessions.find((entry) => entry.session.status === "active");
          setSelectedId(activeSession?.session.id || nextSessions[0].session.id);
        } else if (selectedId && !nextSessions.some((entry) => entry.session.id === selectedId)) {
          setSelectedId(nextSessions[0]?.session.id || null);
        }
      } catch (loadError) {
        if (!mounted) {
          return;
        }

        setApiState("offline");
        setError(loadError instanceof Error ? loadError.message : "Unknown error");
        setLastUpdated(new Date().toISOString());
      }
    }

    loadDashboard();
    const interval = window.setInterval(loadDashboard, 15000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (sessions.length === 0) {
      if (selectedId !== null) {
        setSelectedId(null);
      }
      return;
    }

    if (!selectedId || !sessions.some((entry) => entry.session.id === selectedId)) {
      const activeSession = sessions.find((entry) => entry.session.status === "active");
      setSelectedId(activeSession?.session.id || sessions[0].session.id);
    }
  }, [sessions, selectedId]);

  const selectedSession =
    sessions.find((entry) => entry.session.id === selectedId) || sessions[0] || null;

  const totals = sessions.reduce(
    (acc, summary) => {
      acc.sessions += 1;
      acc.evps += clampCount(summary.statistics?.total_evps) || (summary.evps || []).length;
      acc.vox +=
        clampCount(summary.statistics?.total_vox_events) ||
        (summary.vox_events || []).length;
      acc.radar +=
        clampCount(summary.statistics?.total_radar_events) ||
        (summary.radar_events || []).length;
      acc.sls +=
        clampCount(summary.statistics?.total_sls_detections) ||
        (summary.sls_detections || []).length;
      acc.interactions +=
        clampCount(summary.statistics?.total_interactions) ||
        (summary.interactions || []).length;
      return acc;
    },
    {
      sessions: 0,
      evps: 0,
      vox: 0,
      radar: 0,
      sls: 0,
      interactions: 0,
    },
  );

  const activityFeed = buildActivityFeed(selectedSession || undefined).slice(0, 8);
  const selectedStats = selectedSession?.statistics;
  const selectedLocation = selectedSession?.session.location;
  const selectedEnvironmental = selectedSession?.session.environmental;

  return (
    <div className="min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(45,212,191,0.16),_transparent_28%),radial-gradient(circle_at_80%_20%,_rgba(96,165,250,0.16),_transparent_24%),linear-gradient(180deg,_#050816_0%,_#090b14_48%,_#030308_100%)] text-white">
      <div className="pointer-events-none absolute inset-0 opacity-70 [background-image:linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] [background-size:72px_72px]" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-[380px] w-[760px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,_rgba(255,255,255,0.12)_0%,_transparent_70%)] blur-3xl" />

      <main className="relative mx-auto flex min-h-screen w-full max-w-[1600px] flex-col gap-6 px-6 py-6 md:px-8 lg:px-10">
        <section className="rounded-[32px] border border-white/10 bg-white/[0.035] p-6 shadow-[0_30px_120px_rgba(0,0,0,0.35)] backdrop-blur-xl md:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/20 px-3 py-1 text-[11px] uppercase tracking-[0.3em] text-white/55">
                <span className={`h-2 w-2 rounded-full ${apiState === "online" ? "bg-emerald-400" : apiState === "offline" ? "bg-rose-400" : "bg-amber-300"}`} />
                Live dashboard
              </div>
              <h1 className="mt-4 text-4xl font-semibold tracking-[-0.04em] text-white md:text-6xl">
                Investigation home
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-white/58 md:text-lg">
                A real-time command surface for sessions, anomaly counts, and the
                latest event stream. This canvas reads the live API and falls
                back to an empty state when no data is available.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:min-w-[520px]">
              <MiniStat label="API" value={apiState === "online" ? "Connected" : apiState === "offline" ? "Offline" : "Loading"} />
              <MiniStat label="Updated" value={lastUpdated ? formatTime(lastUpdated) : "Waiting"} />
              <MiniStat label="Selected" value={selectedSession?.session.title || "None"} />
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <MetricCard
            label="Sessions"
            value={String(totals.sessions)}
            subtext="Loaded from /api/v1/sessions"
          />
          <MetricCard
            label="EVP"
            value={String(totals.evps)}
            subtext="Total recordings across loaded sessions"
          />
          <MetricCard
            label="VOX"
            value={String(totals.vox)}
            subtext="Generated communications in the latest set"
          />
          <MetricCard
            label="Radar"
            value={String(totals.radar)}
            subtext="Detected motion and anomaly events"
          />
          <MetricCard
            label="SLS"
            value={String(totals.sls)}
            subtext="Structured light detections"
          />
        </section>

        <section className="grid flex-1 gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-[30px] border border-white/10 bg-black/25 p-5 shadow-[0_30px_100px_rgba(0,0,0,0.35)] backdrop-blur-xl md:p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-white">
                  Sessions
                </h2>
                <p className="mt-1 text-sm text-white/50">
                  Sorts live sessions first, then recent history.
                </p>
              </div>
              <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.24em] text-white/45">
                {sessions.length} loaded
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {sessions.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-white/12 bg-white/[0.03] p-8 text-white/55">
                  <div className="text-lg font-medium text-white">
                    No live sessions returned yet.
                  </div>
                  <p className="mt-3 max-w-xl leading-7">
                    This canvas is wired to the real backend. Once the API has
                    session data, cards and activity will populate here
                    automatically.
                  </p>
                  {error ? (
                    <p className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
                      API error: {error}
                    </p>
                  ) : null}
                </div>
              ) : (
                sessions.map((entry) => {
                  const active = entry.session.id === selectedSession?.session.id;

                  return (
                    <button
                      type="button"
                      key={entry.session.id}
                      onClick={() => setSelectedId(entry.session.id)}
                      className={`w-full rounded-3xl border p-4 text-left transition duration-200 ${
                        active
                          ? "border-cyan-300/35 bg-cyan-300/10 shadow-[0_0_0_1px_rgba(103,232,249,0.16),0_20px_60px_rgba(8,145,178,0.18)]"
                          : "border-white/10 bg-white/[0.03] hover:border-white/18 hover:bg-white/[0.055]"
                      }`}
                    >
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div>
                          <div className="flex items-center gap-3">
                            <div className="text-lg font-semibold text-white">
                              {entry.session.title}
                            </div>
                            <span className={`rounded-full px-2.5 py-1 text-[10px] uppercase tracking-[0.24em] ${statusTone(entry.session.status)}`}>
                              {entry.session.status}
                            </span>
                          </div>
                          <div className="mt-2 text-sm text-white/50">
                            {entry.session.location?.venue || "Unknown venue"} ·{" "}
                            {entry.session.location?.address || "No address"}
                          </div>
                        </div>

                        <div className="text-sm text-white/45">
                          {formatDuration(entry.session.start_time, entry.session.end_time)}
                        </div>
                      </div>

                      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                        <MiniStat
                          label="EVP"
                          value={String(clampCount(entry.statistics?.total_evps) || (entry.evps || []).length)}
                        />
                        <MiniStat
                          label="VOX"
                          value={String(clampCount(entry.statistics?.total_vox_events) || (entry.vox_events || []).length)}
                        />
                        <MiniStat
                          label="Radar"
                          value={String(clampCount(entry.statistics?.total_radar_events) || (entry.radar_events || []).length)}
                        />
                        <MiniStat
                          label="SLS"
                          value={String(clampCount(entry.statistics?.total_sls_detections) || (entry.sls_detections || []).length)}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <section className="rounded-[30px] border border-white/10 bg-white/[0.045] p-5 shadow-[0_30px_100px_rgba(0,0,0,0.35)] backdrop-blur-xl md:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-white">
                    Selected session
                  </h2>
                  <p className="mt-1 text-sm text-white/50">
                    Details and aggregated statistics from the live backend.
                  </p>
                </div>
                {selectedSession ? (
                  <span className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-[11px] uppercase tracking-[0.24em] ${statusTone(selectedSession.session.status)}`}>
                    {selectedSession.session.status}
                  </span>
                ) : null}
              </div>

              {selectedSession ? (
                <div className="mt-5 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
                  <div className="rounded-3xl border border-white/10 bg-black/20 p-4">
                    <div className="text-2xl font-semibold tracking-tight text-white">
                      {selectedSession.session.title}
                    </div>
                    <div className="mt-2 text-sm leading-6 text-white/55">
                      {selectedSession.session.notes || "No notes attached to this session."}
                    </div>

                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                      <MiniStat
                        label="Venue"
                        value={selectedLocation?.venue || "Unknown"}
                      />
                      <MiniStat
                        label="Location"
                        value={selectedLocation?.address || "Unknown"}
                      />
                      <MiniStat
                        label="Started"
                        value={formatTime(selectedSession.session.start_time)}
                      />
                      <MiniStat
                        label="Duration"
                        value={formatDuration(
                          selectedSession.session.start_time,
                          selectedSession.session.end_time,
                        )}
                      />
                    </div>
                  </div>

                  <div className="rounded-3xl border border-white/10 bg-black/20 p-4">
                    <div className="text-sm uppercase tracking-[0.28em] text-white/40">
                      Environment
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <MiniStat label="Temp" value={typeof selectedEnvironmental?.temperature === "number" ? `${selectedEnvironmental.temperature.toFixed(1)}°` : "n/a"} />
                      <MiniStat label="Humidity" value={typeof selectedEnvironmental?.humidity === "number" ? `${selectedEnvironmental.humidity.toFixed(1)}%` : "n/a"} />
                      <MiniStat label="Pressure" value={typeof selectedEnvironmental?.pressure === "number" ? `${selectedEnvironmental.pressure.toFixed(2)} inHg` : "n/a"} />
                      <MiniStat label="EMF" value={typeof selectedEnvironmental?.emf_level === "number" ? selectedEnvironmental.emf_level.toFixed(2) : "n/a"} />
                      <MiniStat label="Light" value={typeof selectedEnvironmental?.light_level === "number" ? selectedEnvironmental.light_level.toFixed(1) : "n/a"} />
                      <MiniStat label="Noise" value={typeof selectedEnvironmental?.noise_level === "number" ? selectedEnvironmental.noise_level.toFixed(2) : "n/a"} />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-5 rounded-3xl border border-dashed border-white/12 bg-white/[0.03] p-6 text-white/55">
                  Select a session to inspect live metrics.
                </div>
              )}

              {selectedStats ? (
                <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  <MiniStat label="Total EVP" value={String(selectedStats.total_evps || 0)} />
                  <MiniStat label="Total VOX" value={String(selectedStats.total_vox_events || 0)} />
                  <MiniStat label="Total Radar" value={String(selectedStats.total_radar_events || 0)} />
                  <MiniStat label="Total SLS" value={String(selectedStats.total_sls_detections || 0)} />
                  <MiniStat label="Interactions" value={String(selectedStats.total_interactions || 0)} />
                  <MiniStat label="Avg anomaly" value={formatPercent(selectedStats.average_anomaly_strength)} />
                </div>
              ) : null}
            </section>

            <section className="rounded-[30px] border border-white/10 bg-black/25 p-5 shadow-[0_30px_100px_rgba(0,0,0,0.35)] backdrop-blur-xl md:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-white">
                    Live activity
                  </h2>
                  <p className="mt-1 text-sm text-white/50">
                    Most recent events from the selected session.
                  </p>
                </div>
                <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.22em] text-white/45">
                  {activityFeed.length} events
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {activityFeed.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-white/12 bg-white/[0.03] p-6 text-white/55">
                    No event feed available for the selected session yet.
                  </div>
                ) : (
                  activityFeed.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-full border border-white/10 bg-black/30 px-2 py-0.5 text-[10px] uppercase tracking-[0.24em] text-white/50">
                              {item.kind}
                            </span>
                            <span className="text-sm font-medium text-white">
                              {item.label}
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-white/60">
                            {item.details}
                          </p>
                        </div>
                        <div className="shrink-0 text-right text-xs text-white/40">
                          {formatTime(item.timestamp)}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </section>
      </main>
    </div>
  );
}
