import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Columns2,
  Cpu,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  MapPin,
  Play,
  RefreshCw,
  Satellite,
  Sparkles,
  Upload,
} from 'lucide-react';
import { SAMPLE_DATASETS } from '../data/disasterData';
import type {
  AgentStageStatus,
  AnalysisReport,
  AnalysisSource,
  CameraMetadata,
  CoordinateOrigin,
  DetectionCategory,
  DetectionItem,
  DisasterType,
  MediaCategory,
  NavSection,
  SampleDataset,
  VideoFrameAnalysis,
} from '../types/disaster';
import { extractExifFromFile, projectDetectionToGeo } from '../utils/georef';
import { computeNonOverlappingLabelLayouts } from '../utils/labelLayout';

interface MediaAnalysisPanelProps {
  selectedSampleId: string;
  onSelectSampleId: (id: string) => void;
  latestReport: AnalysisReport;
  onAnalysisComplete: (report: AnalysisReport) => void;
  onNavigate: (section: NavSection) => void;
}

const CATEGORY_META: Record<
  DetectionCategory,
  { label: string; stroke: string; fill: string; text: string }
> = {
  person: {
    label: 'People',
    stroke: '#FBBF24',
    fill: 'rgba(251, 191, 36, 0.14)',
    text: 'text-amber-300',
  },
  damaged_structure: {
    label: 'Damaged Structures',
    stroke: '#EF4444',
    fill: 'rgba(239, 68, 68, 0.16)',
    text: 'text-red-400',
  },
  building: {
    label: 'Buildings',
    stroke: '#10B981',
    fill: 'rgba(16, 185, 129, 0.14)',
    text: 'text-emerald-400',
  },
  vehicle: {
    label: 'Vehicles',
    stroke: '#F97316',
    fill: 'rgba(249, 115, 22, 0.14)',
    text: 'text-orange-400',
  },
  flood_region: {
    label: 'Flood Regions',
    stroke: '#3B82F6',
    fill: 'rgba(59, 130, 246, 0.16)',
    text: 'text-blue-400',
  },
};

const DISASTER_TYPES: DisasterType[] = [
  'Flood Disaster',
  'Flash Flood & Mudslide',
  'Hurricane / Storm Surge',
  'Earthquake',
  'Wildfire',
];

const ANALYSIS_STEPS = [
  'Image Interpretation Agent: preprocessing frames & multi-source scale',
  'Object Detection Agent: extracting people, buildings, vehicles & hazard zones',
  'Geospatial Reasoning & Damage Agents: projecting metadata & sector impact',
  'Emergency Prioritization & Recommendation Agents: ranking response actions',
];

function formatVideoTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${secs.toFixed(1).padStart(4, '0')}`;
}

async function urlToBase64Jpeg(imageUrl: string): Promise<{ base64: string; mimeType: string }> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Unable to load image into canvas for analysis.'));
    img.src = imageUrl;
  });

  const maxW = 1280;
  const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
  return { base64: dataUrl, mimeType: 'image/jpeg' };
}

function captureVideoFrame(videoEl: HTMLVideoElement): { base64: string; mimeType: string } {
  const maxW = 1280;
  const vw = videoEl.videoWidth || 1280;
  const vh = videoEl.videoHeight || 720;
  const scale = vw > maxW ? maxW / vw : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(vw * scale);
  canvas.height = Math.round(vh * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
  return { base64: dataUrl, mimeType: 'image/jpeg' };
}

function buildSimulatedUploadReport(
  filename: string,
  mediaCategory: MediaCategory,
  disasterType: DisasterType,
  frameTimestampSec?: number
): AnalysisReport {
  const isFlood = disasterType.toLowerCase().includes('flood') || disasterType.includes('Hurricane');
  return {
    id: `sim-${Date.now()}`,
    title: filename || 'Uploaded Reconnaissance Media',
    mediaCategory,
    disasterType,
    source: 'simulated_dataset',
    analyzedAt: new Date().toISOString(),
    summary: isFlood
      ? `Simulated prototype analysis for ${filename} (${disasterType}): Detected standing floodwater across primary ground corridors, 4 potentially damaged structures, stranded vehicles, and elevated pedestrian sightings.`
      : `Simulated prototype analysis for ${filename} (${disasterType}): Identified structural anomalies, affected terrain zones, vehicles, and personnel requiring sector triage.`,
    priorityLevel: 'High',
    affectedAreaSqKm: 2.3,
    floodDepthEstimateMeters: isFlood ? 1.4 : 0,
    detections: [
      {
        id: `sim-det-1-${Date.now()}`,
        category: 'flood_region',
        label: isFlood ? 'Primary Affected Zone' : 'Primary Impact Zone',
        confidence: 0.94,
        severity: 'High',
        bbox: { x: 10, y: 42, width: 64, height: 42 },
        notes: `Simulated ${disasterType.toLowerCase()} segmentation boundary.`,
        frameTimestampSec,
      },
      {
        id: `sim-det-2-${Date.now()}`,
        category: 'damaged_structure',
        label: 'Potentially Damaged Structure (A)',
        confidence: 0.91,
        severity: 'Critical',
        bbox: { x: 26, y: 26, width: 22, height: 24 },
        notes: 'Roofline / exterior surface irregularity flagged for inspection.',
        frameTimestampSec,
      },
      {
        id: `sim-det-3-${Date.now()}`,
        category: 'building',
        label: 'Adjacent Standing Structure',
        confidence: 0.89,
        severity: 'Medium',
        bbox: { x: 56, y: 22, width: 20, height: 24 },
        notes: 'Structure appears intact above surrounding hazard perimeter.',
        frameTimestampSec,
      },
      {
        id: `sim-det-4-${Date.now()}`,
        category: 'vehicle',
        label: 'Stranded Vehicles Cluster',
        confidence: 0.88,
        severity: 'Medium',
        bbox: { x: 62, y: 64, width: 18, height: 15 },
        notes: 'Stationary vehicles near blocked corridor.',
        frameTimestampSec,
      },
      {
        id: `sim-det-5-${Date.now()}`,
        category: 'person',
        label: 'Individuals Sighted Near Perimeter',
        confidence: 0.86,
        severity: 'High',
        bbox: { x: 40, y: 54, width: 10, height: 12 },
        notes: 'Requires welfare check and safe evacuation routing.',
        frameTimestampSec,
      },
    ],
    damageAssessments: [
      {
        sectorName: `Uploaded Sector — ${filename.slice(0, 28)}`,
        riskLevel: 'High',
        estimatedAffectedPop: 64,
        damagedStructuresCount: 4,
        explanation: `Simulated prototype dataset highlights structural damage proximity alongside hazard zone overlap for ${disasterType}.`,
        recommendedAction: 'Dispatch ground reconnaissance team to verify access routes.',
      },
    ],
    recommendedActions: [
      {
        priority: 'Immediate',
        actionTitle: 'Verify Stranded Persons & Access Corridor',
        targetZone: filename,
        resourceRequired: 'Field Recon Squad · Communications Relay',
        rationale: 'Confirm evacuation path clarity before dispatching heavy equipment.',
      },
      {
        priority: 'Short-Term',
        actionTitle: 'Structural Safety Inspection',
        targetZone: 'Flagged Structures Sector',
        resourceRequired: 'Structural Assessment Unit',
        rationale: 'Determine occupancy safety for damaged buildings.',
      },
    ],
  };
}

function buildAgentPipelineStages(
  report: AnalysisReport,
  meta: CameraMetadata,
  runningStep: number | null,
  hasError: boolean
): AgentStageStatus[] {
  const isSim = report.source === 'simulated_dataset';
  const peopleCount = report.detections.filter((d) => d.category === 'person').length;
  const damagedCount = report.detections.filter((d) => d.category === 'damaged_structure').length;
  const hasGeo =
    meta.coordinateOrigin !== 'unavailable' &&
    meta.gnssLat !== null &&
    meta.gnssLat !== undefined &&
    meta.gnssLng !== null &&
    meta.gnssLng !== undefined;

  const statusFor = (stageIdx: number): AgentStageStatus['status'] => {
    if (hasError && runningStep === null) return 'error';
    if (runningStep !== null) {
      if (runningStep > stageIdx) return 'completed';
      if (runningStep === stageIdx) return 'running';
      return 'idle';
    }
    return 'completed';
  };

  return [
    {
      id: 'image_interpretation',
      name: 'Image Interpretation Agent',
      implementation: isSim ? 'simulated_fallback' : 'implemented_live',
      status: statusFor(0),
      outputSummary:
        runningStep === 0
          ? 'Evaluating imagery scale, disaster signature, and scene context...'
          : `${report.disasterType} (${report.mediaCategory.replace('_', ' ')}) · Est. ${report.affectedAreaSqKm.toFixed(1)} km² affected`,
    },
    {
      id: 'object_detection',
      name: 'Object Detection Agent',
      implementation: isSim ? 'simulated_fallback' : 'implemented_live',
      status: statusFor(1),
      outputSummary:
        runningStep !== null && runningStep <= 1
          ? 'Detecting people, intact/damaged buildings, vehicles & flood regions...'
          : `${report.detections.length} objects labeled (${peopleCount} person clusters, ${damagedCount} damaged structures)`,
    },
    {
      id: 'damage_assessment',
      name: 'Damage Assessment Agent',
      implementation: isSim ? 'simulated_fallback' : 'implemented_live',
      status: statusFor(1),
      outputSummary:
        runningStep !== null && runningStep <= 1
          ? 'Estimating flood depth & structural severity...'
          : `${report.damageAssessments.length} sector synthesis · Peak depth ${report.floodDepthEstimateMeters.toFixed(1)} m`,
    },
    {
      id: 'geospatial_reasoning',
      name: 'Geospatial Reasoning Agent',
      implementation: 'implemented_deterministic',
      status: statusFor(2),
      outputSummary: hasGeo
        ? `${meta.coordinateOrigin === 'metadata_gnss' ? 'EXIF/GNSS' : 'Sample'} anchor (${meta.gnssLat?.toFixed(4)}, ${meta.gnssLng?.toFixed(4)}) projected via pinhole camera model`
        : 'Awaiting GNSS/EXIF coordinates — pixel bounding boxes retained without fabricating GPS',
    },
    {
      id: 'emergency_prioritization',
      name: 'Emergency Prioritization Agent',
      implementation: isSim ? 'simulated_fallback' : 'implemented_deterministic',
      status: statusFor(3),
      outputSummary: `Overall Priority: ${report.priorityLevel} · ${report.detections.filter((d) => d.severity === 'Critical').length} Critical detections`,
    },
    {
      id: 'response_recommendation',
      name: 'Response Recommendation Agent',
      implementation: isSim ? 'simulated_fallback' : 'implemented_live',
      status: statusFor(3),
      outputSummary: `${report.recommendedActions.length} operator-reviewable actions generated`,
    },
  ];
}

export function MediaAnalysisPanel({
  selectedSampleId,
  onSelectSampleId,
  latestReport,
  onAnalysisComplete,
  onNavigate,
}: MediaAnalysisPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const baselineFileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaViewportRef = useRef<HTMLDivElement>(null);
  const [viewportDims, setViewportDims] = useState<{ width: number; height: number }>({
    width: 820,
    height: 461,
  });

  const activeSample =
    SAMPLE_DATASETS.find((s) => s.id === selectedSampleId) || SAMPLE_DATASETS[0];

  const [mediaCategory, setMediaCategory] = useState<MediaCategory>(activeSample.mediaCategory);
  const [disasterType, setDisasterType] = useState<DisasterType>(activeSample.disasterType);
  const [engineMode, setEngineMode] = useState<AnalysisSource>('live_ai');
  const [aiServerReady, setAiServerReady] = useState<boolean | null>(null);

  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedMimeType, setUploadedMimeType] = useState<string | null>(null);
  const [isVideo, setIsVideo] = useState(false);

  // Georeferencing & Camera Parameters
  const [showGeoConfig, setShowGeoConfig] = useState(false);
  const [gnssLatInput, setGnssLatInput] = useState<string>(String(activeSample.coordinates.lat));
  const [gnssLngInput, setGnssLngInput] = useState<string>(String(activeSample.coordinates.lng));
  const [altitudeInput, setAltitudeInput] = useState<string>('120');
  const [yawInput, setYawInput] = useState<string>('0');
  const [pitchInput, setPitchInput] = useState<string>('0');
  const [rollInput, setRollInput] = useState<string>('0');
  const [focalInput, setFocalInput] = useState<string>('24');
  const [sensorWidthInput, setSensorWidthInput] = useState<string>('36');
  const [exifStatus, setExifStatus] = useState<string>(
    'Sample demonstration coordinates preloaded'
  );
  const [coordOrigin, setCoordOrigin] = useState<CoordinateOrigin>('sample_dataset');

  // Multi-Temporal Comparison State
  const [viewMode, setViewMode] = useState<'single' | 'temporal'>('single');
  const [baselineSampleId, setBaselineSampleId] = useState<string>(SAMPLE_DATASETS[0].id);
  const [customBaselineUrl, setCustomBaselineUrl] = useState<string | null>(null);
  const [customBaselineName, setCustomBaselineName] = useState<string | null>(null);
  const [splitPct, setSplitPct] = useState<number>(50);

  // Video Frame Analysis State
  const [videoFrames, setVideoFrames] = useState<VideoFrameAnalysis[]>([]);
  const [activeVideoFrameId, setActiveVideoFrameId] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const [errorState, setErrorState] = useState<{
    title: string;
    message: string;
    status?: number;
    retryable: boolean;
  } | null>(null);
  const [analyzedMediaKey, setAnalyzedMediaKey] = useState<string>(activeSample.id);

  const [showBoxes, setShowBoxes] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<DetectionCategory | 'all'>('all');
  const [selectedDetection, setSelectedDetection] = useState<DetectionItem | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => {
        const available = Boolean(data?.aiAvailable);
        setAiServerReady(available);
        if (!available) {
          setEngineMode('simulated_dataset');
        }
      })
      .catch(() => {
        setAiServerReady(false);
        setEngineMode('simulated_dataset');
      });
  }, []);

  useEffect(() => {
    const el = mediaViewportRef.current;
    if (!el) return;

    const updateDims = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nextW = Math.round(rect.width);
        const nextH = Math.round(rect.height);
        setViewportDims((prev) =>
          prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }
        );
      }
    };

    updateDims();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateDims);
      observer.observe(el);
    }
    window.addEventListener('resize', updateDims);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateDims);
    };
  }, [viewMode, isVideo, activeVideoFrameId]);

  const currentCameraMetadata: CameraMetadata = useMemo(() => {
    const parsedLat = gnssLatInput.trim() !== '' ? Number(gnssLatInput) : null;
    const parsedLng = gnssLngInput.trim() !== '' ? Number(gnssLngInput) : null;
    const hasCoords =
      parsedLat !== null &&
      parsedLng !== null &&
      !Number.isNaN(parsedLat) &&
      !Number.isNaN(parsedLng);

    const effectiveOrigin: CoordinateOrigin = !hasCoords
      ? 'unavailable'
      : coordOrigin === 'sample_dataset'
        ? 'sample_dataset'
        : 'metadata_gnss';

    return {
      gnssLat: hasCoords ? parsedLat : null,
      gnssLng: hasCoords ? parsedLng : null,
      altitudeMeters: Number(altitudeInput) || 120,
      yawDeg: Number(yawInput) || 0,
      pitchDeg: Number(pitchInput) || 0,
      rollDeg: Number(rollInput) || 0,
      focalLengthMm: Number(focalInput) || 24,
      sensorWidthMm: Number(sensorWidthInput) || 36,
      exifDetected: coordOrigin === 'metadata_gnss',
      coordinateOrigin: effectiveOrigin,
    };
  }, [
    gnssLatInput,
    gnssLngInput,
    altitudeInput,
    yawInput,
    pitchInput,
    rollInput,
    focalInput,
    sensorWidthInput,
    coordOrigin,
  ]);

  const handleSelectSample = (sample: SampleDataset) => {
    onSelectSampleId(sample.id);
    if (uploadedPreviewUrl) {
      URL.revokeObjectURL(uploadedPreviewUrl);
    }
    setUploadedPreviewUrl(null);
    setUploadedFileName(null);
    setUploadedMimeType(null);
    setIsVideo(false);
    setVideoFrames([]);
    setActiveVideoFrameId(null);
    setMediaCategory(sample.mediaCategory);
    setDisasterType(sample.disasterType);
    setGnssLatInput(String(sample.coordinates.lat));
    setGnssLngInput(String(sample.coordinates.lng));
    setCoordOrigin('sample_dataset');
    setExifStatus('Sample demonstration coordinates preloaded');
    setErrorState(null);
    setSelectedDetection(null);
    setAnalyzedMediaKey(sample.id);
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    if (uploadedPreviewUrl) {
      URL.revokeObjectURL(uploadedPreviewUrl);
    }
    const objectUrl = URL.createObjectURL(file);
    const videoFile = file.type.startsWith('video/');
    setUploadedPreviewUrl(objectUrl);
    setUploadedFileName(file.name);
    setUploadedMimeType(file.type || (videoFile ? 'video/mp4' : 'image/jpeg'));
    setIsVideo(videoFile);
    setVideoFrames([]);
    setActiveVideoFrameId(null);
    if (videoFile) {
      setMediaCategory('drone_video');
      setGnssLatInput('');
      setGnssLngInput('');
      setCoordOrigin('unavailable');
      setExifStatus('Video uploaded — enter optional GNSS telemetry or analyze without GPS');
    } else {
      if (mediaCategory === 'drone_video') {
        setMediaCategory('drone_image');
      }
      const exif = await extractExifFromFile(file);
      if (exif.gnssLat !== undefined && exif.gnssLng !== undefined) {
        setGnssLatInput(String(exif.gnssLat));
        setGnssLngInput(String(exif.gnssLng));
        if (exif.altitudeMeters) setAltitudeInput(String(exif.altitudeMeters));
        if (exif.focalLengthMm) setFocalInput(String(exif.focalLengthMm));
        setCoordOrigin('metadata_gnss');
        setExifStatus(`EXIF GNSS extracted (${exif.gnssLat.toFixed(4)}, ${exif.gnssLng.toFixed(4)})`);
      } else {
        setGnssLatInput('');
        setGnssLngInput('');
        if (exif.focalLengthMm) setFocalInput(String(exif.focalLengthMm));
        setCoordOrigin('unavailable');
        setExifStatus(
          exif.focalLengthMm
            ? `Focal length ${exif.focalLengthMm}mm read from EXIF; no GPS tags found`
            : 'No EXIF GPS tags found — enter optional GNSS coordinates or run without coordinates'
        );
      }
    }
    setErrorState(null);
    setSelectedDetection(null);
    setAnalyzedMediaKey('');
  };

  const handleBaselineUpload = (file: File | undefined) => {
    if (!file) return;
    if (customBaselineUrl) URL.revokeObjectURL(customBaselineUrl);
    setCustomBaselineUrl(URL.createObjectURL(file));
    setCustomBaselineName(file.name);
  };

  const currentMediaKey = uploadedPreviewUrl || activeSample.id;
  const isCurrentMediaAnalyzed = analyzedMediaKey === currentMediaKey;

  const enrichReportWithGeoref = (
    rawReport: AnalysisReport,
    meta: CameraMetadata,
    frames?: VideoFrameAnalysis[]
  ): AnalysisReport => {
    const georefDetections = rawReport.detections.map((det) => {
      const projected = projectDetectionToGeo(det.bbox, meta);
      return {
        ...det,
        estimatedLat: projected.estimatedLat,
        estimatedLng: projected.estimatedLng,
        coordinateOrigin: projected.coordinateOrigin,
      };
    });

    const enriched: AnalysisReport = {
      ...rawReport,
      detections: georefDetections,
      cameraMetadata: meta,
      videoFrames: frames,
    };

    return {
      ...enriched,
      agentPipeline: buildAgentPipelineStages(enriched, meta, null, false),
    };
  };

  const analyzeSinglePayload = async (
    modeToUse: AnalysisSource,
    imagePayload: { base64: string; mimeType: string },
    title: string,
    frameTimestampSec?: number
  ): Promise<AnalysisReport> => {
    if (modeToUse === 'simulated_dataset') {
      await new Promise((r) => setTimeout(r, 700));
      const baseReport: AnalysisReport = uploadedPreviewUrl
        ? buildSimulatedUploadReport(title, mediaCategory, disasterType, frameTimestampSec)
        : {
            ...activeSample.simulatedReport,
            id: `sim-${activeSample.id}-${Date.now()}`,
            disasterType,
            mediaCategory,
            source: 'simulated_dataset',
            analyzedAt: new Date().toISOString(),
          };
      return enrichReportWithGeoref(baseReport, currentCameraMetadata);
    }

    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: imagePayload.base64,
        mimeType: imagePayload.mimeType || uploadedMimeType || 'image/jpeg',
        mediaCategory,
        disasterType,
        filename: title,
      }),
    });

    let data: Record<string, unknown> = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok) {
      const status = response.status;
      const serverErr =
        typeof data.error === 'string' && data.error.trim()
          ? data.error
          : status === 503
            ? 'Gemini AI service is temporarily unavailable (503). Please retry or use the Simulated Dataset fallback.'
            : `Live Gemini AI request failed with status ${status}.`;
      const err = new Error(serverErr) as Error & { status?: number; retryable?: boolean };
      err.status = status;
      err.retryable = status >= 500 || status === 429 || Boolean(data.retryable);
      throw err;
    }

    const aiResult = data.result as {
      summary?: string;
      priorityLevel?: AnalysisReport['priorityLevel'];
      affectedAreaSqKm?: number;
      floodDepthEstimateMeters?: number;
      detections?: DetectionItem[];
      damageAssessments?: AnalysisReport['damageAssessments'];
      recommendedActions?: AnalysisReport['recommendedActions'];
    };

    const liveReport: AnalysisReport = {
      id: `live-${Date.now()}`,
      title,
      mediaCategory,
      disasterType,
      source: 'live_ai',
      modelName: typeof data.model === 'string' ? data.model : 'gemini-4-hydrogen',
      analyzedAt:
        typeof data.analyzedAt === 'string' ? data.analyzedAt : new Date().toISOString(),
      summary: aiResult?.summary || 'Live Gemini AI analysis completed.',
      priorityLevel: aiResult?.priorityLevel || 'High',
      affectedAreaSqKm: Number(aiResult?.affectedAreaSqKm) || 1.5,
      floodDepthEstimateMeters: Number(aiResult?.floodDepthEstimateMeters) || 0,
      detections: Array.isArray(aiResult?.detections)
        ? aiResult.detections.map((d) => ({ ...d, frameTimestampSec }))
        : [],
      damageAssessments: Array.isArray(aiResult?.damageAssessments)
        ? aiResult.damageAssessments
        : [],
      recommendedActions: Array.isArray(aiResult?.recommendedActions)
        ? aiResult.recommendedActions
        : [],
    };

    return enrichReportWithGeoref(liveReport, currentCameraMetadata);
  };

  const runAnalysis = async (forcedMode?: AnalysisSource) => {
    const modeToUse = forcedMode ?? engineMode;
    setErrorState(null);
    setIsAnalyzing(true);
    setProgressStep(0);
    setProgressPct(18);
    setSelectedDetection(null);

    const stepTimer1 = window.setTimeout(() => {
      setProgressStep(1);
      setProgressPct(45);
    }, 350);
    const stepTimer2 = window.setTimeout(() => {
      setProgressStep(2);
      setProgressPct(72);
    }, 800);

    try {
      let imagePayload: { base64: string; mimeType: string };
      let frameTs: number | undefined;
      if (uploadedPreviewUrl && isVideo && videoRef.current) {
        frameTs = Number(videoRef.current.currentTime.toFixed(1));
        imagePayload = captureVideoFrame(videoRef.current);
      } else if (modeToUse === 'simulated_dataset') {
        imagePayload = { base64: '', mimeType: 'image/jpeg' };
      } else {
        const targetUrl = uploadedPreviewUrl || activeSample.imageUrl;
        imagePayload = await urlToBase64Jpeg(targetUrl);
      }

      const report = await analyzeSinglePayload(
        modeToUse,
        imagePayload,
        uploadedFileName || activeSample.title,
        frameTs
      );

      setProgressStep(3);
      setProgressPct(100);

      if (isVideo && uploadedPreviewUrl && imagePayload.base64) {
        const frameEntry: VideoFrameAnalysis = {
          id: `vf-${Date.now()}`,
          timestampSec: frameTs ?? 0,
          timestampLabel: formatVideoTimestamp(frameTs ?? 0),
          snapshotUrl: imagePayload.base64,
          source: report.source,
          summary: report.summary,
          detections: report.detections,
        };
        const updatedFrames = [frameEntry, ...videoFrames.slice(0, 5)];
        setVideoFrames(updatedFrames);
        setActiveVideoFrameId(frameEntry.id);
        report.videoFrames = updatedFrames;
      }

      setAnalyzedMediaKey(currentMediaKey);
      onAnalysisComplete(report);
    } catch (err: unknown) {
      const eObj = err as Error & { status?: number; retryable?: boolean };
      const status = eObj?.status ?? 503;
      const title =
        status === 503
          ? 'Gemini AI Temporarily Unavailable (503)'
          : status === 429
            ? 'Gemini AI Rate Limit Reached (429)'
            : status === 504
              ? 'Gemini AI Request Timed Out (504)'
              : 'Live AI Analysis Failed';
      setErrorState({
        title,
        message:
          eObj?.message ||
          'Network or temporary service interruption while reaching the AI server. Your uploaded media has been preserved.',
        status,
        retryable: eObj?.retryable ?? true,
      });
    } finally {
      window.clearTimeout(stepTimer1);
      window.clearTimeout(stepTimer2);
      setIsAnalyzing(false);
    }
  };

  const runMultiKeyframeVideoAnalysis = async () => {
    if (!videoRef.current || !uploadedPreviewUrl) return;
    const videoEl = videoRef.current;
    const modeToUse = engineMode;

    setErrorState(null);
    setIsAnalyzing(true);
    setProgressStep(0);
    setProgressPct(15);

    try {
      const duration =
        Number.isFinite(videoEl.duration) && videoEl.duration > 0 ? videoEl.duration : 6;
      const sampleTimes = [
        Number((duration * 0.15).toFixed(1)),
        Number((duration * 0.5).toFixed(1)),
        Number((duration * 0.85).toFixed(1)),
      ];

      const collectedFrames: VideoFrameAnalysis[] = [];
      let latestFrameReport: AnalysisReport | null = null;

      for (let idx = 0; idx < sampleTimes.length; idx++) {
        const ts = sampleTimes[idx];
        setProgressStep(Math.min(3, idx));
        setProgressPct(Math.round(((idx + 1) / sampleTimes.length) * 90));

        await new Promise<void>((resolve) => {
          const onSeeked = () => {
            videoEl.removeEventListener('seeked', onSeeked);
            resolve();
          };
          videoEl.addEventListener('seeked', onSeeked, { once: true });
          videoEl.currentTime = ts;
          window.setTimeout(() => {
            videoEl.removeEventListener('seeked', onSeeked);
            resolve();
          }, 500);
        });

        const payload = captureVideoFrame(videoEl);
        const frameReport = await analyzeSinglePayload(
          modeToUse,
          payload,
          `${uploadedFileName || 'Drone Video'} @ ${formatVideoTimestamp(ts)}`,
          ts
        );

        latestFrameReport = frameReport;
        collectedFrames.push({
          id: `vf-${Date.now()}-${idx}`,
          timestampSec: ts,
          timestampLabel: formatVideoTimestamp(ts),
          snapshotUrl: payload.base64,
          source: frameReport.source,
          summary: frameReport.summary,
          detections: frameReport.detections,
        });
      }

      setVideoFrames(collectedFrames);
      setActiveVideoFrameId(collectedFrames[0]?.id ?? null);
      setProgressStep(3);
      setProgressPct(100);

      if (latestFrameReport) {
        const mergedDetections = collectedFrames.flatMap((f) => f.detections);
        const mergedReport: AnalysisReport = {
          ...latestFrameReport,
          title: uploadedFileName || 'Drone Video Multi-Frame Analysis',
          detections: mergedDetections,
          videoFrames: collectedFrames,
        };
        mergedReport.agentPipeline = buildAgentPipelineStages(
          mergedReport,
          currentCameraMetadata,
          null,
          false
        );
        setAnalyzedMediaKey(currentMediaKey);
        onAnalysisComplete(mergedReport);
      }
    } catch (err: unknown) {
      const eObj = err as Error & { status?: number };
      setErrorState({
        title:
          eObj?.status === 503
            ? 'Gemini AI Temporarily Unavailable (503)'
            : 'Video Keyframe Analysis Failed',
        message:
          eObj?.message ||
          'Unable to complete multi-frame video analysis. Your video remains loaded — retry or run Simulated Video Annotations.',
        status: eObj?.status ?? 503,
        retryable: true,
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const activeMediaUrl = uploadedPreviewUrl || activeSample.imageUrl;
  const activeVideoFrame =
    isVideo && activeVideoFrameId
      ? videoFrames.find((f) => f.id === activeVideoFrameId) ?? null
      : null;

  const displayedDetections = activeVideoFrame
    ? activeVideoFrame.detections
    : latestReport.detections;

  const filteredDetections = useMemo(
    () =>
      categoryFilter === 'all'
        ? displayedDetections
        : displayedDetections.filter((d) => d.category === categoryFilter),
    [categoryFilter, displayedDetections]
  );

  const labelLayouts = useMemo(
    () => computeNonOverlappingLabelLayouts(filteredDetections, viewportDims),
    [filteredDetections, viewportDims]
  );

  const countByCategory = (cat: DetectionCategory) =>
    displayedDetections.filter((d) => d.category === cat).length;

  const agentStages = useMemo(
    () =>
      buildAgentPipelineStages(
        latestReport,
        currentCameraMetadata,
        isAnalyzing ? progressStep : null,
        Boolean(errorState)
      ),
    [latestReport, currentCameraMetadata, isAnalyzing, progressStep, errorState]
  );

  const baselineSample =
    SAMPLE_DATASETS.find((s) => s.id === baselineSampleId) || SAMPLE_DATASETS[0];
  const baselineImageUrl = customBaselineUrl || baselineSample.imageUrl;
  const baselineTitle = customBaselineName || `${baselineSample.title} (T1 Baseline)`;

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400">
            Multi-Source Satellite, UAV Imagery, EXIF/GNSS Georeferencing &amp; Annotated Video Pipeline
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Image &amp; Video Analysis
          </h1>
        </div>

        {/* Clear Real AI vs Simulated Engine Status */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {engineMode === 'live_ai' ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-medium text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              Engine: Live Gemini AI
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0F1A2E] px-3 py-1.5 font-medium text-slate-300">
              <Cpu className="h-3.5 w-3.5 text-orange-400" />
              Engine: Simulated Prototype Dataset
            </span>
          )}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Control Column */}
        <div className="space-y-5 lg:col-span-4">
          {/* Upload Dropzone & Controls */}
          <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-5 space-y-4">
            <h2 className="font-display text-sm font-semibold text-white">
              1. Upload Multi-Source Media
            </h2>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileChange(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className="cursor-pointer rounded-lg border border-dashed border-slate-700 bg-[#0B1324] px-4 py-5 text-center transition-colors hover:border-orange-500/70 hover:bg-[#101C33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <Upload className="mx-auto h-6 w-6 text-orange-400" aria-hidden="true" />
              <p className="mt-2 text-xs font-semibold text-slate-100">
                {uploadedFileName
                  ? uploadedFileName
                  : 'Drop satellite image, drone photo, or drone video'}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                JPG (auto EXIF GPS read), PNG, WebP, MP4, WebM
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                className="sr-only"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
            </div>

            {/* Media Category Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                Media Source Type
              </label>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#0B1324] p-1 border border-slate-800">
                {[
                  { id: 'satellite_image' as const, label: 'Satellite', Icon: Satellite },
                  { id: 'drone_image' as const, label: 'Drone Img', Icon: ImageIcon },
                  { id: 'drone_video' as const, label: 'Drone Video', Icon: Film },
                ].map(({ id, label, Icon }) => {
                  const active = mediaCategory === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setMediaCategory(id)}
                      className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#192A4A] text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Disaster Type Dropdown */}
            <div className="space-y-1.5">
              <label
                htmlFor="disaster-type-select"
                className="block text-xs font-medium text-slate-300"
              >
                Disaster Scenario Type
              </label>
              <select
                id="disaster-type-select"
                value={disasterType}
                onChange={(e) => setDisasterType(e.target.value as DisasterType)}
                className="w-full rounded-lg border border-slate-700 bg-[#0B1324] px-3 py-2 text-xs font-medium text-white focus:border-orange-500 focus:outline-none"
              >
                {DISASTER_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            {/* Optional Georeferencing & Camera Parameters */}
            <div className="rounded-lg border border-slate-800 bg-[#0B1324]">
              <button
                type="button"
                onClick={() => setShowGeoConfig((v) => !v)}
                className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-medium text-slate-200 hover:text-white"
              >
                <span className="inline-flex items-center gap-2">
                  <Camera className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span>Georeferencing &amp; Camera Metadata</span>
                </span>
                {showGeoConfig ? (
                  <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>

              <div className="border-t border-slate-800/70 px-3 py-2 text-[11px] text-slate-400">
                <span
                  className={
                    currentCameraMetadata.coordinateOrigin === 'metadata_gnss'
                      ? 'text-emerald-400 font-medium'
                      : currentCameraMetadata.coordinateOrigin === 'sample_dataset'
                        ? 'text-amber-300 font-medium'
                        : 'text-slate-400'
                  }
                >
                  {exifStatus}
                </span>
              </div>

              {showGeoConfig && (
                <div className="space-y-3 border-t border-slate-800 p-3 text-[11px]">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-slate-400">GNSS Latitude</span>
                      <input
                        type="number"
                        step="0.0001"
                        placeholder="Optional (e.g. 29.7584)"
                        value={gnssLatInput}
                        onChange={(e) => {
                          setGnssLatInput(e.target.value);
                          setCoordOrigin(e.target.value ? 'metadata_gnss' : 'unavailable');
                        }}
                        className="w-full rounded border border-slate-700 bg-[#070D19] px-2 py-1 font-mono text-white focus:border-orange-500 focus:outline-none"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">GNSS Longitude</span>
                      <input
                        type="number"
                        step="0.0001"
                        placeholder="Optional (e.g. -95.3652)"
                        value={gnssLngInput}
                        onChange={(e) => {
                          setGnssLngInput(e.target.value);
                          setCoordOrigin(e.target.value ? 'metadata_gnss' : 'unavailable');
                        }}
                        className="w-full rounded border border-slate-700 bg-[#070D19] px-2 py-1 font-mono text-white focus:border-orange-500 focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    <label className="space-y-1">
                      <span className="text-slate-400">Alt (m)</span>
                      <input
                        type="number"
                        value={altitudeInput}
                        onChange={(e) => setAltitudeInput(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#070D19] px-1.5 py-1 font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Yaw (°)</span>
                      <input
                        type="number"
                        value={yawInput}
                        onChange={(e) => setYawInput(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#070D19] px-1.5 py-1 font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Pitch (°)</span>
                      <input
                        type="number"
                        value={pitchInput}
                        onChange={(e) => setPitchInput(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#070D19] px-1.5 py-1 font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Roll (°)</span>
                      <input
                        type="number"
                        value={rollInput}
                        onChange={(e) => setRollInput(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#070D19] px-1.5 py-1 font-mono text-white"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-slate-400">Focal Length (mm)</span>
                      <input
                        type="number"
                        value={focalInput}
                        onChange={(e) => setFocalInput(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#070D19] px-2 py-1 font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Sensor Width (mm)</span>
                      <input
                        type="number"
                        value={sensorWidthInput}
                        onChange={(e) => setSensorWidthInput(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-[#070D19] px-2 py-1 font-mono text-white"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Detection Mode */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">
                Detection Mode
              </label>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#0B1324] p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setEngineMode('live_ai')}
                  className={`rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    engineMode === 'live_ai'
                      ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Live Gemini AI
                </button>
                <button
                  type="button"
                  onClick={() => setEngineMode('simulated_dataset')}
                  className={`rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    engineMode === 'simulated_dataset'
                      ? 'bg-orange-600/25 text-orange-300 border border-orange-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Simulated Dataset
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                {aiServerReady === false
                  ? 'Server API key not active — Simulated Dataset ready, or configure GEMINI_API_KEY.'
                  : engineMode === 'live_ai'
                    ? 'Sends media frame to server-side Gemini multimodal vision.'
                    : 'Runs reproducible prototype detection dataset for demonstration.'}
              </p>
            </div>

            {/* Primary Analyze Buttons */}
            <div className="space-y-2">
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => runAnalysis()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-500 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isAnalyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                <span>
                  {isAnalyzing
                    ? 'Analyzing Media...'
                    : isVideo
                      ? 'Analyze Current Video Frame'
                      : 'Analyze Media'}
                </span>
              </button>

              {isVideo && uploadedPreviewUrl && (
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={runMultiKeyframeVideoAnalysis}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 disabled:opacity-60"
                >
                  <Film className="h-3.5 w-3.5" />
                  <span>Sample &amp; Annotate 3 Keyframes</span>
                </button>
              )}
            </div>

            {/* Analysis Progress Indicator */}
            {isAnalyzing && (
              <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0B1324] p-3">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-medium text-orange-300">
                    {ANALYSIS_STEPS[progressStep]}
                  </span>
                  <span className="font-mono text-slate-300 tabular-nums shrink-0">
                    {progressPct}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-orange-500 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Graceful 503 / Failure Alert + Retry + Clearly Labeled Simulated Fallback */}
            {errorState && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/40 bg-red-500/10 p-3.5 text-xs text-red-100 space-y-2.5"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold text-white">{errorState.title}</div>
                    <p className="leading-relaxed text-red-200">{errorState.message}</p>
                    {uploadedFileName && (
                      <p className="text-[11px] text-slate-300">
                        Uploaded file preserved: <span className="font-semibold">{uploadedFileName}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => {
                      setEngineMode('live_ai');
                      runAnalysis('live_ai');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Live AI
                  </button>

                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => {
                      setEngineMode('simulated_dataset');
                      runAnalysis('simulated_dataset');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-60"
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    Run Simulated Data Fallback
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sample Flood Datasets */}
          <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-white">
                2. Sample Flood Datasets
              </h2>
              <span className="font-mono text-[10px] text-amber-300">Sample Demo Data</span>
            </div>
            <div className="space-y-2">
              {SAMPLE_DATASETS.map((sample) => {
                const isSelected = !uploadedPreviewUrl && activeSample.id === sample.id;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleSelectSample(sample)}
                    className={`flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors ${
                      isSelected
                        ? 'border-orange-500/70 bg-[#172642]'
                        : 'border-slate-800 bg-[#0B1324] hover:border-slate-700'
                    }`}
                  >
                    <img
                      src={sample.imageUrl}
                      alt={sample.title}
                      referrerPolicy="no-referrer"
                      className="h-12 w-20 rounded object-cover shrink-0 bg-slate-900"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-slate-100">
                        {sample.title}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {sample.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Inspection Viewport */}
        <div className="space-y-5 lg:col-span-8">
          {/* Source Attribution & View Mode Bar */}
          <div
            className={`flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
              !isCurrentMediaAnalyzed
                ? 'border-slate-700 bg-[#0F1A2E]'
                : latestReport.source === 'live_ai'
                  ? 'border-emerald-500/35 bg-emerald-500/10'
                  : 'border-amber-500/35 bg-amber-500/10'
            }`}
          >
            <div className="flex items-center gap-2.5 text-xs">
              {!isCurrentMediaAnalyzed ? (
                <Upload className="h-4 w-4 text-orange-400 shrink-0" />
              ) : latestReport.source === 'live_ai' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : (
                <Cpu className="h-4 w-4 text-amber-300 shrink-0" />
              )}
              <div>
                {!isCurrentMediaAnalyzed ? (
                  <>
                    <span className="font-semibold text-white">
                      {errorState
                        ? 'AI Analysis Unavailable — Uploaded Media Preserved'
                        : 'Uploaded Media Ready for Analysis'}
                    </span>
                    <span className="mx-2 text-slate-500">·</span>
                    <span className="text-slate-300">
                      {uploadedFileName || activeSample.title}
                    </span>
                  </>
                ) : (
                  <>
                    <span
                      className={`font-semibold ${
                        latestReport.source === 'live_ai' ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {latestReport.source === 'live_ai'
                        ? `REAL AI ANALYSIS · Gemini (${latestReport.modelName || 'gemini-4-hydrogen'})`
                        : 'SIMULATED DATA · Prototype Demonstration Dataset'}
                    </span>
                    <span className="mx-2 text-slate-500">·</span>
                    <span className="text-slate-200">{latestReport.title}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isVideo && (
                <button
                  type="button"
                  onClick={() =>
                    setViewMode((m) => (m === 'single' ? 'temporal' : 'single'))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    viewMode === 'temporal'
                      ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                      : 'border-slate-700 bg-[#0B1324] text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  {viewMode === 'temporal' ? 'Single View' : 'Multi-Temporal'}
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowBoxes((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#0B1324] px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
              >
                {showBoxes ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showBoxes ? 'Hide Boxes' : 'Show Boxes'}
              </button>

              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#0B1324] px-2.5 py-1 text-xs font-medium text-orange-300 hover:bg-slate-800 whitespace-nowrap"
              >
                <MapPin className="h-3.5 w-3.5" />
                View on Map
              </button>
            </div>
          </div>

          {/* Media + Bounding Box Viewport (or Multi-Temporal Split View) */}
          <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] overflow-hidden">
            {viewMode === 'temporal' && !isVideo ? (
              <div className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-white">
                      Multi-Temporal Comparison (T1 Baseline vs. T2 Assessment)
                    </span>
                    <span className="ml-2 text-[11px] text-amber-300">
                      {customBaselineUrl ? 'User Baseline Upload' : 'Sample Demonstration Baseline'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Select T1 Baseline Dataset"
                      value={baselineSampleId}
                      onChange={(e) => {
                        setBaselineSampleId(e.target.value);
                        setCustomBaselineUrl(null);
                        setCustomBaselineName(null);
                      }}
                      className="rounded border border-slate-700 bg-[#0B1324] px-2 py-1 text-[11px] text-slate-200"
                    >
                      {SAMPLE_DATASETS.map((s) => (
                        <option key={s.id} value={s.id}>
                          T1: {s.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => baselineFileRef.current?.click()}
                      className="rounded border border-slate-700 bg-[#0B1324] px-2.5 py-1 text-[11px] text-sky-300 hover:border-sky-500/50"
                    >
                      Upload T1 Image
                    </button>
                    <input
                      ref={baselineFileRef}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => handleBaselineUpload(e.target.files?.[0])}
                    />
                  </div>
                </div>

                {/* Split Overlay */}
                <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#060B14]">
                  <img
                    src={activeMediaUrl}
                    alt="Post-event assessment frame"
                    className="h-full w-full object-cover"
                  />
                  <div
                    className="absolute inset-y-0 left-0 overflow-hidden"
                    style={{ width: `${splitPct}%` }}
                  >
                    <img
                      src={baselineImageUrl}
                      alt={baselineTitle}
                      className="h-full w-full max-w-none object-cover"
                      style={{ width: '100%', height: '100%' }}
                    />
                  </div>
                  <div
                    className="absolute inset-y-0 w-0.5 bg-orange-400 shadow-[0_0_8px_rgba(249,115,22,0.8)]"
                    style={{ left: `${splitPct}%` }}
                  />
                  <div className="absolute left-3 top-3 rounded bg-[#070D19]/85 px-2 py-1 text-[11px] font-mono text-sky-300">
                    T1: {baselineTitle.slice(0, 32)}
                  </div>
                  <div className="absolute right-3 top-3 rounded bg-[#070D19]/85 px-2 py-1 text-[11px] font-mono text-orange-300">
                    T2: {uploadedFileName || activeSample.title}
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className="text-slate-400 whitespace-nowrap">Split Slider:</span>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={splitPct}
                    onChange={(e) => setSplitPct(Number(e.target.value))}
                    aria-label="Multi-temporal image comparison slider"
                    className="w-full accent-orange-500"
                  />
                  <span className="font-mono text-slate-300 tabular-nums w-10 text-right">
                    {splitPct}%
                  </span>
                </div>
              </div>
            ) : (
              <div ref={mediaViewportRef} className="relative aspect-video w-full bg-[#060B14]">
                {activeVideoFrame ? (
                  <img
                    src={activeVideoFrame.snapshotUrl}
                    alt={`Annotated video frame at ${activeVideoFrame.timestampLabel}`}
                    className="h-full w-full object-contain"
                  />
                ) : isVideo && uploadedPreviewUrl ? (
                  <video
                    ref={videoRef}
                    src={uploadedPreviewUrl}
                    controls
                    playsInline
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <img
                    src={activeMediaUrl}
                    alt={uploadedFileName || latestReport.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                )}

                {activeVideoFrame && (
                  <div className="absolute left-3 top-3 z-10 inline-flex items-center gap-2 rounded-md border border-slate-700 bg-[#070D19]/90 px-2.5 py-1 text-[11px] font-mono text-sky-300">
                    <Clock className="h-3 w-3" />
                    <span>
                      Frame @ {activeVideoFrame.timestampLabel} ·{' '}
                      {activeVideoFrame.source === 'live_ai'
                        ? 'REAL AI ANNOTATIONS'
                        : 'SIMULATED VIDEO ANNOTATIONS'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveVideoFrameId(null)}
                      className="ml-1 text-orange-400 underline hover:text-orange-300"
                    >
                      Live Video
                    </button>
                  </div>
                )}

                {/* Loading Overlay */}
                {isAnalyzing && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#070D19]/75 backdrop-blur-xs px-4 text-center">
                    <Loader2 className="h-8 w-8 animate-spin text-orange-400" />
                    <p className="mt-3 font-display text-sm font-semibold text-white">
                      {engineMode === 'live_ai'
                        ? 'Running Live Gemini AI Vision Analysis...'
                        : 'Running Simulated Prototype Dataset...'}
                    </p>
                    <p className="mt-1 text-xs text-slate-300">{ANALYSIS_STEPS[progressStep]}</p>
                  </div>
                )}

                {/* SVG Detection Bounding Boxes + Leader Lines + Collision-Free Labels */}
                {showBoxes &&
                  (activeVideoFrame || (isCurrentMediaAnalyzed && (!isVideo || videoFrames.length > 0))) &&
                  !isAnalyzing && (
                    <>
                      <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        className={`absolute inset-0 h-full w-full ${
                          isVideo && !activeVideoFrame ? 'pointer-events-none' : ''
                        }`}
                      >
                        {labelLayouts.map((layout) => {
                          const det = layout.detection;
                          const meta = CATEGORY_META[det.category] || CATEGORY_META.building;
                          const isSelected = selectedDetection?.id === det.id;
                          return (
                            <g
                              key={det.id}
                              className={isVideo && !activeVideoFrame ? '' : 'cursor-pointer'}
                              onClick={() =>
                                (!isVideo || Boolean(activeVideoFrame)) && setSelectedDetection(det)
                              }
                            >
                              <rect
                                x={det.bbox.x}
                                y={det.bbox.y}
                                width={det.bbox.width}
                                height={det.bbox.height}
                                fill={meta.fill}
                                stroke={meta.stroke}
                                strokeWidth={isSelected ? '0.65' : '0.38'}
                                strokeDasharray={
                                  det.category === 'flood_region' ? '1.2 0.8' : undefined
                                }
                              />
                              {layout.wasRepositioned && (
                                <>
                                  <line
                                    x1={layout.anchorX}
                                    y1={layout.anchorY}
                                    x2={layout.labelAnchorX}
                                    y2={layout.labelAnchorY}
                                    stroke="#050B16"
                                    strokeWidth="0.52"
                                    strokeDasharray="0.7 0.5"
                                    opacity="0.7"
                                  />
                                  <line
                                    x1={layout.anchorX}
                                    y1={layout.anchorY}
                                    x2={layout.labelAnchorX}
                                    y2={layout.labelAnchorY}
                                    stroke={meta.stroke}
                                    strokeWidth="0.28"
                                    strokeDasharray="0.7 0.5"
                                    opacity="0.95"
                                  />
                                </>
                              )}
                            </g>
                          );
                        })}
                      </svg>

                      {/* Non-overlapping HTML Label Layer */}
                      <div className="pointer-events-none absolute inset-0 overflow-hidden">
                        {labelLayouts.map((layout) => {
                          const det = layout.detection;
                          const meta = CATEGORY_META[det.category] || CATEGORY_META.building;
                          const isSelected = selectedDetection?.id === det.id;
                          const interactive = !isVideo || Boolean(activeVideoFrame);
                          const isRightAligned = layout.alignSide === 'right';
                          const positionStyle = isRightAligned
                            ? {
                                right: `${Math.max(0.8, 100 - (layout.xPct + layout.widthPct))}%`,
                                maxWidth: `${Math.max(18, layout.xPct + layout.widthPct - 0.8)}%`,
                              }
                            : {
                                left: `${layout.xPct}%`,
                                maxWidth: `${Math.max(18, 99.2 - layout.xPct)}%`,
                              };

                          return (
                            <button
                              key={`lbl-${det.id}`}
                              type="button"
                              disabled={!interactive}
                              onClick={() => interactive && setSelectedDetection(det)}
                              style={{
                                ...positionStyle,
                                top: `${layout.yPct}%`,
                                fontSize: `${layout.fontSizePx}px`,
                                borderColor: meta.stroke,
                              }}
                              className={`absolute inline-flex items-center gap-1.5 rounded-md border bg-[#050B16]/95 px-1.5 py-0.5 leading-tight shadow-[0_4px_12px_rgba(0,0,0,0.8)] backdrop-blur-[3px] whitespace-nowrap transition-transform ${
                                interactive ? 'pointer-events-auto cursor-pointer hover:scale-[1.03]' : 'pointer-events-none'
                              } ${isSelected ? 'z-20 ring-1 ring-white/90' : 'z-10'}`}
                            >
                              <span
                                className="h-2 w-2 rounded-full shrink-0"
                                style={{ backgroundColor: meta.stroke }}
                              />
                              <span className="truncate font-semibold text-slate-50">
                                {layout.labelText}
                              </span>
                              <span
                                className={`shrink-0 rounded bg-slate-900/95 px-1 py-0.5 font-mono font-bold tabular-nums ${meta.text}`}
                              >
                                {layout.confidenceText}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
              </div>
            )}

            {/* Analyzed Video Keyframes Strip */}
            {videoFrames.length > 0 && (
              <div className="border-t border-slate-800/90 bg-[#09101E] px-4 py-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">
                    Annotated Video Keyframes ({videoFrames.length})
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Click a frame to inspect bounding boxes &amp; timestamped labels
                  </span>
                </div>
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {videoFrames.map((frame) => {
                    const isActive = activeVideoFrameId === frame.id;
                    return (
                      <button
                        key={frame.id}
                        type="button"
                        onClick={() => setActiveVideoFrameId(frame.id)}
                        className={`shrink-0 rounded-lg border p-1.5 text-left transition-colors ${
                          isActive
                            ? 'border-orange-500 bg-[#152440]'
                            : 'border-slate-800 bg-[#0B1324] hover:border-slate-600'
                        }`}
                      >
                        <img
                          src={frame.snapshotUrl}
                          alt={`Frame ${frame.timestampLabel}`}
                          className="h-14 w-24 rounded object-cover"
                        />
                        <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-mono">
                          <span className="text-sky-300">{frame.timestampLabel}</span>
                          <span className="text-slate-400">{frame.detections.length} obj</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Category Filter Strip */}
            <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800/90 bg-[#0B1324] px-4 py-2.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  categoryFilter === 'all'
                    ? 'bg-[#192A4A] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All ({isCurrentMediaAnalyzed || activeVideoFrame ? displayedDetections.length : 0})
              </button>
              {(Object.keys(CATEGORY_META) as DetectionCategory[]).map((cat) => {
                const meta = CATEGORY_META[cat];
                const count =
                  isCurrentMediaAnalyzed || activeVideoFrame ? countByCategory(cat) : 0;
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#192A4A] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: meta.stroke }}
                    />
                    <span>
                      {meta.label} ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Summary & Detection List */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-5 md:col-span-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-white">
                  Situation Summary
                </h3>
                {isCurrentMediaAnalyzed ? (
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      latestReport.source === 'live_ai' ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {latestReport.source === 'live_ai' ? 'REAL AI ANALYSIS' : 'SIMULATED DATA'}
                  </span>
                ) : (
                  <span className="font-mono text-[11px] font-semibold text-slate-400">
                    {errorState ? 'ANALYSIS FAILED' : 'AWAITING ANALYSIS'}
                  </span>
                )}
              </div>

              {isCurrentMediaAnalyzed ? (
                <>
                  <p className="text-xs leading-relaxed text-slate-300">
                    {activeVideoFrame ? activeVideoFrame.summary : latestReport.summary}
                  </p>
                  <div className="grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-3 text-xs">
                    <div>
                      <div className="text-slate-400">Affected Area</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-white tabular-nums">
                        {latestReport.affectedAreaSqKm.toFixed(1)} km²
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Est. Peak Depth</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-sky-400 tabular-nums">
                        {latestReport.floodDepthEstimateMeters.toFixed(1)} m
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-xs leading-relaxed text-slate-400">
                  {errorState
                    ? 'The live Gemini AI request could not complete. Your uploaded image or video remains ready — click Retry Live AI or run the clearly labeled Simulated Data Fallback.'
                    : 'Click Analyze Media to run the 6-agent vision and georeferencing pipeline on the loaded media.'}
                </p>
              )}

              <button
                type="button"
                onClick={() => onNavigate('assessment')}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1324] px-3 py-2 text-xs font-semibold text-slate-100 hover:border-orange-500/60 transition-colors"
              >
                <Layers className="h-3.5 w-3.5 text-orange-400" />
                Open Full Damage Assessment
              </button>
            </div>

            <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-5 md:col-span-7">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-white">
                  Detected Objects &amp; Georeferenced Estimates
                </h3>
                <span className="text-[11px] text-slate-400">
                  {!isCurrentMediaAnalyzed && !activeVideoFrame
                    ? 'No results for current media yet'
                    : latestReport.source === 'live_ai'
                      ? 'REAL AI ANALYSIS'
                      : 'SIMULATED DATA'}
                </span>
              </div>

              {isCurrentMediaAnalyzed || activeVideoFrame ? (
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                  {filteredDetections.map((det) => {
                    const meta = CATEGORY_META[det.category] || CATEGORY_META.building;
                    const isSelected = selectedDetection?.id === det.id;
                    const projected =
                      det.estimatedLat !== undefined
                        ? {
                            estimatedLat: det.estimatedLat,
                            estimatedLng: det.estimatedLng,
                            coordinateOrigin: det.coordinateOrigin || currentCameraMetadata.coordinateOrigin,
                          }
                        : projectDetectionToGeo(det.bbox, currentCameraMetadata);

                    return (
                      <button
                        key={det.id}
                        type="button"
                        onClick={() => setSelectedDetection(det)}
                        className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                          isSelected
                            ? 'border-orange-500/70 bg-[#172642]'
                            : 'border-slate-800/80 bg-[#0B1324] hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-100">{det.label}</span>
                          <span className={`font-mono font-medium tabular-nums ${meta.text}`}>
                            {Math.round(det.confidence * 100)}% · {det.severity}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-400">{det.notes}</p>
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                          {projected.estimatedLat !== null &&
                          projected.estimatedLat !== undefined &&
                          projected.estimatedLng !== null &&
                          projected.estimatedLng !== undefined ? (
                            <span className="text-sky-300 tabular-nums">
                              Est. {projected.estimatedLat.toFixed(5)}°,{' '}
                              {projected.estimatedLng.toFixed(5)}° (
                              {projected.coordinateOrigin === 'metadata_gnss'
                                ? 'EXIF/GNSS Metadata'
                                : 'Sample Demo'}
                              )
                            </span>
                          ) : (
                            <span className="text-slate-500">
                              Coordinates unavailable (no GNSS metadata)
                            </span>
                          )}
                          {det.frameTimestampSec !== undefined && (
                            <span className="text-amber-300">
                              Frame @ {formatVideoTimestamp(det.frameTimestampSec)}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-4 rounded-lg border border-dashed border-slate-800 bg-[#0B1324] p-6 text-center text-xs text-slate-400">
                  {errorState
                    ? 'Analysis unavailable for this media. Use Retry Live AI or Simulated Data Fallback.'
                    : 'Ready to scan uploaded media. Click Analyze Media to generate detections.'}
                </div>
              )}
            </div>
          </div>

          {/* 6-Agent Logical AI Pipeline Status */}
          <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-5 space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-orange-400" />
                <h3 className="font-display text-sm font-semibold text-white">
                  Agentic AI Execution Pipeline (6 Logical Agents)
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">
                Explicit separation of live AI, deterministic georeferencing &amp; simulated fallback
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {agentStages.map((stage, i) => (
                <div
                  key={stage.id}
                  className="rounded-lg border border-slate-800 bg-[#0B1324] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono text-slate-400">0{i + 1}</span>
                    <span
                      className={`font-semibold ${
                        stage.implementation === 'implemented_live'
                          ? 'text-emerald-400'
                          : stage.implementation === 'implemented_deterministic'
                            ? 'text-sky-400'
                            : 'text-amber-300'
                      }`}
                    >
                      {stage.implementation === 'implemented_live'
                        ? 'Implemented (Live AI)'
                        : stage.implementation === 'implemented_deterministic'
                          ? 'Implemented (Geometry)'
                          : 'Simulated Fallback'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold text-white">{stage.name}</h4>
                    <span
                      className={`text-[10px] font-mono uppercase ${
                        stage.status === 'completed'
                          ? 'text-emerald-400'
                          : stage.status === 'running'
                            ? 'text-orange-400'
                            : stage.status === 'error'
                              ? 'text-red-400'
                              : 'text-slate-500'
                      }`}
                    >
                      {stage.status}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    {stage.outputSummary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
