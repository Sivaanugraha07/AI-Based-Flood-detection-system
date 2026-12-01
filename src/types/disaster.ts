export type NavSection =
  | 'overview'
  | 'analysis'
  | 'map'
  | 'detections'
  | 'assessment'
  | 'recommendations'
  | 'reports'
  | 'about';

export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type DetectionCategory =
  | 'person'
  | 'building'
  | 'damaged_structure'
  | 'vehicle'
  | 'flood_region';

export type MediaCategory = 'satellite_image' | 'drone_image' | 'drone_video';

export type DisasterType =
  | 'Flood Disaster'
  | 'Flash Flood & Mudslide'
  | 'Hurricane / Storm Surge'
  | 'Earthquake'
  | 'Wildfire';

export type AnalysisSource = 'live_ai' | 'simulated_dataset';

export interface BoundingBox {
  x: number; // 0-100 percentage
  y: number; // 0-100 percentage
  width: number; // 0-100 percentage
  height: number; // 0-100 percentage
}

export type CoordinateOrigin = 'metadata_gnss' | 'sample_dataset' | 'unavailable';

export interface CameraMetadata {
  gnssLat?: number | null;
  gnssLng?: number | null;
  altitudeMeters?: number;
  yawDeg?: number;
  pitchDeg?: number;
  rollDeg?: number;
  focalLengthMm?: number;
  sensorWidthMm?: number;
  exifDetected?: boolean;
  coordinateOrigin: CoordinateOrigin;
}

export interface DetectionItem {
  id: string;
  category: DetectionCategory;
  label: string;
  confidence: number; // 0-1
  severity: RiskLevel;
  bbox: BoundingBox;
  notes: string;
  estimatedLat?: number | null;
  estimatedLng?: number | null;
  coordinateOrigin?: CoordinateOrigin;
  frameTimestampSec?: number;
}

export interface ObjectDetectionRecord {
  id: string;
  label: string;
  category: DetectionCategory;
  sector: string;
  mediaTitle: string;
  lat: number | null;
  lng: number | null;
  confidence: number;
  severity: RiskLevel;
  timestamp: string;
  source: AnalysisSource;
  notes: string;
  bbox?: BoundingBox;
  coordinateOrigin?: CoordinateOrigin;
}

export interface SectorDamageAssessment {
  id: string;
  sectorName: string;
  coordinates: string;
  riskLevel: RiskLevel;
  estimatedAffectedPop: number;
  damagedStructuresCount: number;
  peopleDetected: number;
  vehiclesStranded: number;
  floodDepthMeters: number;
  explanation: string;
  recommendedAction: string;
  timestamp: string;
  source: AnalysisSource;
}

export interface ResponseAction {
  id: string;
  priority: 'Immediate' | 'Short-Term' | 'Logistical';
  actionTitle: string;
  targetZone: string;
  resourceRequired: string;
  rationale: string;
  status: 'Pending' | 'Dispatched' | 'Completed';
}

export type RecommendationCategory =
  | 'High-Priority Rescue Location'
  | 'Nearby Hospital & Shelter'
  | 'Accessible Road Corridor'
  | 'Resource Deployment Priority'
  | 'Further Assessment Needed';

export type OperatorReviewStatus = 'Pending Review' | 'Approved' | 'Held' | 'Dismissed';

export interface AgenticRecommendation {
  id: string;
  category: RecommendationCategory;
  title: string;
  targetLocation: string;
  coordinates: string;
  urgency: RiskLevel;
  recommendedResource: string;
  reasoning: string;
  reviewStatus: OperatorReviewStatus;
  operatorNote?: string;
  source: AnalysisSource;
  timestamp: string;
}

export interface VideoFrameAnalysis {
  id: string;
  timestampSec: number;
  timestampLabel: string;
  snapshotUrl: string;
  source: AnalysisSource;
  summary: string;
  detections: DetectionItem[];
}

export interface AgentStageStatus {
  id:
    | 'image_interpretation'
    | 'object_detection'
    | 'damage_assessment'
    | 'geospatial_reasoning'
    | 'emergency_prioritization'
    | 'response_recommendation';
  name: string;
  implementation: 'implemented_live' | 'implemented_deterministic' | 'simulated_fallback';
  status: 'idle' | 'running' | 'completed' | 'error';
  outputSummary: string;
}

export interface PositionalAccuracySample {
  id: string;
  label: string;
  estimatedLat: number;
  estimatedLng: number;
  groundTruthLat: number;
  groundTruthLng: number;
  errorMeters: number;
  origin: 'sample_calibration_fixture' | 'user_ground_truth';
}

export interface AnalysisReport {
  id: string;
  title: string;
  mediaCategory: MediaCategory;
  disasterType: DisasterType;
  source: AnalysisSource;
  modelName?: string;
  analyzedAt: string;
  summary: string;
  priorityLevel: RiskLevel;
  affectedAreaSqKm: number;
  floodDepthEstimateMeters: number;
  detections: DetectionItem[];
  damageAssessments: Omit<
    SectorDamageAssessment,
    'id' | 'coordinates' | 'peopleDetected' | 'vehiclesStranded' | 'floodDepthMeters' | 'timestamp' | 'source'
  >[];
  recommendedActions: Omit<ResponseAction, 'id' | 'status'>[];
  cameraMetadata?: CameraMetadata;
  videoFrames?: VideoFrameAnalysis[];
  agentPipeline?: AgentStageStatus[];
}

export interface SampleDataset {
  id: string;
  title: string;
  subtitle: string;
  mediaCategory: MediaCategory;
  disasterType: DisasterType;
  imageUrl: string;
  coordinates: { lat: number; lng: number };
  capturedAt: string;
  simulatedReport: Omit<AnalysisReport, 'id' | 'analyzedAt'>;
}

export type MapLayerKey =
  | 'disaster_locations'
  | 'flood_regions'
  | 'buildings'
  | 'people_vehicles'
  | 'shelters'
  | 'hospitals'
  | 'roads';

export type MapMarkerType =
  | 'disaster_location'
  | 'building_intact'
  | 'building_damaged'
  | 'person'
  | 'vehicle'
  | 'shelter'
  | 'hospital';

export interface GeoMarker {
  id: string;
  type: MapMarkerType;
  label: string;
  sector: string;
  lat: number;
  lng: number;
  timestamp: string;
  severity: RiskLevel;
  details: string;
  count?: number;
}

export interface FloodZone {
  id: string;
  name: string;
  severity: RiskLevel;
  depthMeters: number;
  areaSqKm: number;
  lat: number;
  lng: number;
  timestamp: string;
  polygonCoords: [number, number][];
  details: string;
}

export interface RoadSegment {
  id: string;
  name: string;
  status: 'blocked' | 'open' | 'caution';
  reason: string;
  lat: number;
  lng: number;
  timestamp: string;
  polylineCoords: [number, number][];
}

export interface AssessmentActivity {
  id: string;
  timestamp: string;
  title: string;
  sector: string;
  mediaCategory: MediaCategory;
  disasterType: DisasterType;
  source: AnalysisSource;
  totalObjects: number;
  damagedBuildings: number;
  peopleDetected: number;
  vehiclesDetected: number;
  affectedAreaSqKm: number;
  priorityLevel: RiskLevel;
  sampleId?: string;
}

export interface DisasterHistoryEvent {
  id: string;
  eventDate: string;
  eventName: string;
  region: string;
  disasterType: DisasterType;
  peakDepthMeters: number;
  affectedAreaSqKm: number;
  damagedStructures: number;
  status: 'Active Response' | 'Stabilized' | 'Archived';
}

export interface TimelinePoint {
  time: string;
  floodedSqKm: number;
  detectionsCount: number;
  damagedCount: number;
}

export interface ToastNotification {
  id: string;
  title: string;
  message: string;
  variant: 'success' | 'info' | 'warning';
}
