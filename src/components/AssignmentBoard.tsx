import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from "react";
import Sidebar from "./Sidebar";
import {
  CalendarDays,
  LayoutList,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  User,
  Search,
  ChevronUp,
  ChevronDown,
  ArrowLeft,
  Filter,
  RotateCcw,
  Edit2,
} from "lucide-react";

/* ── Types ──────────────────────────────────────────────── */
interface PolicyRow {
  "COMPANY NAME"?: string;
  Telefono?: string;
  TRANSACTION?: string;
  AGENCY?: string;
  Status: string;
  AGENT?: string;
  Renovadas?: string;
  NOMBRE?: string; // Last Year Renew
  "2026-2027 renew agent"?: string;
  "INSURANCE CARRIER"?: string;
  "GENERAL AGENT"?: string;
  "POLICY NUMBER"?: string;
  "EFFECTIVE DATE"?: string;
  "EXPIRATION DATE"?: string;
  "NowCert Expiration"?: string;
  EMAIL?: string;
  US_DOT?: string;
  MC?: string;
  "Underwriter Qeo"?: string;
  Notes?: string;

  _assignedAgent?: string;
  [key: string]: any;
}

const fmtDate = (v: any) => {
  if (!v || v === "NaT" || v === "NaN") return "—";
  try {
    const d = new Date(v);
    if (isNaN(d.getTime())) return String(v);
    return d.toLocaleDateString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
    });
  } catch {
    return String(v);
  }
};

/* ── Components ─────────────────────────────────────────── */
function SortTh({
  col,
  label,
  sortCol,
  sortDir,
  onSort,
  sticky,
  minWidth,
}: {
  col: string;
  label: string;
  sortCol: string;
  sortDir: "asc" | "desc";
  onSort: (c: string) => void;
  sticky?: boolean;
  minWidth?: string;
}) {
  const active = sortCol === col;
  return (
    <th
      onClick={() => onSort(col)}
      style={sticky ? { left: 0, minWidth } : { minWidth }}
      className={`
        px-4 py-3 text-left text-[11px] font-semibold text-foreground0 uppercase tracking-wider
        whitespace-nowrap cursor-pointer select-none hover:text-foreground transition-colors
        border-b border-border sticky top-0
        ${sticky ? "left-0 z-50 bg-background border-r border-border" : "z-40 bg-background"}
      `}
    >
      <span className="flex items-center gap-1.5">
        {label}
        {active ? (
          sortDir === "asc" ? (
            <ChevronUp className="w-3 h-3 text-primary" />
          ) : (
            <ChevronDown className="w-3 h-3 text-primary" />
          )
        ) : (
          <ChevronDown className="w-3 h-3 opacity-10" />
        )}
      </span>
    </th>
  );
}

export default function AssignmentBoard() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [view, setView] = useState<"table" | "calendar">("table");
  const [policies, setPolicies] = useState<PolicyRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortCol, setSortCol] = useState<string>("NowCert Expiration");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  // Load confirmed Activos
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("ajm_confirmed_activos");
      if (raw) {
        const data = JSON.parse(raw);
        setPolicies(
          data.map((r: any) => ({
            ...r,
            _assignedAgent:
              r["2026-2027 renew agent"] ||
              r["_assignedAgent"] ||
              r["NOMBRE"] ||
              r["AGENT"] ||
              "",
          })),
        );
      }
    } catch (e) {
      console.error(e);
    }
    setLoaded(true);
  }, []);

  const agentList = useMemo(() => {
    const agents = new Set<string>();
    policies.forEach((p) => {
      [p["AGENT"], p["NOMBRE"]].forEach((a) => {
        const s = String(a || "").trim();
        if (s && s.toUpperCase() !== "NAN") agents.add(s);
      });
    });
    return Array.from(agents).sort();
  }, [policies]);

  const handleSort = useCallback(
    (col: string) => {
      if (sortCol === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      else {
        setSortCol(col);
        setSortDir("asc");
      }
    },
    [sortCol],
  );

  const updateAgent = (idx: number, agent: string) => {
    setPolicies((prev) =>
      prev.map((p, i) =>
        i === idx
          ? { ...p, _assignedAgent: agent, "2026-2027 renew agent": agent }
          : p,
      ),
    );
  };

  const processedData = useMemo(() => {
    return policies.map((p) => {
      const renovadas =
        p.AGENT && p.NOMBRE && p.AGENT.trim() !== p.NOMBRE.trim()
          ? "Asignado"
          : "";
      const expDate = p["NowCert Expiration"] || p["EXPIRATION DATE"] || "";
      return { ...p, _dispRenovadas: renovadas, _dispExp: expDate };
    });
  }, [policies]);

  const displayed = useMemo(() => {
    let rows = processedData.filter((p) => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          p["COMPANY NAME"]?.toLowerCase().includes(q) ||
          p["POLICY NUMBER"]?.toLowerCase().includes(q) ||
          p._assignedAgent?.toLowerCase().includes(q)
        );
      }
      return true;
    });
    if (sortCol) {
      rows.sort((a: any, b: any) => {
        const av = String(a[sortCol] || "");
        const bv = String(b[sortCol] || "");
        return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      });
    }
    return rows;
  }, [processedData, searchQuery, sortCol, sortDir]);

  // Calendar logic
  const calendarDays = useMemo(() => {
    const { year, month } = calMonth;
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const grid: (number | null)[] = Array(firstDay).fill(null);
    for (let d = 1; d <= daysInMonth; d++) grid.push(d);
    while (grid.length % 7 !== 0) grid.push(null);
    return grid;
  }, [calMonth]);

  const policiesByDay = useMemo(() => {
    const map: Record<number, PolicyRow[]> = {};
    policies.forEach((p) => {
      const dateStr = p["NowCert Expiration"] || p["EXPIRATION DATE"];
      if (!dateStr) return;
      const d = new Date(dateStr);
      if (
        !isNaN(d.getTime()) &&
        d.getFullYear() === calMonth.year &&
        d.getMonth() === calMonth.month
      ) {
        const day = d.getDate();
        if (!map[day]) map[day] = [];
        map[day].push(p);
      }
    });
    return map;
  }, [policies, calMonth]);

  const monthLabel = new Date(calMonth.year, calMonth.month, 1).toLocaleString(
    "en-US",
    { month: "long", year: "numeric" },
  );

  if (!loaded) return null;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <Sidebar
        activePage="assign"
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <main
        className={`flex-1 transition-all duration-300 ${sidebarCollapsed ? "ml-16" : "ml-60"} flex flex-col min-w-0`}
      >
        <header className="sticky top-0 z-40 h-16 bg-background/80 backdrop-blur-xl border-b border-border flex items-center justify-between px-8">
          <div>
            <h1 className="text-lg font-bold tracking-tight">Assignments</h1>
            <p className="text-xs text-muted-foreground opacity-70">
              {policies.length} confirmed active renewals
            </p>
          </div>
          <div className="flex bg-card p-1 rounded-md border border-border shadow-inner">
            <button
              onClick={() => setView("table")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-sm text-xs font-bold transition-all ${view === "table" ? "bg-primary text-white shadow-lg shadow-primary/20" : "text-muted-foreground opacity-70"}`}
            >
              <LayoutList className="w-4 h-4" /> Table
            </button>
            <button
              onClick={() => setView("calendar")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-sm text-xs font-bold transition-all ${view === "calendar" ? "bg-primary text-white shadow-lg shadow-primary/20" : "text-muted-foreground opacity-70"}`}
            >
              <CalendarDays className="w-4 h-4" /> Calendar
            </button>
          </div>
        </header>

        <div className="p-8 flex-1 flex flex-col gap-6 min-w-0 min-h-0">
          {policies.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground opacity-70">
              <AlertCircle className="w-12 h-12 mb-4 opacity-20" />
              <p className="text-lg font-medium">
                No confirmed policies to assign
              </p>
              <a
                href="/review"
                className="text-primary hover:underline mt-2 flex items-center gap-1"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Review
              </a>
            </div>
          ) : view === "table" ? (
            <div className="bg-card border border-border rounded-md overflow-hidden flex flex-col shadow-2xl backdrop-blur-md flex-1 min-h-0 min-w-0">
              <div className="p-4 border-b border-border bg-background/40 flex items-center gap-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground opacity-70" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search company, agent, policy..."
                    className="w-full bg-background border border-border rounded-md pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-primary/40 outline-none"
                  />
                </div>
              </div>

              <div className="overflow-auto flex-1 min-h-0">
                <table
                  className="w-full border-separate border-spacing-0"
                  style={{ minWidth: "max-content", width: "100%" }}
                >
                  <thead>
                    <tr>
                      <SortTh
                        col="COMPANY NAME"
                        label="Company Name"
                        sticky
                        minWidth="240px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="_assignedAgent"
                        label="2026-27 Agent"
                        minWidth="180px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="Telefono"
                        label="Telefono"
                        minWidth="140px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="TRANSACTION"
                        label="Trans."
                        minWidth="120px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="AGENCY"
                        label="Agency"
                        minWidth="120px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="AGENT"
                        label="Agent (CSR)"
                        minWidth="160px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="Renovadas"
                        label="Renovadas"
                        minWidth="120px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="NOMBRE"
                        label="Last Yr Renew"
                        minWidth="160px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="INSURANCE CARRIER"
                        label="Carrier"
                        minWidth="180px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="GENERAL AGENT"
                        label="Gen Agent"
                        minWidth="160px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="POLICY NUMBER"
                        label="Policy #"
                        minWidth="160px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="EFFECTIVE DATE"
                        label="Eff. Date"
                        minWidth="130px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="NowCert Expiration"
                        label="Exp. Date"
                        minWidth="130px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="EMAIL"
                        label="Email"
                        minWidth="200px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="US_DOT"
                        label="US DOT"
                        minWidth="120px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="MC"
                        label="MC #"
                        minWidth="120px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="Underwriter Qeo"
                        label="Underwriter"
                        minWidth="160px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                      <SortTh
                        col="Notes"
                        label="Notes"
                        minWidth="300px"
                        sortCol={sortCol}
                        sortDir={sortDir}
                        onSort={handleSort}
                      />
                    </tr>
                  </thead>
                  <tbody className="bg-background/20">
                    {displayed.map((row, i) => {
                      const originalIdx = policies.indexOf(row);
                      return (
                        <tr
                          key={i}
                          className="group hover:bg-white/[0.03] transition-colors border-b border-border"
                        >
                          <td className="sticky left-0 z-20 px-4 py-3 font-semibold text-foreground bg-background group-hover:bg-card transition-colors border-b border-border border-r border-border shadow-xl">
                            {row["COMPANY NAME"]}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={row._assignedAgent || ""}
                              onChange={(e) =>
                                updateAgent(originalIdx, e.target.value)
                              }
                              className="bg-background border border-border text-primary text-xs font-bold rounded-sm px-3 py-2 w-full outline-none focus:ring-1 focus:ring-primary/40"
                            >
                              <option value="">— Unassigned —</option>
                              {agentList.map((a) => (
                                <option key={a} value={a}>
                                  {a}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {row["Telefono"]}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {row["TRANSACTION"]}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {row["AGENCY"]}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {row["AGENT"]}
                          </td>
                          <td className="px-4 py-3 text-[10px] uppercase font-bold text-amber-500/80">
                            {row._dispRenovadas}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                            {row["NOMBRE"]}
                          </td>
                          <EditableCell
                            value={row["INSURANCE CARRIER"]}
                            onBlur={(v) =>
                              updateCell(originalIdx, "INSURANCE CARRIER", v)
                            }
                          />
                          <EditableCell
                            value={row["GENERAL AGENT"]}
                            onBlur={(v) =>
                              updateCell(originalIdx, "GENERAL AGENT", v)
                            }
                          />
                          <td className="px-4 py-3 text-xs font-mono text-muted-foreground whitespace-nowrap">
                            {row["POLICY NUMBER"]}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                            {fmtDate(row["EFFECTIVE DATE"])}
                          </td>
                          <td className="px-4 py-3 text-xs font-bold text-foreground tabular-nums whitespace-nowrap">
                            {fmtDate(
                              row["NowCert Expiration"] ||
                                row["EXPIRATION DATE"],
                            )}
                          </td>
                          <EditableCell
                            value={row["EMAIL"]}
                            onBlur={(v) => updateCell(originalIdx, "EMAIL", v)}
                          />
                          <EditableCell
                            value={row["US_DOT"]}
                            onBlur={(v) => updateCell(originalIdx, "US_DOT", v)}
                          />
                          <EditableCell
                            value={row["MC"]}
                            onBlur={(v) => updateCell(originalIdx, "MC", v)}
                          />
                          <EditableCell
                            value={row["Underwriter Qeo"]}
                            onBlur={(v) =>
                              updateCell(originalIdx, "Underwriter Qeo", v)
                            }
                          />
                          <EditableCell
                            value={row["Notes"]}
                            onBlur={(v) => updateCell(originalIdx, "Notes", v)}
                          />
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="flex flex-col flex-1">
              <div className="flex items-center gap-4 mb-6">
                <button
                  onClick={() =>
                    setCalMonth((p) => {
                      const d = new Date(p.year, p.month - 1, 1);
                      return { year: d.getFullYear(), month: d.getMonth() };
                    })
                  }
                  className="p-2 rounded-md bg-card border border-border hover:bg-secondary"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <h2 className="text-2xl font-bold">{monthLabel}</h2>
                <button
                  onClick={() =>
                    setCalMonth((p) => {
                      const d = new Date(p.year, p.month + 1, 1);
                      return { year: d.getFullYear(), month: d.getMonth() };
                    })
                  }
                  className="p-2 rounded-md bg-card border border-border hover:bg-secondary"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-2 flex-1">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div
                    key={d}
                    className="text-center text-[10px] font-bold text-muted-foreground opacity-70 uppercase tracking-widest py-2"
                  >
                    {d}
                  </div>
                ))}
                {calendarDays.map((day, idx) => {
                  if (day === null)
                    return (
                      <div key={idx} className="bg-background/20 rounded-md" />
                    );
                  const dayPolicies = policiesByDay[day] || [];
                  const isToday =
                    new Date().getDate() === day &&
                    new Date().getMonth() === calMonth.month &&
                    new Date().getFullYear() === calMonth.year;

                  return (
                    <div
                      key={idx}
                      className={`bg-card border ${isToday ? "border-primary/30 bg-primary/5" : "border-border"} rounded-md p-3 min-h-[120px] flex flex-col gap-2`}
                    >
                      <span
                        className={`text-sm font-bold ${isToday ? "text-primary" : "text-muted-foreground opacity-70"}`}
                      >
                        {day}
                      </span>
                      <div className="space-y-1">
                        {dayPolicies.slice(0, 3).map((p, pi) => (
                          <div
                            key={pi}
                            className="text-[10px] px-2 py-1 rounded-sm bg-primary/10 border border-primary/30 text-blue-300 truncate font-bold"
                          >
                            {p["COMPANY NAME"]}
                          </div>
                        ))}
                        {dayPolicies.length > 3 && (
                          <p className="text-[10px] text-muted-foreground opacity-70 pl-1">
                            +{dayPolicies.length - 3} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function EditableCell({
  value,
  onBlur,
  placeholder,
}: {
  value?: string;
  onBlur: (v: string) => void;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [localVal, setLocalVal] = useState(value || "");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocalVal(value || "");
  }, [value]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  if (editing) {
    return (
      <td className="px-4 py-3 min-w-[120px]">
        <input
          ref={inputRef}
          className="w-full bg-primary/20 border border-primary/30 text-blue-100 rounded px-2 py-1 text-xs outline-none"
          value={localVal}
          onChange={(e) => setLocalVal(e.target.value)}
          onBlur={() => {
            setEditing(false);
            onBlur(localVal);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              setEditing(false);
              onBlur(localVal);
            }
          }}
        />
      </td>
    );
  }

  return (
    <td
      onClick={() => setEditing(true)}
      className="px-4 py-3 text-xs text-muted-foreground group-hover:text-foreground cursor-text min-h-[40px] truncate max-w-[200px]"
      title={value || placeholder || "Click to edit..."}
    >
      <div className="flex items-center justify-between pointer-events-none">
        <span
          className={!value ? "text-muted-foreground opacity-70 italic" : ""}
        >
          {value || (placeholder ? `(Auto: ${placeholder})` : "—")}
        </span>
        <Edit2 className="w-3 h-3 opacity-0 group-hover:opacity-20 ml-2" />
      </div>
    </td>
  );
}
