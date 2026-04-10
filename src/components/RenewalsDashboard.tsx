import React, { useState, useRef, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Sidebar from "./Sidebar";
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Search,
  Filter,
  ArrowRight,
  Edit2,
  Database,
  GitMerge,
} from "lucide-react";

interface Stats {
  NowCert_total: number;
  Ventas_total: number;
  Activos: number;
  Revisar: number;
  Canceladas: number;
  Inactivos: number;
}

// All columns to display (order matters)
const SALES_COLUMNS: {
  key: string;
  label: string;
  frozen?: boolean;
  minW?: string;
}[] = [
  {
    key: "COMPANY NAME",
    label: "Company Name",
    frozen: true,
    minW: "min-w-[200px]",
  },
  { key: "Telefono", label: "Teléfono", frozen: true, minW: "min-w-[130px]" },
  { key: "TRANSACTION", label: "Transaction", minW: "min-w-[130px]" },
  { key: "AGENCY", label: "Agency", minW: "min-w-[130px]" },
  { key: "Status", label: "Status", minW: "min-w-[100px]" },
  { key: "AGENT", label: "Agent (CSR)", minW: "min-w-[130px]" },
  { key: "_renovadas", label: "Renovadas", minW: "min-w-[110px]" },
  { key: "_lastYearRenew", label: "Last Year Renew", minW: "min-w-[150px]" },
  { key: "_renew2627", label: "2026-27 Renew Agent", minW: "min-w-[170px]" },
  {
    key: "INSURANCE CARRIER",
    label: "Insurance Carrier",
    minW: "min-w-[160px]",
  },
  { key: "GENERAL AGENT", label: "General Agent", minW: "min-w-[150px]" },
  { key: "POLICY NUMBER", label: "Policy Number", minW: "min-w-[140px]" },
  { key: "EFFECTIVE DATE", label: "Effective Date", minW: "min-w-[130px]" },
  {
    key: "NowCert Expiration",
    label: "Expiration Date",
    minW: "min-w-[130px]",
  },
  { key: "EMAIL", label: "Email", minW: "min-w-[180px]" },
  { key: "US_DOT", label: "US DOT", minW: "min-w-[100px]" },
  { key: "MC", label: "MC", minW: "min-w-[100px]" },
  { key: "Underwriter Qeo", label: "Underwriter Qeo", minW: "min-w-[150px]" },
  { key: "Notes", label: "Notes", minW: "min-w-[200px]" },
];

const CARRIER_COLUMNS: {
  key: string;
  label: string;
  frozen?: boolean;
  minW?: string;
}[] = [
  {
    key: "COMPANY NAME",
    label: "Company Name",
    frozen: true,
    minW: "min-w-[200px]",
  },
  {
    key: "POLICY NUMBER",
    label: "Policy Number",
    frozen: true,
    minW: "min-w-[140px]",
  },
  {
    key: "NowCert Expiration",
    label: "Expiration Date",
    minW: "min-w-[130px]",
  },
  { key: "Status", label: "Status", minW: "min-w-[120px]" },
];

export default function RenewalsDashboard() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const sidebarWidth = sidebarCollapsed ? "ml-16" : "ml-60";

  const [isDragging1, setIsDragging1] = useState(false);
  const [isDragging2, setIsDragging2] = useState(false);
  const [isDragging3, setIsDragging3] = useState(false);
  const [renewalsFile, setRenewalsFile] = useState<File | null>(null);
  const [ventasFile, setVentasFile] = useState<File | null>(null);
  const [qeoFile, setQeoFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [results, setResults] = useState<any[]>([]);
  const [unmatched, setUnmatched] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"sales" | "carrier">("sales");
  const [searchQuery, setSearchQuery] = useState("");

  const file1 = useRef<HTMLInputElement>(null);
  const file2 = useRef<HTMLInputElement>(null);
  const file3 = useRef<HTMLInputElement>(null);

  const handleDrop = (
    e: React.DragEvent,
    setFile: (f: File) => void,
    setDrag: (b: boolean) => void,
  ) => {
    e.preventDefault();
    setDrag(false);
    if (e.dataTransfer.files?.[0]) setFile(e.dataTransfer.files[0]);
  };

  const handleProcess = async () => {
    if (!renewalsFile || !ventasFile) {
      setError("Por favor selecciona ambos archivos Excel.");
      return;
    }
    setLoading(true);
    setError(null);
    setStats(null);
    setResults([]);
    setUnmatched([]);
    const fd = new FormData();
    fd.append("renewals", renewalsFile);
    fd.append("ventas", ventasFile);
    try {
      const isLocal = ["localhost", "127.0.0.1"].includes(
        window.location.hostname,
      );
      const res = await fetch(
        isLocal
          ? "http://localhost:5000/api/process_renewals"
          : "/api/process_renewals",
        { method: "POST", body: fd },
      );
      const data = await res.json();
      if (res.ok && data.stats) {
        setStats(data.stats);
        setResults(data.results || []);
        setUnmatched(data.unmatched_carrier || []);
        // Save raw data for Review & Audit page
        sessionStorage.setItem(
          "ajm_raw_data",
          JSON.stringify({
            results: data.results,
            unmatched: data.unmatched_carrier,
            stats: data.stats,
            processedAt: new Date().toISOString(),
          }),
        );
        // Clear any previously confirmed activos so Review starts fresh
        sessionStorage.removeItem("ajm_confirmed_activos");
      } else
        throw new Error(data.error || "Respuesta desconocida del servidor");
    } catch (err: any) {
      setError(err.message || "Error de conexión con el backend.");
    } finally {
      setLoading(false);
    }
  };

  /* ── State updates ────────────────────────────────────── */
  const updateCell = (idx: number, field: string, val: string) => {
    setResults((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)),
    );
    // Also update session storage so it persists to Review board
    setTimeout(() => {
      const raw = sessionStorage.getItem("ajm_raw_data");
      if (raw) {
        try {
          const data = JSON.parse(raw);
          if (data.results && data.results[idx]) {
            data.results[idx][field] = val;
            sessionStorage.setItem("ajm_raw_data", JSON.stringify(data));
          }
        } catch (e) {}
      }
    }, 0);
  };

  /* ── Derived agent columns ────────────────────────────── */
  const enrichedResults = useMemo(
    () =>
      results.map((row, idx) => {
        // Last Year Renew: column "NOMBRE" (col AG, index 32 in the Ventas Excel).
        const raw = row["NOMBRE"] || "";
        const lastRenewClean =
          String(raw).trim().toUpperCase() === "NAN" ? "" : String(raw).trim();

        const agentCSR =
          String(row["AGENT"] || "")
            .trim()
            .toUpperCase() === "NAN"
            ? ""
            : String(row["AGENT"] || "").trim();

        // "Renovadas" = "Asignado" when NOMBRE has a value.
        const renovadas = lastRenewClean ? "Asignado" : "";

        // 2026-27 Renew Agent: use what is in row or fallback to last year renew or CSR agent
        const renew2627 =
          row["2026-2027 renew agent"] || lastRenewClean || agentCSR;

        return {
          ...row,
          _originalIdx: idx,
          _renovadas: renovadas,
          _lastYearRenew: lastRenewClean,
          _renew2627: renew2627,
          AGENT: agentCSR,
        };
      }),
    [results],
  );

  /* ── Search filter ────────────────────────────────────── */
  const sq = searchQuery.toLowerCase();
  const filteredSales = useMemo(
    () =>
      enrichedResults.filter(
        (r) =>
          !sq ||
          String(r["COMPANY NAME"] || "")
            .toLowerCase()
            .includes(sq) ||
          String(r["AGENT"] || "")
            .toLowerCase()
            .includes(sq) ||
          String(r["POLICY NUMBER"] || "")
            .toLowerCase()
            .includes(sq) ||
          String(r["EMAIL"] || "")
            .toLowerCase()
            .includes(sq),
      ),
    [enrichedResults, sq],
  );

  const filteredCarrier = useMemo(
    () =>
      unmatched.filter(
        (r) =>
          !sq ||
          String(r["COMPANY NAME"] || "")
            .toLowerCase()
            .includes(sq) ||
          String(r["POLICY NUMBER"] || "")
            .toLowerCase()
            .includes(sq),
      ),
    [unmatched, sq],
  );

  /* ── Formatters ───────────────────────────────────────── */
  const fmtDate = (v: any) => {
    if (!v) return null;
    try {
      const d = new Date(v);
      return isNaN(d.getTime())
        ? String(v)
        : d.toLocaleDateString("en-US", {
            month: "2-digit",
            day: "2-digit",
            year: "numeric",
          });
    } catch {
      return String(v);
    }
  };

  const StatusBadge = ({ s }: { s: string }) => {
    const map: Record<string, string> = {
      Activo: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      Revisar: "bg-amber-500/10  text-amber-400  border-amber-500/20",
      Inactivo: "bg-red-500/10    text-red-400    border-red-500/20",
      "Carrier sin Venta": "bg-muted/50 text-muted-foreground border-muted",
    };
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${map[s] ?? "bg-secondary text-muted-foreground border-border"}`}
      >
        {s}
      </span>
    );
  };

  const RenovadasBadge = ({ v }: { v: string }) =>
    v ? (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary/10 text-primary border border-primary/30">
        {v}
      </span>
    ) : null;

  const AgentCell = ({ v }: { v: string }) => {
    const clean = String(v || "").trim();
    if (!clean || clean.toUpperCase() === "NAN")
      return (
        <span className="text-[11px] px-2 py-0.5 rounded bg-secondary text-muted-foreground opacity-70 border border-border">
          —
        </span>
      );
    return <span className="text-foreground">{clean}</span>;
  };

  const renderCell = (col: (typeof SALES_COLUMNS)[0], row: any) => {
    const v = row[col.key];
    const s = v === null || v === undefined ? "" : String(v).trim();
    const isEditable = [
      "AGENT",
      "INSURANCE CARRIER",
      "_renew2627",
      "GENERAL AGENT",
      "Underwriter Qeo",
      "Notes",
    ].includes(col.key);

    if (isEditable) {
      const realKey =
        col.key === "_renew2627" ? "2026-2027 renew agent" : col.key;
      return (
        <EditableCell
          value={s}
          onBlur={(val) => updateCell(row._originalIdx, realKey, val)}
        />
      );
    }

    if (col.key === "Status") return <StatusBadge s={s} />;
    if (col.key === "_renovadas") return <RenovadasBadge v={s} />;
    if (col.key === "_lastYearRenew") return <AgentCell v={s} />;
    if (col.key.includes("DATE") || col.key.includes("Expiration")) {
      const fd = fmtDate(v);
      return fd ? (
        <span className="tabular-nums text-muted-foreground">{fd}</span>
      ) : (
        <span className="text-muted-foreground opacity-70">—</span>
      );
    }
    if (!s || s === "nan" || s.toUpperCase() === "NAN")
      return <span className="text-muted-foreground opacity-70">—</span>;
    return <span className="text-foreground">{s}</span>;
  };

  /* ── Sticky column CSS ────────────────────────────────── */
  const frozenLeftFor = (colIdx: number, cols: typeof SALES_COLUMNS) => {
    // Returns cumulative left offset for frozen columns
    const frozenCols = cols.filter((c) => c.frozen);
    const fi = frozenCols.findIndex((_, i) => {
      let acc = 0;
      for (let j = 0; j < i; j++) acc += 200;
      return acc >= 0;
    });
    if (colIdx === 0) return "0px";
    if (colIdx === 1) return "200px";
    return undefined;
  };

  const thClass = (idx: number, col: (typeof SALES_COLUMNS)[0]) =>
    `px-4 py-3.5 text-left text-[11px] font-semibold text-foreground0 uppercase tracking-wider whitespace-nowrap ${col.minW ?? ""} ${
      col.frozen ? `sticky z-20 bg-background` : ""
    }`;

  const tdClass = (idx: number, col: (typeof SALES_COLUMNS)[0]) =>
    `px-4 py-3 text-sm whitespace-nowrap ${col.minW ?? ""} ${
      col.frozen ? `sticky z-10 bg-card/95` : ""
    }`;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground font-sans">
      <Sidebar
        activePage="sync"
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((p) => !p)}
      />

      {/* Ambient orbs */}
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
        <div className="absolute top-[-15%] left-[15%] w-[45vw] h-[45vw] bg-primary/5 blur-[150px] rounded-md" />
      </div>

      <main
        className={`flex-1 transition-all duration-300 ${sidebarWidth} flex flex-col min-w-0`}
      >
        {/* Header */}
        <header className="sticky top-0 z-30 px-6 md:px-8 py-4 bg-background/80 backdrop-blur-md border-b border-border flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-foreground truncate">
              Data Sync
            </h1>
            <p className="text-muted-foreground opacity-70 text-xs mt-0.5 hidden sm:block">
              Upload carrier &amp; sales reports to cross-reference renewal
              status
            </p>
          </div>
          {stats && (
            <a
              href="/review"
              className="flex items-center space-x-2 px-4 py-2 bg-primary hover:bg-blue-500 text-white text-sm font-semibold rounded-md transition-all shadow-lg shadow-primary/20 shrink-0 group cursor-pointer"
            >
              <span>Review &amp; Audit</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </a>
          )}
        </header>

        <div className="flex-1 p-4 md:p-6 flex flex-col md:flex-row gap-6 min-w-0 min-h-0">
          
          {/* Left Column: Data Sources */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4 }}
            className="w-full md:w-[300px] lg:w-[340px] flex-shrink-0 bg-card border border-border rounded-md p-5 flex flex-col gap-4 shadow-xl backdrop-blur-xl h-fit sticky top-6"
          >
            <div className="flex items-center gap-2 mb-2">
              <Database className="w-4 h-4 text-primary" />
              <h2 className="text-xs font-bold text-foreground uppercase tracking-widest">
                Data Sources
              </h2>
            </div>

            <div className="flex flex-col gap-4">
              {[
                {
                  file: renewalsFile,
                  setFile: setRenewalsFile,
                  drag: isDragging1,
                  setDrag: setIsDragging1,
                  ref: file1,
                  icon: FileSpreadsheet,
                  color: "blue",
                  label: "Renewals.xlsx",
                  sub: "NowCert active policies",
                },
                {
                  file: ventasFile,
                  setFile: setVentasFile,
                  drag: isDragging2,
                  setDrag: setIsDragging2,
                  ref: file2,
                  icon: UploadCloud,
                  color: "purple",
                  label: "Ventas.xlsx",
                  sub: "Last year's sales",
                },
                {
                  file: qeoFile,
                  setFile: setQeoFile,
                  drag: isDragging3,
                  setDrag: setIsDragging3,
                  ref: file3,
                  icon: Database,
                  color: "emerald",
                  label: "QEO Underwriters",
                  sub: "Coming soon",
                  disabled: true,
                },
              ].map(
                ({
                  file,
                  setFile,
                  drag,
                  setDrag,
                  ref,
                  icon: Icon,
                  color,
                  label,
                  sub,
                  disabled,
                }) => (
                  <div
                    key={label}
                    className={`flex flex-col items-center justify-center p-5 rounded-md border-2 border-dashed transition-all duration-300 ${
                      disabled 
                        ? "border-muted/20 opacity-50 cursor-not-allowed bg-muted/5" 
                        : drag
                        ? `border-${color}-500 bg-${color}-500/10 scale-[1.01] cursor-pointer`
                        : "border-border hover:border-muted-foreground/30 hover:bg-secondary/40 cursor-pointer"
                    }`}
                    onDragOver={(e) => {
                      if (disabled) return;
                      e.preventDefault();
                      setDrag(true);
                    }}
                    onDragLeave={() => {
                      if (disabled) return;
                      setDrag(false);
                    }}
                    onDrop={(e) => {
                      if (disabled) return;
                      handleDrop(e, setFile, setDrag);
                    }}
                    onClick={() => {
                      if (!disabled) ref.current?.click();
                    }}
                  >
                    <input
                      ref={ref}
                      type="file"
                      className="hidden"
                      accept=".xlsx,.xls,.csv"
                      onChange={(e) =>
                        e.target.files && setFile(e.target.files[0])
                      }
                    />
                    <Icon className={`h-7 w-7 text-${color}-400 mb-2`} />
                    <p className="text-sm font-medium text-muted-foreground">
                      {label}
                    </p>
                    <p className="text-[11px] text-muted-foreground opacity-70 mt-0.5">
                      {sub}
                    </p>
                    {file && !disabled && (
                      <div
                        className={`mt-2 px-2.5 py-0.5 bg-${color}-500/20 text-${color}-300 text-[11px] rounded-md inline-flex items-center gap-1`}
                      >
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        {file.name}
                      </div>
                    )}
                  </div>
                ),
              )}
            </div>

            {error && (
              <div className="p-3 rounded-sm bg-red-500/10 border border-red-500/20 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <p className="text-sm text-red-200">{error}</p>
              </div>
            )}

            <button
              onClick={handleProcess}
              disabled={loading || !renewalsFile || !ventasFile}
              className="w-full mt-auto bg-foreground hover:bg-white text-background font-semibold px-5 py-3 rounded-md transition-all disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center active:scale-[0.98] cursor-pointer"
            >
              {loading && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin text-muted-foreground opacity-70" />
              )}
              {loading ? "Processing..." : "Sync & Cross-Reference"}
            </button>
          </motion.div>

          {/* Right Column: Stats & Data Table */}
          <div className="flex-1 flex flex-col gap-6 min-w-0 min-h-0 overflow-hidden">
            {/* Stats */}
            {stats && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
                className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 content-start shrink-0"
              >
                {[
                  {
                    label: "NowCert Data",
                    value: stats.NowCert_total,
                    sub: "Active Policies",
                    cls: "from-primary to-primary/80/10 to-blue-500/5 border-primary/30 text-primary",
                    icon: Database,
                  },
                  {
                    label: "Sales Data",
                    value: stats.Ventas_total,
                    sub: "Last Yr Renewals",
                    cls: "from-purple-500/10 to-purple-500/5 border-purple-500/20 text-purple-400",
                    icon: Database,
                  },
                  {
                    label: "Matched",
                    value: stats.Activos,
                    sub: "Fully Attributed",
                    cls: "from-emerald-500/10 to-emerald-500/5 border-emerald-500/20 text-emerald-400",
                    icon: GitMerge,
                  },
                  {
                    label: "Fuzzy Match",
                    value: stats.Revisar,
                    sub: "Needs Review",
                    cls: "from-amber-500/10  to-amber-500/5  border-amber-500/20  text-amber-400",
                    icon: AlertTriangle,
                  },
                  {
                    label: "Inactive",
                    value: stats.Inactivos,
                    sub: "No Renewals",
                    cls: "from-red-500/10    to-red-500/5    border-red-500/20    text-red-400",
                    icon: Search,
                  },
                  {
                    label: "Canceled",
                    value: stats.Canceladas,
                    sub: "Policy Dropped",
                    cls: "from-muted/50 to-muted border-border text-muted-foreground",
                    icon: Search,
                  },
                ].map(({ label, value, cls, sub, icon: Icon }, i) => (
                  <motion.div
                    key={label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.15 + i * 0.05 }}
                    className={`bg-gradient-to-b ${cls} border rounded-md p-4 shadow-lg flex flex-col relative overflow-hidden`}
                  >
                    <Icon className="absolute top-4 right-4 w-6 h-6 opacity-10" />
                    <p
                      className={`text-[10px] font-semibold uppercase tracking-wider mb-1 ${cls.split(" ").find((c) => c.startsWith("text-"))}`}
                    >
                      {label}
                    </p>
                    <p className="text-2xl font-bold mb-1">{value || 0}</p>
                    <p className="text-[10px] opacity-70 mt-auto">{sub}</p>
                  </motion.div>
                ))}
              </motion.div>
            )}

            {/* Data Table */}
            {stats && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="flex flex-col bg-card border border-border rounded-md shadow-2xl backdrop-blur-xl overflow-hidden flex-1 min-h-0 min-w-0"
            >
              {/* Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border-b border-border bg-card">
                <div className="flex p-1 bg-background/60 rounded-sm border border-border">
                  <button
                    onClick={() => setActiveTab("sales")}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all cursor-pointer ${activeTab === "sales" ? "bg-secondary text-white" : "text-foreground0 hover:text-muted-foreground"}`}
                  >
                    Sales Matches{" "}
                    <span className="opacity-50 text-xs">
                      ({results.length})
                    </span>
                  </button>
                  <button
                    onClick={() => setActiveTab("carrier")}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all cursor-pointer ${activeTab === "carrier" ? "bg-secondary text-white" : "text-foreground0 hover:text-muted-foreground"}`}
                  >
                    Unmatched Carrier{" "}
                    <span className="opacity-50 text-xs">
                      ({unmatched.length})
                    </span>
                  </button>
                </div>
                <div className="relative sm:ml-auto w-full sm:w-64">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground opacity-70" />
                  <input
                    type="text"
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-background/60 border border-white/8 rounded-sm pl-9 pr-4 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 placeholder:text-muted-foreground opacity-70"
                  />
                </div>
              </div>

              {/* Scrollable table — horizontal + vertical, first 2 cols sticky */}
              <div
                className="flex-1 overflow-auto"
                style={{
                  scrollbarWidth: "thin",
                  scrollbarColor: "#3f3f46 transparent",
                }}
              >
                {(() => {
                  const cols =
                    activeTab === "sales" ? SALES_COLUMNS : CARRIER_COLUMNS;
                  const rows =
                    activeTab === "sales" ? filteredSales : filteredCarrier;
                  const empty =
                    activeTab === "sales"
                      ? "No matching sales records."
                      : "All carrier policies matched! 🎉";

                  // Precompute left offsets for 2 frozen columns: col0=0px, col1=200px
                  const frozenLefts = ["0px", "200px"];

                  return (
                    <table
                      className="text-sm border-separate border-spacing-0"
                      style={{ minWidth: "max-content", width: "100%" }}
                    >
                      <thead>
                        <tr>
                          {cols.map((col, ci) => (
                            <th
                              key={col.key}
                              className={`px-4 py-3.5 text-left text-[11px] font-semibold text-foreground0 uppercase tracking-wider whitespace-nowrap bg-background border-b border-border ${col.minW ?? ""} sticky top-0 ${col.frozen ? "z-40" : "z-30"}`}
                              style={
                                col.frozen
                                  ? { left: frozenLefts[ci] ?? undefined }
                                  : undefined
                              }
                            >
                              {col.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row, ri) => (
                          <tr
                            key={ri}
                            className="group hover:bg-secondary/20 transition-colors"
                          >
                            {cols.map((col, ci) => (
                              <td
                                key={col.key}
                                className={`px-4 py-2.5 border-b border-border whitespace-nowrap ${col.minW ?? ""} ${
                                  col.frozen
                                    ? "sticky z-10 bg-background group-hover:bg-secondary/60 transition-colors"
                                    : ""
                                }`}
                                style={
                                  col.frozen
                                    ? { left: frozenLefts[ci] ?? undefined }
                                    : undefined
                                }
                              >
                                {renderCell(col, row)}
                              </td>
                            ))}
                          </tr>
                        ))}
                        {rows.length === 0 && (
                          <tr>
                            <td
                              colSpan={cols.length}
                              className="px-5 py-16 text-center text-muted-foreground opacity-70 text-sm"
                            >
                              {empty}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  );
                })()}
              </div>
            </motion.div>
          )}

          {!stats && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="flex-1 flex flex-col items-center justify-center text-muted-foreground opacity-70 space-y-6 py-20 relative overflow-hidden bg-card/20 border border-border rounded-md shadow-xl backdrop-blur-md"
            >
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-primary to-primary/80/5 via-transparent to-transparent opacity-50" />
              <div className="relative flex items-center justify-center">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{
                    duration: 20,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                  className="absolute inset-0 border border-primary/30 border-dashed rounded-md w-24 h-24 -m-4"
                />
                <div className="w-16 h-16 rounded-md bg-card border border-border flex items-center justify-center shadow-2xl relative z-10">
                  {loading ? (
                    <Loader2 className="w-8 h-8 text-primary animate-spin" />
                  ) : (
                    <GitMerge className="w-8 h-8 text-primary/50" />
                  )}
                </div>
              </div>
              <div className="text-center relative z-10 space-y-2">
                <h3 className="text-lg font-semibold text-muted-foreground">
                  {loading ? "Processing Data..." : "Ready to Sync"}
                </h3>
                <p className="text-sm text-foreground0 max-w-sm mx-auto">
                  {loading
                    ? "Cross-referencing active policies from NowCert with historical sales data. This might take a few seconds."
                    : "Upload your Active Policies (NowCert) and Last Year Sales (Ventas) to generate a unified, actionable renewal board."}
                </p>
              </div>
            </motion.div>
          )}
          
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
    setLocalVal(value || "");
  }, [value]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  if (editing) {
    return (
      <div className="min-w-[120px]">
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
      </div>
    );
  }

  return (
    <div
      onClick={() => setEditing(true)}
      className="text-xs text-muted-foreground hover:text-foreground cursor-text min-h-[20px] truncate max-w-[200px] flex items-center justify-between group/edit"
      title={value || placeholder || "Click to edit..."}
    >
      <span className={!value ? "text-muted-foreground opacity-70 italic" : ""}>
        {value || (placeholder ? `(Auto: ${placeholder})` : "—")}
      </span>
      <Edit2 className="w-3 h-3 opacity-0 group-hover/edit:opacity-100 ml-2 text-foreground0" />
    </div>
  );
}
