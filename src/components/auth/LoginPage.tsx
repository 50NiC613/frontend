import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "./AuthContext";
import { LogIn, ShieldAlert, CheckCircle2, Loader2, User as UserIcon } from "lucide-react";
import { AuthWrapper } from "./AuthWrapper";


const LoginContent = () => {
  const { login, loading, authError, user, authorized } = useAuth();
  
  // If user is already authorized, redirect to home
  useEffect(() => {
    if (!loading && user && authorized) {
      window.location.href = "/";
    }
  }, [user, authorized, loading]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden font-sans">

      {/* Background decoration */}
      <div className="absolute top-[-20%] left-[-10%] w-[60vw] h-[60vw] bg-primary/5 blur-[120px] rounded-full" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50vw] h-[50vw] bg-primary/10 blur-[150px] rounded-full" />
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="w-full max-w-md z-10"
      >
        <div className="bg-card/40 backdrop-blur-xl border border-border rounded-md p-8 shadow-2xl relative overflow-hidden group">
          {/* Subtle top light effect */}
          <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
          
          {/* Logo Section */}
          <div className="flex flex-col items-center mb-10">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="relative p-4 mb-6"
            >
              <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full scale-150 animate-pulse" />
              <img src="/logo.png" alt="AJM Insurance Logo" className="w-24 h-24 object-contain relative z-10" />
            </motion.div>
            
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="text-center"
            >
              <h1 className="text-3xl font-bold text-foreground tracking-tight font-display">
                AJM Insurance
              </h1>
              <p className="text-muted-foreground mt-2 font-medium tracking-widest text-[10px] uppercase opacity-70">
                Renewals Hub · v1.0
              </p>
            </motion.div>
          </div>

          {/* Auth Content */}
          <div className="space-y-6">
            <AnimatePresence mode="wait">
              {authError ? (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="bg-rose-500/10 border border-rose-500/20 rounded-md p-4 flex items-start space-x-3"
                >
                  <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-rose-400">Access Restricted</p>
                    <p className="text-[12px] text-rose-400/80 mt-1 leading-relaxed">
                      {authError.includes("truckingservice.net") 
                        ? "Only @truckingservice.net accounts are authorized to access this platform."
                        : authError}
                    </p>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>

            <div className="relative">
              {!user || !authorized ? (
                <button
                  onClick={login}
                  disabled={loading}
                  className="w-full h-12 relative flex items-center justify-center space-x-3 bg-white hover:bg-slate-50 text-black font-semibold rounded-md transition-all duration-300 shadow-lg hover:shadow-white/10 group overflow-hidden disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  ) : (
                    <>
                      <UserIcon className="w-5 h-5" />
                      <span>Sign in with Google</span>
                      {/* Shine effect on hover */}
                      <div className="absolute top-0 -inset-full h-full w-1/2 z-5 block transform -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent group-hover:animate-shine" />
                    </>
                  )}
                </button>
              ) : (
                <div className="text-center space-y-4">
                  <div className="flex items-center justify-center space-x-2 text-emerald-400">
                    <CheckCircle2 className="w-6 h-6" />
                    <span className="font-semibold text-lg">Identity Verified</span>
                  </div>
                  <p className="text-muted-foreground text-sm">Redirecting you to the dashboard...</p>
                </div>
              )}
            </div>

            <div className="pt-6 text-center">
              <p className="text-[11px] text-muted-foreground opacity-50 flex items-center justify-center space-x-2">
                <LogIn className="w-3 h-3" />
                <span>Enterprise Access Only</span>
              </p>
            </div>
          </div>
        </div>
        
        {/* Footer info */}
        <p className="text-center mt-8 text-[11px] text-muted-foreground opacity-40">
          © 2026 AJM Insurance Group. All rights reserved.
        </p>
      </motion.div>

      {/* Tailwind config for custom-shine if needed, but we can use inline or global */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes shine {
          100% {
            left: 125%;
          }
        }
        .animate-shine {
          animation: shine 0.8s;
        }
      `}} />
    </div>
  );
};

export const LoginPage = () => {
  return (
    <AuthWrapper>
      <LoginContent />
    </AuthWrapper>
  );
};

