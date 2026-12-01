import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Car,
  Layers,
  MapPin,
  ScanEye,
  Users,
} from 'lucide-react';
import type {
  AssessmentActivity,
  DisasterHistoryEvent,
  NavSection,
  RiskLevel,
  TimelinePoint,
} from '../types/disaster';

interface OverviewDashboardProps {
  metrics: {
    totalDetectedObjects: number;
    damagedBuildings: number;
    peopleDetected: number;
    vehiclesDetected: number;
    affectedAreaSqKm: number;
    priorityLevel: RiskLevel;
  };
  timeline: TimelinePoint[];
  activities: AssessmentActivity[];
  disasterHistory: DisasterHistoryEvent[];
  demoFeedActive: boolean;
  onNavigate: (section: NavSection) => void;
  onInspectSample: (sampleId?: string) => void;
}

const PRIORITY_STYLE: Record<RiskLevel, { text: string; bg: string; label: string }> = {
  Critical: {
    text: 'text-red-400',
    bg: 'bg-red-500/12 border-red-500/30',
    label: 'Critical — Level 4',
  },
  High: {
    text: 'text-orange-400',
    bg: 'bg-orange-500/12 border-orange-500/30',
    label: 'High — Level 3',
  },
  Medium: {
    text: 'text-amber-300',
    bg: 'bg-amber-500/12 border-amber-500/30',
    label: 'Medium — Level 2',
  },
  Low: {
    text: 'text-emerald-400',
    bg: 'bg-emerald-500/12 border-emerald-500/30',
    label: 'Low — Level 1',
  },
};

export function OverviewDashboard({
  metrics,
  timeline,
  activities,
  disasterHistory,
  demoFeedActive,
  onNavigate,
  onInspectSample,
}: OverviewDashboardProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [historyTab, setHistoryTab] = useState<'analysis' | 'disaster'>('analysis');

  const intactBuildings = Math.max(
    40,
    Math.round(metrics.totalDetectedObjects * 0.31) - metrics.damagedBuildings
  );
  const floodRegionsCount = Math.max(12, Math.round(metrics.affectedAreaSqKm * 2.4));

  const categoryBreakdown = [
    {
      label: 'People Detected',
      count: metrics.peopleDetected,
      color: 'bg-amber-400',
      note: 'Rooftop, balcony & perimeter sightings',
    },
    {
      label: 'Damaged Buildings',
      count: metrics.damagedBuildings,
      color: 'bg-red-500',
      note: 'Structural roof failure & submerged floors',
    },
    {
      label: 'Vehicles Detected',
      count: metrics.vehiclesDetected,
      color: 'bg-orange-500',
      note: 'Stranded commuter & staged EMS units',
    },
    {
      label: 'Standing Buildings',
      count: intactBuildings,
      color: 'bg-sky-400',
      note: 'Intact upper levels & elevated facilities',
    },
    {
      label: 'Flooded Zone Clusters',
      count: floodRegionsCount,
      color: 'bg-blue-500',
      note: 'Segmented inundation polygons',
    },
  ];

  const maxCategoryCount = Math.max(...categoryBreakdown.map((c) => c.count), 1);

  // SVG Timeline geometry
  const svgW = 640;
  const svgH = 220;
  const padL = 42;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxFlood = Math.max(...timeline.map((t) => t.floodedSqKm), 20);
  const maxDetections = Math.max(...timeline.map((t) => t.detectionsCount), 1400);

  const floodPoints = timeline.map((pt, i) => {
    const x = padL + (i / Math.max(timeline.length - 1, 1)) * plotW;
    const y = padT + plotH - (pt.floodedSqKm / maxFlood) * plotH;
    return { x, y, pt };
  });

  const detectionPoints = timeline.map((pt, i) => {
    const x = padL + (i / Math.max(timeline.length - 1, 1)) * plotW;
    const y = padT + plotH - (pt.detectionsCount / maxDetections) * plotH;
    return { x, y, pt };
  });

  const floodLinePath = floodPoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const floodAreaPath = `${floodLinePath} L ${floodPoints[floodPoints.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${floodPoints[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const detectionLinePath = detectionPoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const priorityMeta = PRIORITY_STYLE[metrics.priorityLevel];

  return (
    <div className="space-y-8">
      {/* Page Title & Quick Action Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400">
            Lower Basin Flood Operations · Demonstration Baseline + Live Gemini AI Ready
            {demoFeedActive ? ' · Demo Stream Active' : ''}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Disaster Assessment Overview
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('map')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0F1A2E] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-[#172642] whitespace-nowrap shrink-0"
          >
            <MapPin className="h-4 w-4 text-orange-400" />
            Open Disaster Map
          </button>
          <button
            type="button"
            onClick={() => onNavigate('assessment')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0F1A2E] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-[#172642] whitespace-nowrap shrink-0"
          >
            <AlertTriangle className="h-4 w-4 text-red-400" />
            Damage Assessment
          </button>
        </div>
      </div>

      {/* Primary KPI Grid (6 Required Metrics) */}
      <section aria-label="Key disaster metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Detected Objects</span>
            <ScanEye className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-white tabular-nums">
            {metrics.totalDetectedObjects.toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-slate-400">Across 4 active aerial passes</p>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Damaged Buildings</span>
            <Building2 className="h-4 w-4 text-red-400" aria-hidden="true" />
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-white tabular-nums">
            {metrics.damagedBuildings.toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-red-400">Structural &amp; flood impact</p>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>People Detected</span>
            <Users className="h-4 w-4 text-amber-400" aria-hidden="true" />
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-white tabular-nums">
            {metrics.peopleDetected.toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-amber-300">21 awaiting rooftop/porch pickup</p>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Vehicles Detected</span>
            <Car className="h-4 w-4 text-orange-400" aria-hidden="true" />
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-white tabular-nums">
            {metrics.vehiclesDetected.toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-slate-400">Stranded &amp; emergency fleet</p>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Affected Area</span>
            <Layers className="h-4 w-4 text-sky-400" aria-hidden="true" />
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-white tabular-nums">
            {metrics.affectedAreaSqKm.toFixed(1)} <span className="text-sm font-normal text-slate-400">km²</span>
          </div>
          <p className="mt-1 text-xs text-sky-400">Peak depth 2.6 m (East Basin)</p>
        </div>

        <div className={`rounded-xl border p-4 ${priorityMeta.bg}`}>
          <div className="flex items-center justify-between text-xs font-medium text-slate-300">
            <span>Emergency Priority</span>
            <AlertTriangle className={`h-4 w-4 ${priorityMeta.text}`} aria-hidden="true" />
          </div>
          <div className={`mt-3 font-display text-xl font-bold ${priorityMeta.text}`}>
            {priorityMeta.label}
          </div>
          <p className="mt-1 text-xs text-slate-300">Immediate rescue ops active</p>
        </div>
      </section>

      {/* Analytical Charts Row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Chart 1: 24-Hour Flood Expansion & Detection Velocity */}
        <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-5 lg:col-span-7">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Flood Progression &amp; Detection Velocity
              </h2>
              <p className="text-xs text-slate-400">
                Inundated area (km²) vs. cumulative detected objects across observation passes
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-orange-500" />
                Affected km²
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
                Detected Objects
              </span>
            </div>
          </div>

          <div className="mt-4 relative">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label="Flood progression and object detection chart"
            >
              <defs>
                <linearGradient id="floodAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F97316" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#F97316" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid Lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                const y = padT + plotH - step * plotH;
                const val = (step * maxFlood).toFixed(0);
                return (
                  <g key={step}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={svgW - padR}
                      y2={y}
                      stroke="rgba(148,163,184,0.12)"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-500 text-[10px] font-mono"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Flooded Area Fill + Line */}
              <path d={floodAreaPath} fill="url(#floodAreaGrad)" />
              <path
                d={floodLinePath}
                fill="none"
                stroke="#F97316"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Detection Objects Line */}
              <path
                d={detectionLinePath}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2"
                strokeDasharray="5 4"
                strokeLinecap="round"
              />

              {/* Interactive Data Points */}
              {floodPoints.map((fp, idx) => {
                const dp = detectionPoints[idx];
                const isHovered = hoveredIdx === idx;
                return (
                  <g key={fp.pt.time}>
                    {isHovered && (
                      <line
                        x1={fp.x}
                        y1={padT}
                        x2={fp.x}
                        y2={padT + plotH}
                        stroke="rgba(248,250,252,0.28)"
                        strokeWidth="1"
                      />
                    )}
                    <circle
                      cx={fp.x}
                      cy={fp.y}
                      r={isHovered ? 5.5 : 3.5}
                      fill="#F97316"
                      stroke="#070D19"
                      strokeWidth="2"
                    />
                    <circle
                      cx={dp.x}
                      cy={dp.y}
                      r={isHovered ? 5 : 3}
                      fill="#38BDF8"
                      stroke="#070D19"
                      strokeWidth="2"
                    />
                    <text
                      x={fp.x}
                      y={svgH - 8}
                      textAnchor="middle"
                      className="fill-slate-400 text-[11px] font-mono"
                    >
                      {fp.pt.time}
                    </text>
                    {/* Invisible generous hover target */}
                    <rect
                      x={fp.x - 32}
                      y={padT}
                      width={64}
                      height={plotH + 24}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Interactive Hover Readout */}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
              {hoveredIdx !== null && timeline[hoveredIdx] ? (
                <div className="flex flex-wrap items-center gap-4 font-mono text-slate-200 tabular-nums">
                  <span>Observation {timeline[hoveredIdx].time} UTC</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-orange-400">
                    {timeline[hoveredIdx].floodedSqKm.toFixed(1)} km² inundated
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-400">
                    {timeline[hoveredIdx].detectionsCount.toLocaleString()} objects
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-400">
                    {timeline[hoveredIdx].damagedCount} damaged buildings
                  </span>
                </div>
              ) : (
                <span>Hover any observation timestamp to inspect flood extent and detection totals</span>
              )}
            </div>
          </div>
        </div>

        {/* Chart 2: Object Detection Distribution */}
        <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Detected Objects by Category
              </h2>
              <p className="text-xs text-slate-400">
                Aggregated computer-vision &amp; aerial telemetry counts
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {categoryBreakdown.map((item) => {
              const pct = Math.max(8, Math.round((item.count / maxCategoryCount) * 100));
              return (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-200">{item.label}</span>
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {item.count.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
                    <div
                      className={`h-full rounded-full ${item.color} transition-all duration-300`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-400">{item.note}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Analysis History & Disaster History */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-800/90 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0B1324] p-1">
            <button
              type="button"
              onClick={() => setHistoryTab('analysis')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                historyTab === 'analysis'
                  ? 'bg-[#192A4A] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Analysis History ({activities.length})
            </button>
            <button
              type="button"
              onClick={() => setHistoryTab('disaster')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                historyTab === 'disaster'
                  ? 'bg-[#192A4A] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Disaster History ({disasterHistory.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('analysis')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-400 hover:text-orange-300 transition-colors whitespace-nowrap shrink-0"
          >
            Upload New Imagery
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {historyTab === 'analysis' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800/80 bg-[#0B1324] text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium whitespace-nowrap">Timestamp</th>
                  <th className="px-5 py-3 font-medium">Assessment &amp; Sector</th>
                  <th className="px-5 py-3 font-medium whitespace-nowrap">Source Engine</th>
                  <th className="px-5 py-3 font-medium text-right whitespace-nowrap">Objects</th>
                  <th className="px-5 py-3 font-medium text-right whitespace-nowrap">Damaged</th>
                  <th className="px-5 py-3 font-medium text-right whitespace-nowrap">People</th>
                  <th className="px-5 py-3 font-medium text-right whitespace-nowrap">Area (km²)</th>
                  <th className="px-5 py-3 font-medium whitespace-nowrap">Priority</th>
                  <th className="px-5 py-3 font-medium text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {activities.map((act) => {
                  const pStyle = PRIORITY_STYLE[act.priorityLevel];
                  return (
                    <tr
                      key={act.id}
                      className="hover:bg-[#13213B]/70 transition-colors"
                    >
                      <td className="px-5 py-3.5 font-mono text-slate-400 whitespace-nowrap tabular-nums">
                        {act.timestamp}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-100">{act.title}</div>
                        <div className="text-[11px] text-slate-400">
                          {act.sector} · {act.disasterType}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {act.source === 'live_ai' ? (
                          <span className="font-medium text-emerald-400">Live Gemini AI</span>
                        ) : (
                          <span className="font-medium text-slate-400">Simulated Dataset</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-slate-200 tabular-nums">
                        {act.totalObjects}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-red-400 tabular-nums">
                        {act.damagedBuildings}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-amber-300 tabular-nums">
                        {act.peopleDetected}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-slate-200 tabular-nums">
                        {act.affectedAreaSqKm.toFixed(1)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className={`font-semibold ${pStyle.text}`}>{act.priorityLevel}</span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onInspectSample(act.sampleId)}
                          className="rounded-md border border-slate-700 bg-[#0B1324] px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-orange-500/60 hover:text-white transition-colors"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800/80 bg-[#0B1324] text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium whitespace-nowrap">Event Date</th>
                  <th className="px-5 py-3 font-medium">Disaster Event &amp; Region</th>
                  <th className="px-5 py-3 font-medium whitespace-nowrap">Type</th>
                  <th className="px-5 py-3 font-medium text-right whitespace-nowrap">Peak Depth</th>
                  <th className="px-5 py-3 font-medium text-right whitespace-nowrap">Area (km²)</th>
                  <th className="px-5 py-3 font-medium text-right whitespace-nowrap">Damaged</th>
                  <th className="px-5 py-3 font-medium whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {disasterHistory.map((ev) => (
                  <tr key={ev.id} className="hover:bg-[#13213B]/70 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-slate-400 whitespace-nowrap tabular-nums">
                      {ev.eventDate}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-100">{ev.eventName}</div>
                      <div className="text-[11px] text-slate-400">{ev.region}</div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-300 whitespace-nowrap">
                      {ev.disasterType}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-sky-400 tabular-nums">
                      {ev.peakDepthMeters.toFixed(1)} m
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-slate-200 tabular-nums">
                      {ev.affectedAreaSqKm.toFixed(1)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-red-400 tabular-nums">
                      {ev.damagedStructures}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          ev.status === 'Active Response'
                            ? 'text-red-400'
                            : ev.status === 'Stabilized'
                              ? 'text-amber-300'
                              : 'text-slate-400'
                        }`}
                      >
                        {ev.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
