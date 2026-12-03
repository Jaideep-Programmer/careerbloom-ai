import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Cloud, LogIn, LogOut, MailWarning, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useWorkspace } from '../context/WorkspaceContext.tsx';

export function AccountMenu({ compact = false }: { compact?: boolean }) {
  const { userSummary, openAuthModal, logout } = useAuth();
  const { cloudSyncStatus, announce } = useWorkspace();
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointer = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  if (!userSummary) {
    return (
      <button
        type="button"
        onClick={() => openAuthModal('signin')}
        aria-label="Sign in or create account"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] text-xs font-semibold hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <LogIn className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#D4AF37]" />
        <span>{compact ? 'Sign In' : 'Sign In / Cloud Sync'}</span>
      </button>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`Account menu for ${userSummary.displayName}`}
        className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg border border-[var(--cb-border)] bg-[#F7F2E7] dark:bg-[#1B1B1B] hover:border-[#2F6B4F] dark:hover:border-[#D4AF37] transition-colors cursor-pointer"
      >
        {userSummary.photoURL ? (
          <img
            src={userSummary.photoURL}
            alt={userSummary.displayName}
            className="w-6 h-6 rounded-full object-cover border border-[var(--cb-border)] shrink-0"
          />
        ) : (
          <span className="w-6 h-6 rounded-full bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] flex items-center justify-center text-xs font-semibold shrink-0">
            {userSummary.displayName.charAt(0).toUpperCase()}
          </span>
        )}
        {!compact && (
          <span className="text-xs font-semibold max-w-[110px] truncate">
            {userSummary.displayName}
          </span>
        )}
        <ChevronDown className="w-3.5 h-3.5 text-[#526257] dark:text-[#B8B09C]" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 rounded-xl bg-[#FFFDF6] dark:bg-[#1B1B1B] border border-[var(--cb-border)] shadow-xl p-2 z-40 space-y-1"
        >
          <div className="px-3 py-2 border-b border-[var(--cb-border)] space-y-0.5">
            <p className="text-xs font-semibold truncate">{userSummary.displayName}</p>
            <p className="text-[11px] text-[#526257] dark:text-[#B8B09C] truncate">
              {userSummary.email}
            </p>
            <p className="text-[11px] flex items-center gap-1 pt-0.5">
              {userSummary.emailVerified ? (
                <>
                  {cloudSyncStatus === 'synced' ? (
                    <Cloud className="w-3 h-3 text-[#2F6B4F] dark:text-[#D4AF37]" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3 text-[#2F6B4F] dark:text-[#D4AF37]" />
                  )}
                  <span className="text-[#2F6B4F] dark:text-[#F3D27A] font-medium">
                    {cloudSyncStatus === 'synced' ? 'Cloud Sync Active' : 'Verified Account'}
                  </span>
                </>
              ) : (
                <>
                  <MailWarning className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                  <span className="text-amber-700 dark:text-amber-400 font-medium">
                    Email Verification Needed
                  </span>
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              openAuthModal('account');
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium hover:bg-[#E7F1E8] dark:hover:bg-[#262626] text-left cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Profile &amp; Account Settings</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={async () => {
              setMenuOpen(false);
              await logout();
              announce('Signed out securely');
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-left cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out Securely</span>
          </button>
        </div>
      )}
    </div>
  );
}
