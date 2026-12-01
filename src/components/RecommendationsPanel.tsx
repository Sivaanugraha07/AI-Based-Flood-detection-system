import { useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Compass,
  Cross,
  Eye,
  LifeBuoy,
  Loader2,
  PauseCircle,
  RefreshCw,
  Route,
  Sparkles,
  Truck,
  XCircle,
} from 'lucide-react';
import type {
  AgenticRecommendation,
  OperatorReviewStatus,
  RecommendationCategory,
  RiskLevel,
} from '../types/disaster';

interface RecommendationsPanelProps {
  recommendations: AgenticRecommendation[];
  onUpdateReview: (
    id: string,
    status: OperatorReviewStatus,
    note?: string
  ) => void;
  onAddRecommendations: (newItems: AgenticRecommendation[]) => void;
  disasterContext: {
    disasterType: string;
    affectedAreaSqKm: number;
    peopleDetected: number;
    damagedBuildings: number;
    summaryContext: string;
  };
  onNotify: (title: string, message: string, variant?: 'success' | 'info' | 'warning') => void;
}

const CATEGORIES: (RecommendationCategory | 'All')[] = [
  'All',
  'High-Priority Rescue Location',
  'Nearby Hospital & Shelter',
  'Accessible Road Corridor',
  'Resource Deployment Priority',
  'Further Assessment Needed',
];

function CategoryIcon({ category }: { category: RecommendationCategory }) {
  switch (category) {
    case 'High-Priority Rescue Location':
      return <LifeBuoy className="h-4 w-4 text-red-400 shrink-0" />;
    case 'Nearby Hospital & Shelter':
      return <Cross className="h-4 w-4 text-pink-400 shrink-0" />;
    case 'Accessible Road Corridor':
      return <Route className="h-4 w-4 text-emerald-400 shrink-0" />;
    case 'Resource Deployment Priority':
      return <Truck className="h-4 w-4 text-orange-400 shrink-0" />;
    case 'Further Assessment Needed':
      return <Eye className="h-4 w-4 text-sky-400 shrink-0" />;
  }
}

const URGENCY_COLOR: Record<RiskLevel, string> = {
  Critical: 'text-red-400',
  High: 'text-orange-400',
  Medium: 'text-amber-300',
  Low: 'text-emerald-400',
};

export function RecommendationsPanel({
  recommendations,
  onUpdateReview,
  onAddRecommendations,
  disasterContext,
  onNotify,
}: RecommendationsPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<RecommendationCategory | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<OperatorReviewStatus | 'All'>('All');
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filtered = recommendations.filter((item) => {
    if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
    if (statusFilter !== 'All' && item.reviewStatus !== statusFilter) return false;
    return true;
  });

  const approvedCount = recommendations.filter((r) => r.reviewStatus === 'Approved').length;
  const pendingCount = recommendations.filter((r) => r.reviewStatus === 'Pending Review').length;

  const handleGenerateAiPlan = async () => {
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(disasterContext),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Live AI recommendation synthesis failed.');
      }

      const now = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
      const mapped: AgenticRecommendation[] = (data.recommendations || []).map(
        (
          rec: {
            category: RecommendationCategory;
            title: string;
            targetLocation: string;
            coordinates: string;
            urgency: RiskLevel;
            recommendedResource: string;
            reasoning: string;
          },
          idx: number
        ) => ({
          id: `rec-live-${Date.now()}-${idx}`,
          category: rec.category || 'Resource Deployment Priority',
          title: rec.title,
          targetLocation: rec.targetLocation,
          coordinates: rec.coordinates,
          urgency: rec.urgency || 'High',
          recommendedResource: rec.recommendedResource,
          reasoning: rec.reasoning,
          reviewStatus: 'Pending Review',
          source: 'live_ai',
          timestamp: now,
        })
      );

      onAddRecommendations(mapped);
      onNotify(
        'AI Recommendations Updated',
        `Generated ${mapped.length} live Gemini AI recommendations for operator review.`,
        'success'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to generate AI recommendations.';
      setErrorMsg(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400">
            Geospatial Reasoning · Emergency Prioritization · Response Recommendation Agents (Human-in-the-Loop)
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Agentic AI Response Recommendations
          </h1>
        </div>

        <button
          type="button"
          disabled={isGenerating}
          onClick={handleGenerateAiPlan}
          className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-orange-500 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {isGenerating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          <span>{isGenerating ? 'Synthesizing AI Plan...' : 'Generate Live AI Plan'}</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-xs text-red-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-semibold text-white">
                Gemini AI Recommendation Service Temporarily Unavailable
              </div>
              <p className="text-red-200">{errorMsg}</p>
            </div>
          </div>

          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerateAiPlan}
            className="inline-flex items-center gap-1.5 self-start rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Live AI Plan
          </button>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-4">
          <div className="text-xs text-slate-400">Pending Operator Review</div>
          <div className="mt-2 font-mono text-2xl font-bold text-orange-400 tabular-nums">
            {pendingCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-4">
          <div className="text-xs text-slate-400">Approved for Execution</div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {approvedCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-4">
          <div className="text-xs text-slate-400">Total Active Proposals</div>
          <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            {recommendations.length}
          </div>
        </div>
      </div>

      {/* Category & Review Status Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-orange-600 text-white'
                  : 'bg-[#0B1324] text-slate-300 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by operator review status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as OperatorReviewStatus | 'All')}
          className="rounded-lg border border-slate-700 bg-[#0B1324] px-3 py-1.5 text-xs text-slate-200 focus:border-orange-500 focus:outline-none"
        >
          <option value="All">All Review States</option>
          <option value="Pending Review">Pending Review</option>
          <option value="Approved">Approved</option>
          <option value="Held">Held</option>
          <option value="Dismissed">Dismissed</option>
        </select>
      </div>

      {/* Recommendation Cards with Operator Review Controls */}
      <div className="space-y-4">
        {filtered.map((rec) => {
          const noteVal = notesDraft[rec.id] ?? rec.operatorNote ?? '';
          return (
            <article
              key={rec.id}
              className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-5 space-y-4"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                      <CategoryIcon category={rec.category} />
                      {rec.category}
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className={`font-semibold ${URGENCY_COLOR[rec.urgency]}`}>
                      {rec.urgency} Urgency
                    </span>
                    <span className="text-slate-500">·</span>
                    <span
                      className={`font-semibold ${
                        rec.source === 'live_ai' ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {rec.source === 'live_ai' ? 'REAL AI ANALYSIS' : 'SIMULATED DATA'}
                    </span>
                  </div>
                  <h2 className="font-display text-base font-semibold text-white">
                    {rec.title}
                  </h2>
                  <p className="font-mono text-xs text-slate-400 tabular-nums">
                    {rec.targetLocation} · {rec.coordinates} · {rec.timestamp}
                  </p>
                </div>

                <div className="text-xs font-semibold whitespace-nowrap">
                  <span
                    className={
                      rec.reviewStatus === 'Approved'
                        ? 'text-emerald-400'
                        : rec.reviewStatus === 'Held'
                          ? 'text-amber-300'
                          : rec.reviewStatus === 'Dismissed'
                            ? 'text-slate-500'
                            : 'text-orange-400'
                    }
                  >
                    Status: {rec.reviewStatus}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-800 bg-[#0B1324] p-4 lg:grid-cols-12">
                <div className="lg:col-span-8 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    <Bot className="h-3.5 w-3.5 text-orange-400" />
                    <span>AI Reasoning &amp; Context</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-300">{rec.reasoning}</p>
                </div>
                <div className="lg:col-span-4 space-y-1 border-t border-slate-800 pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    <Compass className="h-3.5 w-3.5 text-sky-400" />
                    <span>Recommended Allocation</span>
                  </div>
                  <p className="text-xs text-slate-300">{rec.recommendedResource}</p>
                </div>
              </div>

              {/* Human Operator Review Bar */}
              <div className="flex flex-col gap-3 border-t border-slate-800/80 pt-3 lg:flex-row lg:items-center lg:justify-between">
                <input
                  type="text"
                  value={noteVal}
                  onChange={(e) =>
                    setNotesDraft((prev) => ({ ...prev, [rec.id]: e.target.value }))
                  }
                  placeholder="Add operator review note before taking action..."
                  className="w-full lg:max-w-md rounded-lg border border-slate-700 bg-[#0B1324] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                />

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdateReview(rec.id, 'Approved', noteVal)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      rec.reviewStatus === 'Approved'
                        ? 'bg-emerald-600 text-white'
                        : 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve &amp; Dispatch
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdateReview(rec.id, 'Held', noteVal)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      rec.reviewStatus === 'Held'
                        ? 'bg-amber-600 text-white'
                        : 'border border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                    }`}
                  >
                    <PauseCircle className="h-3.5 w-3.5" />
                    Hold
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdateReview(rec.id, 'Dismissed', noteVal)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      rec.reviewStatus === 'Dismissed'
                        ? 'bg-slate-700 text-white'
                        : 'border border-slate-700 bg-[#0B1324] text-slate-300 hover:text-white'
                    }`}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Dismiss
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
