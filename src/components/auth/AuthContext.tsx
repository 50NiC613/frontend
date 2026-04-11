import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useState } from "react";
import { 
  type User, 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut,
  setPersistence,
  browserLocalPersistence
} from "firebase/auth";
import { auth, googleProvider } from "../../firebase";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  authorized: boolean;
  authError: string | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ADMIN_EMAIL = "yulianmunoz157@gmail.com";
const ALLOWED_DOMAIN = "truckingservice.net";

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const checkAuthStatus = async () => {
      // Set persistence to LOCAL so user stays logged in
      await setPersistence(auth, browserLocalPersistence);

      return onAuthStateChanged(auth, (currentUser) => {
        if (currentUser) {
          const email = currentUser.email || "";
          const isDomainAllowed = email.endsWith(`@${ALLOWED_DOMAIN}`);
          const isAdmin = email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

          if (isDomainAllowed || isAdmin) {
            setUser(currentUser);
            setAuthorized(true);
            setAuthError(null);
          } else {
            setAuthorized(false);
            setAuthError(`Access Denied: ${email} is not authorized.`);
            // Sign out automatically if not authorized to prevent staying in an inconsistent state
            signOut(auth);
          }
        } else {
          setUser(null);
          setAuthorized(false);
        }
        setLoading(false);
      });
    };

    const unsubscribePromise = checkAuthStatus();
    return () => {
      unsubscribePromise.then(unsubscribe => unsubscribe());
    };
  }, []);

  const login = async () => {
    try {
      setLoading(true);
      setAuthError(null);
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      console.error("Login failed:", error);
      setAuthError(error.message || "Authentication failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      window.location.href = "/login";
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, authorized, authError }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
