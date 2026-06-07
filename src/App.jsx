import { useState, useEffect, useCallback } from "react";
import { supabase } from "./supabase";

const EMPLOYEES = ["Andy", "Kev", "Dean", "Dov", "Stevie", "John", "Dougie"];

const STATUS_OPTIONS = [
  { value: "office",  label: "🏢 Office",      color: "#22c55e", bg: "#dcfce7", border: "#86efac" },
  { value: "wfh",     label: "🏠 WFH",          color: "#3b82f6", bg: "#dbeafe", border: "#93c5fd" },
  { value: "client",  label: "🤝 Client Site",  color: "#8b5cf6", bg: "#ede9fe", border: "#c4b5fd" },
  { value: "out",     label: "🚫 Out / Leave",  color: "#ef4444", bg: "#fee2e2", border: "#fca5a5" },
  { value: "travel",  label: "✈️ Travelling",   color: "#f59e0b", bg: "#fef3c7", border: "#fcd34d" },
  { value: "unknown", label: "❓ Unknown",       color: "#9ca3af", bg: "#f3f4f6", border: "#d1d5db" },
];

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getWeekDates(weekOffset = 0) {
  const now = new Date();
  const day = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - (day === 0 ? 6 : day - 1) + weekOffset * 7);
  return DAYS.map((d, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    return {
      label: d,
      date: date.toISOString().split("T")[0],
      display: date.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      isWeekend: i >= 5,
    };
  });
}

function getWeekLabel(w) {
  if (w === 0) return "This Week";
  if (w === 1) return "Next Week";
  if (w === 2) return "Week After";
  return `+${w} weeks`;
}

function emptyEntry() {
  return { am: "unknown", pm: "unknown", allDay: false, note: "" };
}

function statusStyle(v) {
  return STATUS_OPTIONS.find((s) => s.value === v) ?? STATUS_OPTIONS[5];
}

function StatusPill({ value }) {
  const s = statusStyle(value);
  return (
    <span style={{
      display: "inline-block", padding: "3px 8px", borderRadius: "5px",
      fontSize: "10px", fontWeight: "700",
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
      whiteSpace: "nowrap",
    }}>{s.label}</span>
  );
}

export default function App() {
  // data shape: { "Andy": { "2025-06-04": { am, pm, allDay, note }, ... }, ... }
  const [data, setData] = useState({});
  const [activeEmp, setActiveEmp] = useState(EMPLOYEES[0]);
  const [view, setView] = useState("team");
  const [weekOffset, setWeekOffset] = useState(0);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);

  // ── Load all rows from Supabase ──
  const loadAll = useCallback(async () => {
    const { data: rows, error: err } = await supabase
      .from("whereabouts")
      .select("*");
    if (err) { setError(err.message); return; }
    // Rebuild nested object
    const rebuilt = {};
    for (const row of rows) {
      if (!rebuilt[row.employee]) rebuilt[row.employee] = {};
      rebuilt[row.employee][row.date] = {
        am: row.am ?? "unknown",
        pm: row.pm ?? "unknown",
        allDay: row.all_day ?? false,
        note: row.note ?? "",
      };
    }
    setData(rebuilt);
    setLoaded(true);
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  // ── Realtime subscription so everyone sees live updates ──
  useEffect(() => {
    const channel = supabase
      .channel("whereabouts-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "whereabouts" }, () => {
        loadAll();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loadAll]);

  const weekDates = getWeekDates(weekOffset);
  const today = new Date().toISOString().split("T")[0];

  function getEntry(emp, date) {
    const e = data?.[emp]?.[date];
    if (!e) return emptyEntry();
    return e;
  }

  async function updateEntry(emp, date, patch) {
    setSaving(true);
    const prev = getEntry(emp, date);
    const next = { ...prev, ...patch };
    if (patch.allDay === true) next.pm = next.am;
    if (patch.am !== undefined && next.allDay) next.pm = patch.am;

    // Optimistic update
    setData(d => ({
      ...d,
      [emp]: { ...(d[emp] ?? {}), [date]: next },
    }));

    const { error: err } = await supabase
      .from("whereabouts")
      .upsert({
        employee: emp,
        date,
        am: next.am,
        pm: next.pm,
        all_day: next.allDay,
        note: next.note,
      }, { onConflict: "employee,date" });

    if (err) setError(err.message);
    setSaving(false);
  }

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%)",
      fontFamily: "'DM Sans','Segoe UI',sans-serif",
      color: "#e2e8f0",
    }}>
      {/* Header */}
      <div style={{
        background: "rgba(255,255,255,0.04)", borderBottom: "1px solid rgba(255,255,255,0.08)",
        padding: "16px", display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div>
          <div style={{ fontSize: "18px", fontWeight: "700", color: "#f1f5f9" }}>📍 Team Whereabouts</div>
          <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
            {error ? `⚠️ ${error}` : saving ? "💾 Saving…" : loaded ? "✓ Live & shared" : "Loading…"}
          </div>
        </div>
        <div style={{ display: "flex", gap: "6px" }}>
          {["team", "edit"].map(v => (
            <button key={v} onClick={() => setView(v)} style={{
              padding: "7px 14px", borderRadius: "8px", fontSize: "12px", fontWeight: "600", cursor: "pointer",
              border: view === v ? "1px solid #6366f1" : "1px solid rgba(255,255,255,0.1)",
              background: view === v ? "#6366f1" : "rgba(255,255,255,0.05)",
              color: view === v ? "#fff" : "#94a3b8",
            }}>
              {v === "team" ? "👥 Team" : "✏️ Mine"}
            </button>
          ))}
        </div>
      </div>

      {/* Week tabs */}
      <div style={{ display: "flex", gap: "4px", padding: "16px 16px 0" }}>
        {[0, 1, 2].map(w => (
          <button key={w} onClick={() => setWeekOffset(w)} style={{
            padding: "7px 14px", borderRadius: "8px 8px 0 0", fontSize: "12px", cursor: "pointer",
            border: weekOffset === w ? "1px solid rgba(255,255,255,0.12)" : "1px solid transparent",
            borderBottom: weekOffset === w ? "1px solid #0f172a" : "1px solid transparent",
            background: weekOffset === w ? "rgba(255,255,255,0.07)" : "transparent",
            color: weekOffset === w ? "#f1f5f9" : "#475569",
            fontWeight: weekOffset === w ? "700" : "500",
          }}>{getWeekLabel(w)}</button>
        ))}
      </div>

      {/* Main panel */}
      <div style={{
        margin: "0 16px 24px",
        background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
        borderRadius: "0 12px 12px 12px", overflow: "hidden",
      }}>

        {/* TEAM VIEW */}
        {view === "team" && (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "560px" }}>
              <thead>
                <tr style={{ background: "rgba(255,255,255,0.04)" }}>
                  <th style={{ padding: "12px 14px", textAlign: "left", fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", width: "110px" }}>
                    Person
                  </th>
                  {weekDates.map(d => (
                    <th key={d.date} style={{
                      padding: "10px 6px", textAlign: "center", fontSize: "11px", fontWeight: "700",
                      color: d.date === today ? "#818cf8" : d.isWeekend ? "#334155" : "#64748b",
                      textTransform: "uppercase", letterSpacing: "0.05em",
                      background: d.isWeekend ? "rgba(0,0,0,0.15)" : "transparent",
                    }}>
                      <div>{d.label}</div>
                      <div style={{ fontWeight: "500", fontSize: "10px", marginTop: "1px", color: d.date === today ? "#6366f1" : d.isWeekend ? "#1e293b" : "#475569" }}>
                        {d.display}
                      </div>
                      {d.date === today && <div style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#6366f1", margin: "3px auto 0" }} />}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {EMPLOYEES.map((emp, i) => (
                  <tr key={emp} style={{ borderTop: "1px solid rgba(255,255,255,0.05)", background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.02)" }}>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div style={{
                          width: "28px", height: "28px", borderRadius: "50%", flexShrink: 0,
                          background: `hsl(${(i * 67 + 200) % 360},60%,35%)`,
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: "12px", fontWeight: "700", color: "#fff",
                        }}>{emp[0]}</div>
                        <span style={{ fontWeight: "600", fontSize: "13px" }}>{emp}</span>
                      </div>
                    </td>
                    {weekDates.map(d => {
                      const e = getEntry(emp, d.date);
                      return (
                        <td key={d.date} style={{ padding: "8px 4px", textAlign: "center", verticalAlign: "top", background: d.isWeekend ? "rgba(0,0,0,0.1)" : "transparent" }}>
                          {e.allDay ? (
                            <StatusPill value={e.am} />
                          ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: "3px", alignItems: "center" }}>
                              <div style={{ fontSize: "9px", color: "#475569", fontWeight: "600" }}>AM</div>
                              <StatusPill value={e.am} />
                              <div style={{ fontSize: "9px", color: "#475569", fontWeight: "600", marginTop: "2px" }}>PM</div>
                              <StatusPill value={e.pm} />
                            </div>
                          )}
                          {e.note && (
                            <div style={{ fontSize: "9px", color: "#64748b", marginTop: "3px", fontStyle: "italic", maxWidth: "80px", margin: "3px auto 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={e.note}>
                              💬 {e.note}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* EDIT VIEW */}
        {view === "edit" && (
          <div style={{ padding: "16px" }}>
            <div style={{ marginBottom: "20px" }}>
              <div style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "8px" }}>Who are you?</div>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {EMPLOYEES.map((emp, i) => (
                  <button key={emp} onClick={() => setActiveEmp(emp)} style={{
                    padding: "8px 14px", borderRadius: "10px", fontSize: "13px", fontWeight: "700", cursor: "pointer",
                    display: "flex", alignItems: "center", gap: "6px",
                    border: activeEmp === emp ? "2px solid #6366f1" : "1px solid rgba(255,255,255,0.1)",
                    background: activeEmp === emp ? "rgba(99,102,241,0.2)" : "rgba(255,255,255,0.04)",
                    color: activeEmp === emp ? "#818cf8" : "#94a3b8",
                  }}>
                    <div style={{
                      width: "22px", height: "22px", borderRadius: "50%",
                      background: `hsl(${(i * 67 + 200) % 360},60%,35%)`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: "10px", fontWeight: "700", color: "#fff",
                    }}>{emp[0]}</div>
                    {emp}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "12px" }}>
              {getWeekLabel(weekOffset)}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {weekDates.map(d => {
                const e = getEntry(activeEmp, d.date);
                const isToday = d.date === today;
                return (
                  <div key={d.date} style={{
                    background: isToday ? "rgba(99,102,241,0.08)" : d.isWeekend ? "rgba(0,0,0,0.2)" : "rgba(255,255,255,0.03)",
                    border: isToday ? "1px solid rgba(99,102,241,0.35)" : d.isWeekend ? "1px solid rgba(255,255,255,0.04)" : "1px solid rgba(255,255,255,0.07)",
                    borderRadius: "12px", padding: "14px",
                  }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
                      <div>
                        <span style={{ fontWeight: "700", fontSize: "15px", color: isToday ? "#818cf8" : d.isWeekend ? "#475569" : "#e2e8f0" }}>{d.label}</span>
                        <span style={{ fontSize: "12px", color: "#475569", marginLeft: "8px" }}>{d.display}</span>
                        {isToday && <span style={{ marginLeft: "6px", fontSize: "10px", background: "#6366f1", color: "#fff", padding: "1px 6px", borderRadius: "4px", fontWeight: "700" }}>TODAY</span>}
                      </div>
                      <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", userSelect: "none" }}>
                        <div onClick={() => updateEntry(activeEmp, d.date, { allDay: !e.allDay })} style={{
                          width: "36px", height: "20px", borderRadius: "10px", position: "relative", cursor: "pointer",
                          background: e.allDay ? "#6366f1" : "rgba(255,255,255,0.1)", transition: "background 0.2s",
                        }}>
                          <div style={{
                            position: "absolute", top: "3px", left: e.allDay ? "19px" : "3px",
                            width: "14px", height: "14px", borderRadius: "50%", background: "#fff", transition: "left 0.2s",
                          }} />
                        </div>
                        <span style={{ fontSize: "11px", color: e.allDay ? "#818cf8" : "#475569", fontWeight: "600" }}>All day</span>
                      </label>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      <div>
                        <div style={{ fontSize: "10px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: "5px" }}>
                          {e.allDay ? "Status (all day)" : "AM"}
                        </div>
                        <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                          {STATUS_OPTIONS.map(s => (
                            <button key={s.value} onClick={() => updateEntry(activeEmp, d.date, { am: s.value })} style={{
                              padding: "5px 9px", borderRadius: "7px", fontSize: "11px", cursor: "pointer",
                              border: e.am === s.value ? `2px solid ${s.color}` : "1px solid rgba(255,255,255,0.08)",
                              background: e.am === s.value ? s.bg : "rgba(255,255,255,0.03)",
                              color: e.am === s.value ? s.color : "#64748b",
                              fontWeight: e.am === s.value ? "700" : "500",
                            }}>{s.label}</button>
                          ))}
                        </div>
                      </div>
                      {!e.allDay && (
                        <div>
                          <div style={{ fontSize: "10px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: "5px" }}>PM</div>
                          <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                            {STATUS_OPTIONS.map(s => (
                              <button key={s.value} onClick={() => updateEntry(activeEmp, d.date, { pm: s.value })} style={{
                                padding: "5px 9px", borderRadius: "7px", fontSize: "11px", cursor: "pointer",
                                border: e.pm === s.value ? `2px solid ${s.color}` : "1px solid rgba(255,255,255,0.08)",
                                background: e.pm === s.value ? s.bg : "rgba(255,255,255,0.03)",
                                color: e.pm === s.value ? s.color : "#64748b",
                                fontWeight: e.pm === s.value ? "700" : "500",
                              }}>{s.label}</button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <input
                      type="text"
                      placeholder="💬 Add a note…"
                      value={e.note}
                      onChange={ev => updateEntry(activeEmp, d.date, { note: ev.target.value })}
                      style={{
                        marginTop: "10px", width: "100%", boxSizing: "border-box",
                        padding: "7px 10px", borderRadius: "7px",
                        border: "1px solid rgba(255,255,255,0.1)",
                        background: "rgba(255,255,255,0.05)",
                        color: "#cbd5e1", fontSize: "12px", outline: "none", fontFamily: "inherit",
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div style={{ padding: "0 16px 24px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
        {STATUS_OPTIONS.map(s => (
          <span key={s.value} style={{
            padding: "3px 9px", borderRadius: "5px", fontSize: "11px", fontWeight: "600",
            background: s.bg, color: s.color, border: `1px solid ${s.border}`,
          }}>{s.label}</span>
        ))}
      </div>
    </div>
  );
}
