import React, { useState } from 'react';
import {
  Bookmark,
  ExternalLink,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { CareerAnalysisRecord, ResourceCategory } from '../../types/career';

interface ResourceLibraryTabProps {
  analysis: CareerAnalysisRecord;
  onToggleBookmark: (resourceId: string) => void;
}

const CATEGORIES: Array<'All' | 'Bookmarked' | ResourceCategory> = [
  'All',
  'Bookmarked',
  'Free Online Courses',
  'Paid Courses',
  'YouTube Tutorials',
  'Official Documentation',
  'Technical Books',
  'Practice Platforms',
  'GitHub Repositories',
  'Certifications',
  'Project Ideas',
];

export const ResourceLibraryTab: React.FC<ResourceLibraryTabProps> = ({
  analysis,
  onToggleBookmark,
}) => {
  const library = analysis.resourceLibrary;
  const bookmarked = new Set(analysis.completedItems?.bookmarkedResources || []);

  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Bookmarked' | ResourceCategory>(
    'All',
  );
  const [costFilter, setCostFilter] = useState<'All' | 'Free' | 'Paid' | 'Freemium'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  if (!library) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-8 text-center text-sm text-slate-400">
        Learning resource catalog is not available for this analysis.
      </div>
    );
  }

  const filtered = library.resources.filter((res) => {
    if (categoryFilter === 'Bookmarked' && !bookmarked.has(res.id)) return false;
    if (
      categoryFilter !== 'All' &&
      categoryFilter !== 'Bookmarked' &&
      res.category !== categoryFilter
    ) {
      return false;
    }
    if (costFilter !== 'All' && res.costType !== costFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        res.name.toLowerCase().includes(q) ||
        res.skillGapTarget.toLowerCase().includes(q) ||
        res.platform.toLowerCase().includes(q) ||
        res.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Verification & Filter Header */}
      <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Verified Learning Resource Library
            </h2>
            <p className="mt-1 flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>{library.verificationNote}</span>
            </p>
          </div>
          <div className="text-right font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
            Showing {filtered.length} of {library.resources.length} resources
          </div>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by skill, platform, or topic..."
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#070B14] p-1 border border-slate-800 self-start">
            {(['All', 'Free', 'Freemium', 'Paid'] as const).map((cost) => (
              <button
                key={cost}
                type="button"
                onClick={() => setCostFilter(cost)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  costFilter === cost
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {cost}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                  : 'border border-slate-800 bg-[#070B14] text-slate-400 hover:text-white'
              }`}
            >
              {cat}
              {cat === 'Bookmarked' && ` (${bookmarked.size})`}
            </button>
          ))}
        </div>
      </div>

      {/* Resource Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-8 text-center text-sm text-slate-400">
          No resources match your active filters.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((res) => {
            const isBookmarked = bookmarked.has(res.id);
            return (
              <div
                key={res.id}
                className="rounded-xl border border-slate-800 bg-[#0D1424] p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-cyan-400">
                        {res.category}
                        <span aria-hidden="true"> · </span>
                        {res.platform}
                      </p>
                      <h3 className="mt-1 font-display text-base font-semibold text-white">
                        {res.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(res.id)}
                      aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark resource'}
                      className={`shrink-0 rounded-md p-1.5 transition-colors ${
                        isBookmarked
                          ? 'text-violet-300 bg-violet-950/50'
                          : 'text-slate-500 hover:text-slate-200'
                      }`}
                    >
                      <Bookmark className="h-4 w-4" fill={isBookmarked ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                    {res.description}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3.5 text-xs">
                  <div className="text-slate-400">
                    <span>Gap: {res.skillGapTarget}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{res.difficultyLevel}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{res.estimatedLearningTime}</span>
                    <span aria-hidden="true"> · </span>
                    <span
                      className={
                        res.costType === 'Free' ? 'text-emerald-400 font-medium' : 'text-slate-300'
                      }
                    >
                      {res.costType}
                    </span>
                  </div>

                  <a
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
                  >
                    Open Resource
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Search Grounding Citations */}
      {library.groundingSources && library.groundingSources.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5">
          <h3 className="text-xs font-semibold text-slate-300">
            Live Search Grounding Sources ({library.groundingSources.length})
          </h3>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs">
            {library.groundingSources.slice(0, 12).map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-400 hover:text-cyan-300 underline truncate max-w-xs"
              >
                {src.title}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
