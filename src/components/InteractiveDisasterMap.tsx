import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertOctagon,
  AlertTriangle,
  Building2,
  Car,
  Cross,
  Home,
  LocateFixed,
  Navigation,
  RefreshCw,
  Route,
  Search,
  Users,
  Waves,
} from 'lucide-react';
import type {
  FloodZone,
  GeoMarker,
  MapLayerKey,
  MapMarkerType,
  RiskLevel,
  RoadSegment,
} from '../types/disaster';
import { computeSpatialContext, formatDistance } from '../utils/georef';

interface InteractiveDisasterMapProps {
  markers: GeoMarker[];
  floodZones: FloodZone[];
  roads: RoadSegment[];
  focusCoords?: { lat: number; lng: number } | null;
}

type SelectedItem =
  | { kind: 'marker'; item: GeoMarker }
  | { kind: 'zone'; item: FloodZone }
  | { kind: 'road'; item: RoadSegment };

type BasemapMode = 'osm_standard' | 'carto_dark' | 'offline_grid';

const LAYER_CONFIG: { key: MapLayerKey; label: string; color: string }[] = [
  { key: 'disaster_locations', label: 'Disaster Locations', color: '#EF4444' },
  { key: 'flood_regions', label: 'Flood Regions', color: '#38BDF8' },
  { key: 'buildings', label: 'Damaged & Standing Buildings', color: '#F97316' },
  { key: 'people_vehicles', label: 'People & Vehicles', color: '#FBBF24' },
  { key: 'shelters', label: 'Emergency Shelters', color: '#10B981' },
  { key: 'hospitals', label: 'Hospitals', color: '#EC4899' },
  { key: 'roads', label: 'Roads & Blocked Routes', color: '#94A3B8' },
];

const SEVERITY_TEXT: Record<RiskLevel, string> = {
  Critical: 'text-red-400',
  High: 'text-orange-400',
  Medium: 'text-amber-300',
  Low: 'text-emerald-400',
};

const CATEGORY_LABELS: Record<MapMarkerType, string> = {
  disaster_location: 'Disaster Location',
  building_damaged: 'Damaged Building',
  building_intact: 'Standing Building',
  person: 'People Detected',
  vehicle: 'Vehicle',
  shelter: 'Emergency Shelter',
  hospital: 'Hospital',
};

const DEFAULT_CENTER: [number, number] = [29.7595, -95.3615];
const DEFAULT_ZOOM = 13;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatLat(lat: number): string {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}`;
}

function formatLng(lng: number): string {
  return `${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'W'}`;
}

function formatCoord(lat: number, lng: number): string {
  return `${formatLat(lat)}, ${formatLng(lng)}`;
}

function formatUtcTimestamp(ts: string): string {
  return ts.replace('T', ' ').replace('Z', ' UTC');
}

function markerMatchesLayer(type: MapMarkerType, layers: Record<MapLayerKey, boolean>): boolean {
  if (type === 'disaster_location') return layers.disaster_locations;
  if (type === 'building_damaged' || type === 'building_intact') return layers.buildings;
  if (type === 'person' || type === 'vehicle') return layers.people_vehicles;
  if (type === 'shelter') return layers.shelters;
  if (type === 'hospital') return layers.hospitals;
  return true;
}

function getMarkerVisual(type: MapMarkerType): {
  bg: string;
  border: string;
  fg: string;
  radius: string;
  svg: string;
  categoryLabel: string;
} {
  switch (type) {
    case 'person':
      return {
        bg: '#FBBF24',
        border: '#FFFFFF',
        fg: '#070D19',
        radius: '9999px',
        categoryLabel: 'People Detected',
        svg: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
      };
    case 'building_damaged':
      return {
        bg: '#F97316',
        border: '#FEF3C7',
        fg: '#070D19',
        radius: '6px',
        categoryLabel: 'Damaged Building',
        svg: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="m10 9 4 4-4 4"/></svg>',
      };
    case 'vehicle':
      return {
        bg: '#FB923C',
        border: '#070D19',
        fg: '#070D19',
        radius: '8px',
        categoryLabel: 'Vehicle',
        svg: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>',
      };
    case 'shelter':
      return {
        bg: '#10B981',
        border: '#ECFDF5',
        fg: '#042F2E',
        radius: '6px',
        categoryLabel: 'Emergency Shelter',
        svg: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
      };
    case 'hospital':
      return {
        bg: '#EC4899',
        border: '#FFFFFF',
        fg: '#FFFFFF',
        radius: '6px',
        categoryLabel: 'Hospital',
        svg: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>',
      };
    case 'disaster_location':
      return {
        bg: '#EF4444',
        border: '#FFFFFF',
        fg: '#FFFFFF',
        radius: '9999px',
        categoryLabel: 'Disaster Location',
        svg: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
      };
    case 'building_intact':
      return {
        bg: '#38BDF8',
        border: '#070D19',
        fg: '#070D19',
        radius: '6px',
        categoryLabel: 'Standing Building',
        svg: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9 22v-4h6v4"/></svg>',
      };
  }
}

export function InteractiveDisasterMap({
  markers,
  floodZones,
  roads,
  focusCoords,
}: InteractiveDisasterMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.Layer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const markerInstancesRef = useRef<Map<string, L.Marker>>(new Map());

  const [basemap, setBasemap] = useState<BasemapMode>('osm_standard');
  const [tileRetryNonce, setTileRetryNonce] = useState(0);
  const [tileErrorMessage, setTileErrorMessage] = useState<string | null>(null);

  const [layers, setLayers] = useState<Record<MapLayerKey, boolean>>({
    disaster_locations: true,
    flood_regions: true,
    buildings: true,
    people_vehicles: true,
    shelters: true,
    hospitals: true,
    roads: true,
  });

  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lng: number }>({
    lat: DEFAULT_CENTER[0],
    lng: DEFAULT_CENTER[1],
  });

  const [selected, setSelected] = useState<SelectedItem | null>(() =>
    markers[0] ? { kind: 'marker', item: markers[0] } : null
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<RiskLevel | 'All'>('All');
  const [categoryFilter, setCategoryFilter] = useState<MapMarkerType | 'All'>('All');

  const toggleLayer = (key: MapLayerKey) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Initialize Leaflet Map once and observe layout/viewport size changes
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || leafletMapRef.current) return;

    const map = L.map(container, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: true,
      attributionControl: true,
    });

    const overlays = L.layerGroup().addTo(map);
    leafletMapRef.current = map;
    overlayGroupRef.current = overlays;

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      setCursorCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    const invalidate = () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.invalidateSize({ animate: false });
      }
    };

    const rafId = window.requestAnimationFrame(invalidate);
    const t1 = window.setTimeout(invalidate, 120);
    const t2 = window.setTimeout(invalidate, 320);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        invalidate();
      });
      resizeObserver.observe(container);
    }

    window.addEventListener('resize', invalidate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', invalidate);
      resizeObserver?.disconnect();
      map.remove();
      leafletMapRef.current = null;
      overlayGroupRef.current = null;
      tileLayerRef.current = null;
      markerInstancesRef.current.clear();
    };
  }, []);

  // Focus map when external coordinates arrive (e.g. from Object Detection Explorer)
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!focusCoords || !map) return;

    map.setView([focusCoords.lat, focusCoords.lng], 15, { animate: true });

    const matched = markers.find(
      (m) =>
        Math.abs(m.lat - focusCoords.lat) < 0.002 &&
        Math.abs(m.lng - focusCoords.lng) < 0.002
    );
    if (matched) {
      setSelected({ kind: 'marker', item: matched });
      window.setTimeout(() => {
        markerInstancesRef.current.get(matched.id)?.openPopup();
      }, 220);
    }
  }, [focusCoords, markers]);

  // Manage Basemap Tiles (OpenStreetMap default, Carto Dark, Offline Grid fallback + network error handling)
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    setTileErrorMessage(null);

    if (basemap === 'offline_grid') {
      const TacticalGridLayer = L.GridLayer.extend({
        createTile: function (coords: L.Coords) {
          const tile = document.createElement('canvas');
          const size = this.getTileSize();
          tile.width = size.x;
          tile.height = size.y;
          const ctx = tile.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#070E1C';
            ctx.fillRect(0, 0, size.x, size.y);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
            ctx.lineWidth = 1;
            for (let p = 0; p < size.x; p += 64) {
              ctx.beginPath();
              ctx.moveTo(p, 0);
              ctx.lineTo(p, size.y);
              ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(0, p);
              ctx.lineTo(size.x, p);
              ctx.stroke();
            }
            ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
            ctx.font = '10px monospace';
            ctx.fillText(`${coords.z}/${coords.x}/${coords.y}`, 8, 16);
          }
          return tile;
        },
      });
      const gridLayer = new (TacticalGridLayer as unknown as {
        new (options?: L.GridLayerOptions): L.GridLayer;
      })({
        attribution: 'Offline Tactical Grid · Sample Disaster Overlay',
      });
      gridLayer.addTo(map);
      tileLayerRef.current = gridLayer;
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setTileErrorMessage(
        'Your browser appears offline. OpenStreetMap tiles cannot be loaded without a network connection.'
      );
    }

    const isOsm = basemap === 'osm_standard';
    const url = isOsm
      ? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
      : 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';

    const attribution = isOsm
      ? '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
      : '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>';

    const layer = L.tileLayer(url, {
      maxZoom: 19,
      subdomains: isOsm ? 'abc' : 'abcd',
      attribution,
      crossOrigin: true,
    });

    let loadedCount = 0;
    let errorCount = 0;

    layer.on('tileload', () => {
      loadedCount += 1;
      setTileErrorMessage(null);
    });

    layer.on('tileerror', () => {
      errorCount += 1;
      if (loadedCount === 0 && errorCount >= 3) {
        setTileErrorMessage(
          `Unable to load ${isOsm ? 'OpenStreetMap' : 'Dark Map'} tiles due to a network or tile-server restriction. Sample detection markers and flood overlays remain interactive.`
        );
      }
    });

    const fallbackCheckTimer = window.setTimeout(() => {
      if (loadedCount === 0 && errorCount > 0) {
        setTileErrorMessage(
          `Unable to load ${isOsm ? 'OpenStreetMap' : 'Dark Map'} tiles due to a network or tile-server restriction. Sample detection markers and flood overlays remain interactive.`
        );
      }
    }, 3200);

    layer.addTo(map);
    tileLayerRef.current = layer;

    return () => {
      window.clearTimeout(fallbackCheckTimer);
      layer.off('tileload');
      layer.off('tileerror');
    };
  }, [basemap, tileRetryNonce]);

  const filteredMarkers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return markers.filter((m) => {
      if (!markerMatchesLayer(m.type, layers)) return false;
      if (categoryFilter !== 'All' && m.type !== categoryFilter) return false;
      if (severityFilter !== 'All' && m.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        m.label.toLowerCase().includes(q) ||
        m.sector.toLowerCase().includes(q) ||
        m.details.toLowerCase().includes(q) ||
        CATEGORY_LABELS[m.type].toLowerCase().includes(q)
      );
    });
  }, [markers, layers, categoryFilter, severityFilter, searchQuery]);

  // Render Flood Zones, Roads, and Filtered Detection Markers onto Leaflet Overlay Group
  useEffect(() => {
    const group = overlayGroupRef.current;
    if (!group) return;

    group.clearLayers();
    markerInstancesRef.current.clear();

    // Base river channel guide polyline so hydrology context is visible on all basemaps
    L.polyline(
      [
        [29.7618, -95.382],
        [29.7598, -95.368],
        [29.7635, -95.357],
        [29.7675, -95.342],
      ],
      {
        color: '#1D6FA5',
        weight: 8,
        opacity: 0.45,
      }
    ).addTo(group);

    // Layer: Flood-Affected Regions (Polygons + Distinct Flood Region Centroid Markers)
    if (layers.flood_regions) {
      floodZones.forEach((zone) => {
        const color =
          zone.severity === 'Critical'
            ? '#EF4444'
            : zone.severity === 'High'
              ? '#F97316'
              : '#38BDF8';

        const popupHtml = `<div style="min-width:220px;font-size:12px;line-height:1.45;">
          <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.05em;color:#38BDF8;font-weight:700;margin-bottom:2px;">Flood-Affected Region</div>
          <div style="font-weight:700;font-size:13px;color:#F8FAFC;margin-bottom:6px;">${escapeHtml(zone.name)}</div>
          <div style="color:#CBD5E1;margin-bottom:2px;"><b>Latitude:</b> ${formatLat(zone.lat)}</div>
          <div style="color:#CBD5E1;margin-bottom:2px;"><b>Longitude:</b> ${formatLng(zone.lng)}</div>
          <div style="color:#CBD5E1;margin-bottom:2px;"><b>Severity:</b> ${escapeHtml(zone.severity)}</div>
          <div style="color:#CBD5E1;margin-bottom:2px;"><b>Timestamp:</b> ${escapeHtml(formatUtcTimestamp(zone.timestamp))}</div>
          <div style="color:#94A3B8;margin-top:4px;">Depth: <b>${zone.depthMeters.toFixed(1)}m</b> · Area: <b>${zone.areaSqKm} km²</b></div>
          <div style="color:#94A3B8;font-size:11px;margin-top:4px;">${escapeHtml(zone.details)}</div>
          <div style="color:#64748B;font-size:10px;margin-top:5px;border-top:1px solid rgba(148,163,184,0.2);padding-top:4px;">Sample demonstration coordinates</div>
        </div>`;

        const poly = L.polygon(zone.polygonCoords, {
          color,
          weight: 2,
          dashArray: '6 4',
          fillColor: color,
          fillOpacity: 0.25,
        }).addTo(group);

        poly.bindPopup(popupHtml);
        poly.on('click', () => {
          setSelected({ kind: 'zone', item: zone });
        });

        // Distinct marker at flood region centroid so flood zones are clearly selectable as markers
        const floodIcon = L.divIcon({
          className: 'disaster-leaflet-marker',
          html: `<div style="width:28px;height:28px;border-radius:9999px;background:#0EA5E9;color:#FFFFFF;border:2px dashed #E0F2FE;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(14,165,233,0.55);"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/></svg></div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });

        const zoneMarker = L.marker([zone.lat, zone.lng], { icon: floodIcon }).addTo(group);
        zoneMarker.bindPopup(popupHtml);
        zoneMarker.on('click', () => {
          setSelected({ kind: 'zone', item: zone });
        });
      });
    }

    // Layer: Roads & Blocked Routes
    if (layers.roads) {
      roads.forEach((road) => {
        const color =
          road.status === 'blocked'
            ? '#EF4444'
            : road.status === 'caution'
              ? '#F59E0B'
              : '#10B981';

        const line = L.polyline(road.polylineCoords, {
          color,
          weight: 5,
          opacity: 0.9,
          dashArray: road.status === 'blocked' ? '10 6' : undefined,
        }).addTo(group);

        line.bindPopup(
          `<div style="min-width:210px;font-size:12px;line-height:1.45;">
            <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.05em;color:${color};font-weight:700;margin-bottom:2px;">Route Segment (${escapeHtml(road.status)})</div>
            <div style="font-weight:700;font-size:13px;color:#F8FAFC;margin-bottom:6px;">${escapeHtml(road.name)}</div>
            <div style="color:#CBD5E1;margin-bottom:2px;"><b>Latitude:</b> ${formatLat(road.lat)}</div>
            <div style="color:#CBD5E1;margin-bottom:2px;"><b>Longitude:</b> ${formatLng(road.lng)}</div>
            <div style="color:#CBD5E1;margin-bottom:4px;"><b>Timestamp:</b> ${escapeHtml(formatUtcTimestamp(road.timestamp))}</div>
            <div style="color:#94A3B8;font-size:11px;">${escapeHtml(road.reason)}</div>
          </div>`
        );

        line.on('click', () => {
          setSelected({ kind: 'road', item: road });
        });
      });
    }

    // Layer: Distinct Styled Point Markers for Filtered Detection Records
    filteredMarkers.forEach((mk) => {
      const style = getMarkerVisual(mk.type);
      const icon = L.divIcon({
        className: 'disaster-leaflet-marker',
        html: `<div style="width:28px;height:28px;border-radius:${style.radius};background:${style.bg};color:${style.fg};border:2px solid ${style.border};display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.5);">${style.svg}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -14],
      });

      const marker = L.marker([mk.lat, mk.lng], { icon }).addTo(group);

      marker.bindPopup(
        `<div style="min-width:225px;font-size:12px;line-height:1.45;">
          <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.05em;color:${style.bg};font-weight:700;margin-bottom:2px;">${escapeHtml(style.categoryLabel)}</div>
          <div style="font-weight:700;font-size:13px;color:#F8FAFC;margin-bottom:6px;">${escapeHtml(mk.label)}</div>
          <div style="color:#CBD5E1;margin-bottom:2px;"><b>Latitude:</b> ${formatLat(mk.lat)}</div>
          <div style="color:#CBD5E1;margin-bottom:2px;"><b>Longitude:</b> ${formatLng(mk.lng)}</div>
          <div style="color:#CBD5E1;margin-bottom:2px;"><b>Severity:</b> ${escapeHtml(mk.severity)}</div>
          <div style="color:#CBD5E1;margin-bottom:4px;"><b>Timestamp:</b> ${escapeHtml(formatUtcTimestamp(mk.timestamp))}</div>
          <div style="color:#94A3B8;font-size:11px;">${escapeHtml(mk.details)}</div>
          <div style="color:#64748B;font-size:10px;margin-top:5px;border-top:1px solid rgba(148,163,184,0.2);padding-top:4px;">Sample demonstration coordinates</div>
        </div>`
      );

      marker.on('click', () => {
        setSelected({ kind: 'marker', item: mk });
      });

      markerInstancesRef.current.set(mk.id, marker);
    });
  }, [filteredMarkers, floodZones, roads, layers]);

  const selectedCoords = selected
    ? { lat: selected.item.lat, lng: selected.item.lng }
    : null;

  const spatialSummary = useMemo(() => {
    if (!selectedCoords) return null;
    return computeSpatialContext(selectedCoords.lat, selectedCoords.lng, markers, roads);
  }, [selectedCoords, markers, roads]);

  const handleResetView = () => {
    leafletMapRef.current?.setView(DEFAULT_CENTER, DEFAULT_ZOOM, { animate: true });
  };

  const focusLocationOnMap = (mk: GeoMarker) => {
    setSelected({ kind: 'marker', item: mk });
    const map = leafletMapRef.current;
    if (!map) return;

    map.setView([mk.lat, mk.lng], 16, { animate: true });
    const targetMarker = markerInstancesRef.current.get(mk.id);
    if (targetMarker) {
      window.setTimeout(() => {
        targetMarker.openPopup();
      }, 180);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400">
            Leaflet + OpenStreetMap · Sample Demonstration Coordinates (Not Verified Live GPS)
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Interactive Disaster Map
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="font-mono text-xs text-slate-300 tabular-nums">
            Cursor: {formatCoord(cursorCoords.lat, cursorCoords.lng)}
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0B1324] p-1 text-xs">
            {[
              { id: 'osm_standard' as const, label: 'OpenStreetMap' },
              { id: 'carto_dark' as const, label: 'Dark Map' },
              { id: 'offline_grid' as const, label: 'Offline Grid' },
            ].map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBasemap(b.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  basemap === b.id
                    ? 'bg-[#192A4A] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Layer Toggle & Reset Row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {LAYER_CONFIG.map((layer) => {
            const active = layers[layer.key];
            return (
              <button
                key={layer.key}
                type="button"
                onClick={() => toggleLayer(layer.key)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-slate-600 bg-[#13213B] text-white'
                    : 'border-slate-800 bg-[#0B1324] text-slate-500 hover:text-slate-300'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: active ? layer.color : '#475569' }}
                />
                <span>{layer.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleResetView}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-700 bg-[#0F1A2E] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-orange-500/60 whitespace-nowrap"
        >
          <LocateFixed className="h-3.5 w-3.5 text-orange-400" />
          Reset Map Center
        </button>
      </div>

      {/* Tile Network Error Banner */}
      {tileErrorMessage && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-amber-950/35 px-4 py-3 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-200">Map Tile Network Warning</p>
              <p className="mt-0.5 text-amber-100/90">{tileErrorMessage}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTileRetryNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 font-medium text-amber-100 hover:bg-amber-500/30 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Tiles
            </button>
            <button
              type="button"
              onClick={() => setBasemap('offline_grid')}
              className="rounded-lg border border-slate-700 bg-[#0B1324] px-3 py-1.5 font-medium text-slate-200 hover:border-slate-500 whitespace-nowrap"
            >
              Use Offline Grid
            </button>
          </div>
        </div>
      )}

      {/* Map Viewport + Telemetry Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Leaflet Map Container Card */}
        <div className="overflow-hidden rounded-xl border border-slate-800/90 bg-[#081020] lg:col-span-8">
          <div
            className="relative w-full h-[460px] sm:h-[500px] lg:h-[520px] min-h-[450px]"
            style={{ minHeight: '450px' }}
          >
            <div
              ref={mapContainerRef}
              className="h-full w-full z-10"
              style={{ minHeight: '450px' }}
              aria-label="Interactive disaster map powered by Leaflet and OpenStreetMap"
            />
          </div>

          {/* Distinct Marker Style Legend */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-800/90 bg-[#0B1324] px-4 py-2.5 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-slate-950 border border-white/80">
                <Users className="h-2.5 w-2.5" />
              </span>
              People Detected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-orange-500 text-slate-950 border border-amber-100/80">
                <Building2 className="h-2.5 w-2.5" />
              </span>
              Damaged Buildings
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-md bg-orange-400 text-slate-950">
                <Car className="h-2.5 w-2.5" />
              </span>
              Vehicles
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-sky-500 text-white border border-dashed border-sky-100">
                <Waves className="h-2.5 w-2.5" />
              </span>
              Flood Regions
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-emerald-500 text-slate-950 border border-emerald-100/80">
                <Home className="h-2.5 w-2.5" />
              </span>
              Shelters
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-pink-500 text-white border border-white/80">
                <Cross className="h-2.5 w-2.5" />
              </span>
              Hospitals
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-red-500" />
              Blocked Road
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-emerald-500" />
              Open Route
            </span>
          </div>
        </div>

        {/* Right Side Coordinate & Telemetry Inspector */}
        <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] p-5 lg:col-span-4 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="font-display text-sm font-semibold text-white">
                Selected Feature Telemetry
              </h2>
              <span className="text-[11px] font-mono text-sky-400">
                Sample Data
              </span>
            </div>

            {selected?.kind === 'marker' && (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-lg border border-slate-700 bg-[#0B1324] p-2 text-orange-400">
                    {selected.item.type === 'person' ? (
                      <Users className="h-4 w-4 text-amber-400" />
                    ) : selected.item.type === 'vehicle' ? (
                      <Car className="h-4 w-4 text-orange-400" />
                    ) : selected.item.type === 'shelter' ? (
                      <Home className="h-4 w-4 text-emerald-400" />
                    ) : selected.item.type === 'hospital' ? (
                      <Cross className="h-4 w-4 text-pink-400" />
                    ) : selected.item.type === 'disaster_location' ? (
                      <AlertOctagon className="h-4 w-4 text-red-400" />
                    ) : (
                      <Building2 className="h-4 w-4 text-orange-400" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{selected.item.label}</h3>
                    <p className="text-xs text-slate-400">{selected.item.sector}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-800 bg-[#0B1324] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Detection Category</span>
                    <span className="font-medium text-slate-100">
                      {CATEGORY_LABELS[selected.item.type]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Latitude</span>
                    <span className="font-mono text-slate-100 tabular-nums">
                      {formatLat(selected.item.lat)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Longitude</span>
                    <span className="font-mono text-slate-100 tabular-nums">
                      {formatLng(selected.item.lng)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Detection Timestamp</span>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {formatUtcTimestamp(selected.item.timestamp)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Severity Level</span>
                    <span className={`font-semibold ${SEVERITY_TEXT[selected.item.severity]}`}>
                      {selected.item.severity}
                    </span>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-300">{selected.item.details}</p>
              </div>
            )}

            {selected?.kind === 'zone' && (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-lg border border-slate-700 bg-[#0B1324] p-2 text-sky-400">
                    <Waves className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{selected.item.name}</h3>
                    <p className="text-xs text-slate-400">Inundated Hydrological Zone</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-800 bg-[#0B1324] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Detection Category</span>
                    <span className="font-medium text-sky-300">Flood-Affected Region</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Latitude</span>
                    <span className="font-mono text-slate-100 tabular-nums">
                      {formatLat(selected.item.lat)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Longitude</span>
                    <span className="font-mono text-slate-100 tabular-nums">
                      {formatLng(selected.item.lng)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Detection Timestamp</span>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {formatUtcTimestamp(selected.item.timestamp)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Severity Level</span>
                    <span className={`font-semibold ${SEVERITY_TEXT[selected.item.severity]}`}>
                      {selected.item.severity}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Water Depth &amp; Area</span>
                    <span className="font-mono text-sky-400 tabular-nums">
                      {selected.item.depthMeters.toFixed(1)} m · {selected.item.areaSqKm} km²
                    </span>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-300">{selected.item.details}</p>
              </div>
            )}

            {selected?.kind === 'road' && (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-lg border border-slate-700 bg-[#0B1324] p-2 text-orange-400">
                    <Route className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{selected.item.name}</h3>
                    <p className="text-xs text-slate-400">Transportation Artery Status</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-800 bg-[#0B1324] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Detection Category</span>
                    <span className="font-medium text-slate-100">Road Route Segment</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Latitude</span>
                    <span className="font-mono text-slate-100 tabular-nums">
                      {formatLat(selected.item.lat)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Longitude</span>
                    <span className="font-mono text-slate-100 tabular-nums">
                      {formatLng(selected.item.lng)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Detection Timestamp</span>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {formatUtcTimestamp(selected.item.timestamp)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Corridor Status</span>
                    <span
                      className={`font-semibold uppercase ${
                        selected.item.status === 'blocked'
                          ? 'text-red-400'
                          : selected.item.status === 'caution'
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                      }`}
                    >
                      {selected.item.status}
                    </span>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-300">{selected.item.reason}</p>
              </div>
            )}

            {/* Spatial Reasoning: Nearest Support Facilities & Road Accessibility */}
            {spatialSummary && (
              <div className="rounded-lg border border-slate-800 bg-[#0B1324] p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="font-semibold text-sky-300">
                    Spatial Reasoning &amp; Accessibility
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">Haversine GIS</span>
                </div>

                {spatialSummary.nearestHospital && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Nearest Hospital</span>
                    <span className="text-right font-medium text-pink-300 truncate max-w-[190px]">
                      {spatialSummary.nearestHospital.marker.label} (
                      {formatDistance(spatialSummary.nearestHospital.distanceMeters)})
                    </span>
                  </div>
                )}

                {spatialSummary.nearestShelter && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Nearest Shelter</span>
                    <span className="text-right font-medium text-emerald-300 truncate max-w-[190px]">
                      {spatialSummary.nearestShelter.marker.label} (
                      {formatDistance(spatialSummary.nearestShelter.distanceMeters)})
                    </span>
                  </div>
                )}

                {spatialSummary.nearbyOpenRoutes[0] && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Open Route</span>
                    <span className="text-right font-medium text-emerald-400 truncate max-w-[190px]">
                      {spatialSummary.nearbyOpenRoutes[0].road.name} (
                      {formatDistance(spatialSummary.nearbyOpenRoutes[0].distanceMeters)})
                    </span>
                  </div>
                )}

                {spatialSummary.nearbyBlockedRoutes[0] && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Blocked / Hazard</span>
                    <span className="text-right font-medium text-red-400 truncate max-w-[190px]">
                      {spatialSummary.nearbyBlockedRoutes[0].road.name} (
                      {formatDistance(spatialSummary.nearbyBlockedRoutes[0].distanceMeters)})
                    </span>
                  </div>
                )}

                <p className="border-t border-slate-800/80 pt-2 text-[11px] leading-relaxed text-slate-300">
                  {spatialSummary.accessibilityVerdict}
                </p>
              </div>
            )}
          </div>

          <div className="border-t border-slate-800 pt-4 text-xs text-slate-400 flex items-center justify-between gap-2">
            <span>Click any marker, flood zone, or route for details (Sample Data)</span>
            <Navigation className="h-4 w-4 text-slate-500 shrink-0" />
          </div>
        </div>
      </div>

      {/* Geospatial Detection Coordinates Registry */}
      <div className="rounded-xl border border-slate-800/90 bg-[#0F1A2E] overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-800/90 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Search &amp; Filter Detected Locations
            </h2>
            <p className="text-xs text-slate-400">
              Showing {filteredMarkers.length} of {markers.length} sample locations · Click a row to zoom and open its map marker
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by detection category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as MapMarkerType | 'All')}
              className="rounded-lg border border-slate-700 bg-[#0B1324] px-2.5 py-1.5 text-xs text-slate-200 focus:border-orange-500 focus:outline-none"
            >
              <option value="All">All Categories</option>
              <option value="person">People Detected</option>
              <option value="building_damaged">Damaged Buildings</option>
              <option value="vehicle">Vehicles</option>
              <option value="shelter">Emergency Shelters</option>
              <option value="hospital">Hospitals</option>
              <option value="disaster_location">Disaster Locations</option>
              <option value="building_intact">Standing Buildings</option>
            </select>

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

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sector, hospital, label..."
                className="w-full rounded-lg border border-slate-700 bg-[#0B1324] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800/80 bg-[#0B1324] text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Location / Detection</th>
                <th className="px-5 py-3 font-medium whitespace-nowrap">Category</th>
                <th className="px-5 py-3 font-medium">Sector</th>
                <th className="px-5 py-3 font-medium whitespace-nowrap">Latitude</th>
                <th className="px-5 py-3 font-medium whitespace-nowrap">Longitude</th>
                <th className="px-5 py-3 font-medium whitespace-nowrap">Timestamp</th>
                <th className="px-5 py-3 font-medium">Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredMarkers.map((mk) => {
                const isSelected = selected?.kind === 'marker' && selected.item.id === mk.id;
                return (
                  <tr
                    key={mk.id}
                    onClick={() => focusLocationOnMap(mk)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#172642]' : 'hover:bg-[#13213B]/60'
                    }`}
                  >
                    <td className="px-5 py-3 font-medium text-slate-100">{mk.label}</td>
                    <td className="px-5 py-3 text-slate-300 whitespace-nowrap">
                      {CATEGORY_LABELS[mk.type]}
                    </td>
                    <td className="px-5 py-3 text-slate-400 whitespace-nowrap">{mk.sector}</td>
                    <td className="px-5 py-3 font-mono text-slate-200 tabular-nums whitespace-nowrap">
                      {formatLat(mk.lat)}
                    </td>
                    <td className="px-5 py-3 font-mono text-slate-200 tabular-nums whitespace-nowrap">
                      {formatLng(mk.lng)}
                    </td>
                    <td className="px-5 py-3 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                      {formatUtcTimestamp(mk.timestamp)}
                    </td>
                    <td className={`px-5 py-3 font-semibold ${SEVERITY_TEXT[mk.severity]}`}>
                      {mk.severity}
                    </td>
                  </tr>
                );
              })}
              {filteredMarkers.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    No matching geospatial locations for the current layer, category, and search filters.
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
