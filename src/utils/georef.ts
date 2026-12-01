import type {
  BoundingBox,
  CameraMetadata,
  CoordinateOrigin,
  GeoMarker,
  PositionalAccuracySample,
  RoadSegment,
} from '../types/disaster';

export interface ParsedExifMetadata {
  exifDetected: boolean;
  gnssLat?: number;
  gnssLng?: number;
  altitudeMeters?: number;
  focalLengthMm?: number;
}

const EARTH_RADIUS_M = 6371000;

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function projectDetectionToGeo(
  bbox: BoundingBox,
  meta?: CameraMetadata
): {
  estimatedLat: number | null;
  estimatedLng: number | null;
  coordinateOrigin: CoordinateOrigin;
} {
  if (
    !meta ||
    meta.gnssLat === null ||
    meta.gnssLat === undefined ||
    meta.gnssLng === null ||
    meta.gnssLng === undefined ||
    Number.isNaN(meta.gnssLat) ||
    Number.isNaN(meta.gnssLng) ||
    meta.coordinateOrigin === 'unavailable'
  ) {
    return {
      estimatedLat: null,
      estimatedLng: null,
      coordinateOrigin: 'unavailable',
    };
  }

  const altitude = meta.altitudeMeters && meta.altitudeMeters > 0 ? meta.altitudeMeters : 120;
  const focalLength = meta.focalLengthMm && meta.focalLengthMm > 0 ? meta.focalLengthMm : 24;
  const sensorWidth = meta.sensorWidthMm && meta.sensorWidthMm > 0 ? meta.sensorWidthMm : 36;
  const sensorHeight = sensorWidth * (9 / 16);

  // Center offset in normalized [-0.5, 0.5]
  const nx = (bbox.x + bbox.width / 2) / 100 - 0.5;
  const ny = 0.5 - (bbox.y + bbox.height / 2) / 100; // top of frame is +North when yaw=0

  // Ground footprint scale via pinhole projection + pitch factor
  const pitchRad = ((meta.pitchDeg ?? 0) * Math.PI) / 180;
  const slantFactor = 1 / Math.max(0.35, Math.cos(pitchRad));
  const groundWidthM = altitude * (sensorWidth / focalLength);
  const groundHeightM = altitude * (sensorHeight / focalLength) * slantFactor;

  const localEastM = nx * groundWidthM;
  const localNorthM = ny * groundHeightM;

  // Rotate by camera yaw (degrees clockwise from North)
  const yawRad = ((meta.yawDeg ?? 0) * Math.PI) / 180;
  const northM = localNorthM * Math.cos(yawRad) - localEastM * Math.sin(yawRad);
  const eastM = localNorthM * Math.sin(yawRad) + localEastM * Math.cos(yawRad);

  const dLat = (northM / EARTH_RADIUS_M) * (180 / Math.PI);
  const cosLat = Math.max(0.1, Math.cos((meta.gnssLat * Math.PI) / 180));
  const dLng = (eastM / (EARTH_RADIUS_M * cosLat)) * (180 / Math.PI);

  return {
    estimatedLat: Number((meta.gnssLat + dLat).toFixed(5)),
    estimatedLng: Number((meta.gnssLng + dLng).toFixed(5)),
    coordinateOrigin: meta.coordinateOrigin,
  };
}

export interface SpatialReasoningSummary {
  nearestHospital: { marker: GeoMarker; distanceMeters: number } | null;
  nearestShelter: { marker: GeoMarker; distanceMeters: number } | null;
  nearbyOpenRoutes: { road: RoadSegment; distanceMeters: number }[];
  nearbyBlockedRoutes: { road: RoadSegment; distanceMeters: number }[];
  accessibilityVerdict: string;
}

export function computeSpatialContext(
  lat: number,
  lng: number,
  markers: GeoMarker[],
  roads: RoadSegment[]
): SpatialReasoningSummary {
  const hospitals = markers
    .filter((m) => m.type === 'hospital')
    .map((marker) => ({
      marker,
      distanceMeters: haversineMeters(lat, lng, marker.lat, marker.lng),
    }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  const shelters = markers
    .filter((m) => m.type === 'shelter')
    .map((marker) => ({
      marker,
      distanceMeters: haversineMeters(lat, lng, marker.lat, marker.lng),
    }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  const roadDistances = roads
    .map((road) => {
      const minPointDist = Math.min(
        haversineMeters(lat, lng, road.lat, road.lng),
        ...road.polylineCoords.map(([rlat, rlng]) => haversineMeters(lat, lng, rlat, rlng))
      );
      return { road, distanceMeters: minPointDist };
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  const nearbyBlockedRoutes = roadDistances.filter(
    (r) => r.road.status === 'blocked' || r.road.status === 'caution'
  );
  const nearbyOpenRoutes = roadDistances.filter((r) => r.road.status === 'open');

  const nearestHospital = hospitals[0] ?? null;
  const nearestShelter = shelters[0] ?? null;
  const closestBlocked = nearbyBlockedRoutes[0];
  const closestOpen = nearbyOpenRoutes[0];

  const parts: string[] = [];
  if (closestBlocked && closestBlocked.distanceMeters < 1500) {
    parts.push(
      `Nearest hazard corridor is ${closestBlocked.road.name} (${formatDistance(closestBlocked.distanceMeters)} away, status: ${closestBlocked.road.status.toUpperCase()} — ${closestBlocked.road.reason}).`
    );
  }
  if (closestOpen) {
    parts.push(
      `Recommended accessible egress/staging corridor is ${closestOpen.road.name} (${formatDistance(closestOpen.distanceMeters)} away: ${closestOpen.road.reason}).`
    );
  }
  if (nearestHospital) {
    parts.push(
      `Closest trauma/medical facility is ${nearestHospital.marker.label} (${formatDistance(nearestHospital.distanceMeters)}).`
    );
  }

  return {
    nearestHospital,
    nearestShelter,
    nearbyOpenRoutes,
    nearbyBlockedRoutes,
    accessibilityVerdict:
      parts.join(' ') ||
      'Use open elevated road corridors and verify local water depth before dispatch.',
  };
}

// Pure-TypeScript JPEG EXIF GPS + FocalLength Parser (runs offline in browser)
export async function extractExifFromFile(file: File): Promise<ParsedExifMetadata> {
  if (!file.type.includes('jpeg') && !file.type.includes('jpg') && !file.name.toLowerCase().endsWith('.jpg') && !file.name.toLowerCase().endsWith('.jpeg')) {
    return { exifDetected: false };
  }

  try {
    const slice = file.slice(0, 262144); // First 256 KB covers APP1 EXIF header
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);

    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return { exifDetected: false };
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;
      if (marker === 0xffe1) {
        const length = view.getUint16(offset, false);
        if (offset + 8 >= view.byteLength) break;
        const header =
          String.fromCharCode(view.getUint8(offset + 2)) +
          String.fromCharCode(view.getUint8(offset + 3)) +
          String.fromCharCode(view.getUint8(offset + 4)) +
          String.fromCharCode(view.getUint8(offset + 5));

        if (header === 'Exif') {
          const tiffStart = offset + 8;
          return parseTiffExif(view, tiffStart);
        }
        offset += length;
      } else if ((marker & 0xff00) !== 0xff00) {
        break;
      } else if (marker === 0xffda || marker === 0xffd9) {
        break;
      } else {
        const len = view.getUint16(offset, false);
        offset += len;
      }
    }
  } catch {
    return { exifDetected: false };
  }

  return { exifDetected: false };
}

function parseTiffExif(view: DataView, tiffStart: number): ParsedExifMetadata {
  if (tiffStart + 8 > view.byteLength) return { exifDetected: false };
  const endian = view.getUint16(tiffStart, false);
  const little = endian === 0x4949;
  if (!little && endian !== 0x4d4d) return { exifDetected: false };

  const ifd0Offset = view.getUint32(tiffStart + 4, little);
  const ifd0Tags = readIfd(view, tiffStart, tiffStart + ifd0Offset, little);

  let focalLengthMm: number | undefined;
  const exifPointer = ifd0Tags.get(0x8769);
  if (typeof exifPointer === 'number') {
    const exifTags = readIfd(view, tiffStart, tiffStart + exifPointer, little);
    const fl = exifTags.get(0x920a);
    const fl35 = exifTags.get(0xa405);
    if (typeof fl === 'number' && fl > 0) focalLengthMm = Number(fl.toFixed(1));
    else if (typeof fl35 === 'number' && fl35 > 0) focalLengthMm = fl35;
  }

  const gpsPointer = ifd0Tags.get(0x8825);
  if (typeof gpsPointer !== 'number') {
    return { exifDetected: Boolean(focalLengthMm), focalLengthMm };
  }

  const gpsTags = readIfd(view, tiffStart, tiffStart + gpsPointer, little);
  const latArr = gpsTags.get(0x0002);
  const latRef = gpsTags.get(0x0001);
  const lngArr = gpsTags.get(0x0004);
  const lngRef = gpsTags.get(0x0003);
  const alt = gpsTags.get(0x0006);

  let gnssLat: number | undefined;
  let gnssLng: number | undefined;
  if (Array.isArray(latArr) && latArr.length === 3) {
    gnssLat = dmsToDecimal(latArr[0], latArr[1], latArr[2], typeof latRef === 'string' ? latRef : 'N');
  }
  if (Array.isArray(lngArr) && lngArr.length === 3) {
    gnssLng = dmsToDecimal(lngArr[0], lngArr[1], lngArr[2], typeof lngRef === 'string' ? lngRef : 'E');
  }

  return {
    exifDetected: gnssLat !== undefined || gnssLng !== undefined || focalLengthMm !== undefined,
    gnssLat: gnssLat !== undefined ? Number(gnssLat.toFixed(6)) : undefined,
    gnssLng: gnssLng !== undefined ? Number(gnssLng.toFixed(6)) : undefined,
    altitudeMeters: typeof alt === 'number' ? Number(alt.toFixed(1)) : undefined,
    focalLengthMm,
  };
}

function dmsToDecimal(d: number, m: number, s: number, ref: string): number {
  const dec = d + m / 60 + s / 3600;
  return ref === 'S' || ref === 'W' ? -dec : dec;
}

function readIfd(
  view: DataView,
  tiffStart: number,
  dirOffset: number,
  little: boolean
): Map<number, unknown> {
  const map = new Map<number, unknown>();
  if (dirOffset + 2 > view.byteLength) return map;
  const entries = view.getUint16(dirOffset, little);

  for (let i = 0; i < entries; i++) {
    const entryOffset = dirOffset + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;

    const tag = view.getUint16(entryOffset, little);
    const type = view.getUint16(entryOffset + 2, little);
    const count = view.getUint32(entryOffset + 4, little);
    const valOffsetField = entryOffset + 8;

    if (type === 2 && count <= 4) {
      // ASCII inline
      let str = '';
      for (let c = 0; c < count - 1; c++) {
        str += String.fromCharCode(view.getUint8(valOffsetField + c));
      }
      map.set(tag, str.trim());
    } else if (type === 3 && count === 1) {
      map.set(tag, view.getUint16(valOffsetField, little));
    } else if (type === 4 && count === 1) {
      map.set(tag, view.getUint32(valOffsetField, little));
    } else if (type === 5) {
      const ptr = tiffStart + view.getUint32(valOffsetField, little);
      if (ptr + count * 8 <= view.byteLength) {
        const vals: number[] = [];
        for (let j = 0; j < count; j++) {
          const num = view.getUint32(ptr + j * 8, little);
          const den = view.getUint32(ptr + j * 8 + 4, little) || 1;
          vals.push(num / den);
        }
        map.set(tag, count === 1 ? vals[0] : vals);
      }
    }
  }
  return map;
}

export function buildDefaultPositionalBenchmarkSamples(): PositionalAccuracySample[] {
  const rawFixtures = [
    {
      id: 'bench-1',
      label: 'Sample Fixture A — Civic Center Rooftop Anchor',
      estimatedLat: 29.74974,
      estimatedLng: -95.36114,
      groundTruthLat: 29.7497,
      groundTruthLng: -95.3611,
    },
    {
      id: 'bench-2',
      label: 'Sample Fixture B — East Corridor Bridge Span',
      estimatedLat: 29.76625,
      estimatedLng: -95.35204,
      groundTruthLat: 29.7662,
      groundTruthLng: -95.3521,
    },
    {
      id: 'bench-3',
      label: 'Sample Fixture C — Riverbend Housing Cluster',
      estimatedLat: 29.75746,
      estimatedLng: -95.36473,
      groundTruthLat: 29.7574,
      groundTruthLng: -95.3648,
    },
  ];

  return rawFixtures.map((f) => ({
    ...f,
    errorMeters: Number(
      haversineMeters(
        f.estimatedLat,
        f.estimatedLng,
        f.groundTruthLat,
        f.groundTruthLng
      ).toFixed(2)
    ),
    origin: 'sample_calibration_fixture',
  }));
}
