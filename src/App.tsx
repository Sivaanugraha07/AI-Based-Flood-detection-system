import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { SidebarNav, TopHeaderBar } from './components/SidebarNav';
import { OverviewDashboard } from './components/OverviewDashboard';
import { MediaAnalysisPanel } from './components/MediaAnalysisPanel';
import { InteractiveDisasterMap } from './components/InteractiveDisasterMap';
import { ObjectDetectionPanel } from './components/ObjectDetectionPanel';
import { DamageAssessmentPanel } from './components/DamageAssessmentPanel';
import { RecommendationsPanel } from './components/RecommendationsPanel';
import { ReportsExportPanel } from './components/ReportsExportPanel';
import { AboutProjectPanel } from './components/AboutProjectPanel';
import { DownloadBar } from './components/DownloadBar';
import {
  INITIAL_ACTIVITIES,
  INITIAL_AGENTIC_RECOMMENDATIONS,
  INITIAL_DAMAGE_ASSESSMENTS,
  INITIAL_DISASTER_HISTORY,
  INITIAL_FLOOD_ZONES,
  INITIAL_MARKERS,
  INITIAL_OBJECT_RECORDS,
  INITIAL_RESPONSE_ACTIONS,
  INITIAL_ROADS,
  INITIAL_TIMELINE,
  SAMPLE_DATASETS,
} from './data/disasterData';
import type {
  AgenticRecommendation,
  AnalysisReport,
  AssessmentActivity,
  GeoMarker,
  NavSection,
  ObjectDetectionRecord,
  OperatorReviewStatus,
  ResponseAction,
  RiskLevel,
  SectorDamageAssessment,
  TimelinePoint,
  ToastNotification,
} from './types/disaster';

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeCsv(val: string | number): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedSampleId, setSelectedSampleId] = useState<string>(SAMPLE_DATASETS[3].id);
  const [mapFocusCoords, setMapFocusCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [demoFeedActive, setDemoFeedActive] = useState(false);

  const [latestReport, setLatestReport] = useState<AnalysisReport>(() => ({
    ...SAMPLE_DATASETS[3].simulatedReport,
    id: 'initial-report-1',
    analyzedAt: '2026-11-30T19:12:00Z',
  }));

  const [metrics, setMetrics] = useState<{
    totalDetectedObjects: number;
    damagedBuildings: number;
    peopleDetected: number;
    vehiclesDetected: number;
    affectedAreaSqKm: number;
    priorityLevel: RiskLevel;
  }>({
    totalDetectedObjects: 1284,
    damagedBuildings: 142,
    peopleDetected: 318,
    vehiclesDetected: 264,
    affectedAreaSqKm: 18.4,
    priorityLevel: 'Critical',
  });

  const [timeline, setTimeline] = useState<TimelinePoint[]>(INITIAL_TIMELINE);
  const [activities, setActivities] = useState<AssessmentActivity[]>(INITIAL_ACTIVITIES);
  const [markers, setMarkers] = useState<GeoMarker[]>(INITIAL_MARKERS);
  const [objectRecords, setObjectRecords] = useState<ObjectDetectionRecord[]>(
    INITIAL_OBJECT_RECORDS
  );
  const [assessments, setAssessments] = useState<SectorDamageAssessment[]>(
    INITIAL_DAMAGE_ASSESSMENTS
  );
  const [responseActions, setResponseActions] = useState<ResponseAction[]>(
    INITIAL_RESPONSE_ACTIONS
  );
  const [recommendations, setRecommendations] = useState<AgenticRecommendation[]>(
    INITIAL_AGENTIC_RECOMMENDATIONS
  );
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string>('2026-11-30 19:15 UTC');

  const notify = (
    title: string,
    message: string,
    variant: ToastNotification['variant'] = 'success'
  ) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, title, message, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  // Optional demonstration stream toggle
  useEffect(() => {
    if (!demoFeedActive) return;
    const interval = window.setInterval(() => {
      const now = new Date();
      const stamp = `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}:${String(now.getUTCSeconds()).padStart(2, '0')} UTC`;
      setMetrics((prev) => ({
        ...prev,
        totalDetectedObjects: prev.totalDetectedObjects + 3,
        peopleDetected: prev.peopleDetected + 1,
        vehiclesDetected: prev.vehiclesDetected + 1,
      }));
      setLastUpdatedLabel(`Demo Tick ${stamp}`);
    }, 5500);
    return () => window.clearInterval(interval);
  }, [demoFeedActive]);

  const handleSelectSection = (section: NavSection) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInspectSample = (sampleId?: string) => {
    if (sampleId) {
      const sample = SAMPLE_DATASETS.find((s) => s.id === sampleId);
      if (sample) {
        setSelectedSampleId(sample.id);
        setLatestReport({
          ...sample.simulatedReport,
          id: `inspect-${sample.id}`,
          analyzedAt: sample.capturedAt,
        });
      }
    }
    setActiveSection('analysis');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLocateOnMap = (lat: number, lng: number) => {
    setMapFocusCoords({ lat, lng });
    setActiveSection('map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAnalysisComplete = (report: AnalysisReport) => {
    setLatestReport(report);

    const peopleCount = report.detections.filter((d) => d.category === 'person').length;
    const damagedCount = report.detections.filter((d) => d.category === 'damaged_structure').length;
    const vehiclesCount = report.detections.filter((d) => d.category === 'vehicle').length;
    const totalCount = report.detections.length;

    const now = new Date();
    const formattedTime = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')} ${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}`;
    setLastUpdatedLabel(`${formattedTime} UTC`);

    const newActivity: AssessmentActivity = {
      id: `act-${Date.now()}`,
      timestamp: formattedTime,
      title: report.title,
      sector: `${report.mediaCategory === 'satellite_image' ? 'Satellite Pass' : 'UAV Recon'}`,
      mediaCategory: report.mediaCategory,
      disasterType: report.disasterType,
      source: report.source,
      totalObjects: totalCount,
      damagedBuildings: damagedCount,
      peopleDetected: peopleCount,
      vehiclesDetected: vehiclesCount,
      affectedAreaSqKm: report.affectedAreaSqKm,
      priorityLevel: report.priorityLevel,
    };

    setActivities((prev) => [newActivity, ...prev.slice(0, 11)]);

    // Add newly detected items to Object Detection Explorer (never fabricate coordinates when GNSS is unavailable)
    const coordOrigin = report.cameraMetadata?.coordinateOrigin ?? 'unavailable';
    const hasAnchorCoords =
      coordOrigin !== 'unavailable' &&
      report.cameraMetadata?.gnssLat !== null &&
      report.cameraMetadata?.gnssLat !== undefined &&
      report.cameraMetadata?.gnssLng !== null &&
      report.cameraMetadata?.gnssLng !== undefined;

    const newDetectionRecords: ObjectDetectionRecord[] = report.detections.map((det, idx) => ({
      id: `rec-new-${Date.now()}-${idx}`,
      label: det.label,
      category: det.category,
      sector: report.title,
      mediaTitle: report.title,
      lat: det.estimatedLat ?? null,
      lng: det.estimatedLng ?? null,
      confidence: det.confidence,
      severity: det.severity,
      timestamp: report.analyzedAt,
      source: report.source,
      notes: det.notes,
      bbox: det.bbox,
      coordinateOrigin: det.coordinateOrigin ?? coordOrigin,
    }));
    setObjectRecords((prev) => [...newDetectionRecords, ...prev]);

    setMetrics((prev) => ({
      totalDetectedObjects: prev.totalDetectedObjects + totalCount,
      damagedBuildings: prev.damagedBuildings + damagedCount,
      peopleDetected: prev.peopleDetected + peopleCount,
      vehiclesDetected: prev.vehiclesDetected + vehiclesCount,
      affectedAreaSqKm: Number((prev.affectedAreaSqKm + report.affectedAreaSqKm * 0.25).toFixed(1)),
      priorityLevel:
        report.priorityLevel === 'Critical' ? 'Critical' : prev.priorityLevel,
    }));

    const timeLabel = `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}`;
    setTimeline((prev) => [
      ...prev.slice(1),
      {
        time: timeLabel,
        floodedSqKm: Number((metrics.affectedAreaSqKm + report.affectedAreaSqKm * 0.25).toFixed(1)),
        detectionsCount: metrics.totalDetectedObjects + totalCount,
        damagedCount: metrics.damagedBuildings + damagedCount,
      },
    ]);

    const sectorCoordLabel = hasAnchorCoords
      ? `${Math.abs(report.cameraMetadata!.gnssLat!).toFixed(4)}° ${report.cameraMetadata!.gnssLat! >= 0 ? 'N' : 'S'}, ${Math.abs(report.cameraMetadata!.gnssLng!).toFixed(4)}° ${report.cameraMetadata!.gnssLng! >= 0 ? 'E' : 'W'}`
      : 'Coordinates unavailable (No GNSS)';

    if (report.damageAssessments.length > 0) {
      const mappedAssessments: SectorDamageAssessment[] = report.damageAssessments.map(
        (da, idx) => ({
          id: `da-live-${Date.now()}-${idx}`,
          sectorName: da.sectorName,
          coordinates: sectorCoordLabel,
          riskLevel: da.riskLevel,
          estimatedAffectedPop: da.estimatedAffectedPop,
          damagedStructuresCount: da.damagedStructuresCount,
          peopleDetected: peopleCount,
          vehiclesStranded: vehiclesCount,
          floodDepthMeters: report.floodDepthEstimateMeters,
          explanation: da.explanation,
          recommendedAction: da.recommendedAction,
          timestamp: formattedTime,
          source: report.source,
        })
      );
      setAssessments((prev) => [...mappedAssessments, ...prev]);
    }

    if (report.recommendedActions.length > 0) {
      const mappedActions: ResponseAction[] = report.recommendedActions.map((ra, idx) => ({
        id: `ra-live-${Date.now()}-${idx}`,
        priority: ra.priority,
        actionTitle: ra.actionTitle,
        targetZone: ra.targetZone,
        resourceRequired: ra.resourceRequired,
        rationale: ra.rationale,
        status: 'Pending',
      }));
      setResponseActions((prev) => [...mappedActions, ...prev]);
    }

    if (report.detections.length > 0 && hasAnchorCoords) {
      const topDet = report.detections[0];
      const markerLat = topDet.estimatedLat ?? report.cameraMetadata!.gnssLat!;
      const markerLng = topDet.estimatedLng ?? report.cameraMetadata!.gnssLng!;
      const newMarker: GeoMarker = {
        id: `mk-live-${Date.now()}`,
        type:
          topDet.category === 'person'
            ? 'person'
            : topDet.category === 'vehicle'
              ? 'vehicle'
              : topDet.category === 'damaged_structure'
                ? 'building_damaged'
                : 'disaster_location',
        label: `${report.title} — ${topDet.label}`,
        sector: coordOrigin === 'metadata_gnss' ? 'GNSS Metadata' : 'Sample Recon',
        lat: markerLat,
        lng: markerLng,
        timestamp: report.analyzedAt,
        severity: topDet.severity,
        details: `${topDet.notes} (${report.source === 'live_ai' ? 'Live Gemini AI' : 'Simulated Dataset'} · ${coordOrigin === 'metadata_gnss' ? 'EXIF/GNSS Estimate' : 'Sample Coordinates'})`,
      };
      setMarkers((prev) => [newMarker, ...prev]);
    }

    notify(
      'Analysis Complete',
      `${totalCount} detections synced (${report.source === 'live_ai' ? 'Live Gemini AI' : 'Simulated Dataset'}).`,
      'success'
    );
  };

  const handleToggleActionStatus = (actionId: string) => {
    setResponseActions((prev) =>
      prev.map((act) => {
        if (act.id !== actionId) return act;
        const nextStatus: ResponseAction['status'] =
          act.status === 'Pending'
            ? 'Dispatched'
            : act.status === 'Dispatched'
              ? 'Completed'
              : 'Pending';
        return { ...act, status: nextStatus };
      })
    );
    notify('Dispatch Status Updated', 'Response unit status updated in assessment log.', 'info');
  };

  const handleUpdateRecommendationReview = (
    id: string,
    status: OperatorReviewStatus,
    note?: string
  ) => {
    setRecommendations((prev) =>
      prev.map((rec) =>
        rec.id === id ? { ...rec, reviewStatus: status, operatorNote: note } : rec
      )
    );
    notify(
      `Recommendation ${status}`,
      'Operator decision recorded in response log and export dossier.',
      'success'
    );
  };

  const handleAddRecommendations = (newItems: AgenticRecommendation[]) => {
    setRecommendations((prev) => [...newItems, ...prev]);
  };

  const handleDownloadCsv = () => {
    const header = [
      'RecordType',
      'LabelOrSector',
      'CategoryOrRisk',
      'Latitude',
      'Longitude',
      'ConfidenceOrDepth',
      'Source',
      'Timestamp',
      'Notes',
    ];

    const rows: string[][] = [];

    objectRecords.forEach((rec) => {
      rows.push([
        'ObjectDetection',
        rec.label,
        rec.category,
        rec.lat !== null ? String(rec.lat) : 'Unavailable (No GNSS)',
        rec.lng !== null ? String(rec.lng) : 'Unavailable (No GNSS)',
        `${Math.round(rec.confidence * 100)}%`,
        `${rec.source}:${rec.coordinateOrigin ?? 'sample_dataset'}`,
        rec.timestamp,
        rec.notes,
      ]);
    });

    assessments.forEach((a) => {
      rows.push([
        'DamageAssessment',
        a.sectorName,
        a.riskLevel,
        a.coordinates.split(',')[0]?.trim() || '',
        a.coordinates.split(',')[1]?.trim() || '',
        `${a.floodDepthMeters}m`,
        a.source,
        a.timestamp,
        a.explanation,
      ]);
    });

    const csvContent = [header, ...rows]
      .map((row) => row.map(escapeCsv).join(','))
      .join('\n');

    triggerFileDownload(
      'disasterguard_assessment_report.csv',
      csvContent,
      'text/csv;charset=utf-8;'
    );
    notify('CSV Report Downloaded', 'Saved disasterguard_assessment_report.csv.', 'success');
  };

  const handleDownloadJson = () => {
    const payload = {
      system: 'DisasterGuard AI',
      generatedAt: new Date().toISOString(),
      summaryMetrics: metrics,
      damageAssessments: assessments,
      objectDetectionRecords: objectRecords,
      geospatialMarkers: markers,
      operatorRecommendations: recommendations,
      analysisHistory: activities,
    };
    triggerFileDownload(
      'disasterguard_assessment_report.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8;'
    );
    notify('JSON Data Exported', 'Saved disasterguard_assessment_report.json.', 'success');
  };

  const handleDownloadGeoJson = () => {
    const excludedWithoutCoords = objectRecords.filter(
      (r) => r.lat === null || r.lng === null
    ).length;

    const detectionFeatures = objectRecords
      .filter((rec): rec is ObjectDetectionRecord & { lat: number; lng: number } =>
        rec.lat !== null && rec.lng !== null
      )
      .map((rec) => ({
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: [rec.lng, rec.lat],
        },
        properties: {
          featureKind: 'object_detection',
          id: rec.id,
          label: rec.label,
          category: rec.category,
          boundingBoxPct: rec.bbox ?? null,
          coordinates: { lat: rec.lat, lng: rec.lng },
          timestamp: rec.timestamp,
          severity: rec.severity,
          confidence: rec.confidence,
          source: rec.source,
          coordinateOrigin: rec.coordinateOrigin ?? 'sample_dataset',
          sector: rec.sector,
          notes: rec.notes,
        },
      }));

    const markerFeatures = markers.map((mk) => ({
      type: 'Feature' as const,
      geometry: {
        type: 'Point' as const,
        coordinates: [mk.lng, mk.lat],
      },
      properties: {
        featureKind: 'geospatial_marker',
        id: mk.id,
        label: mk.label,
        category: mk.type,
        coordinates: { lat: mk.lat, lng: mk.lng },
        timestamp: mk.timestamp,
        severity: mk.severity,
        coordinateOrigin: mk.sector === 'GNSS Metadata' ? 'metadata_gnss' : 'sample_dataset',
        details: mk.details,
      },
    }));

    const floodFeatures = INITIAL_FLOOD_ZONES.map((zone) => {
      const ring = zone.polygonCoords.map(([lat, lng]) => [lng, lat]);
      if (ring.length > 0) ring.push(ring[0]);
      return {
        type: 'Feature' as const,
        geometry: {
          type: 'Polygon' as const,
          coordinates: [ring],
        },
        properties: {
          featureKind: 'flood_zone',
          id: zone.id,
          name: zone.name,
          category: 'flood_region',
          severity: zone.severity,
          depthMeters: zone.depthMeters,
          areaSqKm: zone.areaSqKm,
          timestamp: zone.timestamp,
          coordinateOrigin: 'sample_dataset',
          details: zone.details,
        },
      };
    });

    const roadFeatures = INITIAL_ROADS.map((road) => ({
      type: 'Feature' as const,
      geometry: {
        type: 'LineString' as const,
        coordinates: road.polylineCoords.map(([lat, lng]) => [lng, lat]),
      },
      properties: {
        featureKind: 'road_corridor',
        id: road.id,
        name: road.name,
        status: road.status,
        timestamp: road.timestamp,
        coordinateOrigin: 'sample_dataset',
        reason: road.reason,
      },
    }));

    const geoJson = {
      type: 'FeatureCollection',
      metadata: {
        system: 'DisasterGuard AI',
        generatedAt: new Date().toISOString(),
        excludedRecordsWithoutCoordinates: excludedWithoutCoords,
        note: 'Records without verified or sample GNSS coordinates are omitted rather than fabricated.',
      },
      features: [
        ...detectionFeatures,
        ...markerFeatures,
        ...floodFeatures,
        ...roadFeatures,
      ],
    };

    triggerFileDownload(
      'disasterguard_detections.geojson',
      JSON.stringify(geoJson, null, 2),
      'application/geo+json;charset=utf-8;'
    );
    notify(
      'GeoJSON Exported',
      `Saved ${geoJson.features.length} GeoJSON features (${excludedWithoutCoords} non-georeferenced detections omitted).`,
      'success'
    );
  };

  const handlePrintPdf = () => {
    if (activeSection !== 'reports') {
      setActiveSection('reports');
      window.setTimeout(() => {
        window.print();
      }, 220);
    } else {
      window.print();
    }
    notify('Printable PDF Ready', 'Opened browser print / Save as PDF dialog.', 'info');
  };

  const pendingRecsCount = recommendations.filter(
    (r) => r.reviewStatus === 'Pending Review'
  ).length;

  return (
    <div className="min-h-screen flex bg-[#070D19] text-slate-100">
      <SidebarNav
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        mobileOpen={mobileMenuOpen}
        onSetMobileOpen={setMobileMenuOpen}
        pendingRecommendationsCount={pendingRecsCount}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeaderBar
          activeSection={activeSection}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSelectSection={handleSelectSection}
          demoFeedActive={demoFeedActive}
          onToggleDemoFeed={() => {
            setDemoFeedActive((v) => !v);
            notify(
              !demoFeedActive ? 'Demo Stream Enabled' : 'Demo Stream Paused',
              !demoFeedActive
                ? 'Simulating live UAV detection updates for demonstration.'
                : 'Demonstration live stream paused.',
              'info'
            );
          }}
        />

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 space-y-8">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeSection === 'overview' && (
              <OverviewDashboard
                metrics={metrics}
                timeline={timeline}
                activities={activities}
                disasterHistory={INITIAL_DISASTER_HISTORY}
                demoFeedActive={demoFeedActive}
                onNavigate={handleSelectSection}
                onInspectSample={handleInspectSample}
              />
            )}

            {activeSection === 'analysis' && (
              <MediaAnalysisPanel
                selectedSampleId={selectedSampleId}
                onSelectSampleId={setSelectedSampleId}
                latestReport={latestReport}
                onAnalysisComplete={handleAnalysisComplete}
                onNavigate={handleSelectSection}
              />
            )}

            {activeSection === 'map' && (
              <InteractiveDisasterMap
                markers={markers}
                floodZones={INITIAL_FLOOD_ZONES}
                roads={INITIAL_ROADS}
                focusCoords={mapFocusCoords}
              />
            )}

            {activeSection === 'detections' && (
              <ObjectDetectionPanel
                records={objectRecords}
                onLocateOnMap={handleLocateOnMap}
              />
            )}

            {activeSection === 'assessment' && (
              <DamageAssessmentPanel
                assessments={assessments}
                actions={responseActions}
                onToggleActionStatus={handleToggleActionStatus}
              />
            )}

            {activeSection === 'recommendations' && (
              <RecommendationsPanel
                recommendations={recommendations}
                onUpdateReview={handleUpdateRecommendationReview}
                onAddRecommendations={handleAddRecommendations}
                disasterContext={{
                  disasterType: latestReport.disasterType,
                  affectedAreaSqKm: metrics.affectedAreaSqKm,
                  peopleDetected: metrics.peopleDetected,
                  damagedBuildings: metrics.damagedBuildings,
                  summaryContext: latestReport.summary,
                }}
                onNotify={notify}
              />
            )}

            {activeSection === 'reports' && (
              <ReportsExportPanel
                metrics={metrics}
                objectRecords={objectRecords}
                markers={markers}
                assessments={assessments}
                recommendations={recommendations}
                activities={activities}
                generatedAt={lastUpdatedLabel}
                onDownloadCsv={handleDownloadCsv}
                onDownloadJson={handleDownloadJson}
                onDownloadGeoJson={handleDownloadGeoJson}
                onPrintPdf={handlePrintPdf}
              />
            )}

            {activeSection === 'about' && <AboutProjectPanel />}
          </motion.div>

          {/* Persistent Download Bar (hidden on Reports where full Download Bar is at top, and hidden when printing) */}
          {activeSection !== 'reports' && (
            <DownloadBar
              compact
              totalRecords={objectRecords.length + assessments.length + markers.length}
              lastUpdatedLabel={lastUpdatedLabel}
              onDownloadCsv={handleDownloadCsv}
              onDownloadJson={handleDownloadJson}
              onDownloadGeoJson={handleDownloadGeoJson}
              onPrintPdf={handlePrintPdf}
              onOpenReports={() => handleSelectSection('reports')}
            />
          )}
        </main>

        <footer className="no-print border-t border-slate-800/80 bg-[#070D19] py-4">
          <div className="mx-auto flex max-w-[1360px] flex-col gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <span>DisasterGuard AI · Agentic Disaster Assessment &amp; Response System</span>
            <span>
              Demonstration flood baseline data clearly separated from live Gemini AI analysis.
            </span>
          </div>
        </footer>
      </div>

      {/* Toast Notification Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="flex items-start gap-3 rounded-xl border border-slate-700 bg-[#0F1A2E] p-3.5 shadow-xl"
            >
              {toast.variant === 'success' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <Info className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1 text-xs">
                <div className="font-semibold text-white">{toast.title}</div>
                <p className="mt-0.5 text-slate-300">{toast.message}</p>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
