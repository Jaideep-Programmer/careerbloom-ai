import React, { useState } from 'react';
import { Bookmark, Check, ExternalLink, Radar, RefreshCw } from 'lucide-react';
import { CAREER_TRACKS } from '../shared/catalog.ts';
import { filterAndScoreOpportunities, isSafeExternalUrl } from '../shared/engine.ts';
import type { OpportunityItem } from '../shared/types.ts';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import { postApi } from '../utils/api.ts';

export function OpportunitiesView() {
  const {
    state,
    mergeOpportunities,
    toggleOpportunityBookmark,
    setOpportunityStatus,
    addApplication,
    announce,
  } = useWorkspace();

  const [category, setCategory] = useState<'all' | OpportunityItem['category']>('all');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [searching, setSearching] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState<'official_directory' | 'live_grounded'>(
    'official_directory'
  );

  const selectedTrack =
    CAREER_TRACKS.find((c) => c.id === state.profile.selectedCareerId) ?? CAREER_TRACKS[0];

  const visibleOpportunities = filterAndScoreOpportunities(
    state.opportunities,
    state.profile,
    category
  ).filter((o) => (onlyBookmarked ? o.bookmarked : true));

  const handleLiveSearch = async () => {
    setSearching(true);
    setNotice(null);
    try {
      const res = await postApi<{
        source: 'live_grounded' | 'official_directory';
        notice?: string;
        opportunities: OpportunityItem[];
      }>('/api/ai/opportunities', {
        stage: state.profile.stage,
        branch: state.profile.branch || 'Engineering',
        careerTitle: selectedTrack.title,
        category,
      });

      mergeOpportunities(res.opportunities);
      setSourceLabel(res.source);
      if (res.notice) setNotice(res.notice);
      announce('Updated opportunities list');
    } catch (err) {
      setNotice(
        err instanceof Error
          ? `${err.message} Showing curated official portals directory.`
          : 'Showing curated official portals directory.'
      );
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--cb-border)] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#2F6B4F] dark:text-[#D4AF37]">
            Module 05 · Grounded Search & Verified Official Portals
          </p>
          <h1 className="font-display text-3xl font-semibold">Opportunity Radar</h1>
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
            Confirmed expired deadlines are automatically filtered out. Source:{' '}
            <strong>
              {sourceLabel === 'live_grounded'
                ? 'Live Google Search Grounding + Official Directory'
                : 'Curated Official Opportunity Portals Directory'}
            </strong>
          </p>
        </div>

        <button
          type="button"
          onClick={handleLiveSearch}
          disabled={searching}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2F6B4F] dark:bg-[#D4AF37] text-[#FFFDF6] dark:text-[#0F0F0F] text-xs font-semibold disabled:opacity-60 self-start cursor-pointer"
        >
          {searching ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Radar className="w-4 h-4" />}
          {searching ? 'Searching Grounded Portals...' : 'Search Live Opportunities'}
        </button>
      </header>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)]">
          {(['all', 'hackathon', 'internship', 'scholarship', 'course', 'competition'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  category === cat
                    ? 'bg-[#2F6B4F] text-[#FFFDF6] dark:bg-[#D4AF37] dark:text-[#0F0F0F]'
                    : 'text-[#526257] dark:text-[#B8B09C]'
                }`}
              >
                {cat}
              </button>
            )
          )}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={onlyBookmarked}
            onChange={(e) => setOnlyBookmarked(e.target.checked)}
            className="accent-[#2F6B4F] dark:accent-[#D4AF37]"
          />
          Bookmarked Only
        </label>
      </div>

      {notice && (
        <div className="p-4 rounded-xl bg-[#E7F1E8] dark:bg-[#262626] border border-[var(--cb-border)] text-xs">
          {notice}
        </div>
      )}

      {visibleOpportunities.length === 0 ? (
        <div className="p-8 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] text-center space-y-2">
          <p className="text-sm font-medium">No active opportunities match the selected filter.</p>
          <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
            Switch category to All or click Search Live Opportunities to refresh.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {visibleOpportunities.map((item) => (
            <article
              key={item.id}
              className="p-5 rounded-xl bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs text-[#526257] dark:text-[#B8B09C] font-mono-num">
                  <span className="capitalize">
                    {item.category} ·{' '}
                    {item.sourceType === 'live_grounded' ? 'Grounded Web' : 'Official Portal'}
                  </span>
                  <span>Verified {item.verifiedDate}</span>
                </div>

                <h2 className="font-display text-lg font-semibold">{item.title}</h2>
                <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                  Organizer: {item.organizer} · Deadline:{' '}
                  <strong className="font-mono-num text-[#1F2A22] dark:text-[#F8F5EE]">
                    {item.deadline}
                  </strong>
                </p>
                <p className="text-xs">
                  <strong>Eligibility:</strong> {item.eligibility}
                </p>
                <p className="text-xs text-[#526257] dark:text-[#B8B09C]">
                  <strong>Why Matched:</strong> {item.matchReason}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--cb-border)]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleOpportunityBookmark(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      item.bookmarked
                        ? 'bg-[#E7F1E8] dark:bg-[#262626] border-[#2F6B4F] dark:border-[#D4AF37]'
                        : 'border-[var(--cb-border)]'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    {item.bookmarked ? 'Bookmarked' : 'Bookmark'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nextStatus = item.trackingStatus === 'applied' ? 'saved' : 'applied';
                      setOpportunityStatus(item.id, nextStatus);
                      if (
                        nextStatus === 'applied' &&
                        !state.applications.some((a) => a.roleTitle === item.title)
                      ) {
                        addApplication({
                          roleTitle: item.title,
                          organization: item.organizer,
                          url: item.url,
                          stage: 'applied',
                          deadline: item.deadline !== 'Rolling' ? item.deadline : undefined,
                          notes: `Tracked from Opportunity Radar (${item.category})`,
                        });
                      }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--cb-border)] text-xs font-medium cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {item.trackingStatus === 'applied' ? 'Marked Applied' : 'Mark Applied'}
                  </button>
                </div>

                {isSafeExternalUrl(item.url) && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#2F6B4F] dark:text-[#F3D27A] hover:underline"
                  >
                    Official Link
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
