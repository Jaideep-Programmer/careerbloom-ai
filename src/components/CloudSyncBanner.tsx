import React, { useState } from 'react';
import { CloudUpload, MailCheck, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useWorkspace } from '../context/WorkspaceContext.tsx';

export function CloudSyncBanner() {
  const { userSummary, sendVerificationEmail, refreshVerificationStatus } = useAuth();
  const {
    cloudSyncStatus,
    pendingGuestMigration,
    cloudHasExistingData,
    resolveGuestMigration,
    announce,
  } = useWorkspace();

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (cloudSyncStatus === 'unverified' && userSummary) {
    return (
      <div
        role="region"
        aria-label="Email verification required for cloud sync"
        className="mb-6 p-4 rounded-xl bg-amber-50/90 dark:bg-[#262626] border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-[#D4AF37] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-sm">
              Verify {userSummary.email} to unlock Cloud Firestore sync
            </p>
            <p className="text-[#526257] dark:text-[#B8B09C]">
              Your workspace stays usable locally now. Once verified, progress syncs automatically
              across all your devices.
            </p>
            {notice && <p className="font-medium text-[#2F6B4F] dark:text-[#F3D27A]">{notice}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await sendVerificationEmail();
                setNotice('Verification email sent. Check your inbox.');
              } catch (err) {
                setNotice(err instanceof Error ? err.message : 'Unable to send email');
              } finally {
                setBusy(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#1B1B1B] font-semibold cursor-pointer disabled:opacity-50"
          >
            <MailCheck className="w-3.5 h-3.5" />
            Resend Email
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const ok = await refreshVerificationStatus();
                setNotice(
                  ok
                    ? 'Email verified! Syncing workspace...'
                    : 'Not verified yet — please click the link in your email first.'
                );
              } finally {
                setBusy(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] font-semibold cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            I’ve Verified
          </button>
        </div>
      </div>
    );
  }

  if (pendingGuestMigration && userSummary) {
    return (
      <div
        role="region"
        aria-label="Guest progress migration consent"
        className="mb-6 p-5 rounded-xl bg-[#E7F1E8] dark:bg-[#262626] border border-[#2F6B4F]/40 dark:border-[#D4AF37]/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
      >
        <div className="flex items-start gap-3">
          <CloudUpload className="w-5 h-5 text-[#2F6B4F] dark:text-[#D4AF37] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-sm">
              Migrate local Guest Mode progress to {userSummary.displayName}’s cloud workspace?
            </p>
            <p className="text-[#526257] dark:text-[#B8B09C]">
              With your consent, your career goal, skills, roadmaps, saved projects, and
              applications will move to Cloud Firestore. Original resume files are never uploaded.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await resolveGuestMigration('migrate');
                announce('Migrated guest workspace to Cloud Firestore');
              } finally {
                setBusy(false);
              }
            }}
            className="px-4 py-2 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] font-semibold cursor-pointer disabled:opacity-50"
          >
            Migrate Guest Progress
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await resolveGuestMigration('use_cloud');
                announce('Loaded cloud workspace');
              } finally {
                setBusy(false);
              }
            }}
            className="px-4 py-2 rounded-lg border border-[var(--cb-border)] bg-[#FFFDF6] dark:bg-[#1B1B1B] font-semibold cursor-pointer disabled:opacity-50"
          >
            {cloudHasExistingData ? 'Load Cloud Workspace' : 'Start Fresh Account'}
          </button>
        </div>
      </div>
    );
  }

  return null;
}
