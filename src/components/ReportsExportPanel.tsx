import { DownloadBar } from './DownloadBar';
import type {
  AgenticRecommendation,
  AssessmentActivity,
  GeoMarker,
  ObjectDetectionRecord,
  RiskLevel,
  SectorDamageAssessment,
} from '../types/disaster';

interface ReportsExportPanelProps {
  metrics: {
    totalDetectedObjects: number;
    damagedBuildings: number;
    peopleDetected: number;
    vehiclesDetected: number;
    affectedAreaSqKm: number;
    priorityLevel: RiskLevel;
  };
  objectRecords: ObjectDetectionRecord[];
  markers: GeoMarker[];
  assessments: SectorDamageAssessment[];
  recommendations: AgenticRecommendation[];
  activities: AssessmentActivity[];
  generatedAt: string;
  onDownloadCsv: () => void;
  onDownloadJson: () => void;
  onDownloadGeoJson: () => void;
  onPrintPdf: () => void;
}

export function ReportsExportPanel({
  metrics,
  objectRecords,
  markers,
  assessments,
  recommendations,
  activities,
  generatedAt,
  onDownloadCsv,
  onDownloadJson,
  onDownloadGeoJson,
  onPrintPdf,
}: ReportsExportPanelProps) {
  const totalExportRows = objectRecords.length + assessments.length + markers.length;

  return (
    <div className="space-y-6">
      <div className="no-print">
        <p className="text-xs font-medium text-slate-400">
          Structured Incident Reporting · CSV, JSON, GeoJSON (RFC 7946) &amp; Printable PDF Export
        </p>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Reports &amp; Data Export
        </h1>
      </div>

      {/* Prominent Download Bar */}
      <DownloadBar
        totalRecords={totalExportRows}
        lastUpdatedLabel={generatedAt}
        onDownloadCsv={onDownloadCsv}
        onDownloadJson={onDownloadJson}
        onDownloadGeoJson={onDownloadGeoJson}
        onPrintPdf={onPrintPdf}
      />

      {/* Printable Report Document Container */}
      <div className="print-surface rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-6 sm:p-8 space-y-8">
        {/* Report Masthead */}
        <div className="flex flex-col gap-2 border-b border-slate-800 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs font-semibold text-orange-400">
              DisasterGuard AI · Incident Assessment Dossier
            </div>
            <h2 className="print-text-dark mt-1 font-display text-xl sm:text-2xl font-bold text-white">
              Lower River Basin Flood Disaster Assessment Report
            </h2>
          </div>
          <div className="print-text-muted font-mono text-xs text-slate-400 tabular-nums">
            Generated: {generatedAt}
          </div>
        </div>

        {/* 1. Disaster Assessment Summary */}
        <section className="space-y-3">
          <h3 className="print-text-dark font-display text-sm font-semibold text-white">
            01. Executive Assessment Summary
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Total Objects', val: metrics.totalDetectedObjects.toLocaleString() },
              { label: 'Damaged Buildings', val: metrics.damagedBuildings.toLocaleString() },
              { label: 'People Detected', val: metrics.peopleDetected.toLocaleString() },
              { label: 'Vehicles Detected', val: metrics.vehiclesDetected.toLocaleString() },
              { label: 'Affected Area', val: `${metrics.affectedAreaSqKm.toFixed(1)} km²` },
              { label: 'Priority Level', val: metrics.priorityLevel },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-slate-800 bg-[#0B1324] print-surface p-3"
              >
                <div className="print-text-muted text-[11px] text-slate-400">{item.label}</div>
                <div className="print-text-dark mt-1 font-mono text-base font-bold text-white tabular-nums">
                  {item.val}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Damage Assessment Results */}
        <section className="space-y-3">
          <h3 className="print-text-dark font-display text-sm font-semibold text-white">
            02. Sector Damage Assessment Results
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400 print-text-muted">
                <tr>
                  <th className="py-2 pr-4 font-medium">Sector</th>
                  <th className="py-2 pr-4 font-medium">Coordinates</th>
                  <th className="py-2 pr-4 font-medium">Risk</th>
                  <th className="py-2 pr-4 font-medium text-right">Damaged</th>
                  <th className="py-2 pr-4 font-medium text-right">Depth</th>
                  <th className="py-2 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {assessments.map((a) => (
                  <tr key={a.id}>
                    <td className="print-text-dark py-2.5 pr-4 font-medium text-slate-100">
                      {a.sectorName}
                    </td>
                    <td className="print-text-muted py-2.5 pr-4 font-mono text-slate-300 tabular-nums">
                      {a.coordinates}
                    </td>
                    <td className="print-text-dark py-2.5 pr-4 font-semibold text-orange-400">
                      {a.riskLevel}
                    </td>
                    <td className="print-text-dark py-2.5 pr-4 text-right font-mono tabular-nums">
                      {a.damagedStructuresCount}
                    </td>
                    <td className="print-text-dark py-2.5 pr-4 text-right font-mono tabular-nums">
                      {a.floodDepthMeters.toFixed(1)} m
                    </td>
                    <td className="print-text-muted py-2.5 font-mono text-slate-400 tabular-nums">
                      {a.timestamp}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Object Detection & Coordinate Records */}
        <section className="space-y-3">
          <h3 className="print-text-dark font-display text-sm font-semibold text-white">
            03. Object Detection &amp; Location Coordinates ({objectRecords.length} Records)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400 print-text-muted">
                <tr>
                  <th className="py-2 pr-4 font-medium">Label</th>
                  <th className="py-2 pr-4 font-medium">Category</th>
                  <th className="py-2 pr-4 font-medium">Coordinates</th>
                  <th className="py-2 pr-4 font-medium text-right">Confidence</th>
                  <th className="py-2 pr-4 font-medium">Source</th>
                  <th className="py-2 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {objectRecords.slice(0, 12).map((rec) => (
                  <tr key={rec.id}>
                    <td className="print-text-dark py-2 pr-4 font-medium text-slate-100">
                      {rec.label}
                    </td>
                    <td className="print-text-muted py-2 pr-4 text-slate-300">{rec.category}</td>
                    <td className="print-text-muted py-2 pr-4 font-mono text-slate-300 tabular-nums">
                      {rec.lat !== null && rec.lng !== null
                        ? `${rec.lat.toFixed(4)}° ${rec.lat >= 0 ? 'N' : 'S'}, ${Math.abs(rec.lng).toFixed(4)}° ${rec.lng >= 0 ? 'E' : 'W'}`
                        : 'Unavailable (No GNSS)'}
                    </td>
                    <td className="print-text-dark py-2 pr-4 text-right font-mono tabular-nums">
                      {Math.round(rec.confidence * 100)}%
                    </td>
                    <td className="print-text-muted py-2 pr-4 text-slate-400">
                      {rec.source === 'live_ai' ? 'Live Gemini AI' : 'Simulated'}
                    </td>
                    <td className="print-text-muted py-2 font-mono text-slate-400 tabular-nums">
                      {rec.timestamp.replace('T', ' ').replace('Z', ' UTC')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. Operator-Reviewed AI Recommendations & Analysis History */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-2.5">
            <h3 className="print-text-dark font-display text-sm font-semibold text-white">
              04. Reviewed AI Recommendations ({recommendations.length})
            </h3>
            <ul className="space-y-2 text-xs">
              {recommendations.map((r) => (
                <li
                  key={r.id}
                  className="rounded-lg border border-slate-800 bg-[#0B1324] print-surface p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="print-text-dark font-semibold text-slate-100">{r.title}</span>
                    <span className="font-mono text-[11px] text-orange-400">{r.reviewStatus}</span>
                  </div>
                  <p className="print-text-muted mt-1 text-[11px] text-slate-400">
                    {r.targetLocation} · {r.recommendedResource}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="print-text-dark font-display text-sm font-semibold text-white">
              05. Recent Analysis History ({activities.length})
            </h3>
            <ul className="space-y-2 text-xs">
              {activities.slice(0, 5).map((act) => (
                <li
                  key={act.id}
                  className="rounded-lg border border-slate-800 bg-[#0B1324] print-surface p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="print-text-dark font-semibold text-slate-100">
                      {act.title}
                    </span>
                    <span className="print-text-muted font-mono text-[11px] text-slate-400 tabular-nums">
                      {act.timestamp}
                    </span>
                  </div>
                  <p className="print-text-muted mt-1 text-[11px] text-slate-400">
                    {act.totalObjects} detections · {act.damagedBuildings} damaged ·{' '}
                    {act.source === 'live_ai' ? 'Live Gemini AI' : 'Simulated Dataset'}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
