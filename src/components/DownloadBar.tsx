import { useState } from 'react';
import { Check, Download, FileJson, FileSpreadsheet, Globe, Printer } from 'lucide-react';

interface DownloadBarProps {
  totalRecords: number;
  lastUpdatedLabel: string;
  onDownloadCsv: () => void;
  onDownloadJson: () => void;
  onDownloadGeoJson: () => void;
  onPrintPdf: () => void;
  onOpenReports?: () => void;
  compact?: boolean;
}

export function DownloadBar({
  totalRecords,
  lastUpdatedLabel,
  onDownloadCsv,
  onDownloadJson,
  onDownloadGeoJson,
  onPrintPdf,
  onOpenReports,
  compact = false,
}: DownloadBarProps) {
  const [recentExport, setRecentExport] = useState<'csv' | 'json' | 'geojson' | 'pdf' | null>(
    null
  );

  const triggerFeedback = (kind: 'csv' | 'json' | 'geojson' | 'pdf', fn: () => void) => {
    fn();
    setRecentExport(kind);
    window.setTimeout(() => setRecentExport(null), 1800);
  };

  return (
    <div
      className={`no-print flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-[#0F1A2E] sm:flex-row sm:items-center sm:justify-between ${
        compact ? 'px-4 py-3' : 'px-5 py-4'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-orange-500/30 bg-orange-500/10 text-orange-400">
          <Download className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white">
            Assessment Export &amp; Download Bar
          </div>
          <p className="truncate font-mono text-[11px] text-slate-400 tabular-nums">
            {totalRecords} telemetry &amp; assessment records · Updated {lastUpdatedLabel}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => triggerFeedback('csv', onDownloadCsv)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1324] px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-orange-500/60 hover:text-white whitespace-nowrap"
        >
          {recentExport === 'csv' ? (
            <Check className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
          )}
          <span>{recentExport === 'csv' ? 'CSV Saved' : 'Download CSV'}</span>
        </button>

        <button
          type="button"
          onClick={() => triggerFeedback('json', onDownloadJson)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1324] px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-orange-500/60 hover:text-white whitespace-nowrap"
        >
          {recentExport === 'json' ? (
            <Check className="h-3.5 w-3.5 text-sky-400" />
          ) : (
            <FileJson className="h-3.5 w-3.5 text-sky-400" />
          )}
          <span>{recentExport === 'json' ? 'JSON Saved' : 'Download JSON'}</span>
        </button>

        <button
          type="button"
          onClick={() => triggerFeedback('geojson', onDownloadGeoJson)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1324] px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-orange-500/60 hover:text-white whitespace-nowrap"
        >
          {recentExport === 'geojson' ? (
            <Check className="h-3.5 w-3.5 text-amber-300" />
          ) : (
            <Globe className="h-3.5 w-3.5 text-amber-300" />
          )}
          <span>{recentExport === 'geojson' ? 'GeoJSON Saved' : 'Download GeoJSON'}</span>
        </button>

        <button
          type="button"
          onClick={() => triggerFeedback('pdf', onPrintPdf)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-orange-500 whitespace-nowrap"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>Print / PDF Report</span>
        </button>

        {onOpenReports && (
          <button
            type="button"
            onClick={onOpenReports}
            className="text-xs font-medium text-slate-300 underline-offset-4 hover:text-white hover:underline whitespace-nowrap px-1"
          >
            Full Report
          </button>
        )}
      </div>
    </div>
  );
}
