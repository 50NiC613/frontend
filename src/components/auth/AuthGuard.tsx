import type { ReactNode } from "react";
import { useEffect } from "react";
import { useAuth } from "./AuthContext";
import { Loader2 } from "lucide-react";

interface AuthGuardProps {
  children: ReactNode;
}

export const AuthGuard = ({ children }: AuthGuardProps) => {
  const { user, loading, authorized } = useAuth();

  useEffect(() => {
    const path = window.location.pathname.replace(/\/$/, "");
    const isLoginPage = path === "/login" || path === ""; // also handle root just in case, though root is usually protected
    
    // If not loading and no user or not authorized, redirect to login
    // We strictly avoid redirecting if we are already on the login page
    if (!loading && (!user || !authorized)) {
      if (path !== "/login") {
        window.location.href = "/login";
      }
    }
  }, [user, loading, authorized]);

  // While loading auth state, show a consistent loader
  if (loading) {
    return (
      <div className="fixed inset-0 bg-background flex flex-col items-center justify-center z-[9999]">
        <div className="relative">
          <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full animate-pulse" />
          <Loader2 className="w-12 h-12 text-primary animate-spin relative z-10" />
        </div>
        <p className="mt-4 text-muted-foreground font-medium animate-pulse">Authenticating...</p>
      </div>
    );
  }

  // If authenticated, render children. If not, the useEffect handles redirect.
  // We double check authorized to avoid flashing content.
  if (!user || !authorized) {
    const path = typeof window !== 'undefined' ? window.location.pathname.replace(/\/$/, "") : "";
    const isLoginPage = path === "/login";

    // Ensure we are redirecting if not on login page
    if (typeof window !== 'undefined' && !isLoginPage) {
        return null; // Don't show anything while redirecting
    }
    // If we ARE on the login page (or during SSR), we can show children (which will be the login component)
    return <>{children}</>;
  }

  return <>{children}</>;
};
