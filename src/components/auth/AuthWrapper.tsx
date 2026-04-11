import type { ReactNode } from "react";
import { AuthProvider } from "./AuthContext";
import { AuthGuard } from "./AuthGuard";

interface AuthWrapperProps {
  children: ReactNode;
}

/**
 * Unified Wrapper for Protected Pages in Astro.
 * Ensures AuthProvider and AuthGuard are in the same React tree
 * to share Context correctly in Astro's island architecture.
 */
export const AuthWrapper = ({ children }: AuthWrapperProps) => {
  return (
    <AuthProvider>
      <AuthGuard>
        {children}
      </AuthGuard>
    </AuthProvider>
  );
};
