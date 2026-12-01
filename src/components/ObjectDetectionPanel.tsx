import { useMemo, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import type {
  AnalysisSource,
  DetectionCategory,
  ObjectDetectionRecord,
  RiskLevel,
} from '../types/disaster';

interface ObjectDetectionPanelProps {
  records: ObjectDetectionRecord[];
  onLocateOnMap: (lat: number, lng: number) => void;
}

const CATEGORY_LABELS: Record<DetectionCategory | 'all', string> = {
  all: 'All Classes',
  person: 'People',
  damaged_structure: 'Damaged Structures',
  building: 'Buildings',
  vehicle: 'Vehicles',
  flood_region: 'Flood Regions',
};

const SEVERITY_TEXT: Record<RiskLevel, string> = {
  Critical: 'text-red-400',
  High: 'text-orange-400',
  Medium: 'text-amber-300',
  Low: 'text-emerald-400',
};

export function ObjectDetectionPanel({
  records,
  onLocateOnMap,
}: ObjectDetectionPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<DetectionCategory | 'all'>('all');
  const [severityFilter, setSeverityFilter] = useState<RiskLevel | 'All'>('All');
  const [sourceFilter, setSourceFilter] = useState<AnalysisSource | 'all'>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      if (categoryFilter !== 'all' && rec.category !== categoryFilter) return false;
      if (severityFilter !== 'All' && rec.severity !== severityFilter) return false;
      if (sourceFilter !== 'all' && rec.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        rec.label.toLowerCase().includes(q) ||
        rec.sector.toLowerCase().includes(q) ||
        rec.notes.toLowerCase().includes(q)
      );
    });
  }, [records, categoryFilter, severityFilter, sourceFilter, search]);

  const countFor = (cat: DetectionCategory) =>
    records.filter((r) => r.category === cat).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-400">
          Computer Vision Object Registry · Satellite &amp; UAV Telemetry
        </p>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Object Detection Explorer
        </h1>
      </div>

      {/* Category Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {(['person', 'damaged_structure', 'building', 'vehicle', 'flood_region'] as DetectionCategory[]).map(
          (cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(active ? 'all' : cat)}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-orange-500/60 bg-[#152544]'
                    : 'border-slate-800/90 bg-[#0F1A2E] hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-medium text-slate-400">
                  {CATEGORY_LABELS[cat]}
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                  {countFor(cat)}
                </div>
              </button>
            );
          }
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(CATEGORY_LABELS) as (DetectionCategory | 'all')[]).map((cat) => (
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
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as RiskLevel | 'All')}
            className="rounded-lg border border-slate-700 bg-[#0B1324] px-2.5 py-1.5 text-xs text-slate-200 focus:border-orange-500 focus:outline-none"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            aria-label="Filter by data source"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as AnalysisSource | 'all')}
            className="rounded-lg border border-slate-700 bg-[#0B1324] px-2.5 py-1.5 text-xs text-slate-200 focus:border-orange-500 focus:outline-none"
          >
            <option value="all">All Sources</option>
            <option value="live_ai">Live Gemini AI</option>
            <option value="simulated_dataset">Simulated Dataset</option>
          </select>

          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search detections..."
              className="w-full rounded-lg border border-slate-700 bg-[#0B1324] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Detection Records Table */}
      <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800/80 bg-[#0B1324] text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Detected Object</th>
                <th className="px-5 py-3 font-medium whitespace-nowrap">Class</th>
                <th className="px-5 py-3 font-medium">Sector &amp; Coordinates</th>
                <th className="px-5 py-3 font-medium text-right whitespace-nowrap">Confidence</th>
                <th className="px-5 py-3 font-medium whitespace-nowrap">Severity</th>
                <th className="px-5 py-3 font-medium whitespace-nowrap">Source</th>
                <th className="px-5 py-3 font-medium whitespace-nowrap">Timestamp</th>
                <th className="px-5 py-3 font-medium text-right whitespace-nowrap">Map</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((rec) => (
                <tr key={rec.id} className="hover:bg-[#13213B]/60 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-slate-100">{rec.label}</div>
                    <div className="text-[11px] text-slate-400">{rec.notes}</div>
                  </td>
                  <td className="px-5 py-3.5 text-slate-300 whitespace-nowrap">
                    {CATEGORY_LABELS[rec.category]}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="text-slate-200">{rec.sector}</div>
                    {rec.lat !== null && rec.lng !== null ? (
                      <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {rec.lat.toFixed(4)}° {rec.lat >= 0 ? 'N' : 'S'},{' '}
                        {Math.abs(rec.lng).toFixed(4)}° {rec.lng >= 0 ? 'E' : 'W'}
                        <span className="ml-1.5 text-[10px] text-slate-500">
                          (
                          {rec.coordinateOrigin === 'metadata_gnss'
                            ? 'GNSS Metadata'
                            : 'Sample Demo'}
                          )
                        </span>
                      </div>
                    ) : (
                      <div className="font-mono text-[11px] text-slate-500">
                        Coordinates unavailable (No GNSS)
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-slate-200 tabular-nums">
                    {Math.round(rec.confidence * 100)}%
                  </td>
                  <td className={`px-5 py-3.5 font-semibold whitespace-nowrap ${SEVERITY_TEXT[rec.severity]}`}>
                    {rec.severity}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    {rec.source === 'live_ai' ? (
                      <span className="font-medium text-emerald-400">Live Gemini AI</span>
                    ) : (
                      <span className="text-slate-400">Simulated</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                    {rec.timestamp.replace('T', ' ').replace('Z', ' UTC')}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      disabled={rec.lat === null || rec.lng === null}
                      onClick={() =>
                        rec.lat !== null && rec.lng !== null && onLocateOnMap(rec.lat, rec.lng)
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0B1324] px-2.5 py-1 text-xs font-medium text-orange-300 hover:border-orange-500/60 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <MapPin className="h-3 w-3" />
                      {rec.lat !== null ? 'Locate' : 'No GPS'}
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-400">
                    No object detection records match the active filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
