import React from "react";
import {
  RefreshCw,
  CalendarDays,
  Building2,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

interface SidebarProps {
  activePage: "sync" | "review" | "assign";
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({
  activePage,
  collapsed,
  onToggle,
}: SidebarProps) {
  const month = new Date().toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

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
          <div className="h-8 w-8 bg-gradient-to-br from-primary to-primary/80 rounded-sm flex items-center justify-center shadow-lg shadow-primary/20 shrink-0">
            <Building2 className="w-4 h-4 text-white" />
          </div>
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

      {/* ── Version label ── */}
      {!collapsed && (
        <div className="px-3 pb-2">
          <p className="text-[10px] text-muted-foreground opacity-70 text-center">
            localhost:5000 · Local Dev
          </p>
        </div>
      )}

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
