import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from "react";
import Sidebar from "./Sidebar";
import {
  Search,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowRight,
  ChevronUp,
  ChevronDown,
  Filter,
  SlidersHorizontal,
  CheckCheck,
  ClipboardList,
  RotateCcw,
  Edit2,
  Save,
} from "lucide-react";

/* ── Types ────────────────────────────────────────────── */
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
  "EXPIRATION DATE"?: string; // Note: Back-end uses this or NowCert Expiration
  "NowCert Expiration"?: string;
  EMAIL?: string;
  US_DOT?: string;
  MC?: string;
  "Underwriter Qeo"?: string;
  Notes?: string;

  _overrideStatus?: string;
  _confirmedInactive?: boolean;
  _manualEdits?: Record<string, any>;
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

const STATUS_CFG: Record<string, { cls: string; dot: string; label: string }> =
  {
    Activo: {
      cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      dot: "bg-emerald-500",
      label: "Activo",
    },
    Revisar: {
      cls: "bg-amber-500/10 text-amber-400 border-amber-500/20",
      dot: "bg-amber-500",
      label: "Revisar",
    },
    Inactivo: {
      cls: "bg-red-500/10 text-red-400 border-red-500/20",
      dot: "bg-red-500",
      label: "Inactivo",
    },
    Cancelada: {
      cls: "bg-muted/40 text-muted-foreground border-muted",
      dot: "bg-muted-foreground",
      label: "Cancelada",
    },
    "Carrier sin Venta": {
      cls: "bg-muted/40 text-muted-foreground border-muted",
      dot: "bg-muted-foreground",
      label: "Sin Venta",
    },
  };

/* ── Components ───────────────────────────────────────── */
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

export default function ReviewBoard() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [policies, setPolicies] = useState<PolicyRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortCol, setSortCol] = useState<string>("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "success" | "error">("idle");

  // Load from session
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("ajm_raw_data");
      if (raw) {
        const data = JSON.parse(raw);
        setPolicies(
          (data.results || []).map((r: any) => ({
            ...r,
            _overrideStatus: undefined,
            _confirmedInactive: false,
            _manualEdits: {},
          })),
        );
      }
    } catch (e) {
      console.error(e);
    }
    setLoaded(true);
  }, []);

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

  const updateCell = (idx: number, field: string, val: string) => {
    setPolicies((prev) =>
      prev.map((p, i) =>
        i !== idx
          ? p
          : {
              ...p,
              [field]: val,
              _manualEdits: { ...(p._manualEdits || {}), [field]: true },
            },
      ),
    );
  };

  const reclassify = (idx: number, newStatus: string | null) => {
    setPolicies((prev) =>
      prev.map((p, i) =>
        i !== idx
          ? p
          : {
              ...p,
              Status: newStatus || p.Status,
              _overrideStatus:
                newStatus === p.Status ? undefined : newStatus || undefined,
            },
      ),
    );
  };

  /* ── Calculations ── */
  const processedData = useMemo(() => {
    return policies.map((p) => {
      // Logic: Agent(CSR) is AGENT. Last Year Renew is NOMBRE.
      // Renovadas is "Asignado" if they differ.
      const renovadas =
        p.AGENT && p.NOMBRE && p.AGENT.trim() !== p.NOMBRE.trim()
          ? "Asignado"
          : "";
      // 2026-27 default to CSR if empty
      const nextAgent =
        p["2026-2027 renew agent"] || p["NOMBRE"] || p["AGENT"] || "";

      const expDate = p["NowCert Expiration"] || p["EXPIRATION DATE"] || "";

      return {
        ...p,
        _dispRenovadas: renovadas,
        _dispNextAgent: nextAgent,
        _dispExp: expDate,
      };
    });
  }, [policies]);

  const displayed = useMemo(() => {
    let rows = processedData.filter((p) => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          p["COMPANY NAME"]?.toLowerCase().includes(q) ||
          p["POLICY NUMBER"]?.toLowerCase().includes(q)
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

  const handleContinue = () => {
    sessionStorage.setItem(
      "ajm_confirmed_activos",
      JSON.stringify(policies.filter((p) => p.Status === "Activo")),
    );
    window.location.href = "/assign";
  };

  const handleSaveToFirestore = async () => {
    if (policies.length === 0) return;
    setSaving(true);
    setSaveStatus("idle");
    try {
      const resp = await fetch("/api/save_policies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ policies }),
      });
      if (resp.ok) {
        setSaveStatus("success");
        setTimeout(() => setSaveStatus("idle"), 3000);
      } else {
        setSaveStatus("error");
      }
    } catch (e) {
      console.error(e);
      setSaveStatus("error");
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return null;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <Sidebar
        activePage="review"
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <main
        className={`flex-1 transition-all duration-300 ${sidebarCollapsed ? "ml-16" : "ml-60"} flex flex-col min-w-0`}
      >
        <header className="sticky top-0 z-40 h-16 bg-background/80 backdrop-blur-xl border-b border-border flex items-center justify-between px-8">
          <div>
            <h1 className="text-lg font-bold tracking-tight">
              Review &amp; Audit
            </h1>
            <p className="text-xs text-muted-foreground opacity-70">
              Cross-reference and verify all pending renewals
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleSaveToFirestore}
              disabled={saving}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-bold border transition-all active:scale-95 ${
                saveStatus === "success"
                  ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-400"
                  : saveStatus === "error"
                    ? "bg-rose-500/20 border-rose-500/50 text-rose-400"
                    : "bg-card border-border text-muted-foreground hover:text-foreground hover:bg-secondary"
              }`}
            >
              {saving ? (
                <RotateCcw className="w-4 h-4 animate-spin" />
              ) : saveStatus === "success" ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {saving
                ? "Saving..."
                : saveStatus === "success"
                  ? "Saved!"
                  : "Save to Database"}
            </button>
            <button
              onClick={handleContinue}
              className="flex items-center gap-2 bg-primary hover:bg-blue-500 text-white px-5 py-2.5 rounded-md text-sm font-bold shadow-lg shadow-primary/20 transition-all active:scale-95"
            >
              Continue to Assignments <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="p-8 flex-1 flex flex-col gap-6 min-w-0 min-h-0">
          {/* Stats */}
          <div className="grid grid-cols-4 gap-4">
            {[
              {
                l: "Activo",
                v: policies.filter((p) => p.Status === "Activo").length,
                c: "text-emerald-400",
              },
              {
                l: "Revisar",
                v: policies.filter((p) => p.Status === "Revisar").length,
                c: "text-amber-400",
              },
              {
                l: "Inactivo",
                v: policies.filter((p) => p.Status === "Inactivo").length,
                c: "text-rose-400",
              },
              { l: "Total", v: policies.length, c: "text-primary" },
            ].map((s) => (
              <div
                key={s.l}
                className="bg-card/50 border border-border rounded-md p-4"
              >
                <p className="text-[10px] font-bold text-muted-foreground opacity-70 uppercase tracking-widest">
                  {s.l}
                </p>
                <p className={`text-3xl font-black mt-1 ${s.c}`}>{s.v}</p>
              </div>
            ))}
          </div>

          <div className="bg-card border border-border rounded-md overflow-hidden flex flex-col shadow-2xl backdrop-blur-md flex-1 min-h-0 min-w-0">
            {/* Toolbar */}
            <div className="p-4 border-b border-border bg-background/40 flex items-center gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground opacity-70" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search and Filter..."
                  className="w-full bg-background border border-border rounded-md pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-primary/40 placeholder:text-muted-foreground opacity-70 outline-none"
                />
              </div>
              <p className="text-xs text-muted-foreground opacity-70 font-medium ml-auto">
                Records:{" "}
                <span className="text-foreground">{displayed.length}</span>
              </p>
            </div>

            {/* Table Container */}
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
                      col="Status"
                      label="Status"
                      minWidth="140px"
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
                      col="2026-2027 renew agent"
                      label="2026-27 Agent"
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
                    const sCfg =
                      STATUS_CFG[row.Status] || STATUS_CFG["Inactivo"];

                    return (
                      <tr
                        key={i}
                        className="group hover:bg-white/[0.03] transition-colors border-b border-border"
                      >
                        {/* Company Sticky */}
                        <td className="sticky left-0 z-20 px-4 py-3 font-semibold text-foreground bg-background group-hover:bg-card transition-colors border-b border-border border-r border-border shadow-xl">
                          {row["COMPANY NAME"]}
                        </td>

                        {/* Inline Editable Fields */}
                        <EditableCell
                          value={row["Telefono"]}
                          onBlur={(v) => updateCell(originalIdx, "Telefono", v)}
                        />
                        <EditableCell
                          value={row["TRANSACTION"]}
                          onBlur={(v) =>
                            updateCell(originalIdx, "TRANSACTION", v)
                          }
                        />
                        <EditableCell
                          value={row["AGENCY"]}
                          onBlur={(v) => updateCell(originalIdx, "AGENCY", v)}
                        />

                        {/* Status Toggle Cell */}
                        <td className="px-4 py-3">
                          <button
                            onClick={() =>
                              reclassify(
                                originalIdx,
                                row.Status === "Activo" ? "Inactivo" : "Activo",
                              )
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-bold border ${sCfg.cls} cursor-pointer hover:brightness-110`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-md ${sCfg.dot}`}
                            />
                            {sCfg.label}
                          </button>
                        </td>

                        <EditableCell
                          value={row["AGENT"]}
                          onBlur={(v) => updateCell(originalIdx, "AGENT", v)}
                        />

                        {/* Logic-derived: Renovadas */}
                        <td className="px-4 py-3 text-[10px] uppercase font-bold text-amber-500/80">
                          {row._dispRenovadas}
                        </td>

                        <EditableCell
                          value={row["NOMBRE"]}
                          onBlur={(v) => updateCell(originalIdx, "NOMBRE", v)}
                        />
                        <EditableCell
                          value={
                            row["2026-2027 renew agent"] || row._dispNextAgent
                          }
                          onBlur={(v) =>
                            updateCell(originalIdx, "2026-2027 renew agent", v)
                          }
                          placeholder={row._dispNextAgent}
                        />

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
                        <EditableCell
                          value={row["POLICY NUMBER"]}
                          onBlur={(v) =>
                            updateCell(originalIdx, "POLICY NUMBER", v)
                          }
                        />

                        <td className="px-4 py-3 text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                          {fmtDate(row["EFFECTIVE DATE"])}
                        </td>
                        <td className="px-4 py-3 text-xs font-bold text-foreground tabular-nums whitespace-nowrap">
                          {fmtDate(
                            row["NowCert Expiration"] || row["EXPIRATION DATE"],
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
                          value={row["Notes"] || ""}
                          onBlur={(v) => updateCell(originalIdx, "Notes", v)}
                        />
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <footer className="p-4 bg-background/60 border-t border-border flex items-center justify-between text-[11px] font-bold text-muted-foreground opacity-70 uppercase tracking-widest">
              <div className="flex items-center gap-6">
                <span>Green = Active</span>
                <span>Amber = Verify</span>
                <span>Red = Inactive</span>
              </div>
              <div className="flex items-center gap-1.5 p-1 bg-white/5 rounded-sm px-3">
                <AlertCircle className="w-3.5 h-3.5 text-primary" />
                <span>Tip: Click any cell to manually correct data</span>
              </div>
            </footer>
          </div>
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
      title={value || placeholder || "Click to add..."}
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
