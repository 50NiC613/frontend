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
  Search,
  ChevronUp,
  ChevronDown,
  ArrowLeft,
  Filter,
  RefreshCw,
  Edit2,
  XCircle,
  CheckCheck,
  AlertTriangle,
  UserCheck,
  ArrowRight,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
} from "lucide-react";
import { collection, onSnapshot, addDoc, deleteDoc, doc } from "firebase/firestore";
import { db } from "../firebase";
import { motion, AnimatePresence } from "framer-motion";
import { loadRenewalMonth } from "../lib/renewalMonth";
import { AuthWrapper } from "./auth/AuthWrapper";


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

const ASSIGNMENT_COLUMNS = [
  { key: "COMPANY NAME", label: "Company Name", minW: "min-w-[260px]", frozen: true },
  { key: "_assignedAgent", label: "2026-27 Agent", minW: "min-w-[160px]" },
  { key: "Telefono", label: "Telefono", minW: "min-w-[140px]" },
  { key: "TRANSACTION", label: "Trans.", minW: "min-w-[120px]" },
  { key: "AGENCY", label: "Agency", minW: "min-w-[120px]" },
  { key: "AGENT", label: "Agent (CSR)", minW: "min-w-[160px]" },
  { key: "_renovadas", label: "Renovadas", minW: "min-w-[120px]" },
  { key: "NOMBRE", label: "Last Yr Renew", minW: "min-w-[160px]" },
  { key: "INSURANCE CARRIER", label: "Carrier", minW: "min-w-[320px]" },
  { key: "GENERAL AGENT", label: "Gen Agent", minW: "min-w-[280px]" },
  { key: "POLICY NUMBER", label: "Policy #", minW: "min-w-[160px]" },
  { key: "EFFECTIVE DATE", label: "Eff. Date", minW: "min-w-[130px]" },
  { key: "NowCert Expiration", label: "Exp. Date", minW: "min-w-[130px]" },
  { key: "EMAIL", label: "Email", minW: "min-w-[300px]" },
  { key: "US_DOT", label: "US DOT", minW: "min-w-[120px]" },
  { key: "MC", label: "MC #", minW: "min-w-[120px]" },
  { key: "Underwriter Qeo", label: "Underwriter", minW: "min-w-[160px]" },
  { key: "Notes", label: "Notes", minW: "min-w-[300px]" },
];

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
function AssignmentBoardContent() {
  const [isMounted, setIsMounted] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [view, setView] = useState<"table" | "calendar">("table");
  const [policies, setPolicies] = useState<PolicyRow[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Active renewal month
  const [renewalMonthLabel, setRenewalMonthLabel] = useState("");

  const [calMonth, setCalMonth] = useState(() => ({
    year: 2026,
    month: 5,
  }));

  // Filtering & Sorting
  const [searchQuery, setSearchQuery] = useState("");
  const [columnFilters, setColumnFilters] = useState<Record<string, string[]>>({});
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" | null }>({ key: "NowCert Expiration", direction: "asc" });

  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "success" | "error">("idle");

  const filterRef = useRef<HTMLDivElement>(null);

  // Hydration-safe loading
  useEffect(() => {
    // 1. Month label
    const rm = loadRenewalMonth();
    if (rm) setRenewalMonthLabel(rm.labelEs);

    // 2. Guess calibration month
    try {
      const raw = sessionStorage.getItem("ajm_confirmed_activos");
      if (raw) {
        const data = JSON.parse(raw);
        for (let r of data) {
          const dateStr = r["NowCert Expiration"] || r["EXPIRATION DATE"];
          if (dateStr) {
            const d = new Date(dateStr);
            if (!isNaN(d.getTime())) {
              setCalMonth({ year: d.getFullYear(), month: d.getMonth() });
              return;
            }
          }
        }
      }
    } catch (e) {}

    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    setCalMonth({ year: d.getFullYear(), month: d.getMonth() });
  }, []);
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setOpenFilter(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load confirmed Activos — store raw data, _assignedAgent starts empty
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("ajm_confirmed_activos");
      if (raw) {
        const data = JSON.parse(raw);
        setPolicies(
          data.map((r: any) => ({
            ...r,
            // Start empty; reconciliation fills it in once roster loads
            _assignedAgent: r._assignedAgent || "",
            _prevAgent: String(r["2026-2027 renew agent"] || r["NOMBRE"] || r["AGENT"] || "").trim(),
          })),
        );
      }
    } catch (e) {
      console.error(e);
    }
    setLoaded(true);
  }, []);

  const [dbAgents, setDbAgents] = useState<{id: string, name: string}[]>([]);
  const [rosterLoaded, setRosterLoaded] = useState(false);
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "agents"), (snap) => {
       setDbAgents(snap.docs.map(d => ({id: d.id, name: d.data().name})));
       setRosterLoaded(true);
    });
    return () => unsub();
  }, []);

  // Reconciliation: once roster is known, fill _assignedAgent only when
  // the previous-year agent name matches a roster member (case-insensitive trim)
  useEffect(() => {
    if (!rosterLoaded || dbAgents.length === 0) return;
    const rosterNames = new Set(dbAgents.map(a => a.name.trim().toLowerCase()));
    setPolicies(prev => {
      let changed = false;
      const next = prev.map(p => {
        if (p._assignedAgent) return p; // already manually set — keep it
        const prev2627 = String(p["2026-2027 renew agent"] || "").trim();
        const prevNombre = String(p["_prevAgent"] || "").trim();
        const candidate = prev2627 || prevNombre;
        if (candidate && rosterNames.has(candidate.toLowerCase())) {
          // Find the roster agent with matching case (so dropdown aligns exactly)
          const matched = dbAgents.find(a => a.name.trim().toLowerCase() === candidate.toLowerCase());
          changed = true;
          return { ...p, _assignedAgent: matched?.name ?? candidate };
        }
        return p; // no match → leave blank
      });
      if (changed) {
        sessionStorage.setItem("ajm_confirmed_activos", JSON.stringify(next));
      }
      return next;
    });
  }, [rosterLoaded, dbAgents]);

  const agentList = useMemo(() => {
    const agents = new Set<string>(dbAgents.map(a => a.name));
    return Array.from(agents).sort();
  }, [dbAgents]);

  // Calculate counts per agent
  const assignmentCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    policies.forEach(p => {
      const a = p._assignedAgent;
      if (a) counts[a] = (counts[a] || 0) + 1;
    });
    return counts;
  }, [policies]);

  const updateAgent = (companyName: string, agent: string) => {
    setPolicies((prev) => {
      const next = prev.map((p) =>
        p["COMPANY NAME"] === companyName
          ? { ...p, _assignedAgent: agent, "2026-2027 renew agent": agent }
          : p,
      );
      sessionStorage.setItem("ajm_confirmed_activos", JSON.stringify(next));
      return next;
    });
  };

  const updateCell = (idx: number, field: string, val: string) => {
    setPolicies((prev) => {
      const next = prev.map((p, i) => (i !== idx ? p : { ...p, [field]: val }));
      sessionStorage.setItem("ajm_confirmed_activos", JSON.stringify(next));
      return next;
    });
  };

  const handleSaveToFirestore = async () => {
    if (policies.length === 0) return;
    if (
      !confirm(
        `Are you sure you want to save ${policies.length} records to the database? This will update existing records with current assignments.`,
      )
    )
      return;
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

  const processedData = useMemo(() => {
    return policies.map((p, originalIdx) => {
      const renovadas =
        p.AGENT && p.NOMBRE && String(p.AGENT).trim() !== String(p.NOMBRE).trim()
          ? "Asignado"
          : "";
      return { 
         ...p, 
         _renovadas: renovadas, 
         _originalIdx: originalIdx 
      };
    });
  }, [policies]);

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

  const requestSort = (key: string) => {
    let direction: "asc" | "desc" | null = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") direction = "desc";
    else if (sortConfig.key === key && sortConfig.direction === "desc") direction = null;
    setSortConfig({ key, direction });
  };

  const filteredRows = useMemo(() => {
    return processedData.filter((p) => {
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          if (
            !String(p["COMPANY NAME"] || "").toLowerCase().includes(q) &&
            !String(p["POLICY NUMBER"] || "").toLowerCase().includes(q) &&
            !String(p._assignedAgent || "").toLowerCase().includes(q)
          ) {
            return false;
          }
        }

      for (const [colKey, selectedValues] of Object.entries(columnFilters)) {
        if (selectedValues.length === 0) continue;
        const val = String(p[colKey] || "");
        if (!selectedValues.includes(val)) return false;
      }

      return true;
    });
  }, [processedData, searchQuery, columnFilters]);

  const displayed = useMemo(() => {
    // 1. Group the filtered rows by Company Name
    const groups: Record<string, any[]> = {};
    
    filteredRows.forEach((p) => {
      const name = p["COMPANY NAME"] || "Unknown Company";
      if (!groups[name]) groups[name] = [];
      groups[name].push(p);
    });

    let keys = Object.keys(groups);

    // 2. Sort the groups
    if (sortConfig.key && sortConfig.direction) {
      keys.sort((a, b) => {
        const ga = groups[a];
        const gb = groups[b];
        
        let av = ga[0][sortConfig.key] ?? "";
        let bv = gb[0][sortConfig.key] ?? "";
        
        const isDate =
          sortConfig.key.toLowerCase().includes("date") ||
          sortConfig.key.toLowerCase().includes("expiration");
        
        if (isDate) {
           const getMinDate = (g: any[]) => {
               const mapDates = g.map(p => new Date(p["NowCert Expiration"] || p["EXPIRATION DATE"]).getTime()).filter(t => !isNaN(t) && t > 0);
               return mapDates.length ? Math.min(...mapDates) : 0;
           };
           const da = getMinDate(ga);
           const db = getMinDate(gb);
           if (da && db) {
             return sortConfig.direction === "asc" ? da - db : db - da;
           }
        }

        const result = String(av).localeCompare(String(bv), undefined, {
          numeric: true,
          sensitivity: "base"
        });
        return sortConfig.direction === "asc" ? result : -result;
      });
    }

    // 3. Flatten
    const rows: { row: PolicyRow; groupFirst: boolean; groupSize: number; originalIdx: number }[] = [];
    keys.forEach(k => {
      const groupRows = groups[k];
      groupRows.forEach((row, idx) => {
        rows.push({
           row,
           groupFirst: idx === 0,
           groupSize: groupRows.length,
           originalIdx: row._originalIdx
        });
      });
    });

    return rows;
  }, [filteredRows, sortConfig]);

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

  /* ── Get Unique Values for Filter Dropdown ── */
  const getUniqueValues = (key: string) => {
    const vals = new Set<string>();
    processedData.forEach((p) => {
      vals.add(String(p[key] || ""));
    });
    return Array.from(vals)
      .filter((v) => String(v).trim() !== "")
      .sort();
  };

  const totalActiveFilters = Object.values(columnFilters).reduce(
    (acc, val) => acc + val.length,
    0,
  );

  const sidebarWidth = sidebarCollapsed ? "ml-16" : "ml-60";

  const thClass = (idx: number, col: typeof ASSIGNMENT_COLUMNS[0]) =>
    `px-4 py-3.5 text-left text-[11px] font-semibold text-foreground0 uppercase tracking-wider whitespace-nowrap border-b border-border/50 ${col.minW ?? ""} ${
      col.frozen ? `sticky left-0 z-30 bg-background border-r border-border drop-shadow-md` : "z-20 bg-background"
    } sticky top-0`;

  const tdClass = (idx: number, col: typeof ASSIGNMENT_COLUMNS[0]) =>
    `px-4 py-3 text-sm whitespace-nowrap border-b border-border/20 ${col.minW ?? ""} ${
      col.frozen ? `sticky left-0 z-10 bg-card/95 border-r border-border group-hover:bg-card drop-shadow-md` : ""
    }`;

  if (!isMounted) {
    return (
      <div className="flex bg-background min-h-screen text-foreground font-sans selection:bg-primary/30">
        <Sidebar activePage="assign" collapsed={false} onToggle={() => {}} />
        <main className="flex-1 ml-64 p-8 flex items-center justify-center">
          <RefreshCw className="w-8 h-8 animate-spin text-primary opacity-20" />
        </main>
      </div>
    );
  }

  if (!loaded) return null;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">

      <Sidebar
        activePage="assign"
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <main
        className={`flex-1 transition-all duration-300 ${sidebarWidth} flex flex-col min-w-0`}
      >
        <header className="sticky top-0 z-40 h-16 bg-background/80 backdrop-blur-xl border-b border-border flex items-center justify-between px-8">
          <div>
            <h1 className="text-lg font-bold tracking-tight">Assignments</h1>
            <p className="text-xs text-muted-foreground opacity-70">
              {policies.length} confirmed active renewals
            </p>
          </div>
          {renewalMonthLabel && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-primary/10 border border-primary/20">
              <CalendarDays className="w-3.5 h-3.5 text-primary" />
              <span className="text-sm font-bold text-primary">{renewalMonthLabel}</span>
            </div>
          )}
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
          <div className="flex items-center gap-3">
            <button
              onClick={handleSaveToFirestore}
              disabled={saving}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-bold border transition-all active:scale-95 ${
                saveStatus === "success"
                  ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-400"
                  : saveStatus === "error"
                    ? "bg-rose-500/20 border-rose-500/50 text-rose-400"
                    : "bg-card border-border text-muted-foreground hover:text-foreground hover:bg-secondary"
              }`}
            >
              {saving ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : saveStatus === "success" ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {saving
                ? "Saving..."
                : saveStatus === "success"
                  ? "Saved!"
                  : "Save assignments"}
            </button>
            <button
              onClick={() => (window.location.href = "/exports")}
              className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-md text-sm font-bold shadow-lg shadow-emerald-500/20 transition-all active:scale-95 ml-4"
            >
              Export Excels <ArrowRight className="w-4 h-4" />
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
              {/* Toolbar */}
              <div className="p-4 border-b border-border bg-background/40 flex flex-col gap-3 shrink-0">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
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
                  <p className="text-xs text-muted-foreground opacity-70 font-medium ml-auto px-3">
                    Showing <span className="text-foreground font-bold">{displayed.length}</span> assignments
                  </p>
                </div>
                
                {/* Active Filter Chips */}
                <AnimatePresence>
                  {(totalActiveFilters > 0 || searchQuery !== "") && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="flex flex-wrap items-center gap-2 pt-2"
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
                            {ASSIGNMENT_COLUMNS.find((c) => c.key === k)?.label}: {v}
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
              </div>

              {/* Table Container */}
              <div className="overflow-auto flex-1 min-h-0 relative custom-scrollbar">
                <table
                  className="w-full border-separate border-spacing-0 relative pb-24"
                  style={{ minWidth: "max-content", width: "100%" }}
                >
                  <thead>
                    <tr>
                      {ASSIGNMENT_COLUMNS.map((col, idx) => (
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
                                className={`p-1 rounded-sm transition-colors ${(columnFilters[col.key] || []).length > 0 ? "bg-primary/20 text-primary" : "hover:bg-secondary opacity-40 hover:opacity-100"}`}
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
                    {displayed.map((item, i) => {
                      const { row, groupFirst, groupSize, originalIdx } = item;
                      return (
                        <tr
                          key={i}
                          className="group hover:bg-white/[0.03] transition-colors"
                        >
                          {ASSIGNMENT_COLUMNS.map((col, cidx) => {
                             const isEditable = [
                               "INSURANCE CARRIER",
                               "GENERAL AGENT",
                               "Underwriter Qeo",
                               "Notes",
                               "EMAIL",
                               "US_DOT",
                               "MC"
                             ].includes(col.key);

                             const isGroupedCol = col.key === "COMPANY NAME" || col.key === "_assignedAgent";

                             if (isGroupedCol) {
                               if (!groupFirst) return null;

                               if (col.key === "COMPANY NAME") {
                                   const s = String(row[col.key] || "");
                                   const sq = searchQuery.toLowerCase();
                                   return (
                                     <td key={col.key} rowSpan={groupSize} className={`${tdClass(cidx, col)}`} style={{ left: 0 }}>
                                       <div className="flex items-center group/name">
                                            <span className="text-foreground font-semibold truncate max-w-[220px]">
                                              {s}
                                            </span>
                                            {groupSize > 1 && (
                                              <span className="ml-2 px-1.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold border border-primary/20">
                                                {groupSize} Policies
                                              </span>
                                            )}
                                          {sq === s.toLowerCase() && sq !== "" && (
                                            <button
                                              onClick={() => setSearchQuery("")}
                                              className="ml-2 p-0.5 rounded-full hover:bg-rose-500/20 text-rose-400 opacity-100 transition-opacity"
                                              title="Clear company filter"
                                            >
                                              <XCircle className="w-3 h-3" />
                                            </button>
                                          )}
                                        </div>
                                     </td>
                                   )
                               }

                               if (col.key === "_assignedAgent") {
                                  return (
                                     <td key={col.key} rowSpan={groupSize} className={`${tdClass(cidx, col)}`}>
                                        <AgentDropdown
                                  value={row._assignedAgent || ""}
                                  options={agentList}
                                  dbAgents={dbAgents}
                                  counts={assignmentCounts}
                                  onChange={(val) =>
                                    updateAgent(row["COMPANY NAME"] || "", val)
                                  }
                                />              </td>
                                  )
                               }
                             }

                             if (col.key === "_renovadas") {
                                return (
                                   <td key={col.key} className={`${tdClass(cidx, col)} text-[10px] uppercase font-bold text-amber-500/80`}>
                                     {row._renovadas}
                                   </td>
                                )
                             }

                             if (col.key.includes("DATE") || col.key.includes("Expiration")) {
                               return (
                                  <td key={col.key} className={`${tdClass(cidx, col)} tabular-nums`}>
                                    {fmtDate(row[col.key === "NowCert Expiration" ? (row["NowCert Expiration"] || row["EXPIRATION DATE"]) : col.key])}
                                  </td>
                               )
                             }

                             if (col.key === "POLICY NUMBER") {
                                return (
                                  <td key={col.key} className={tdClass(cidx, col)}>
                                    <span className="font-medium">{row[col.key]}</span>
                                  </td>
                                )
                             }

                             if (isEditable) {
                                return (
                                  <EditableCell
                                    key={col.key}
                                    tdClass={tdClass(cidx, col)}
                                    value={row[col.key]}
                                    onBlur={(v) => updateCell(originalIdx, col.key, v)}
                                  />
                                )
                             }

                             return (
                               <td key={col.key} className={`${tdClass(cidx, col)} text-muted-foreground`}>
                                 {row[col.key]}
                               </td>
                             );
                          })}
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
                
                <input
                  type="month"
                  value={`${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}`}
                  onChange={(e) => {
                    const [y, m] = e.target.value.split('-');
                    if(y && m) setCalMonth({ year: parseInt(y, 10), month: parseInt(m, 10) - 1 });
                  }}
                  className="text-xl font-bold bg-transparent outline-none cursor-pointer hover:text-primary transition-colors [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-50 hover:[&::-webkit-calendar-picker-indicator]:opacity-100"
                />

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

// Stable Entry Point
export default function AssignmentBoard() {
  return (
    <AuthWrapper>
      <AssignmentBoardContent />
    </AuthWrapper>
  );
}

function AgentDropdown({
  value,
  options,
  dbAgents,
  counts,
  onChange,
}: {
  value: string;
  options: string[];
  dbAgents: {id: string, name: string}[];
  counts: Record<string, number>;
  onChange: (val: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [newAgent, setNewAgent] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const clickOut = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", clickOut);
    return () => document.removeEventListener("mousedown", clickOut);
  }, []);

  const handleAddAgent = async () => {
    if(!newAgent.trim()) return;
    try {
      await addDoc(collection(db, "agents"), { name: newAgent.trim() });
      setNewAgent("");
    } catch(e) {
      console.error(e);
    }
  };

  const handleDeleteAgent = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      if(confirm("Delete this agent permanently?")) {
        await deleteDoc(doc(db, "agents", id));
      }
    } catch(err) {
      console.error(err);
    }
  };

  return (
    <div className="relative w-full min-w-[200px]" ref={containerRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border transition-all duration-300 text-xs font-semibold shadow-sm ${
          isOpen
            ? "border-primary bg-primary/10 ring-4 ring-primary/10 text-primary"
            : value 
              ? "border-primary/40 bg-primary/5 hover:border-primary/80 hover:bg-primary/10 text-primary"
              : "border-border bg-card hover:bg-secondary/80 text-muted-foreground hover:text-foreground hover:border-muted-foreground/30"
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          <div className={`flex items-center justify-center w-5 h-5 rounded-full transition-colors duration-300 ${value ? 'bg-primary/20 text-primary' : 'bg-muted/50 text-muted-foreground'} shrink-0`}>
            <UserCheck className={`w-3 h-3 ${value ? "opacity-100" : "opacity-60"}`} />
          </div>
          <span className="truncate">{value || "Assign Agent..."}</span>
          {value && counts[value] && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-primary/20 text-[10px] font-bold">
              {counts[value]}
            </span>
          )}
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-300 ${isOpen ? "rotate-180 text-primary" : "opacity-40"}`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="absolute z-[100] top-[calc(100%+6px)] left-0 min-w-[600px] w-max bg-card/95 border border-border rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.4)] overflow-hidden backdrop-blur-2xl ring-1 ring-white/5"
          >
            <div className="p-3 border-b border-border bg-background/50 flex gap-2">
               <input
                 type="text"
                 placeholder="Add new agent to master list..."
                 value={newAgent}
                 onChange={e => setNewAgent(e.target.value)}
                 onKeyDown={e => e.key === 'Enter' && handleAddAgent()}
                 className="flex-1 bg-background border border-border rounded-md px-3 py-1.5 text-xs outline-none focus:border-primary/50"
               />
               <button
                 onClick={handleAddAgent}
                 className="bg-primary hover:bg-primary/90 text-primary-foreground px-3 py-1.5 rounded-md flex items-center justify-center"
               >
                 <Plus className="w-4 h-4" />
               </button>
            </div>
            <div className="max-h-64 overflow-y-auto custom-scrollbar p-2 grid grid-cols-4 gap-2">
              <button
                onClick={() => {
                  onChange("");
                  setIsOpen(false);
                }}
                className={`col-span-4 text-left px-3 py-2.5 rounded-md text-xs transition-all flex items-center justify-center gap-3 ${
                  !value 
                    ? "bg-rose-500 text-white shadow-lg shadow-rose-500/20 font-bold" 
                    : "bg-rose-500/10 text-rose-400 hover:bg-rose-500 hover:text-white"
                }`}
              >
                — Unassigned / Remove Agent —
              </button>
              
              {options.map((opt) => {
                const isSelected = value === opt;
                const dbMatch = dbAgents.find(a => a.name === opt);
                const count = counts[opt] || 0;
                return (
                  <div key={opt} className={`flex items-center rounded-lg border transition-all ${isSelected ? 'border-primary bg-primary/10 shadow-sm' : 'border-border bg-background hover:bg-white/5'}`}>
                    <button
                      onClick={() => {
                        onChange(opt);
                        setIsOpen(false);
                      }}
                      className="flex-1 text-left px-2.5 py-2 text-xs truncate font-medium group flex items-center justify-between"
                      title={opt}
                    >
                      <span className={`truncate ${isSelected ? 'text-primary' : 'text-foreground'}`}>{opt}</span>
                      {count > 0 && (
                        <span className={`ml-2 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${isSelected ? 'bg-primary text-white' : 'bg-secondary text-muted-foreground'}`}>
                          {count}
                        </span>
                      )}
                    </button>
                    {dbMatch && (
                       <button
                         onClick={(e) => handleDeleteAgent(e, dbMatch.id)}
                         className="p-2 text-muted-foreground hover:text-rose-400 hover:bg-rose-500/10 rounded-r-lg transition-colors border-l border-border/50"
                         title="Delete from database"
                       >
                         <Trash2 className="w-3.5 h-3.5" />
                       </button>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function EditableCell({
  value,
  onBlur,
  placeholder,
  tdClass
}: {
  value?: string;
  onBlur: (v: string) => void;
  placeholder?: string;
  tdClass?: string;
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
      <td className={`${tdClass} min-w-[120px]`}>
        <input
          ref={inputRef}
          className="w-full bg-primary/20 border border-primary/30 text-blue-100 rounded px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-primary/50"
          value={localVal}
          onChange={(e) => setLocalVal(e.target.value)}
          onBlur={() => {
            setEditing(false);
            if(localVal !== value) onBlur(localVal);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              setEditing(false);
              if(localVal !== value) onBlur(localVal);
            }
          }}
        />
      </td>
    );
  }

  return (
    <td
      onClick={() => {
         setLocalVal(value || "");
         setEditing(true);
      }}
      className={`${tdClass} text-muted-foreground group-hover:text-foreground cursor-text min-h-[40px] truncate max-w-[200px]`}
      title={value || placeholder || "Click to edit..."}
    >
      <div className="flex items-center justify-between pointer-events-none w-full gap-2">
        <span
          className={`truncate ${
            !value
              ? "text-muted-foreground opacity-70 italic"
              : value === "MISSING"
                ? "text-rose-500 font-bold"
                : ""
          }`}
        >
          {value || (placeholder ? `(Auto: ${placeholder})` : "—")}
        </span>
        <Edit2 className="w-3 h-3 opacity-0 group-hover:opacity-20 flex-shrink-0" />
      </div>
    </td>
  );
}
