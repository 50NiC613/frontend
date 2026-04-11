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
  ChevronUp,
  ChevronDown,
  XCircle,
  CheckCheck,
  RefreshCw,
  CalendarDays,
  ChevronLeft,
} from "lucide-react";
import { buildRenewalMonth, saveRenewalMonth, loadRenewalMonth, type RenewalMonth } from "../lib/renewalMonth";
import { AuthWrapper } from "./auth/AuthWrapper";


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
    minW: "min-w-[260px]",
  },
  { key: "Telefono", label: "Teléfono", minW: "min-w-[140px]" },
  { key: "TRANSACTION", label: "Transaction", minW: "min-w-[120px]" },
  { key: "AGENCY", label: "Agency", minW: "min-w-[120px]" },
  { key: "Status", label: "Status", minW: "min-w-[140px]" },
  { key: "AGENT", label: "Agent (CSR)", minW: "min-w-[160px]" },
  { key: "_renovadas", label: "Renovadas", minW: "min-w-[120px]" },
  { key: "_lastYearRenew", label: "Last Year Renew", minW: "min-w-[160px]" },
  { key: "_renew2627", label: "2026-27 Renew Agent", minW: "min-w-[160px]" },
  {
    key: "INSURANCE CARRIER",
    label: "Insurance Carrier",
    minW: "min-w-[320px]",
  },
  { key: "GENERAL AGENT", label: "General Agent", minW: "min-w-[280px]" },
  { key: "POLICY NUMBER", label: "Policy Number", minW: "min-w-[160px]" },
  { key: "EFFECTIVE DATE", label: "Effective Date", minW: "min-w-[130px]" },
  {
    key: "NowCert Expiration",
    label: "Expiration Date",
    minW: "min-w-[130px]",
  },
  { key: "EMAIL", label: "Email", minW: "min-w-[300px]" },
  { key: "US_DOT", label: "US DOT", minW: "min-w-[120px]" },
  { key: "MC", label: "MC", minW: "min-w-[120px]" },
  { key: "Underwriter Qeo", label: "Underwriter Qeo", minW: "min-w-[160px]" },
  { key: "Notes", label: "Notes", minW: "min-w-[300px]" },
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
    minW: "min-w-[260px]",
  },
  {
    key: "POLICY NUMBER",
    label: "Policy Number",
    minW: "min-w-[160px]",
  },
  {
    key: "NowCert Expiration",
    label: "Expiration Date",
    minW: "min-w-[130px]",
  },
  { key: "Status", label: "Status", minW: "min-w-[140px]" },
];

function RenewalsDashboardContent() {
  const [isMounted, setIsMounted] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);


  const sidebarWidth = sidebarCollapsed ? "ml-16" : "ml-60";

  // ── Renewal Month ──────────────────────────────────────
  const [renewalMonth, setRenewalMonth] = useState<RenewalMonth>(() => buildRenewalMonth(2026, 5));
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [pickerYear, setPickerYear] = useState(2026);

  useEffect(() => {
    const saved = loadRenewalMonth();
    if (saved) {
      setRenewalMonth(saved);
      setPickerYear(saved.year);
    } else {
      const d = new Date();
      d.setMonth(d.getMonth() + 1);
      const rm = buildRenewalMonth(d.getFullYear(), d.getMonth());
      setRenewalMonth(rm);
      setPickerYear(rm.year);
    }
  }, []);

  const handleSelectMonth = (year: number, month: number) => {
    const rm = buildRenewalMonth(year, month);
    setRenewalMonth(rm);
    saveRenewalMonth(rm); // persist immediately
    setShowMonthPicker(false);
  };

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
  const [activeTab, setActiveTab] = useState<
    "all" | "renewals" | "matches" | "nowcert_only" | "canceladas" | "inactivos"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [columnFilters, setColumnFilters] = useState<Record<string, string[]>>({});
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" | null }>({
    key: "NowCert Expiration",
    direction: "asc",
  });

  // Handle outside click for filters
  const filterRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setOpenFilter(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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
    // Always persist the current month before processing
    saveRenewalMonth(renewalMonth);
    setLoading(true);
    setError(null);
    setStats(null);
    setResults([]);
    setUnmatched([]);
    const fd = new FormData();
    fd.append("renewals", renewalsFile);
    fd.append("ventas", ventasFile);
    if (qeoFile) fd.append("underwriters", qeoFile);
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
        // Save raw data for Review & Audit page — include renewal month
        sessionStorage.setItem(
          "ajm_raw_data",
          JSON.stringify({
            results: data.results,
            unmatched: data.unmatched_carrier,
            stats: data.stats,
            processedAt: new Date().toISOString(),
            renewalMonth,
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

  const filteredRows = useMemo(() => {
    let base = enrichedResults;

    // 1. Tab Filter
    if (activeTab === "renewals") {
      base = base.filter((r) => !["ventas_only", "ventas_policy_cancelled"].includes(r._matchMethod));
    } else if (activeTab === "matches") {
      base = base.filter((r) => ["policy_exact", "name_p2_exact", "fuzzy_0.85", "fuzzy_0.75"].includes(r._matchMethod));
    } else if (activeTab === "nowcert_only") {
      base = base.filter((r) => r._matchMethod === "nowcert_only");
    } else if (activeTab === "canceladas") {
      base = base.filter((r) => r._matchMethod === "ventas_policy_cancelled");
    } else if (activeTab === "inactivos") {
      base = base.filter((r) => r._matchMethod === "ventas_only");
    }

    // 2. Global Search
    if (sq) {
      base = base.filter(
        (r) =>
          String(r["COMPANY NAME"] || "").toLowerCase().includes(sq) ||
          String(r["AGENT"] || "").toLowerCase().includes(sq) ||
          String(r["POLICY NUMBER"] || "").toLowerCase().includes(sq) ||
          String(r["EMAIL"] || "").toLowerCase().includes(sq)
      );
    }

    // 3. Column Filters
    Object.keys(columnFilters).forEach((key) => {
      const selected = columnFilters[key];
      if (selected && selected.length > 0) {
        base = base.filter((r) => selected.includes(String(r[key] || "")));
      }
    });

    return base;
  }, [enrichedResults, activeTab, sq, columnFilters]);

  // 4. Sorting logic
  const sortedRows = useMemo(() => {
    if (!sortConfig.key || !sortConfig.direction) return filteredRows;

    return [...filteredRows].sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];

      // Handle nulls
      if (aVal === bVal) return 0;
      if (aVal === null || aVal === undefined || aVal === "") return 1;
      if (bVal === null || bVal === undefined || bVal === "") return -1;

      // Special handling for dates
      if (sortConfig.key.includes("DATE") || sortConfig.key.includes("Expiration")) {
        const da = new Date(aVal).getTime();
        const db = new Date(bVal).getTime();
        if (!isNaN(da) && !isNaN(db)) {
          return sortConfig.direction === "asc" ? da - db : db - da;
        }
      }

      // Default string/number comparison
      const result = String(aVal).localeCompare(String(bVal), undefined, {
        numeric: true,
        sensitivity: "base",
      });
      return sortConfig.direction === "asc" ? result : -result;
    });
  }, [filteredRows, sortConfig]);

  if (!isMounted) {
    return (
      <div className="flex bg-background min-h-screen text-foreground">
        <Sidebar activePage="sync" collapsed={false} onToggle={() => {}} />
        <main className="flex-1 ml-64 p-8 flex items-center justify-center">
          <RefreshCw className="w-8 h-8 animate-spin text-primary opacity-20" />
        </main>
      </div>
    );
  }

  const requestSort = (key: string) => {
    let direction: "asc" | "desc" | null = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    } else if (sortConfig.key === key && sortConfig.direction === "desc") {
      direction = null;
    }
    setSortConfig({ key, direction });
  };

  // Handle column filter toggle
  const toggleColumnFilterValue = (key: string, value: string) => {
    setColumnFilters((prev) => {
      const current = prev[key] || [];
      if (current.includes(value)) {
        const next = current.filter((v) => v !== value);
        return { ...prev, [key]: next.length > 0 ? next : [] };
      } else {
        return { ...prev, [key]: [...current, value] };
      }
    });
  };

  const clearColumnFilter = (key: string) => {
    setColumnFilters((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const getUniqueValues = (key: string) => {
    const vals = new Set<string>();
    enrichedResults.forEach((p) => {
      vals.add(String(p[key] || ""));
    });
    return Array.from(vals)
      .filter((v) => String(v).trim() !== "")
      .sort();
  };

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

  const StatusBadge = ({ s, evidence }: { s: string; evidence?: string }) => {
    const map: Record<string, string> = {
      Activo: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      Revisar: "bg-amber-500/10  text-amber-400  border-amber-500/20",
      Inactivo: "bg-rose-500/10    text-rose-400    border-rose-500/20",
      Cancelada: "bg-amber-500/10   text-amber-400   border-amber-500/20 text-[10px]",
      "Carrier sin Venta": "bg-muted/50 text-muted-foreground border-muted",
    };
    return (
      <div className="flex flex-col">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${map[s] ?? "bg-secondary text-muted-foreground border-border"}`}
        >
          {s}
        </span>
        {evidence && (s === "Cancelada" || s === "Inactivo") && (
          <span
            className="text-[10px] text-muted-foreground opacity-60 font-normal italic leading-tight mt-1 ml-1 truncate max-w-[160px]"
            title={evidence}
          >
            {evidence}
          </span>
        )}
      </div>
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

    if (col.key === "Status")
      return <StatusBadge s={s} evidence={row.MatchEvidence} />;
    if (col.key === "_renovadas") return <RenovadasBadge v={s} />;
    if (col.key === "_lastYearRenew") return <AgentCell v={s} />;
    if (col.key === "COMPANY NAME") {
      const sq = searchQuery.toLowerCase();
      return (
        <div className="flex items-center group/name">
          <button
            onClick={() => {
              setSearchQuery(s);
              setActiveTab("all");
            }}
            className="text-foreground hover:text-primary transition-colors cursor-pointer text-left font-medium"
          >
            {s}
          </button>
          {sq === s.toLowerCase() && (
            <button
              onClick={() => setSearchQuery("")}
              className="ml-2 p-0.5 rounded-full hover:bg-rose-500/20 text-rose-400 opacity-100 transition-opacity"
              title="Clear company filter"
            >
              <XCircle className="w-3 h-3" />
            </button>
          )}
        </div>
      );
    }

    if (col.key === "Status")
      return <StatusBadge s={s} evidence={row.MatchEvidence} />;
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
      col.frozen ? `sticky left-0 z-30 bg-background border-r border-border drop-shadow-md` : "z-20 bg-background"
    } sticky top-0`;

  const tdClass = (idx: number, col: (typeof SALES_COLUMNS)[0]) =>
    `px-4 py-3 text-sm whitespace-nowrap ${col.minW ?? ""} ${
      col.frozen ? `sticky left-0 z-10 bg-card/95 border-r border-border group-hover:bg-card drop-shadow-md` : ""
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
              Upload carrier &amp; sales reports to cross-reference renewal status
            </p>
          </div>
          {/* Month badge in header */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-primary/10 border border-primary/20">
            <CalendarDays className="w-3.5 h-3.5 text-primary" />
            <span className="text-sm font-bold text-primary">{renewalMonth.labelEs}</span>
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
            className="w-full md:w-[300px] lg:w-[340px] flex-shrink-0 bg-card border border-border rounded-md p-5 flex flex-col gap-4 shadow-xl h-fit sticky top-6"
          >
            <div className="flex items-center gap-2 mb-2">
              <Database className="w-4 h-4 text-primary" />
              <h2 className="text-xs font-bold text-foreground uppercase tracking-widest">
                Data Sources
              </h2>
            </div>

            {/* ── Month Selector ── */}
            <div className="relative">
              <button
                id="month-selector-btn"
                onClick={() => { setShowMonthPicker(p => !p); setPickerYear(renewalMonth.year); }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md border-2 border-primary/40 bg-primary/5 hover:bg-primary/10 transition-colors group"
              >
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-primary" />
                  <div className="text-left">
                    <p className="text-[10px] font-bold text-primary/70 uppercase tracking-widest leading-none mb-0.5">Renewal Month</p>
                    <p className="text-sm font-bold text-foreground">{renewalMonth.labelEs}</p>
                  </div>
                </div>
                <ChevronLeft className={`w-4 h-4 text-primary transition-transform ${showMonthPicker ? "-rotate-90" : "rotate-180"}`} />
              </button>

              {/* Month Picker Dropdown */}
              <AnimatePresence>
                {showMonthPicker && (
                  <motion.div
                    key="month-picker"
                    initial={{ opacity: 0, y: -8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="absolute top-full left-0 right-0 mt-1 z-50 bg-card border border-border rounded-md shadow-2xl overflow-hidden"
                  >
                    {/* Year nav */}
                    <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-background/60">
                      <button
                        onClick={() => setPickerYear(y => y - 1)}
                        className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="text-sm font-bold">{pickerYear}</span>
                      <button
                        onClick={() => setPickerYear(y => y + 1)}
                        className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4 rotate-180" />
                      </button>
                    </div>
                    {/* Month grid */}
                    <div className="grid grid-cols-3 gap-1 p-2">
                      {["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"].map((m, i) => {
                        const isSelected = pickerYear === renewalMonth.year && i === renewalMonth.month;
                        return (
                          <button
                            key={m}
                            onClick={() => handleSelectMonth(pickerYear, i)}
                            className={`px-2 py-2 rounded text-xs font-semibold transition-all ${
                              isSelected
                                ? "bg-primary text-white shadow-md shadow-primary/30"
                                : "hover:bg-secondary text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {m}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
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
                  sub: "QEO / Clear Blue Underwriters",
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
              className="w-full mt-auto bg-foreground hover:bg-white text-background font-semibold px-5 py-3 rounded-md transition-all disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center active:scale-[0.98] cursor-pointer gap-2"
            >
              {loading && (
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground opacity-70" />
              )}
              {loading ? `Processing ${renewalMonth.labelEs}...` : `Sync ${renewalMonth.labelEs}`}
            </button>
          </motion.div>

          {/* Right Column: Stats & Data Table */}
          <div className="flex-1 flex flex-col gap-6 min-w-0 min-h-0 overflow-hidden">
            {/* Stats */}

            {/* Data Table */}
            {stats && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="flex flex-col bg-card border border-border rounded-md shadow-2xl overflow-hidden flex-1 min-h-0 min-w-0"
            >
              {/* Toolbar */}
              <div className="flex items-center pb-2 border-b border-border gap-6 pt-2 shrink-0 px-4">
                {[
                  { id: "all", label: "Master Audit", icon: Database },
                  { id: "renewals", label: "Renewals", icon: CheckCircle2 },
                  { id: "matches", label: "Matches", icon: GitMerge },
                  { id: "nowcert_only", label: "NowCert Only", icon: AlertTriangle },
                  { id: "canceladas", label: "Canceladas", icon: Search },
                  { id: "inactivos", label: "Inactivos", icon: Search },
                ].map((tab) => {
                  const count = enrichedResults.filter((r) => {
                    if (tab.id === "all") return true;
                    if (tab.id === "renewals") return !["ventas_only", "ventas_policy_cancelled"].includes(r._matchMethod);
                    if (tab.id === "matches") return ["policy_exact", "name_p2_exact", "fuzzy_0.85", "fuzzy_0.75"].includes(r._matchMethod);
                    if (tab.id === "nowcert_only") return r._matchMethod === "nowcert_only";
                    if (tab.id === "canceladas") return r._matchMethod === "ventas_policy_cancelled";
                    if (tab.id === "inactivos") return r._matchMethod === "ventas_only";
                    return true;
                  }).length;
                  const isActive = activeTab === tab.id;

                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as any)}
                      className={`relative pb-4 text-sm font-semibold transition-colors flex items-center gap-2 ${isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      <tab.icon className="w-3.5 h-3.5 opacity-70" />
                      <span>{tab.label}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-md border font-normal tracking-wide ${isActive ? "bg-primary/20 text-primary border-primary/30" : "bg-card border-border"}`}>
                        {count}
                      </span>
                      {isActive && (
                        <motion.div
                          layoutId="dashboard-active-tab"
                          className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col lg:flex-row lg:items-center gap-3 p-4 border-b border-border bg-background/40">
                <div className="flex flex-wrap items-center gap-2 w-full">
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground opacity-70" />
                    <input
                      type="text"
                      placeholder="Search company, policy, email..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-background border border-border rounded-md pl-10 pr-4 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 placeholder:text-muted-foreground opacity-70"
                    />
                  </div>
                  <div className="ml-auto flex items-center gap-2">
                    <p className="text-xs text-muted-foreground opacity-70 font-medium px-3">
                      Showing <span className="text-foreground font-bold">{sortedRows.length}</span> records
                    </p>
                  </div>
                </div>
              </div>

              <AnimatePresence>
                {(searchQuery || Object.keys(columnFilters).length > 0) && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="px-4 py-2 border-b border-border bg-background/20 flex flex-wrap items-center gap-2"
                  >
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mr-1">
                      Active Filters:
                    </span>
                    {searchQuery && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-secondary text-xs border border-border">
                        Search: {searchQuery}
                        <button
                          onClick={() => setSearchQuery("")}
                          className="hover:text-rose-400 opacity-70 hover:opacity-100"
                        >
                          <XCircle className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                    {Object.entries(columnFilters).map(([k, vals]) =>
                      vals.map((v) => (
                        <span
                          key={`${k}-${v}`}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-primary/10 text-primary text-xs border border-primary/20"
                        >
                          {SALES_COLUMNS.find((c) => c.key === k)?.label || k}: {v}
                          <button
                            onClick={() => toggleColumnFilterValue(k, v)}
                            className="hover:text-rose-400 opacity-70 hover:opacity-100"
                          >
                            <XCircle className="w-3 h-3" />
                          </button>
                        </span>
                      )),
                    )}
                    <button
                      onClick={() => {
                        setColumnFilters({});
                        setSearchQuery("");
                      }}
                      className="text-xs text-muted-foreground hover:text-foreground hover:underline ml-2 flex items-center gap-1 shrink-0"
                    >
                      <RefreshCw className="w-3 h-3" /> Clear all
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Scrollable table — horizontal + vertical, first 2 cols sticky */}
              <div className="flex-1 overflow-auto custom-scrollbar">
                {(() => {
                  const cols = SALES_COLUMNS;
                  const rows = sortedRows;
                  const empty =
                    activeTab === "all"
                      ? "No records found."
                      : activeTab === "matches"
                      ? "No policies matched yet."
                      : activeTab === "inactivos"
                      ? "No lost clients detected! 🎉"
                      : activeTab === "canceladas"
                      ? "No cancelled policies detected."
                      : "No records match this filter.";

                  // Only the first column (Company Name) is frozen
                  const frozenLefts = ["0px"];

                  return (
                    <table
                      className="w-full border-separate border-spacing-0 relative pb-24"
                      style={{ minWidth: "max-content", width: "100%" }}
                    >
                      <thead>
                        <tr>
                          {cols.map((col, idx) => (
                            <th
                              key={col.key}
                              className={thClass(idx, col)}
                              style={col.frozen ? { left: 0 } : {}}
                            >
                               <div className="flex items-center gap-1">
                                <button
                                  className="flex items-center gap-1.5 hover:text-foreground transition-colors group"
                                  onClick={() => requestSort(col.key)}
                                >
                                  {col.label}
                                  <span className="flex flex-col -space-y-1 opacity-20 group-hover:opacity-100 transition-opacity">
                                    <ChevronUp
                                      className={`w-3 h-3 ${sortConfig.key === col.key && sortConfig.direction === "asc" ? "text-primary opacity-100" : ""}`}
                                    />
                                    <ChevronDown
                                      className={`w-3 h-3 ${sortConfig.key === col.key && sortConfig.direction === "desc" ? "text-primary opacity-100" : ""}`}
                                    />
                                  </span>
                                </button>

                                {/* Filter Dropdown */}
                                <div className="relative ml-auto">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenFilter(
                                        openFilter === col.key ? null : col.key,
                                      );
                                    }}
                                    className={`p-1 rounded-sm transition-colors ${(columnFilters[col.key] || []).length > 0 ? "bg-primary/20 text-primary" : "hover:bg-active opacity-40 hover:opacity-100"}`}
                                  >
                                    <Filter className="w-3 h-3" />
                                  </button>

                                  {openFilter === col.key && (
                                    <div
                                      ref={filterRef}
                                      className="absolute top-full right-0 mt-1 w-48 bg-card border border-border rounded-md shadow-2xl z-50 overflow-hidden flex flex-col font-normal normal-case"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <div className="p-2 border-b border-border bg-background/50 flex items-center justify-between">
                                        <span className="text-xs font-semibold">
                                          Filter {col.label}
                                        </span>
                                        {(columnFilters[col.key] || []).length >
                                          0 && (
                                          <button
                                            onClick={() => clearColumnFilter(col.key)}
                                            className="text-[10px] text-rose-400 hover:underline"
                                          >
                                            Clear
                                          </button>
                                        )}
                                      </div>
                                      <div className="max-h-48 overflow-y-auto p-1">
                                        {getUniqueValues(col.key).map((val) => {
                                          const isSel = (
                                            columnFilters[col.key] || []
                                          ).includes(val);
                                          return (
                                            <label
                                              key={val}
                                              onClick={() => toggleColumnFilterValue(col.key, val)}
                                              className="flex items-center gap-2 px-2 py-1.5 hover:bg-secondary rounded cursor-pointer text-xs text-foreground group"
                                            >
                                              <div
                                                className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center transition-colors ${isSel ? "bg-primary border-primary text-white" : "border-muted-foreground group-hover:border-foreground"}`}
                                              >
                                                {isSel && (
                                                  <CheckCheck className="w-2.5 h-2.5" />
                                                )}
                                              </div>
                                              <span className="truncate w-full">
                                                {val}
                                              </span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="bg-background/20">
                        {rows.map((row, ri) => (
                          <tr
                            key={ri}
                            className="group hover:bg-white/[0.03] transition-colors border-b border-border"
                          >
                            {cols.map((col, ci) => (
                              <td
                                key={col.key}
                                className={tdClass(ci, col)}
                                style={col.frozen ? { left: 0 } : {}}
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
                              className="px-5 py-32 text-center text-muted-foreground opacity-50 text-sm italic"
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
// Stable Entry Point
export default function RenewalsDashboard() {
  return (
    <AuthWrapper>
      <RenewalsDashboardContent />
    </AuthWrapper>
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
      <span
        className={
          !value
            ? "text-muted-foreground opacity-70 italic"
            : value === "MISSING"
              ? "text-rose-500 font-bold"
              : ""
        }
      >
        {value || (placeholder ? `(Auto: ${placeholder})` : "—")}
      </span>
      <Edit2 className="w-3 h-3 opacity-0 group-hover/edit:opacity-100 ml-2 text-foreground0" />
    </div>
  );
}
