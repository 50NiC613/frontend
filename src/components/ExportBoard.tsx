import React, { useState, useEffect, useMemo } from "react";
import Sidebar from "./Sidebar";
import { Download, FileSpreadsheet, ArrowLeft, AlertCircle, Filter, Search, X, CalendarDays, RefreshCw, Database } from "lucide-react";
import * as XLSX from "xlsx-js-style";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import { loadRenewalMonth } from "../lib/renewalMonth";
import { AuthWrapper } from "./auth/AuthWrapper";


interface PolicyRow {
  "COMPANY NAME"?: string;
  Telefono?: string;
  TRANSACTION?: string;
  AGENCY?: string;
  Status?: string;
  AGENT?: string;
  Renovadas?: string;
  NOMBRE?: string;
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

const EXPORT_COLUMNS = [
  "COMPANY NAME",
  "_assignedAgent",
  "Telefono",
  "TRANSACTION",
  "AGENCY",
  "AGENT",
  "NOMBRE",
  "INSURANCE CARRIER",
  "GENERAL AGENT",
  "POLICY NUMBER",
  "EFFECTIVE DATE",
  "NowCert Expiration",
  "EXPIRATION DATE",
  "EMAIL",
  "US_DOT",
  "MC",
  "Underwriter Qeo",
  "Notes",
];

const EXPORT_COLUMN_LABELS: Record<string, string> = {
  "COMPANY NAME": "Company Name",
  _assignedAgent: "Assigned Agent (2026-27)",
  Telefono: "Phone",
  TRANSACTION: "Transaction",
  AGENCY: "Agency",
  AGENT: "Agent (CSR)",
  NOMBRE: "Last Year Renew",
  "INSURANCE CARRIER": "Carrier",
  "GENERAL AGENT": "General Agent",
  "POLICY NUMBER": "Policy #",
  "EFFECTIVE DATE": "Effective Date",
  "NowCert Expiration": "NowCert Expiration",
  "EXPIRATION DATE": "Ventas Expiration",
  EMAIL: "Email",
  US_DOT: "US DOT",
  MC: "MC #",
  "Underwriter Qeo": "Underwriter Qeo",
  Notes: "Notes",
};

// Date columns for special formatting
const DATE_COLS = new Set(["Effective Date", "NowCert Expiration", "Ventas Expiration"]);

// 8-color palette for agents (background fills)
const AGENT_PALETTE = [
  "DBEAFE", "D1FAE5", "FEF9C3", "FCE7F3",
  "EDE9FE", "FFEDD5", "E0F2FE", "F0FDF4",
];

const formatDateValue = (v: any): string => {
  if (!v || v === "NaT" || String(v).toUpperCase() === "NAN") return "";
  try {
    const d = new Date(v);
    if (isNaN(d.getTime())) return String(v);
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${mm}/${dd}/${yyyy}`;
  } catch {
    return String(v);
  }
};

const cleanVal = (v: any): string => {
  if (v === null || v === undefined) return "";
  const s = String(v).trim();
  if (s.toUpperCase() === "NAN") return "";
  return s;
};

function ExportBoardContent() {
  const [isMounted, setIsMounted] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [policies, setPolicies] = useState<PolicyRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadingFromDB, setLoadingFromDB] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAgent, setSelectedAgent] = useState<string>("all");

  useEffect(() => {
    setIsMounted(true);
  }, []);


  // ── Active renewal month ──
  const [monthLabel, setMonthLabel] = useState("");
  const [monthFilename, setMonthFilename] = useState("Export");

  useEffect(() => {
    const rm = loadRenewalMonth();
    if (rm) {
      setMonthLabel(rm.labelEs);
      setMonthFilename(rm.labelEs.replace(" ", "_"));
    } else {
      const d = new Date();
      setMonthFilename(d.toLocaleString("en-US", { month: "long", year: "numeric" }).replace(" ", "_"));
    }
  }, []);

  // ── Step 1: Load raw policies from sessionStorage ──
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("ajm_confirmed_activos");
      if (raw) {
        const data = JSON.parse(raw);
        setPolicies(
          data.map((r: any) => ({
            ...r,
            _assignedAgent: r._assignedAgent || "",
            _prevAgent: String(r["2026-2027 renew agent"] || r["NOMBRE"] || r["AGENT"] || "").trim(),
          }))
        );
      }
    } catch (e) {
      console.error("Failed to load policies", e);
    }
    setLoaded(true);
  }, []);

  const handleLoadFromFirestore = async () => {
    setLoadingFromDB(true);
    try {
      const resp = await fetch("/api/get_policies");
      if (resp.ok) {
        const data = await resp.json();
        if (data.results && data.results.length > 0) {
          // Filter only Activos for this board
          const actives = data.results.filter((p: any) => p.Status === "Activo");
          const mappedActives = actives.map((p: any) => ({
            ...p,
            _assignedAgent: p._assignedAgent || p["2026-2027 renew agent"] || "",
            _prevAgent: String(p["2026-2027 renew agent"] || p["NOMBRE"] || p["AGENT"] || "").trim(),
          }));
          setPolicies(mappedActives);
          sessionStorage.setItem("ajm_confirmed_activos", JSON.stringify(mappedActives));
        }
      }
    } catch (e) {
      console.error("Error loading from DB:", e);
    } finally {
      setLoadingFromDB(false);
    }
  };

  // ── Step 2: Roster from Firebase ──
  const [dbAgents, setDbAgents] = useState<{ id: string; name: string }[]>([]);
  const [rosterLoaded, setRosterLoaded] = useState(false);
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "agents"), (snap) => {
      setDbAgents(snap.docs.map((d) => ({ id: d.id, name: d.data().name })));
      setRosterLoaded(true);
    });
    return () => unsub();
  }, []);

  // ── Step 3: Reconcile ──
  useEffect(() => {
    if (!rosterLoaded || dbAgents.length === 0) return;
    const rosterNames = new Set(dbAgents.map((a) => a.name.trim().toLowerCase()));
    setPolicies((prev) =>
      prev.map((p) => {
        if (p._assignedAgent) return p;
        const prev2627 = String(p["2026-2027 renew agent"] || "").trim();
        const prevNombre = String(p["_prevAgent"] || "").trim();
        const candidate = prev2627 || prevNombre;
        if (candidate && rosterNames.has(candidate.toLowerCase())) {
          const matched = dbAgents.find(
            (a) => a.name.trim().toLowerCase() === candidate.toLowerCase()
          );
          return { ...p, _assignedAgent: matched?.name ?? candidate };
        }
        return p;
      })
    );
  }, [rosterLoaded, dbAgents]);

  // ── Agent card list — only agents w/ ≥1 assigned policy ──
  const agents = useMemo(() => {
    const map = new Map<string, number>();
    policies.forEach((p) => {
      const a = p._assignedAgent?.trim();
      if (a && a.toUpperCase() !== "NAN") {
        map.set(a, (map.get(a) || 0) + 1);
      }
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [policies]);

  // Build agent→color map (stable, index‑based)
  const agentColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    agents.forEach(([name], i) => {
      map[name] = AGENT_PALETTE[i % AGENT_PALETTE.length];
    });
    return map;
  }, [agents]);

  const agentNames = useMemo(() => agents.map(([n]) => n), [agents]);

  const assignedCount = useMemo(
    () => policies.filter((p) => { const a = p._assignedAgent?.trim(); return a && a.toUpperCase() !== "NAN"; }).length,
    [policies]
  );

  // ── Filtered policies for the UI preview ──
  const filteredPolicies = useMemo(() => {
    let base = policies;
    if (selectedAgent !== "all") {
      base = base.filter((p) => p._assignedAgent?.trim() === selectedAgent);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      base = base.filter(
        (p) =>
          String(p["COMPANY NAME"] || "").toLowerCase().includes(q) ||
          String(p["POLICY NUMBER"] || "").toLowerCase().includes(q) ||
          String(p._assignedAgent || "").toLowerCase().includes(q)
      );
    }
    return base;
  }, [policies, selectedAgent, searchQuery]);

  if (!isMounted) {
    return (
      <div className="flex bg-background min-h-screen text-foreground font-sans selection:bg-primary/30">
        <Sidebar activePage="exports" collapsed={false} onToggle={() => {}} />
        <main className="flex-1 ml-64 p-8 flex items-center justify-center">
          <RefreshCw className="w-8 h-8 animate-spin text-primary opacity-20" />
        </main>
      </div>
    );
  }

  // ──────────────────────────────────────────────────────────
  // PROFESSIONAL EXCEL EXPORT
  // ──────────────────────────────────────────────────────────
  const createProfessionalExcel = (
    data: PolicyRow[],
    fileName: string,
    allAgentNames: string[],
    agentColors: Record<string, string>
  ) => {
    // 1. Build rows with labels
    const headerRow = EXPORT_COLUMNS.map((col) => EXPORT_COLUMN_LABELS[col] || col);
    
    const dataRows = data.map((p) =>
      EXPORT_COLUMNS.map((col) => {
        const raw = p[col];
        const label = EXPORT_COLUMN_LABELS[col] || col;
        if (DATE_COLS.has(label)) return formatDateValue(raw);
        return cleanVal(raw);
      })
    );

    // 2. Create worksheet from AOA (array of arrays) for precise control
    const aoa = [headerRow, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);

    const numCols = headerRow.length;
    const numRows = dataRows.length;
    const totalRows = numRows + 1; // +1 header

    // 3. Column widths — intelligent sizing
    const colWidths: number[] = headerRow.map((h) => h.length + 2);
    dataRows.forEach((row) => {
      row.forEach((cell, ci) => {
        const len = String(cell ?? "").length;
        if (len > colWidths[ci]) colWidths[ci] = len;
      });
    });
    ws["!cols"] = colWidths.map((w) => ({ wch: Math.min(Math.max(w + 2, 10), 60) }));

    // 4. Freeze top row
    ws["!freeze"] = { xSplit: 0, ySplit: 1, topLeftCell: "A2", activePane: "bottomLeft" };

    // 5. Auto-filter across all columns
    const lastColLetter = XLSX.utils.encode_col(numCols - 1);
    const rangeStr = `A1:${lastColLetter}${totalRows}`;
    ws["!ref"] = rangeStr;
    ws["!autofilter"] = { ref: `A1:${lastColLetter}1` };

    // 6. Styles — header row
    const HEADER_FILL = "1E3A5F"; // deep navy blue
    const HEADER_FONT = "FFFFFF";
    const BORDER_COLOR = "CBD5E1"; // slate-300

    const borderStyle = {
      top:    { style: "thin", color: { rgb: BORDER_COLOR } },
      bottom: { style: "thin", color: { rgb: BORDER_COLOR } },
      left:   { style: "thin", color: { rgb: BORDER_COLOR } },
      right:  { style: "thin", color: { rgb: BORDER_COLOR } },
    };

    for (let c = 0; c < numCols; c++) {
      const addr = XLSX.utils.encode_cell({ r: 0, c });
      if (!ws[addr]) continue;
      ws[addr].s = {
        font:      { bold: true, color: { rgb: HEADER_FONT }, sz: 10, name: "Calibri" },
        fill:      { fgColor: { rgb: HEADER_FILL } },
        alignment: { vertical: "center", horizontal: "center", wrapText: false },
        border:    borderStyle,
      };
    }

    // 7. Styles — data rows with agent color coding
    // Identify index of "_assignedAgent" column
    const agentColIdx = EXPORT_COLUMNS.indexOf("_assignedAgent");

    for (let r = 1; r <= numRows; r++) {
      const rowData = dataRows[r - 1];
      const agentName = agentColIdx >= 0 ? cleanVal(rowData[agentColIdx]) : "";
      const agentBg = agentColors[agentName] || (r % 2 === 0 ? "F8FAFC" : "FFFFFF");

      for (let c = 0; c < numCols; c++) {
        const addr = XLSX.utils.encode_cell({ r, c });
        if (!ws[addr]) ws[addr] = { t: "s", v: "" };
        
        const colLabel = headerRow[c];
        const isAgentCol = c === agentColIdx;
        const isDateCol = DATE_COLS.has(colLabel);

        ws[addr].s = {
          font:      { sz: 9, name: "Calibri", color: { rgb: "1E293B" } },
          fill:      { fgColor: { rgb: isAgentCol && agentName ? (agentColors[agentName] || agentBg) : agentBg } },
          alignment: {
            vertical: "center",
            horizontal: isDateCol || c === 0 ? "left" : "left",
            wrapText: false,
          },
          border: borderStyle,
          numFmt: isDateCol ? "mm/dd/yyyy" : undefined,
        };
      }
    }

    // 8. Add data validation dropdown for "Assigned Agent" column
    if (agentColIdx >= 0 && allAgentNames.length > 0) {
      const agentColLetter = XLSX.utils.encode_col(agentColIdx);
      const formulaAgents = `"${allAgentNames.slice(0, 30).join(",")}"`;
      if (!ws["!dataValidation"]) ws["!dataValidation"] = [];
      ws["!dataValidation"].push({
        sqref: `${agentColLetter}2:${agentColLetter}${totalRows}`,
        type: "list",
        formula1: formulaAgents,
        showDropDown: false,
        showErrorMessage: true,
        errorTitle: "Invalid Agent",
        error: "Please select a valid agent from the list.",
      });
    }

    // 9. Add summary sheet
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Renovaciones");

    // Summary tab
    const summaryData: any[][] = [
      [`AJM RENEWALS — ${monthLabel || "MASTER"} REPORT`],
      ["Generated:", new Date().toLocaleString("en-US", { timeZone: "America/Chicago" })],
      [""],
      ["Agent", "Policies Assigned"],
    ];

    // Count per agent
    const agentCounts: Record<string, number> = {};
    data.forEach((p) => {
      const a = cleanVal(p._assignedAgent);
      if (a) agentCounts[a] = (agentCounts[a] || 0) + 1;
    });
    Object.entries(agentCounts)
      .sort((a, b) => b[1] - a[1])
      .forEach(([name, count]) => summaryData.push([name, count]));

    summaryData.push([""]);
    summaryData.push(["TOTAL POLICIES:", data.length]);
    summaryData.push(["AGENTS ACTIVE:", Object.keys(agentCounts).length]);

    const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
    wsSummary["!cols"] = [{ wch: 40 }, { wch: 20 }];

    // Style summary header
    if (wsSummary["A1"]) {
      wsSummary["A1"].s = {
        font: { bold: true, sz: 14, name: "Calibri", color: { rgb: "1E3A5F" } },
        alignment: { horizontal: "left" },
      };
    }
    if (wsSummary["A4"]) {
      wsSummary["A4"].s = { font: { bold: true, color: { rgb: "FFFFFF" }, sz: 10, name: "Calibri" }, fill: { fgColor: { rgb: "1E3A5F" } } };
    }
    if (wsSummary["B4"]) {
      wsSummary["B4"].s = { font: { bold: true, color: { rgb: "FFFFFF" }, sz: 10 }, fill: { fgColor: { rgb: "1E3A5F" } } };
    }

    XLSX.utils.book_append_sheet(wb, wsSummary, "Summary");

    XLSX.writeFile(wb, fileName);
  };

  const handleExportAll = () => {
    createProfessionalExcel(
      policies,
      `AJM_Renovaciones_${monthFilename}_Master.xlsx`,
      agentNames,
      agentColorMap
    );
  };

  const handleExportFiltered = () => {
    const label = selectedAgent !== "all" ? `_${selectedAgent}` : "_Filtered";
    createProfessionalExcel(
      filteredPolicies,
      `AJM_Renovaciones_${monthFilename}${label}.xlsx`,
      agentNames,
      agentColorMap
    );
  };

  const handleExportAgent = (agentName: string) => {
    const agentData = policies.filter((p) => p._assignedAgent?.trim() === agentName);
    createProfessionalExcel(
      agentData,
      `AJM_Renovaciones_${monthFilename}_${agentName}.xlsx`,
      [agentName],
      agentColorMap
    );
  };

  if (!loaded) return null;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">

      <Sidebar
        activePage="exports"
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <main
        className={`flex-1 transition-all duration-300 ${
          sidebarCollapsed ? "ml-16" : "ml-60"
        } flex flex-col min-w-0`}
      >
        {/* Header */}
        <header className="sticky top-0 z-40 h-16 bg-background/80 backdrop-blur-xl border-b border-border flex items-center justify-between px-8">
          <div>
            <h1 className="text-lg font-bold tracking-tight">Agent Exports</h1>
            <p className="text-xs text-muted-foreground opacity-70">
              Professional Excel reports with filters, colors &amp; dropdowns
            </p>
          </div>
          {monthLabel && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-primary/10 border border-primary/20">
              <CalendarDays className="w-3.5 h-3.5 text-primary" />
              <span className="text-sm font-bold text-primary">{monthLabel}</span>
            </div>
          )}
          <div className="flex items-center gap-3">
            <button
              onClick={handleLoadFromFirestore}
              disabled={loadingFromDB}
              className="flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-bold border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-all active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
              title="Load previously saved assignments from Database"
            >
              {loadingFromDB ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Database className="w-4 h-4" />
              )}
              {loadingFromDB ? "Loading..." : "Sync from DB"}
            </button>
            {policies.length > 0 && (
              <button
                onClick={handleExportAll}
                id="export-master-btn"
                className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white font-bold rounded-md shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all outline-none focus:ring-2 focus:ring-primary/40"
              >
                <Download className="w-4 h-4" /> Download Master Report
              </button>
            )}
          </div>
        </header>

        <div className="p-8 flex-1 overflow-auto custom-scrollbar">
          {policies.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-muted-foreground opacity-70 h-full">
              <AlertCircle className="w-12 h-12 mb-4 opacity-20" />
              <p className="text-lg font-medium">No active policies loaded for export</p>
              <a
                href="/assign"
                className="text-primary hover:underline mt-2 flex items-center gap-1"
              >
                <ArrowLeft className="w-4 h-4" /> Go back to Assignments
              </a>
            </div>
          ) : (
            <div className="max-w-6xl mx-auto space-y-8">



              {/* ── Filtered Export ── */}
              <div className="bg-card border border-border rounded-xl p-6 shadow-xl">
                <h2 className="text-base font-bold mb-4 flex items-center gap-2">
                  <Filter className="w-4 h-4 text-primary" /> Filtered Export
                </h2>
                <div className="flex flex-col sm:flex-row gap-3">
                  {/* Agent filter */}
                  <div className="relative flex-1 max-w-xs">
                    <select
                      value={selectedAgent}
                      onChange={(e) => setSelectedAgent(e.target.value)}
                      className="w-full bg-background border border-border rounded-md px-4 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 appearance-none cursor-pointer"
                    >
                      <option value="all">All Agents</option>
                      {agents.map(([name]) => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                  </div>
                  {/* Search */}
                  <div className="relative flex-1 max-w-xs">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground opacity-60" />
                    <input
                      type="text"
                      placeholder="Search company, policy..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-background border border-border rounded-md pl-10 pr-4 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                    {searchQuery && (
                      <button
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        onClick={() => setSearchQuery("")}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-3 ml-auto">
                    <span className="text-xs text-muted-foreground">
                      <span className="font-bold text-foreground">{filteredPolicies.length}</span> records
                    </span>
                    <button
                      onClick={handleExportFiltered}
                      disabled={filteredPolicies.length === 0}
                      className="px-4 py-2 bg-secondary text-foreground border border-border hover:bg-primary hover:text-white hover:border-primary font-semibold text-sm rounded-md flex items-center gap-2 transition-all disabled:opacity-40 disabled:pointer-events-none"
                    >
                      <Download className="w-4 h-4" /> Export Filtered
                    </button>
                  </div>
                </div>
              </div>

              {/* ── Individual Agent Reports ── */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold">Individual Agent Reports</h3>
                  <p className="text-xs font-semibold text-primary/80 uppercase tracking-widest">
                    {assignedCount} Assigned Policies · {agents.length} Agents
                  </p>
                </div>

                {agents.length === 0 ? (
                  <div className="bg-card/50 border border-border border-dashed rounded-xl p-8 text-center text-muted-foreground">
                    <p>No agents have been assigned yet.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {agents.map(([agentName, count], i) => {
                      const bgHex = agentColorMap[agentName] || "F8FAFC";
                      const bgStyle = `#${bgHex}`;
                      return (
                        <div
                          key={agentName}
                          className="bg-card border border-border hover:border-primary/50 transition-all rounded-xl p-5 shadow-md flex flex-col gap-3 relative overflow-hidden group"
                        >
                          {/* Color bar */}
                          <div
                            className="absolute top-0 left-0 right-0 h-1 rounded-t-xl"
                            style={{ background: bgStyle }}
                          />
                          <div className="flex justify-between items-start pt-1">
                            <div>
                              <p className="font-bold text-foreground text-base truncate max-w-[150px]" title={agentName}>
                                {agentName}
                              </p>
                              <p className="text-xs text-muted-foreground font-medium mt-0.5">
                                {count} {count === 1 ? "policy" : "policies"}
                              </p>
                            </div>
                            <div
                              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-bold text-sm border border-border"
                              style={{ background: bgStyle, color: "#1E3A5F" }}
                            >
                              {agentName.charAt(0).toUpperCase()}
                            </div>
                          </div>

                          <button
                            onClick={() => handleExportAgent(agentName)}
                            id={`export-agent-${i}`}
                            className="w-full mt-auto bg-secondary text-foreground hover:bg-primary hover:text-white border border-border hover:border-primary transition-all py-2 rounded-md font-semibold text-sm flex items-center justify-center gap-2 group-hover:shadow-md outline-none focus:ring-2 focus:ring-primary/40"
                          >
                            <Download className="w-4 h-4" /> Export Report
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>



            </div>
          )}
        </div>
      </main>
    </div>
  );
}

// Stable Entry Point
export default function ExportBoard() {
  return (
    <AuthWrapper>
      <ExportBoardContent />
    </AuthWrapper>
  );
}
