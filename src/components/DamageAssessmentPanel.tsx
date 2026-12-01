import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  ShieldCheck,
  Users,
  Waves,
} from 'lucide-react';
import type {
  ResponseAction,
  RiskLevel,
  SectorDamageAssessment,
} from '../types/disaster';

interface DamageAssessmentPanelProps {
  assessments: SectorDamageAssessment[];
  actions: ResponseAction[];
  onToggleActionStatus: (actionId: string) => void;
}

const RISK_ORDER: RiskLevel[] = ['Critical', 'High', 'Medium', 'Low'];

const RISK_STYLES: Record<
  RiskLevel,
  { border: string; text: string; bg: string; bar: string }
> = {
  Critical: {
    border: 'border-red-500/35',
    text: 'text-red-400',
    bg: 'bg-red-500/10',
    bar: 'bg-red-500',
  },
  High: {
    border: 'border-orange-500/35',
    text: 'text-orange-400',
    bg: 'bg-orange-500/10',
    bar: 'bg-orange-500',
  },
  Medium: {
    border: 'border-amber-500/35',
    text: 'text-amber-300',
    bg: 'bg-amber-500/10',
    bar: 'bg-amber-400',
  },
  Low: {
    border: 'border-emerald-500/35',
    text: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    bar: 'bg-emerald-500',
  },
};

function RiskIcon({ level }: { level: RiskLevel }) {
  if (level === 'Critical') return <AlertOctagon className="h-4 w-4 text-red-400 shrink-0" />;
  if (level === 'High') return <AlertTriangle className="h-4 w-4 text-orange-400 shrink-0" />;
  if (level === 'Medium') return <Info className="h-4 w-4 text-amber-300 shrink-0" />;
  return <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />;
}

function parseLatLng(coordinates: string): { lat: string; lng: string } {
  const parts = coordinates.split(',').map((part) => part.trim());
  return {
    lat: parts[0] || 'N/A',
    lng: parts[1] || 'N/A',
  };
}

export function DamageAssessmentPanel({
  assessments,
  actions,
  onToggleActionStatus,
}: DamageAssessmentPanelProps) {
  const [riskFilter, setRiskFilter] = useState<RiskLevel | 'All'>('All');
  const [selectedSectorId, setSelectedSectorId] = useState<string>(
    () => assessments[0]?.id ?? ''
  );

  const countsByRisk = RISK_ORDER.reduce(
    (acc, lvl) => {
      acc[lvl] = assessments.filter((a) => a.riskLevel === lvl).length;
      return acc;
    },
    {} as Record<RiskLevel, number>
  );

  const filteredAssessments =
    riskFilter === 'All'
      ? assessments
      : assessments.filter((a) => a.riskLevel === riskFilter);

  // Keep selected sector synchronized when filter or assessments list changes
  useEffect(() => {
    if (filteredAssessments.length === 0) return;
    const stillVisible = filteredAssessments.some((s) => s.id === selectedSectorId);
    if (!stillVisible) {
      setSelectedSectorId(filteredAssessments[0].id);
    }
  }, [filteredAssessments, selectedSectorId]);

  const selectedSector =
    filteredAssessments.find((s) => s.id === selectedSectorId) ??
    filteredAssessments[0] ??
    null;

  const selectedCoords = selectedSector
    ? parseLatLng(selectedSector.coordinates)
    : { lat: 'N/A', lng: 'N/A' };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <p className="text-xs font-medium text-slate-400">
          Automated Risk Classification &amp; Structural Impact Synthesis · Sample Sector Dataset
        </p>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
          AI Damage Assessment
        </h1>
      </div>

      {/* Risk Category Overview Strip (Low, Medium, High, Critical) */}
      <section aria-label="Risk category breakdown" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {RISK_ORDER.map((level) => {
          const style = RISK_STYLES[level];
          const count = countsByRisk[level];
          const active = riskFilter === level;
          return (
            <button
              key={level}
              type="button"
              onClick={() => setRiskFilter(active ? 'All' : level)}
              className={`rounded-xl border p-4 text-left transition-colors ${
                active
                  ? `${style.border} ${style.bg}`
                  : 'border-slate-800/90 bg-[#0F1A2E] hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold ${style.text}`}>{level} Risk</span>
                <RiskIcon level={level} />
              </div>
              <div className="mt-3 font-mono text-2xl font-bold text-white tabular-nums">
                {count} {count === 1 ? 'Sector' : 'Sectors'}
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full ${style.bar}`}
                  style={{
                    width: `${Math.max(12, Math.round((count / Math.max(assessments.length, 1)) * 100))}%`,
                  }}
                />
              </div>
            </button>
          );
        })}
      </section>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', ...RISK_ORDER] as const).map((tab) => {
            const active = riskFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setRiskFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-orange-600 text-white'
                    : 'bg-[#0F1A2E] text-slate-300 hover:text-white'
                }`}
              >
                {tab === 'All' ? `All Sectors (${assessments.length})` : `${tab} (${countsByRisk[tab]})`}
              </button>
            );
          })}
        </div>
        <span className="text-xs text-slate-400">
          Select any sector below to inspect its specific damage telemetry and recommended action
        </span>
      </div>

      {/* Interactive Sector Selector + Dynamic Sector Details Panel */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Selectable Sectors List */}
        <div className="space-y-3 lg:col-span-5" role="listbox" aria-label="Assessed disaster sectors">
          {filteredAssessments.map((sector, idx) => {
            const style = RISK_STYLES[sector.riskLevel];
            const isSelected = selectedSector?.id === sector.id;
            return (
              <button
                key={sector.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-sector-id={sector.id}
                onClick={() => setSelectedSectorId(sector.id)}
                className={`w-full rounded-xl border p-4 text-left transition-all ${
                  isSelected
                    ? 'border-orange-500 bg-[#152440] shadow-[0_0_0_1px_rgba(249,115,22,0.35)]'
                    : 'border-slate-800/90 bg-[#0F1A2E] hover:border-slate-600 hover:bg-[#13213B]/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                      <span>Sector {idx + 1}</span>
                      <span>·</span>
                      <span>ID: {sector.id}</span>
                    </div>
                    <h2 className="mt-0.5 font-display text-sm font-semibold text-white truncate">
                      {sector.sectorName}
                    </h2>
                  </div>

                  <div
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${style.border} ${style.bg} ${style.text}`}
                  >
                    <RiskIcon level={sector.riskLevel} />
                    <span>{sector.riskLevel}</span>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-4 gap-2 rounded-lg border border-slate-800/80 bg-[#0B1324] px-2.5 py-2 text-[11px]">
                  <div>
                    <span className="text-slate-400">Damaged</span>
                    <div className="font-mono font-semibold text-red-400 tabular-nums">
                      {sector.damagedStructuresCount}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">People</span>
                    <div className="font-mono font-semibold text-amber-300 tabular-nums">
                      {sector.estimatedAffectedPop}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Vehicles</span>
                    <div className="font-mono font-semibold text-orange-400 tabular-nums">
                      {sector.vehiclesStranded}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Depth</span>
                    <div className="font-mono font-semibold text-sky-400 tabular-nums">
                      {sector.floodDepthMeters.toFixed(1)} m
                    </div>
                  </div>
                </div>
              </button>
            );
          })}

          {filteredAssessments.length === 0 && (
            <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-6 text-center text-xs text-slate-400">
              No sectors match the selected risk level filter.
            </div>
          )}
        </div>

        {/* Right Column: Selected Sector Details Panel */}
        <div
          className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-6 lg:col-span-7"
          aria-live="polite"
        >
          {selectedSector ? (
            <div key={selectedSector.id} className="space-y-6">
              {/* Sector Title & Risk Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                    <span>Sector ID: {selectedSector.id}</span>
                    <span>·</span>
                    <span>
                      {selectedSector.source === 'live_ai'
                        ? 'Live Gemini AI Analysis'
                        : 'Sample Demonstration Dataset'}
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-white">
                    {selectedSector.sectorName}
                  </h2>
                </div>

                <div
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${RISK_STYLES[selectedSector.riskLevel].border} ${RISK_STYLES[selectedSector.riskLevel].bg} ${RISK_STYLES[selectedSector.riskLevel].text}`}
                >
                  <RiskIcon level={selectedSector.riskLevel} />
                  <span>{selectedSector.riskLevel} Risk</span>
                </div>
              </div>

              {/* Primary Quantitative Telemetry */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-800 bg-[#0B1324] p-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Damaged Buildings</span>
                    <Building2 className="h-3.5 w-3.5 text-red-400 shrink-0" />
                  </div>
                  <div className="mt-1.5 font-mono text-xl font-bold text-red-400 tabular-nums">
                    {selectedSector.damagedStructuresCount}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0B1324] p-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Affected People</span>
                    <Users className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                  </div>
                  <div className="mt-1.5 font-mono text-xl font-bold text-amber-300 tabular-nums">
                    {selectedSector.estimatedAffectedPop}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400 tabular-nums">
                    {selectedSector.peopleDetected} detected in frame
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0B1324] p-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Vehicles</span>
                    <Car className="h-3.5 w-3.5 text-orange-400 shrink-0" />
                  </div>
                  <div className="mt-1.5 font-mono text-xl font-bold text-orange-400 tabular-nums">
                    {selectedSector.vehiclesStranded}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0B1324] p-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Flood Depth</span>
                    <Waves className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  </div>
                  <div className="mt-1.5 font-mono text-xl font-bold text-sky-400 tabular-nums">
                    {selectedSector.floodDepthMeters.toFixed(1)} m
                  </div>
                </div>
              </div>

              {/* Coordinates & Detection Timestamp Metadata */}
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-800 bg-[#0B1324] p-4 text-xs sm:grid-cols-3">
                <div>
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <MapPin className="h-3.5 w-3.5 text-orange-400 shrink-0" />
                    <span>Latitude</span>
                  </div>
                  <div className="mt-1 font-mono font-semibold text-slate-100 tabular-nums">
                    {selectedCoords.lat}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <MapPin className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                    <span>Longitude</span>
                  </div>
                  <div className="mt-1 font-mono font-semibold text-slate-100 tabular-nums">
                    {selectedCoords.lng}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>Detection Timestamp</span>
                  </div>
                  <div className="mt-1 font-mono font-semibold text-slate-100 tabular-nums">
                    {selectedSector.timestamp} UTC
                  </div>
                </div>
              </div>

              {/* Assessment Explanation */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Assessment Explanation
                </h3>
                <p className="text-sm leading-relaxed text-slate-200">
                  {selectedSector.explanation}
                </p>
              </div>

              {/* Recommended Emergency Action */}
              <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 p-4 space-y-1">
                <div className="text-xs font-semibold text-orange-400">
                  Recommended Emergency Action
                </div>
                <p className="text-xs leading-relaxed text-slate-100">
                  {selectedSector.recommendedAction}
                </p>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-slate-400">
              Select a sector to view detailed damage assessment metrics.
            </div>
          )}
        </div>
      </section>

      {/* Emergency Response Action Matrix */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] overflow-hidden">
        <div className="border-b border-slate-800/90 px-5 py-4">
          <h2 className="font-display text-base font-semibold text-white">
            Recommended Emergency Response Actions
          </h2>
          <p className="text-xs text-slate-400">
            Prioritized field deployments generated from AI damage &amp; route analysis — click status to update dispatch state
          </p>
        </div>

        <div className="divide-y divide-slate-800/70">
          {actions.map((act) => {
            const isDone = act.status === 'Completed';
            const isDispatched = act.status === 'Dispatched';
            return (
              <div
                key={act.id}
                className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-[#13213B]/50 transition-colors"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-semibold ${
                        act.priority === 'Immediate'
                          ? 'text-red-400'
                          : act.priority === 'Short-Term'
                            ? 'text-orange-400'
                            : 'text-sky-400'
                      }`}
                    >
                      {act.priority}
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="font-mono text-slate-400">{act.targetZone}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-white">{act.actionTitle}</h3>
                  <p className="text-xs text-slate-300">{act.rationale}</p>
                  <p className="text-[11px] font-medium text-slate-400">
                    Required Resources: {act.resourceRequired}
                  </p>
                </div>

                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleActionStatus(act.id)}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isDone
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : isDispatched
                          ? 'border-orange-500/40 bg-orange-500/15 text-orange-300'
                          : 'border-slate-700 bg-[#0B1324] text-slate-200 hover:border-orange-500/60'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Clock className="h-4 w-4" />
                    )}
                    <span>{act.status}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
