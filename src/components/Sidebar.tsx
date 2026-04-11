import React, { useState, useEffect } from "react";
import {
  RefreshCw,
  CalendarDays,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  FileDown,
  Users,
} from "lucide-react";
import { loadRenewalMonth } from "../lib/renewalMonth";
import { useAuth } from "./auth/AuthContext";
import { LogOut } from "lucide-react";

interface SidebarProps {
  activePage: "sync" | "review" | "assign" | "exports" | "agents";
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({
  activePage,
  collapsed,
  onToggle,
}: SidebarProps) {
  const { user, logout } = useAuth();
  // Read the active renewal month — updates whenever sessionStorage changes
  // Read the active renewal month — updates whenever sessionStorage changes
  const [month, setMonth] = useState("");

  // Re-read on focus (e.g. user navigates back)
  useEffect(() => {
    const refresh = () => {
      const rm = loadRenewalMonth();
      setMonth(rm ? rm.labelEs : new Date().toLocaleString("en-US", { month: "long", year: "numeric" }));
    };
    refresh(); // Load on mount
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);

  const navItems = [
    {
      id: "sync",
      label: "Data Sync",
      sublabel: "Load & Match",
      icon: RefreshCw,
      href: "/",
    },
    {
      id: "review",
      label: "Review & Audit",
      sublabel: "Filter & Classify",
      icon: Search,
      href: "/review",
    },
    {
      id: "assign",
      label: "Assignments",
      sublabel: "Calendar & Agents",
      icon: CalendarDays,
      href: "/assign",
    },
    {
      id: "exports",
      label: "Agent Exports",
      sublabel: "Download Excels",
      icon: FileDown,
      href: "/exports",
    },
    {
      id: "agents",
      label: "Agent Roster",
      sublabel: "Manage 2026-27",
      icon: Users,
      href: "/agents",
    },
  ];

  return (
    <aside
      className={`fixed left-0 top-0 h-screen bg-background border-r border-border flex flex-col z-50 transition-all duration-300 ${collapsed ? "w-16" : "w-60"}`}
    >
      {/* ── Logo ── */}
      <div
        className={`flex items-center border-b border-border h-16 ${collapsed ? "justify-center px-0" : "px-4"}`}
      >
        <div className="flex items-center space-x-2.5 min-w-0">
          <img src="/logo.png" alt="Logo" className="h-8 w-8 object-contain shrink-0" />
          {!collapsed && (
            <div className="min-w-0">
              <p className="font-bold text-xs text-white leading-tight truncate">
                AJM Insurance
              </p>
              <p className="text-[10px] text-foreground0 leading-tight">
                Renewals Hub
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Month Badge ── */}
      {!collapsed && (
        <div className="px-3 py-2.5 border-b border-border">
          <div className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-sm bg-card border border-border">
            <CalendarDays className="w-3 h-3 text-primary shrink-0" />
            <span className="text-[11px] font-medium text-muted-foreground truncate">
              {month}
            </span>
          </div>
        </div>
      )}

      {/* ── Nav ── */}
      <nav className="flex-1 p-2 space-y-0.5 mt-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <a
              key={item.id}
              href={item.href}
              title={collapsed ? item.label : undefined}
              className={`flex items-center rounded-md transition-all cursor-pointer group ${
                collapsed ? "justify-center p-2.5" : "space-x-3 px-3 py-2.5"
              } ${isActive ? "bg-secondary text-white" : "text-foreground0 hover:text-foreground hover:bg-card"}`}
            >
              <div
                className={`w-7 h-7 rounded-sm flex items-center justify-center shrink-0 transition-colors ${
                  isActive
                    ? "bg-primary shadow-md shadow-primary/20"
                    : "bg-secondary group-hover:bg-muted"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </div>
              {!collapsed && (
                <div>
                  <p className="text-sm font-medium leading-tight">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-muted-foreground opacity-70 leading-tight">
                    {item.sublabel}
                  </p>
                </div>
              )}
            </a>
          );
        })}
      </nav>
      {/* ── User Profile & Logout ── */}
      <div className={`mt-auto border-t border-border p-2 space-y-1`}>
        {!collapsed && user && (
          <div className="px-2 py-2 mb-1">
            <div className="flex items-center gap-3">
              {user.photoURL ? (
                <img src={user.photoURL} alt={user.displayName || "User"} className="w-8 h-8 rounded-full border border-primary/20" />
              ) : (
                <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center text-[10px] font-bold text-primary border border-primary/20">
                  {user.displayName?.charAt(0) || user.email?.charAt(0)}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-foreground truncate">{user.displayName || "Admin"}</p>
                <p className="text-[9px] text-muted-foreground truncate opacity-70">{user.email}</p>
              </div>
            </div>
          </div>
        )}
        <button
          onClick={logout}
          className={`w-full flex items-center rounded-md transition-all cursor-pointer text-rose-400 hover:text-rose-300 hover:bg-rose-500/5 ${
            collapsed ? "justify-center p-2.5" : "space-x-3 px-3 py-2.5"
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="text-sm font-medium">Log Out</span>}
        </button>
      </div>

      {/* ── Toggle button — at the very bottom, never overlaps logo ── */}
      <button
        onClick={onToggle}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className={`flex items-center justify-center border-t border-border py-3 text-muted-foreground opacity-70 hover:text-muted-foreground hover:bg-card transition-all cursor-pointer ${
          collapsed ? "px-0" : "px-4 gap-2"
        }`}
      >
        {collapsed ? (
          <PanelLeftOpen className="w-4 h-4" />
        ) : (
          <>
            <PanelLeftClose className="w-4 h-4 shrink-0" />
            <span className="text-[11px] font-medium">Collapse</span>
          </>
        )}
      </button>
    </aside>
  );
}
