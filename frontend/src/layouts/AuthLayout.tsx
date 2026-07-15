import React from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { Image as ImageIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AuthLayout: React.FC = () => {
  const { token } = useAuth();

  // If already logged in, redirect to dashboard
  if (token) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center p-4 relative overflow-hidden transition-colors duration-300">
      {/* Decorative background blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] aspect-square rounded-full bg-brand-500/10 dark:bg-brand-500/5 blur-[120px] animate-pulse-subtle"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] aspect-square rounded-full bg-indigo-500/10 dark:bg-indigo-500/5 blur-[120px] animate-pulse-subtle"></div>

      <div className="w-full max-w-md z-10">
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center shadow-xl shadow-brand-500/20 mb-3 animate-float">
            <ImageIcon className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-brand-500 to-indigo-500 bg-clip-text text-transparent">
            PhotoVault AI
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 font-medium">
            Secure, encrypted, and isolated cloud gallery
          </p>
        </div>

        {/* Center Glass Card */}
        <div className="glass-panel-heavy rounded-3xl p-8 border border-white/60 dark:border-slate-800/80 shadow-2xl">
          <Outlet />
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-slate-400 dark:text-slate-500 mt-8 font-medium">
          © 2026 PhotoVault AI. All rights reserved. Powered by Prisma & SQLite.
        </p>
      </div>
    </div>
  );
};
