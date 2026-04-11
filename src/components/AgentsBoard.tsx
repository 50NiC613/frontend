import React, { useState, useEffect, useMemo, useRef } from "react";
import Sidebar from "./Sidebar";
import {
  Users,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Search,
  RefreshCw,
  UserCheck,
  AlertCircle,
  ChevronUp,
  ChevronDown,
  Shield,
} from "lucide-react";
import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import { motion, AnimatePresence } from "framer-motion";
import { AuthWrapper } from "./auth/AuthWrapper";


/* ── Types ────────────────────────────────────────────────── */
interface Agent {
  id: string;
  name: string;
  role?: string;
  active: boolean;
  createdAt?: any;
}

const DEFAULT_SEED_AGENTS = [
  "LAUREN",
  "ADRIAN",
  "GABY HUTTO",
  "YARELIS",
  "SANDRA PUERTA",
  "TATIANA",
  "MARIELYS",
  "FERNANDA",
  "YERSON",
  "GELAY",
  "ROSANA/ GELAY",
  "MATEO GRISALES",
  "OSCAR",
  "AILEN",
  "Landaverde",
  "MOISES",
  "BRISTNA",
  "GABY AUSTIN",
  "CRISTHIAN",
  "YULIO",
  "GREENLAND",
];

const ROLE_OPTIONS = [
  { value: "", label: "No Role" },
  { value: "Senior Agent", label: "Senior Agent" },
  { value: "Agent", label: "Agent" },
  { value: "Junior Agent", label: "Junior Agent" },
  { value: "Supervisor", label: "Supervisor" },
  { value: "Manager", label: "Manager" },
];

/* ── Helpers ──────────────────────────────────────────────── */
function getInitials(name: string) {
  return name
    .split(/[\s/]+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

const AVATAR_COLORS = [
  "from-orange-500 to-amber-600",
  "from-blue-500 to-indigo-600",
  "from-emerald-500 to-teal-600",
  "from-violet-500 to-purple-600",
  "from-rose-500 to-pink-600",
  "from-cyan-500 to-sky-600",
  "from-lime-500 to-green-600",
  "from-fuchsia-500 to-violet-600",
];

function avatarColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + hash * 31;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

/* ── Inline Edit Row ──────────────────────────────────────── */
function AgentRow({
  agent,
  onDelete,
  onUpdate,
}: {
  agent: Agent;
  onDelete: (id: string) => void;
  onUpdate: (id: string, data: Partial<Agent>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(agent.name);
  const [editRole, setEditRole] = useState(agent.role ?? "");
  const [editActive, setEditActive] = useState(agent.active);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) nameRef.current?.focus();
  }, [editing]);

  const save = () => {
    if (!editName.trim()) return;
    onUpdate(agent.id, {
      name: editName.trim(),
      role: editRole,
      active: editActive,
    });
    setEditing(false);
  };

  const cancel = () => {
    setEditName(agent.name);
    setEditRole(agent.role ?? "");
    setEditActive(agent.active);
    setEditing(false);
  };

  return (
    <motion.tr
      layout
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20, height: 0 }}
      transition={{ duration: 0.18 }}
      className="group hover:bg-white/[0.02] transition-colors border-b border-border/30"
    >
      {/* Avatar + Name */}
      <td className="px-5 py-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-full bg-gradient-to-br ${avatarColor(agent.name)} flex items-center justify-center text-white text-xs font-bold shadow-lg shrink-0`}
          >
            {getInitials(agent.name)}
          </div>
          {editing ? (
            <input
              ref={nameRef}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save()}
              className="bg-background border border-primary/40 rounded px-2 py-1 text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/30 w-44"
            />
          ) : (
            <span className="text-sm font-semibold text-foreground">
              {agent.name}
            </span>
          )}
        </div>
      </td>

      {/* Role */}
      <td className="px-5 py-3">
        {editing ? (
          <select
            value={editRole}
            onChange={(e) => setEditRole(e.target.value)}
            className="bg-background border border-border rounded px-2 py-1 text-xs outline-none focus:ring-2 focus:ring-primary/30"
          >
            {ROLE_OPTIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        ) : (
          <span
            className={`text-xs px-2 py-0.5 rounded font-medium ${
              agent.role
                ? "bg-secondary text-foreground border border-border"
                : "text-muted-foreground opacity-50"
            }`}
          >
            {agent.role || "—"}
          </span>
        )}
      </td>

      {/* Status */}
      <td className="px-5 py-3">
        {editing ? (
          <button
            onClick={() => setEditActive(!editActive)}
            className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border transition-all ${
              editActive
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                : "bg-rose-500/10 text-rose-400 border-rose-500/30"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${editActive ? "bg-emerald-400" : "bg-rose-400"}`}
            />
            {editActive ? "Active" : "Inactive"}
          </button>
        ) : (
          <span
            className={`flex items-center gap-1.5 w-fit text-xs font-semibold px-2.5 py-1 rounded-full border ${
              agent.active
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                : "bg-zinc-500/10 text-zinc-400 border-zinc-500/20"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full animate-pulse ${agent.active ? "bg-emerald-400" : "bg-zinc-500"}`}
            />
            {agent.active ? "Active" : "Inactive"}
          </span>
        )}
      </td>

      {/* Actions */}
      <td className="px-5 py-3 text-right">
        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          {editing ? (
            <>
              <button
                onClick={save}
                className="flex items-center gap-1 px-3 py-1.5 bg-primary text-black text-xs font-bold rounded hover:bg-primary/90 transition-all"
              >
                <Check className="w-3.5 h-3.5" /> Save
              </button>
              <button
                onClick={cancel}
                className="p-1.5 text-muted-foreground hover:text-foreground rounded hover:bg-secondary transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setEditing(true)}
                className="p-1.5 text-muted-foreground hover:text-primary rounded hover:bg-primary/10 transition-all"
                title="Edit agent"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
              {confirmDelete ? (
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-rose-400 font-semibold">
                    Delete?
                  </span>
                  <button
                    onClick={() => onDelete(agent.id)}
                    className="px-2 py-1 bg-rose-500 text-white text-[10px] font-bold rounded hover:bg-rose-600 transition-all"
                  >
                    Yes
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1 bg-secondary text-xs rounded hover:bg-border transition-all"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="p-1.5 text-muted-foreground hover:text-rose-400 rounded hover:bg-rose-500/10 transition-all"
                  title="Delete agent"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}
        </div>
      </td>
    </motion.tr>
  );
}

/* ── Main Component ───────────────────────────────────────── */
function AgentsBoardContent() {
  const [isMounted, setIsMounted] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeded, setSeeded] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const [search, setSearch] = useState("");
  const [filterActive, setFilterActive] = useState<"all" | "active" | "inactive">("all");
  const [sortKey, setSortKey] = useState<"name" | "role" | "active">("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  // Add new agent form
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("");
  const [addError, setAddError] = useState("");
  const newNameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (showAdd) setTimeout(() => newNameRef.current?.focus(), 80);
  }, [showAdd]);

  /* ── Firebase real-time listener ── */
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "agents"), (snap) => {
      const data: Agent[] = snap.docs.map((d) => ({
        id: d.id,
        name: d.data().name ?? "",
        role: d.data().role ?? "",
        active: d.data().active ?? true,
        createdAt: d.data().createdAt,
      }));
      setAgents(data);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  /* ── Seed default agents if Firestore is empty ── */
  useEffect(() => {
    if (!loading && agents.length === 0 && !seeded) {
      setSeeded(true);
      Promise.all(
        DEFAULT_SEED_AGENTS.map((name) =>
          addDoc(collection(db, "agents"), {
            name,
            role: "",
            active: true,
            createdAt: serverTimestamp(),
          })
        )
      );
    }
  }, [loading, agents.length, seeded]);

  /* ── CRUD ── */
  const addAgent = async () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      setAddError("Agent name is required.");
      return;
    }
    if (agents.some((a) => a.name.toLowerCase() === trimmed.toLowerCase())) {
      setAddError("An agent with this name already exists.");
      return;
    }
    await addDoc(collection(db, "agents"), {
      name: trimmed,
      role: newRole,
      active: true,
      createdAt: serverTimestamp(),
    });
    setNewName("");
    setNewRole("");
    setAddError("");
    setShowAdd(false);
  };

  const deleteAgent = async (id: string) => {
    await deleteDoc(doc(db, "agents", id));
  };

  const updateAgent = async (id: string, data: Partial<Agent>) => {
    await updateDoc(doc(db, "agents", id), data as any);
  };

  /* ── Filtering + Sorting ── */
  const filtered = useMemo(() => {
    let res = agents;

    if (search) {
      const q = search.toLowerCase();
      res = res.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          (a.role ?? "").toLowerCase().includes(q)
      );
    }

    if (filterActive === "active") res = res.filter((a) => a.active);
    if (filterActive === "inactive") res = res.filter((a) => !a.active);

    res = [...res].sort((a, b) => {
      let av: string | boolean = a[sortKey] ?? "";
      let bv: string | boolean = b[sortKey] ?? "";

      if (sortKey === "active") {
        av = a.active ? "1" : "0";
        bv = b.active ? "1" : "0";
      }

      const cmp = String(av).localeCompare(String(bv), undefined, {
        sensitivity: "base",
        numeric: true,
      });
      return sortDir === "asc" ? cmp : -cmp;
    });

    return res;
  }, [agents, search, filterActive, sortKey, sortDir]);

  const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const SortIcon = ({ col }: { col: typeof sortKey }) =>
    sortKey === col ? (
      sortDir === "asc" ? (
        <ChevronUp className="w-3 h-3 text-primary" />
      ) : (
        <ChevronDown className="w-3 h-3 text-primary" />
      )
    ) : (
      <ChevronUp className="w-3 h-3 opacity-20" />
    );

  const sidebarWidth = sidebarCollapsed ? "ml-16" : "ml-60";
  const activeCount = agents.filter((a) => a.active).length;
  const inactiveCount = agents.filter((a) => !a.active).length;

  if (!isMounted) {
    return (
      <div className="flex bg-background min-h-screen text-foreground font-sans selection:bg-primary/30">
        <Sidebar activePage="agents" collapsed={false} onToggle={() => {}} />
        <main className="flex-1 ml-64 p-8 flex items-center justify-center">
          <RefreshCw className="w-8 h-8 animate-spin text-primary opacity-20" />
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">

      <Sidebar
        activePage="agents"
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <main
        className={`flex-1 transition-all duration-300 ${sidebarWidth} flex flex-col min-w-0`}
      >
        {/* ── Header ── */}
        <header className="sticky top-0 z-40 h-16 bg-background/80 backdrop-blur-xl border-b border-border flex items-center justify-between px-8">
          <div>
            <h1 className="text-lg font-bold tracking-tight flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              Agent Roster
            </h1>
            <p className="text-xs text-muted-foreground opacity-70">
              2026–2027 Renewal Agents · Firebase Synced
            </p>
          </div>
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-black px-4 py-2 rounded-md text-sm font-bold shadow-lg shadow-primary/20 transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" /> Add Agent
          </button>
        </header>

        <div className="p-8 flex-1 flex flex-col gap-6 min-w-0 min-h-0 overflow-y-auto custom-scrollbar">
          {/* ── Stats Row ── */}
          <div className="grid grid-cols-3 gap-4">
            {[
              {
                icon: Users,
                label: "Total Agents",
                value: agents.length,
                color: "text-primary",
                bg: "bg-primary/10 border-primary/20",
              },
              {
                icon: UserCheck,
                label: "Active",
                value: activeCount,
                color: "text-emerald-400",
                bg: "bg-emerald-500/10 border-emerald-500/20",
              },
              {
                icon: AlertCircle,
                label: "Inactive",
                value: inactiveCount,
                color: "text-zinc-400",
                bg: "bg-zinc-500/10 border-zinc-500/20",
              },
            ].map(({ icon: Icon, label, value, color, bg }) => (
              <div
                key={label}
                className={`flex items-center gap-4 p-4 rounded-md border ${bg} bg-card`}
              >
                <div
                  className={`w-10 h-10 rounded-md ${bg} flex items-center justify-center`}
                >
                  <Icon className={`w-5 h-5 ${color}`} />
                </div>
                <div>
                  <p className="text-2xl font-bold font-display">{value}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </div>
              </div>
            ))}
          </div>

          {/* ── Add Agent Panel ── */}
          <AnimatePresence>
            {showAdd && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="bg-card border border-primary/30 rounded-md p-5 shadow-xl shadow-primary/10">
                  <p className="text-sm font-bold mb-4 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-primary" /> New 2026-2027
                    Renewal Agent
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 items-start">
                    <div className="flex-1">
                      <input
                        ref={newNameRef}
                        type="text"
                        value={newName}
                        onChange={(e) => {
                          setNewName(e.target.value);
                          setAddError("");
                        }}
                        onKeyDown={(e) => e.key === "Enter" && addAgent()}
                        placeholder="Agent full name…"
                        className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/40"
                      />
                      {addError && (
                        <p className="text-xs text-rose-400 mt-1">{addError}</p>
                      )}
                    </div>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value)}
                      className="bg-background border border-border rounded-md px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40 min-w-[160px]"
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={addAgent}
                      className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-black px-4 py-2 rounded-md text-sm font-bold transition-all active:scale-95"
                    >
                      <Check className="w-4 h-4" /> Add
                    </button>
                    <button
                      onClick={() => {
                        setShowAdd(false);
                        setNewName("");
                        setAddError("");
                      }}
                      className="p-2 text-muted-foreground hover:text-foreground rounded-md hover:bg-secondary transition-all"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Table Card ── */}
          <div className="bg-card border border-border rounded-md overflow-hidden flex flex-col shadow-2xl flex-1 min-h-0">
            {/* Toolbar */}
            <div className="p-4 border-b border-border bg-background/40 flex flex-col sm:flex-row sm:items-center gap-4 shrink-0">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground opacity-70" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search agents…"
                  className="w-full bg-background border border-border rounded-md pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-primary/40 outline-none"
                />
              </div>

              {/* Status filter tabs */}
              <div className="flex bg-background p-1 rounded-md border border-border">
                {(
                  [
                    { key: "all", label: "All" },
                    { key: "active", label: "Active" },
                    { key: "inactive", label: "Inactive" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setFilterActive(f.key)}
                    className={`px-3 py-1 rounded-sm text-xs font-semibold transition-all ${
                      filterActive === f.key
                        ? "bg-primary text-black shadow"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RefreshCw className="w-3 h-3" /> Clear
                </button>
              )}

              <p className="text-xs text-muted-foreground opacity-70 ml-auto whitespace-nowrap">
                <span className="text-foreground font-bold">{filtered.length}</span>{" "}
                agents
              </p>
            </div>

            {/* Table */}
            <div className="overflow-auto flex-1 min-h-0 custom-scrollbar">
              {loading ? (
                <div className="flex items-center justify-center h-40 text-muted-foreground opacity-50">
                  <RefreshCw className="w-6 h-6 animate-spin mr-2" />
                  Loading from Firebase…
                </div>
              ) : (
                <table className="w-full border-separate border-spacing-0">
                  <thead>
                    <tr>
                      <th
                        className="sticky top-0 bg-background z-20 px-5 py-3.5 text-left text-[11px] font-semibold text-foreground0 uppercase tracking-wider border-b border-border/50 cursor-pointer select-none"
                        onClick={() => toggleSort("name")}
                      >
                        <div className="flex items-center gap-1.5 hover:text-foreground transition-colors">
                          Agent Name <SortIcon col="name" />
                        </div>
                      </th>
                      <th
                        className="sticky top-0 bg-background z-20 px-5 py-3.5 text-left text-[11px] font-semibold text-foreground0 uppercase tracking-wider border-b border-border/50 cursor-pointer select-none min-w-[160px]"
                        onClick={() => toggleSort("role")}
                      >
                        <div className="flex items-center gap-1.5 hover:text-foreground transition-colors">
                          Role <SortIcon col="role" />
                        </div>
                      </th>
                      <th
                        className="sticky top-0 bg-background z-20 px-5 py-3.5 text-left text-[11px] font-semibold text-foreground0 uppercase tracking-wider border-b border-border/50 cursor-pointer select-none min-w-[120px]"
                        onClick={() => toggleSort("active")}
                      >
                        <div className="flex items-center gap-1.5 hover:text-foreground transition-colors">
                          Status <SortIcon col="active" />
                        </div>
                      </th>
                      <th className="sticky top-0 bg-background z-20 px-5 py-3.5 text-right text-[11px] font-semibold text-foreground0 uppercase tracking-wider border-b border-border/50 min-w-[180px]">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <AnimatePresence mode="popLayout">
                      {filtered.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="text-center py-16 text-muted-foreground opacity-40 text-sm"
                          >
                            No agents match your filters.
                          </td>
                        </tr>
                      ) : (
                        filtered.map((agent) => (
                          <AgentRow
                            key={agent.id}
                            agent={agent}
                            onDelete={deleteAgent}
                            onUpdate={updateAgent}
                          />
                        ))
                      )}
                    </AnimatePresence>
                  </tbody>
                </table>
              )}
            </div>

            {/* ── Table — proper row rendering (fix duplicate row issue) ── */}
        </div>
      </div>
    </main>
  </div>
);
}

// Stable Entry Point
export default function AgentsBoard() {
  return (
    <AuthWrapper>
      <AgentsBoardContent />
    </AuthWrapper>
  );
}
