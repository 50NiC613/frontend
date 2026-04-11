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
  RefreshCw,
  Edit2,
  Save,
  AlertTriangle,
  Download,
  CalendarDays,
  Database,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import * as XLSX from "xlsx-js-style";
import { loadRenewalMonth } from "../lib/renewalMonth";
import { AuthWrapper } from "./auth/AuthWrapper";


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

const REVIEW_COLUMNS = [
  {
    key: "COMPANY NAME",
    label: "Company Name",
    minW: "min-w-[260px]",
    frozen: true,
  },
  { key: "Telefono", label: "Telefono", minW: "min-w-[140px]" },
  { key: "TRANSACTION", label: "Trans.", minW: "min-w-[120px]" },
  { key: "AGENCY", label: "Agency", minW: "min-w-[120px]" },
  { key: "Status", label: "Status", minW: "min-w-[140px]" },
  { key: "AGENT", label: "Agent", minW: "min-w-[160px]" },
  { key: "_renovadas", label: "Renovadas", minW: "min-w-[120px]" },
  { key: "NOMBRE", label: "Last Yr Renew", minW: "min-w-[160px]" },
  { key: "_renew2627", label: "2026-27 Agent", minW: "min-w-[160px]" },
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
      cls: "bg-muted/40 text-muted-foreground border-muted text-[10px]",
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
function ReviewBoardContent() {
  const [isMounted, setIsMounted] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [policies, setPolicies] = useState<PolicyRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    setIsMounted(true);
  }, []);


  // Active renewal month
  const [monthLabel, setMonthLabel] = useState("");
  const [monthFilename, setMonthFilename] = useState("Export");

  useEffect(() => {
    const rm = loadRenewalMonth();
    if (rm) {
      setMonthLabel(rm.labelEs);
      setMonthFilename(rm.labelEs.replace(" ", "_"));
    }
  }, []);

  // Filtering & Sorting State
  const [activeTab, setActiveTab] = useState<
    | "All"
    | "Activo"
    | "Revisar"
    | "Inactivo"
    | "Cancelada"
    | "Missing Phone"
    | "Missing Email"
    | "Missing CB Underwriter"
  >("All");
  const [columnFilters, setColumnFilters] = useState<Record<string, string[]>>(
    {},
  );
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc" | null;
  }>({ key: "", direction: null });

  const [saving, setSaving] = useState(false);
  const [loadingFromDB, setLoadingFromDB] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "success" | "error">(
    "idle",
  );

  // Handle outside click for filters
  const filterRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        filterRef.current &&
        !filterRef.current.contains(event.target as Node)
      ) {
        setOpenFilter(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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

  const handleLoadFromFirestore = async () => {
    if (policies.length > 0) {
      if (
        !confirm(
          "This will merge current data with data from the database. Continue?",
        )
      )
        return;
    }
    setLoadingFromDB(true);
    try {
      const resp = await fetch("/api/get_policies");
      if (resp.ok) {
        const data = await resp.json();
        if (data.results && data.results.length > 0) {
          setPolicies((prev) => {
            const combined = [...prev];
            data.results.forEach((dbP: any) => {
              const dbId = dbP.id || dbP["POLICY NUMBER"];
              const idx = combined.findIndex(
                (p) => (p.id || p["POLICY NUMBER"]) === dbId,
              );
              if (idx >= 0) {
                // Merge DB data into local state
                combined[idx] = { ...combined[idx], ...dbP };
              } else {
                // Add new from DB
                combined.push({
                  ...dbP,
                  _overrideStatus: undefined,
                  _confirmedInactive: false,
                  _manualEdits: {},
                });
              }
            });
            return combined;
          });
        }
      }
    } catch (e) {
      console.error("Error loading from DB:", e);
    } finally {
      setLoadingFromDB(false);
    }
  };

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
    return policies.map((p, originalIdx) => {
      const renovadas =
        p.AGENT &&
        p.NOMBRE &&
        String(p.AGENT).trim() !== String(p.NOMBRE).trim()
          ? "Asignado"
          : "";
      const nextAgent =
        p["2026-2027 renew agent"] || p["NOMBRE"] || p["AGENT"] || "";

      return {
        ...p,
        _renovadas: renovadas,
        _renew2627: nextAgent,
        _originalIdx: originalIdx,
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
    if (sortConfig.key === key && sortConfig.direction === "asc")
      direction = "desc";
    else if (sortConfig.key === key && sortConfig.direction === "desc")
      direction = null;
    setSortConfig({ key, direction });
  };

  const filteredRows = useMemo(() => {
    return processedData.filter((p) => {
      if (activeTab !== "All") {
        if (activeTab === "Missing Phone") {
          // Only show active policies missing phone
          if (p.Status !== "Activo") return false;
          const val = p.Telefono ? String(p.Telefono).trim().toUpperCase() : "";
          if (val !== "" && val !== "MISSING" && val !== "NAN") return false;
        } else if (activeTab === "Missing Email") {
          // Only show active policies missing email
          if (p.Status !== "Activo") return false;
          const val = p.EMAIL ? String(p.EMAIL).trim().toUpperCase() : "";
          if (val !== "" && val !== "MISSING" && val !== "NAN") return false;
        } else if (activeTab === "Missing CB Underwriter") {
          // Only show active Clear Blue policies missing underwriter
          if (p.Status !== "Activo") return false;
          const isCB =
            p["INSURANCE CARRIER"] &&
            String(p["INSURANCE CARRIER"]).toUpperCase().includes("CLEAR BLUE");
          const val = p["Underwriter Qeo"]
            ? String(p["Underwriter Qeo"]).trim().toUpperCase()
            : "";
          const hasUnder = val !== "" && val !== "MISSING" && val !== "NAN";
          if (!isCB || hasUnder) return false;
        } else {
          if (p.Status !== activeTab) return false;
        }
      }

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        if (
          !String(p["COMPANY NAME"] || "")
            .toLowerCase()
            .includes(q) &&
          !String(p["POLICY NUMBER"] || "")
            .toLowerCase()
            .includes(q)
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
  }, [processedData, activeTab, searchQuery, columnFilters]);

  const displayed = useMemo(() => {
    let rows = [...filteredRows];
    if (sortConfig.key && sortConfig.direction) {
      if (sortConfig.key === "Status") {
        rows.sort((a: any, b: any) => {
          const result = String(a["Status"]).localeCompare(String(b["Status"]));
          return sortConfig.direction === "asc" ? result : -result;
        });
        return rows;
      }
      rows.sort((a: any, b: any) => {
        let realKey = sortConfig.key;
        if (realKey === "_renew2627") realKey = "2026-2027 renew agent";

        let av = a[realKey] ?? "";
        let bv = b[realKey] ?? "";

        const isDate =
          realKey.toLowerCase().includes("date") ||
          realKey.toLowerCase().includes("expiration");

        if (isDate) {
          const keyDate =
            realKey === "NowCert Expiration"
              ? "NowCert Expiration"
              : "EFFECTIVE DATE";
          const da = new Date(a[keyDate] || a["EXPIRATION DATE"]).getTime();
          const db = new Date(b[keyDate] || b["EXPIRATION DATE"]).getTime();
          if (!isNaN(da) && !isNaN(db)) {
            return sortConfig.direction === "asc" ? da - db : db - da;
          }
        }

        const result = String(av).localeCompare(String(bv), undefined, {
          numeric: true,
          sensitivity: "base",
        });
        return sortConfig.direction === "asc" ? result : -result;
      });
    }
    return rows;
  }, [filteredRows, sortConfig]);

  if (!isMounted) {
    return (
      <div className="flex bg-background min-h-screen text-foreground font-sans selection:bg-primary/30">
        <Sidebar activePage="review" collapsed={false} onToggle={() => {}} />
        <main className="flex-1 ml-64 p-8 flex items-center justify-center">
          <RefreshCw className="w-8 h-8 animate-spin text-primary opacity-20" />
        </main>
      </div>
    );
  }

  const handleContinue = () => {
    sessionStorage.setItem(
      "ajm_confirmed_activos",
      JSON.stringify(policies.filter((p) => p.Status === "Activo")),
    );
    window.location.href = "/assign";
  };

  /* ── Excel Export with status colors ── */
  const handleExportExcel = () => {
    const STATUS_COLORS: Record<string, string> = {
      Activo: "D1FAE5", // green-100
      Revisar: "FEF9C3", // yellow-100
      Inactivo: "FEE2E2", // red-100
      Cancelada: "F3F4F6", // gray-100
    };
    const HEADER_FILL = "1E3A5F";
    const BORDER_COLOR = "CBD5E1";
    const DATE_KEYS = new Set([
      "EFFECTIVE DATE",
      "NowCert Expiration",
      "EXPIRATION DATE",
    ]);

    const fmtD = (v: any): string => {
      if (!v || v === "NaT" || String(v).toUpperCase() === "NAN") return "";
      try {
        const d = new Date(v);
        if (isNaN(d.getTime())) return String(v);
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        return `${mm}/${dd}/${d.getFullYear()}`;
      } catch {
        return String(v);
      }
    };

    const cleanV = (v: any) => {
      if (v === null || v === undefined) return "";
      const s = String(v).trim();
      return s.toUpperCase() === "NAN" ? "" : s;
    };

    const exportCols = REVIEW_COLUMNS.filter((c) => c.key !== "_renovadas");
    const headerRow = exportCols.map((c) => c.label);

    const dataRows = displayed.map((row) =>
      exportCols.map((col) => {
        const realKey =
          col.key === "_renew2627" ? "2026-2027 renew agent" : col.key;
        const v = (row as any)[realKey];
        if (DATE_KEYS.has(col.key)) return fmtD(v);
        return cleanV(v);
      }),
    );

    const aoa = [headerRow, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const numCols = headerRow.length;
    const numRows = dataRows.length;
    const lastCol = XLSX.utils.encode_col(numCols - 1);
    const rangeStr = `A1:${lastCol}${numRows + 1}`;
    ws["!ref"] = rangeStr;
    ws["!autofilter"] = { ref: `A1:${lastCol}1` };
    ws["!freeze"] = {
      xSplit: 0,
      ySplit: 1,
      topLeftCell: "A2",
      activePane: "bottomLeft",
    };

    // Column widths
    const widths = headerRow.map((h) => h.length + 2);
    dataRows.forEach((row) =>
      row.forEach((c, i) => {
        if (String(c).length > widths[i]) widths[i] = String(c).length;
      }),
    );
    ws["!cols"] = widths.map((w) => ({
      wch: Math.min(Math.max(w + 2, 10), 60),
    }));

    const border = {
      top: { style: "thin", color: { rgb: BORDER_COLOR } },
      bottom: { style: "thin", color: { rgb: BORDER_COLOR } },
      left: { style: "thin", color: { rgb: BORDER_COLOR } },
      right: { style: "thin", color: { rgb: BORDER_COLOR } },
    };

    // Header styles
    for (let c = 0; c < numCols; c++) {
      const addr = XLSX.utils.encode_cell({ r: 0, c });
      if (!ws[addr]) continue;
      ws[addr].s = {
        font: { bold: true, color: { rgb: "FFFFFF" }, sz: 10, name: "Calibri" },
        fill: { fgColor: { rgb: HEADER_FILL } },
        alignment: { vertical: "center", horizontal: "center" },
        border,
      };
    }

    // Data row styles — color by Status
    const statusColIdx = exportCols.findIndex((c) => c.key === "Status");
    for (let r = 1; r <= numRows; r++) {
      const statusVal =
        statusColIdx >= 0 ? cleanV(dataRows[r - 1][statusColIdx]) : "";
      const bg =
        STATUS_COLORS[statusVal] || (r % 2 === 0 ? "F8FAFC" : "FFFFFF");
      for (let c = 0; c < numCols; c++) {
        const addr = XLSX.utils.encode_cell({ r, c });
        if (!ws[addr]) ws[addr] = { t: "s", v: "" };
        ws[addr].s = {
          font: { sz: 9, name: "Calibri", color: { rgb: "1E293B" } },
          fill: { fgColor: { rgb: bg } },
          alignment: { vertical: "center", horizontal: "left" },
          border,
        };
      }
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Audit Review");
    XLSX.writeFile(wb, `AJM_ReviewAudit_${monthFilename}_${activeTab}.xlsx`);
  };

  const handleSaveToFirestore = async () => {
    if (policies.length === 0) return;
    if (
      !confirm(
        `Are you sure you want to save ${policies.length} records to the database? This will update existing records.`,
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

  /* ── Get Unique Values for Filter Dropdown ── */
  const getUniqueValues = (key: string) => {
    const vals = new Set<string>();
    const realKey = key === "_renew2627" ? "2026-2027 renew agent" : key;
    processedData.forEach((p) => {
      vals.add(String(p[realKey] || ""));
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

  const thClass = (idx: number, col: (typeof REVIEW_COLUMNS)[0]) =>
    `px-4 py-3.5 text-left text-[11px] font-semibold text-foreground0 uppercase tracking-wider whitespace-nowrap ${col.minW ?? ""} ${
      col.frozen
        ? `sticky left-0 z-30 bg-background border-r border-border drop-shadow-md`
        : "z-20 bg-background"
    } sticky top-0`;

  const tdClass = (idx: number, col: (typeof REVIEW_COLUMNS)[0]) =>
    `px-4 py-3 text-sm whitespace-nowrap ${col.minW ?? ""} ${
      col.frozen
        ? `sticky left-0 z-10 bg-card/95 border-r border-border group-hover:bg-card drop-shadow-md`
        : ""
    }`;

  if (!loaded) return null;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">

      <Sidebar
        activePage="review"
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <main
        className={`flex-1 transition-all duration-300 ${sidebarWidth} flex flex-col min-w-0`}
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
          {monthLabel && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-primary/10 border border-primary/20">
              <CalendarDays className="w-3.5 h-3.5 text-primary" />
              <span className="text-sm font-bold text-primary">
                {monthLabel}
              </span>
            </div>
          )}
          <div className="flex items-center gap-3">
            <button
              onClick={handleLoadFromFirestore}
              disabled={loadingFromDB}
              className="flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-bold border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-all active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
              title="Load previously saved policies from Database"
            >
              {loadingFromDB ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Database className="w-4 h-4" />
              )}
              {loadingFromDB ? "Loading..." : "Load from Database"}
            </button>
            <button
              onClick={handleExportExcel}
              disabled={displayed.length === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-bold border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-all active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
              title="Export current view to Excel"
            >
              <Download className="w-4 h-4" /> Export Excel
            </button>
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
          {/* Tabs */}
          <div className="flex items-center pb-2 border-b border-border gap-6 pt-2 shrink-0 overflow-x-auto custom-scrollbar">
            {[
              { id: "All", label: "Master Audit" },
              { id: "Activo", label: "Activos", cls: "text-emerald-400" },
              { id: "Revisar", label: "Revisar", cls: "text-amber-400" },
              { id: "Inactivo", label: "Inactivos", cls: "text-rose-400" },
              {
                id: "Cancelada",
                label: "Canceladas",
                cls: "text-muted-foreground",
              },
              { id: "Missing Phone", label: "No Phone", cls: "text-rose-300" },
              { id: "Missing Email", label: "No Email", cls: "text-rose-300" },
              {
                id: "Missing CB Underwriter",
                label: "No CB Underwriter",
                cls: "text-rose-300",
              },
            ].map((tab) => {
              let count = 0;
              if (tab.id === "All") count = policies.length;
              else if (tab.id === "Missing Phone")
                count = policies.filter(
                  (p) =>
                    p.Status === "Activo" &&
                    (!p.Telefono ||
                      String(p.Telefono).trim() === "" ||
                      String(p.Telefono).toUpperCase() === "MISSING" ||
                      String(p.Telefono).toUpperCase() === "NAN"),
                ).length;
              else if (tab.id === "Missing Email")
                count = policies.filter(
                  (p) =>
                    p.Status === "Activo" &&
                    (!p.EMAIL ||
                      String(p.EMAIL).trim() === "" ||
                      String(p.EMAIL).toUpperCase() === "MISSING" ||
                      String(p.EMAIL).toUpperCase() === "NAN"),
                ).length;
              else if (tab.id === "Missing CB Underwriter")
                count = policies.filter(
                  (p) =>
                    p.Status === "Activo" &&
                    String(p["INSURANCE CARRIER"] || "")
                      .toUpperCase()
                      .includes("CLEAR BLUE") &&
                    (!p["Underwriter Qeo"] ||
                      String(p["Underwriter Qeo"]).trim() === "" ||
                      String(p["Underwriter Qeo"]).toUpperCase() ===
                        "MISSING" ||
                      String(p["Underwriter Qeo"]).toUpperCase() === "NAN"),
                ).length;
              else count = policies.filter((p) => p.Status === tab.id).length;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`relative pb-4 shrink-0 text-sm font-semibold transition-colors ${isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  <span className="flex items-center gap-2">
                    {tab.label}
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-md border font-normal tracking-wide ${isActive ? "bg-primary/20 text-primary border-primary/30" : "bg-card border-border"}`}
                    >
                      {count}
                    </span>
                  </span>
                  {isActive && (
                    <motion.div
                      layoutId="review-active-tab"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="bg-card border border-border rounded-md overflow-hidden flex flex-col shadow-2xl backdrop-blur-md flex-1 min-h-0 min-w-0">
            {/* Toolbar */}
            <div className="p-4 border-b border-border bg-background/40 flex flex-col gap-3 shrink-0">
              <div className="flex items-center gap-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground opacity-70" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search company or policy..."
                    className="w-full bg-background border border-border rounded-md pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-primary/40 placeholder:text-muted-foreground opacity-70 outline-none"
                  />
                </div>
                <div className="flex items-center gap-2 ml-auto">
                  <p className="text-xs text-muted-foreground opacity-70 font-medium px-3">
                    Showing{" "}
                    <span className="text-foreground font-bold">
                      {displayed.length}
                    </span>{" "}
                    records
                  </p>
                </div>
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
                          {REVIEW_COLUMNS.find((c) => c.key === k)?.label}: {v}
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
                    {REVIEW_COLUMNS.map((col, idx) => (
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
                                        onClick={() =>
                                          toggleColumnFilterValue(col.key, val)
                                        }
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
                  {displayed.map((row, i) => {
                    const originalIdx = (row as any)._originalIdx;
                    return (
                      <tr
                        key={i}
                        className="group hover:bg-white/[0.03] transition-colors border-b border-border"
                      >
                        {REVIEW_COLUMNS.map((col, cidx) => {
                          const isEditable = [
                            "AGENT",
                            "INSURANCE CARRIER",
                            "_renew2627",
                            "GENERAL AGENT",
                            "Underwriter Qeo",
                            "Notes",
                            "Telefono",
                            "TRANSACTION",
                            "AGENCY",
                            "NOMBRE",
                            "POLICY NUMBER",
                            "EMAIL",
                            "US_DOT",
                            "MC",
                          ].includes(col.key);

                          if (col.key === "COMPANY NAME") {
                            const s = String(row[col.key] || "");
                            const sq = searchQuery.toLowerCase();
                            return (
                              <td
                                key={col.key}
                                className={tdClass(cidx, col)}
                                style={{ left: 0 }}
                              >
                                <div className="flex items-center group/name">
                                  <button
                                    onClick={() => {
                                      setSearchQuery(s);
                                      setActiveTab("All");
                                    }}
                                    className="text-foreground font-semibold hover:text-primary transition-colors cursor-pointer text-left truncate max-w-[220px]"
                                  >
                                    {s}
                                  </button>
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
                            );
                          }

                          if (col.key === "Status") {
                            return (
                              <td key={col.key} className={tdClass(cidx, col)}>
                                <button
                                  onClick={() =>
                                    reclassify(
                                      originalIdx,
                                      row.Status === "Activo"
                                        ? "Inactivo"
                                        : "Activo",
                                    )
                                  }
                                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-bold border ${(STATUS_CFG[row.Status] || STATUS_CFG["Inactivo"]).cls} cursor-pointer hover:brightness-110`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-md ${(STATUS_CFG[row.Status] || STATUS_CFG["Inactivo"]).dot}`}
                                  />
                                  {
                                    (
                                      STATUS_CFG[row.Status] ||
                                      STATUS_CFG["Inactivo"]
                                    ).label
                                  }
                                </button>
                              </td>
                            );
                          }

                          if (col.key === "_renovadas") {
                            return (
                              <td
                                key={col.key}
                                className={`${tdClass(cidx, col)} text-[10px] uppercase font-bold text-amber-500/80`}
                              >
                                {row._renovadas}
                              </td>
                            );
                          }

                          if (
                            col.key.includes("DATE") ||
                            col.key.includes("Expiration")
                          ) {
                            return (
                              <td
                                key={col.key}
                                className={`${tdClass(cidx, col)} tabular-nums`}
                              >
                                {fmtDate(
                                  row[
                                    col.key === "NowCert Expiration"
                                      ? row["NowCert Expiration"] ||
                                        row["EXPIRATION DATE"]
                                      : col.key
                                  ],
                                )}
                              </td>
                            );
                          }

                          if (isEditable) {
                            const realKey =
                              col.key === "_renew2627"
                                ? "2026-2027 renew agent"
                                : col.key;
                            const cellVal = row[realKey];
                            // For Underwriter field: show MISSING badge when empty AND carrier is Clear Blue
                            if (col.key === "Underwriter Qeo") {
                              const carrier = String(
                                row["INSURANCE CARRIER"] || "",
                              ).toUpperCase();
                              const isClearBlue =
                                carrier.includes("CLEAR BLUE");
                              return (
                                <UnderwriterCell
                                  key={col.key}
                                  tdClass={tdClass(cidx, col)}
                                  value={cellVal}
                                  isClearBlue={isClearBlue}
                                  onBlur={(v) =>
                                    updateCell(originalIdx, realKey, v)
                                  }
                                />
                              );
                            }
                            return (
                              <EditableCell
                                key={col.key}
                                tdClass={tdClass(cidx, col)}
                                value={cellVal}
                                placeholder={
                                  col.key === "_renew2627"
                                    ? row._renew2627
                                    : undefined
                                }
                                onBlur={(v) =>
                                  updateCell(originalIdx, realKey, v)
                                }
                              />
                            );
                          }

                          return (
                            <td key={col.key} className={tdClass(cidx, col)}>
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

            <footer className="p-4 bg-background/60 border-t border-border flex items-center justify-between text-[11px] font-bold text-muted-foreground opacity-70 uppercase tracking-widest shrink-0">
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

// Stable Entry Point
export default function ReviewBoard() {
  return (
    <AuthWrapper>
      <ReviewBoardContent />
    </AuthWrapper>
  );
}

function EditableCell({
  value,
  onBlur,
  placeholder,
  tdClass,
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
            if (localVal !== value) onBlur(localVal);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              setEditing(false);
              if (localVal !== value) onBlur(localVal);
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
      title={value || placeholder || "Click to add..."}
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

/* ── UnderwriterCell ──────────────────────────────────────
   Like EditableCell but always shows MISSING (in red) when
   the value is empty/blank/NAN/MISSING EXCLUSIVELY for Clear Blue. */
function UnderwriterCell({
  value,
  onBlur,
  tdClass,
  isClearBlue,
}: {
  value?: string;
  onBlur: (v: string) => void;
  tdClass?: string;
  isClearBlue?: boolean;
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

  const rawUpper = (value || "").trim().toUpperCase();
  const isEmptyOrMissing =
    !rawUpper || rawUpper === "MISSING" || rawUpper === "NAN";
  const isMissing = isClearBlue && isEmptyOrMissing;

  if (editing) {
    return (
      <td className={`${tdClass} min-w-[120px]`}>
        <input
          ref={inputRef}
          className="w-full bg-primary/20 border border-primary/30 text-blue-100 rounded px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-primary/50"
          value={
            localVal.toUpperCase() === "MISSING" ||
            localVal.toUpperCase() === "NAN"
              ? ""
              : localVal
          }
          placeholder="Enter underwriter..."
          onChange={(e) => setLocalVal(e.target.value)}
          onBlur={() => {
            setEditing(false);
            if (localVal !== value) onBlur(localVal);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              setEditing(false);
              if (localVal !== value) onBlur(localVal);
            }
          }}
        />
      </td>
    );
  }

  return (
    <td
      onClick={() => {
        setLocalVal(isMissing || isEmptyOrMissing ? "" : value || "");
        setEditing(true);
      }}
      className={`${tdClass} cursor-text min-h-[40px] truncate max-w-[200px]`}
      title={isMissing ? "Click to add underwriter" : value}
    >
      <div className="flex items-center justify-between pointer-events-none w-full gap-2">
        <span
          className={`truncate ${isMissing ? "font-bold text-rose-500" : isEmptyOrMissing ? "text-muted-foreground opacity-70 font-normal italic" : "font-bold text-foreground"}`}
        >
          {isMissing ? "MISSING" : isEmptyOrMissing ? "—" : value}
        </span>
        <Edit2 className="w-3 h-3 opacity-0 group-hover:opacity-20 flex-shrink-0" />
      </div>
    </td>
  );
}
