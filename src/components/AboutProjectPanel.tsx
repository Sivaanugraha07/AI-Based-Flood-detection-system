import { useMemo, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Cpu,
  Crosshair,
  Database,
  Layers,
  MapPin,
  Plus,
  ShieldAlert,
  Target,
} from 'lucide-react';
import type { PositionalAccuracySample } from '../types/disaster';
import {
  buildDefaultPositionalBenchmarkSamples,
  haversineMeters,
} from '../utils/georef';

const AGENT_ARCHITECTURE: {
  name: string;
  implementation: 'Implemented (Live AI)' | 'Implemented (Deterministic)' | 'Simulated Fallback';
  desc: string;
}[] = [
  {
    name: '01. Image Interpretation Agent',
    implementation: 'Implemented (Live AI)',
    desc: 'Interprets satellite, UAV image, and video frames via Gemini multimodal vision to establish disaster context and inundation scope.',
  },
  {
    name: '02. Object Detection Agent',
    implementation: 'Implemented (Live AI)',
    desc: 'Detects stranded people, intact/damaged buildings, vehicles, and flood zones with normalized bounding boxes and confidence scores.',
  },
  {
    name: '03. Damage Assessment Agent',
    implementation: 'Implemented (Live AI)',
    desc: 'Synthesizes sector damage severity (Low, Medium, High, Critical), flood depth estimates, and human-readable impact explanations.',
  },
  {
    name: '04. Geospatial Reasoning Agent',
    implementation: 'Implemented (Deterministic)',
    desc: 'Parses JPEG EXIF GNSS/focal metadata, projects bounding boxes when GNSS is present, and computes Haversine distances to hospitals, shelters, and road corridors.',
  },
  {
    name: '05. Emergency Prioritization Agent',
    implementation: 'Implemented (Deterministic)',
    desc: 'Ranks sectors and detections by life-safety urgency, human presence overlap, and corridor blockage status.',
  },
  {
    name: '06. Response Recommendation Agent',
    implementation: 'Simulated Fallback',
    desc: 'Produces rescue, medical routing, corridor bypass, and recon proposals via live Gemini /api/recommendations with pre-calibrated simulated fallback.',
  },
];

export function AboutProjectPanel() {
  const [samples, setSamples] = useState<PositionalAccuracySample[]>(() =>
    buildDefaultPositionalBenchmarkSamples()
  );
  const [newLabel, setNewLabel] = useState('');
  const [estLat, setEstLat] = useState('');
  const [estLng, setEstLng] = useState('');
  const [gtLat, setGtLat] = useState('');
  const [gtLng, setGtLng] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const userValidatedSamples = useMemo(
    () => samples.filter((s) => s.origin === 'user_ground_truth'),
    [samples]
  );

  const activeEvalSet = userValidatedSamples.length > 0 ? userValidatedSamples : samples;

  const meanErrorMeters = useMemo(() => {
    if (activeEvalSet.length === 0) return 0;
    const total = activeEvalSet.reduce((sum, s) => sum + s.errorMeters, 0);
    return Number((total / activeEvalSet.length).toFixed(2));
  }, [activeEvalSet]);

  const maxErrorMeters = useMemo(() => {
    if (activeEvalSet.length === 0) return 0;
    return Number(Math.max(...activeEvalSet.map((s) => s.errorMeters)).toFixed(2));
  }, [activeEvalSet]);

  const handleAddValidationPoint = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const eLat = Number(estLat);
    const eLng = Number(estLng);
    const gLat = Number(gtLat);
    const gLng = Number(gtLng);

    if (
      [eLat, eLng, gLat, gLng].some((v) => Number.isNaN(v)) ||
      !estLat.trim() ||
      !estLng.trim() ||
      !gtLat.trim() ||
      !gtLng.trim()
    ) {
      setFormError('Enter valid decimal latitude and longitude for both estimated and ground-truth points.');
      return;
    }

    const errM = Number(haversineMeters(eLat, eLng, gLat, gLng).toFixed(2));
    const nextItem: PositionalAccuracySample = {
      id: `val-${Date.now()}`,
      label: newLabel.trim() || `Field Checkpoint #${userValidatedSamples.length + 1}`,
      estimatedLat: eLat,
      estimatedLng: eLng,
      groundTruthLat: gLat,
      groundTruthLng: gLng,
      errorMeters: errM,
      origin: 'user_ground_truth',
    };

    setSamples((prev) => [nextItem, ...prev]);
    setNewLabel('');
    setEstLat('');
    setEstLng('');
    setGtLat('');
    setGtLng('');
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <p className="text-xs font-medium text-slate-400">
          PROMPTWARS × TECHSPARK Alignment · Architecture, Accuracy Evaluation &amp; Edge AI Readiness
        </p>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
          About DisasterGuard AI
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300 max-w-3xl">
          DisasterGuard AI is an agentic geospatial intelligence platform designed to accelerate
          post-disaster situational awareness. Using flood disaster response as its primary
          demonstration scenario, the system integrates multi-source satellite and UAV media,
          optional EXIF/GNSS georeferencing, interactive Leaflet spatial reasoning, six-sector
          damage synthesis, and operator-reviewed emergency dispatch recommendations.
        </p>
      </div>

      {/* 4-Stage Pipeline */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            step: '01. Ingestion',
            title: 'Multi-Source Media',
            desc: 'Supports satellite imagery, drone photos, multi-frame video snapshots, multi-temporal comparisons, and JPEG EXIF metadata parsing.',
            Icon: Layers,
          },
          {
            step: '02. Perception',
            title: 'Agentic Vision & BBoxes',
            desc: 'Detects stranded people, intact & damaged buildings, vehicles, and flooded zones with normalized bounding boxes.',
            Icon: Cpu,
          },
          {
            step: '03. Spatial GIS',
            title: 'Leaflet & Proximity',
            desc: 'Renders OpenStreetMap layers, calculates distances to hospitals and shelters, and flags blocked vs. open corridors.',
            Icon: MapPin,
          },
          {
            step: '04. Decision',
            title: 'Human-Reviewed Plan',
            desc: 'Synthesizes prioritized rescue, hospital routing, and GeoJSON/CSV/JSON/PDF incident dossiers for operator approval.',
            Icon: ShieldAlert,
          },
        ].map(({ step, title, desc, Icon }) => (
          <div
            key={step}
            className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-5 space-y-2.5"
          >
            <div className="flex items-center justify-between text-xs font-mono text-orange-400">
              <span>{step}</span>
              <Icon className="h-4 w-4" />
            </div>
            <h2 className="font-display text-sm font-semibold text-white">{title}</h2>
            <p className="text-xs leading-relaxed text-slate-400">{desc}</p>
          </div>
        ))}
      </section>

      {/* 6-Agent Architecture Breakdown */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-orange-400" />
          <h2 className="font-display text-base font-semibold text-white">
            Specialized 6-Agent Logical Architecture
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {AGENT_ARCHITECTURE.map((agent) => (
            <div
              key={agent.name}
              className="rounded-lg border border-slate-800 bg-[#0B1324] p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-white">{agent.name}</h3>
                <span
                  className={`text-[10px] font-semibold whitespace-nowrap ${
                    agent.implementation === 'Implemented (Live AI)'
                      ? 'text-emerald-400'
                      : agent.implementation === 'Implemented (Deterministic)'
                        ? 'text-sky-400'
                        : 'text-amber-300'
                  }`}
                >
                  {agent.implementation}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-400">{agent.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Positional Accuracy Evaluation (10m Benchmark) */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-5 space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-orange-400" />
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Positional Accuracy Evaluation (10-Metre Benchmark)
              </h2>
              <p className="text-xs text-slate-400">
                Haversine error evaluation comparing estimated object coordinates against verified ground-truth coordinates
              </p>
            </div>
          </div>

          <span
            className={`font-mono text-xs font-semibold px-2.5 py-1 rounded-md border whitespace-nowrap ${
              userValidatedSamples.length === 0
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                : meanErrorMeters <= 10
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-red-500/40 bg-red-500/10 text-red-300'
            }`}
          >
            {userValidatedSamples.length === 0
              ? 'Unvalidated (Sample Fixtures Only)'
              : meanErrorMeters <= 10
                ? `Validated: ${meanErrorMeters}m <= 10m Target`
                : `Validated: ${meanErrorMeters}m > 10m Target`}
          </span>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-800 bg-[#0B1324] p-3.5">
            <div className="text-xs text-slate-400">
              Mean Positional Error ({userValidatedSamples.length > 0 ? 'User Ground Truth' : 'Sample Fixtures'})
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
              {meanErrorMeters.toFixed(2)} m
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0B1324] p-3.5">
            <div className="text-xs text-slate-400">Max Checkpoint Error</div>
            <div className="mt-1 font-mono text-2xl font-bold text-sky-400 tabular-nums">
              {maxErrorMeters.toFixed(2)} m
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0B1324] p-3.5">
            <div className="text-xs text-slate-400">Problem Statement Target</div>
            <div className="mt-1 font-mono text-2xl font-bold text-orange-400 tabular-nums">
              &le; 10.00 m
            </div>
            <div className="mt-0.5 text-[10px] text-slate-400">
              {userValidatedSamples.length === 0
                ? '10m accuracy is NOT claimed without actual field validation data.'
                : `Evaluated across ${userValidatedSamples.length} user ground-truth point(s).`}
            </div>
          </div>
        </div>

        {/* Add Verified Ground-Truth Evaluation Form */}
        <form
          onSubmit={handleAddValidationPoint}
          className="rounded-lg border border-slate-800 bg-[#0B1324] p-4 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Crosshair className="h-3.5 w-3.5 text-sky-400" />
            <span>Evaluate Custom Estimated vs. Verified Ground-Truth Coordinates</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-5 text-xs">
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Checkpoint label"
              className="rounded border border-slate-700 bg-[#070D19] px-2.5 py-1.5 text-white placeholder:text-slate-500"
            />
            <input
              type="number"
              step="0.00001"
              value={estLat}
              onChange={(e) => setEstLat(e.target.value)}
              placeholder="Est. Lat (e.g. 29.74974)"
              className="rounded border border-slate-700 bg-[#070D19] px-2.5 py-1.5 font-mono text-white placeholder:text-slate-500"
            />
            <input
              type="number"
              step="0.00001"
              value={estLng}
              onChange={(e) => setEstLng(e.target.value)}
              placeholder="Est. Lng (e.g. -95.36114)"
              className="rounded border border-slate-700 bg-[#070D19] px-2.5 py-1.5 font-mono text-white placeholder:text-slate-500"
            />
            <input
              type="number"
              step="0.00001"
              value={gtLat}
              onChange={(e) => setGtLat(e.target.value)}
              placeholder="Truth Lat (e.g. 29.74970)"
              className="rounded border border-slate-700 bg-[#070D19] px-2.5 py-1.5 font-mono text-white placeholder:text-slate-500"
            />
            <input
              type="number"
              step="0.00001"
              value={gtLng}
              onChange={(e) => setGtLng(e.target.value)}
              placeholder="Truth Lng (e.g. -95.36110)"
              className="rounded border border-slate-700 bg-[#070D19] px-2.5 py-1.5 font-mono text-white placeholder:text-slate-500"
            />
          </div>
          {formError && <p className="text-[11px] text-red-400">{formError}</p>}
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Calculate Positional Error
          </button>
        </form>

        {/* Checkpoint Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-2 pr-4 font-medium">Checkpoint</th>
                <th className="py-2 pr-4 font-medium">Origin</th>
                <th className="py-2 pr-4 font-medium">Estimated (Lat, Lng)</th>
                <th className="py-2 pr-4 font-medium">Ground Truth (Lat, Lng)</th>
                <th className="py-2 font-medium text-right">Error (m)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {samples.map((s) => (
                <tr key={s.id}>
                  <td className="py-2 pr-4 font-medium text-slate-200">{s.label}</td>
                  <td className="py-2 pr-4 text-[11px]">
                    <span
                      className={
                        s.origin === 'user_ground_truth' ? 'text-emerald-400' : 'text-amber-300'
                      }
                    >
                      {s.origin === 'user_ground_truth'
                        ? 'User Ground Truth'
                        : 'Sample Benchmark Fixture'}
                    </span>
                  </td>
                  <td className="py-2 pr-4 font-mono text-slate-300 tabular-nums">
                    {s.estimatedLat.toFixed(5)}, {s.estimatedLng.toFixed(5)}
                  </td>
                  <td className="py-2 pr-4 font-mono text-slate-300 tabular-nums">
                    {s.groundTruthLat.toFixed(5)}, {s.groundTruthLng.toFixed(5)}
                  </td>
                  <td className="py-2 text-right font-mono font-semibold text-sky-400 tabular-nums">
                    {s.errorMeters.toFixed(2)} m
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Edge AI Readiness Architecture */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-sky-400" />
            <h2 className="font-display text-base font-semibold text-white">
              Edge AI Readiness &amp; Embedded Deployment Path
            </h2>
          </div>
          <span className="font-mono text-[11px] text-slate-400">Architecture Blueprint</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-2">
            <div className="font-semibold text-emerald-300">
              Implemented Today (Browser + Cloud API Prototype)
            </div>
            <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
              <li>
                Client-side JPEG frame downscaling (&le; 1280px), video keyframe extraction, and
                offline EXIF GPS/focal-length parsing inside the browser.
              </li>
              <li>
                Stateless Express API proxy (<code>/api/analyze</code>) forwarding compact JPEG
                payloads to Gemini Vision with schema-constrained JSON output and 503 retry logic.
              </li>
              <li>
                Deterministic client-side pinhole projection, Haversine spatial proximity, and
                lightweight RFC 7946 GeoJSON export ready for low-bandwidth tactical sync.
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-sky-500/30 bg-sky-500/5 p-4 space-y-2">
            <div className="font-semibold text-sky-300">
              Future Embedded GPU Deployment (UAV Onboard Target)
            </div>
            <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
              <li>
                <strong className="text-white">Quantized Vision Runtime:</strong> Swap cloud
                detection calls behind the standardized <code>DetectionItem</code> schema for
                ONNX / TensorRT FP16-INT8 object detectors running on NVIDIA Jetson Orin Nano/NX.
              </li>
              <li>
                <strong className="text-white">Direct MAVLink / IMU Sync:</strong> Replace manual
                roll/pitch/yaw inputs with live flight-controller telemetry streams for sub-second
                frame georeferencing without internet connectivity.
              </li>
              <li>
                <strong className="text-white">Low-Bandwidth Delta Uplink:</strong> Transmit only
                compressed GeoJSON feature deltas and thumbnail crops over LTE/Satcom to command
                dashboards.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Transparency Matrix: Real vs Simulated */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] overflow-hidden">
        <div className="border-b border-slate-800/90 px-5 py-4">
          <h2 className="font-display text-base font-semibold text-white">
            Prototype Transparency: Real Capabilities vs. Demonstration Data
          </h2>
          <p className="text-xs text-slate-400">
            Explicit distinction between live implemented services and pre-loaded demonstration datasets
          </p>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-800/80 md:grid-cols-2 md:divide-y-0 md:divide-x">
          <div className="p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>Genuinely Implemented Features</span>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li>
                <strong className="text-white">Server-Side Gemini Vision &amp; Reasoning:</strong>{' '}
                Uploads and sample imagery are analyzed via Express <code>/api/analyze</code> and{' '}
                <code>/api/recommendations</code> using <code>@google/genai</code> (
                <code>gemini-4-hydrogen</code>) when <code>GEMINI_API_KEY</code> is active.
              </li>
              <li>
                <strong className="text-white">EXIF GPS Parser &amp; Pinhole Georeferencing:</strong>{' '}
                Reads real JPEG EXIF GPS/focal metadata in-browser and projects detections only when
                verified or sample GNSS is present.
              </li>
              <li>
                <strong className="text-white">Interactive Leaflet OpenStreetMap &amp; Spatial GIS:</strong>{' '}
                Real OpenStreetMap tiles, Haversine hospital/shelter proximity, and route corridor
                reasoning.
              </li>
              <li>
                <strong className="text-white">CSV, JSON, RFC 7946 GeoJSON &amp; PDF Exports:</strong>{' '}
                Generates downloadable structured datasets and print-formatted incident reports.
              </li>
            </ul>
          </div>

          <div className="p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Database className="h-4 w-4" />
              <span>Simulated / Demonstration Datasets</span>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li>
                <strong className="text-white">Baseline Flood Scenario Telemetry:</strong> The
                Lower River Basin coordinates, 6 sector assessments, shelter capacities, and hospital
                bed counts are realistic demonstration fixtures.
              </li>
              <li>
                <strong className="text-white">Simulated Detection &amp; Video Annotations:</strong>{' '}
                When testing without an API key or selecting Simulated Dataset mode, pre-calibrated
                bounding boxes and annotations are returned and explicitly badged as Simulated.
              </li>
              <li>
                <strong className="text-white">Positional Benchmark Fixtures:</strong> Default
                calibration points are sample fixtures; 10m target accuracy is only evaluated
                against user-supplied verified ground-truth coordinates.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
