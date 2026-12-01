import type { BoundingBox, DetectionItem } from '../types/disaster';

export interface ViewportDimensions {
  width: number;
  height: number;
}

export interface PlacedLabelLayout {
  detection: DetectionItem;
  labelText: string;
  confidenceText: string;
  fontSizePx: 10 | 11 | 12;
  /** Top-left corner in percentage [0..100] of container width/height */
  xPct: number;
  yPct: number;
  /** Estimated collision footprint in percentage [0..100] */
  widthPct: number;
  heightPct: number;
  placement: 'above' | 'below';
  alignSide: 'left' | 'right';
  /** Anchor point on the target bounding box in percentage [0..100] */
  anchorX: number;
  anchorY: number;
  /** Anchor point on the label badge in percentage [0..100] */
  labelAnchorX: number;
  labelAnchorY: number;
  wasRepositioned: boolean;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const DEFAULT_VIEWPORT: ViewportDimensions = { width: 820, height: 461 };

function rectsOverlap(a: Rect, b: Rect, padX = 0.8, padY = 0.7): boolean {
  return !(
    a.x + a.w + padX <= b.x ||
    b.x + b.w + padX <= a.x ||
    a.y + a.h + padY <= b.y ||
    b.y + b.h + padY <= a.y
  );
}

function intersectionArea(a: Rect, b: Rect): number {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return ix * iy;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function computeLabelMetrics(
  label: string,
  confidenceText: string,
  viewport: ViewportDimensions
): {
  displayLabel: string;
  fontSizePx: 10 | 11 | 12;
  widthPct: number;
  heightPct: number;
} {
  const vw = Math.max(320, viewport.width || DEFAULT_VIEWPORT.width);
  const vh = Math.max(180, viewport.height || DEFAULT_VIEWPORT.height);

  const len = label.length;
  let fontSizePx: 10 | 11 | 12 = vw < 520 ? 10 : 12;
  let displayLabel = label;

  if (len > 24) {
    fontSizePx = vw < 520 ? 10 : 11;
  }
  if (len > 34) {
    fontSizePx = 10;
    displayLabel = `${label.slice(0, 32).trimEnd()}…`;
  }

  // Compute real pixel width & height, then convert to exact viewport percentages
  const avgCharPx = fontSizePx * 0.61;
  const labelTextPx = displayLabel.length * avgCharPx;
  const confTextPx = confidenceText.length * (fontSizePx * 0.66);
  const chromePx = 28; // dot + padding + inner gap + border
  const rawPxWidth = Math.min(vw * 0.48, Math.max(96, labelTextPx + confTextPx + chromePx));
  const rawPxHeight = fontSizePx + 10; // vertical padding + border

  const widthPct = clamp((rawPxWidth / vw) * 100, 12, 49);
  const heightPct = clamp((rawPxHeight / vh) * 100, 4.2, 11);

  return { displayLabel, fontSizePx, widthPct, heightPct };
}

export function computeNonOverlappingLabelLayouts(
  detections: DetectionItem[],
  viewport: ViewportDimensions = DEFAULT_VIEWPORT
): PlacedLabelLayout[] {
  if (detections.length === 0) return [];

  // Place smaller/compact detections first so they lock cleanly near their boxes,
  // while larger background regions (e.g. wide flood zones) settle around them without collisions.
  const ordered = [...detections].sort((a, b) => {
    const areaA = a.bbox.width * a.bbox.height;
    const areaB = b.bbox.width * b.bbox.height;
    if (Math.abs(areaA - areaB) > 25) return areaA - areaB;
    return a.bbox.y - b.bbox.y || a.bbox.x - b.bbox.x;
  });

  const allBoxes: { id: string; rect: Rect; area: number }[] = detections.map((d) => ({
    id: d.id,
    rect: { x: d.bbox.x, y: d.bbox.y, w: d.bbox.width, h: d.bbox.height },
    area: d.bbox.width * d.bbox.height,
  }));

  const placedRects: Rect[] = [];
  const results = new Map<string, PlacedLabelLayout>();

  for (const det of ordered) {
    const confidenceText = `${Math.round(det.confidence * 100)}%`;
    const { displayLabel, fontSizePx, widthPct, heightPct } = computeLabelMetrics(
      det.label,
      confidenceText,
      viewport
    );

    const bbox: BoundingBox = det.bbox;
    const marginX = 0.8;
    const marginY = 0.8;
    const maxX = Math.max(marginX, 100 - marginX - widthPct);
    const maxY = Math.max(marginY, 100 - marginY - heightPct);

    const boxCenterX = bbox.x + bbox.width / 2;
    const isRightSide = boxCenterX >= 52;
    const alignSide: 'left' | 'right' = isRightSide ? 'right' : 'left';

    // Ideal horizontal anchor: left-align for left-side detections, right-align for right-side detections
    const idealX = clamp(
      isRightSide ? bbox.x + bbox.width - widthPct : bbox.x,
      marginX,
      maxX
    );

    const gapY = 0.9;
    const idealAboveY = bbox.y - heightPct - gapY;
    const idealBelowY = bbox.y + bbox.height + gapY;

    const xOffsets = isRightSide
      ? [
          bbox.x + bbox.width - widthPct,
          bbox.x + bbox.width / 2 - widthPct / 2,
          bbox.x,
          bbox.x + bbox.width - widthPct - 8,
          bbox.x + bbox.width - widthPct + 8,
          bbox.x + bbox.width - widthPct - 16,
          bbox.x + bbox.width - widthPct - 24,
        ]
      : [
          bbox.x,
          bbox.x + bbox.width / 2 - widthPct / 2,
          bbox.x + bbox.width - widthPct,
          bbox.x + 8,
          bbox.x - 8,
          bbox.x + 16,
          bbox.x + 24,
        ];

    const xCandidates = Array.from(
      new Set(xOffsets.map((x) => Number(clamp(x, marginX, maxX).toFixed(2))))
    );

    interface Candidate {
      x: number;
      y: number;
      placement: 'above' | 'below';
      score: number;
    }

    const candidates: Candidate[] = [];

    const addCandidate = (rawX: number, rawY: number, placement: 'above' | 'below') => {
      const x = clamp(rawX, marginX, maxX);
      const y = clamp(rawY, marginY, maxY);
      const rect: Rect = { x, y, w: widthPct, h: heightPct };

      // Hard rule: never overlap any previously placed label
      for (const existing of placedRects) {
        if (rectsOverlap(rect, existing, 0.9, 0.8)) return;
      }

      const targetIdealY = clamp(
        placement === 'above' ? idealAboveY : idealBelowY,
        marginY,
        maxY
      );
      const distY = Math.abs(y - targetIdealY);
      const distX = Math.abs(x - idealX);

      // Penalize covering small/medium other bounding boxes so boxes remain clearly visible
      let boxOverlapPenalty = 0;
      for (const other of allBoxes) {
        if (other.id === det.id) continue;
        if (other.area < 900) {
          boxOverlapPenalty += intersectionArea(rect, other.rect) * 1.5;
        }
      }

      const ownRect: Rect = { x: bbox.x, y: bbox.y, w: bbox.width, h: bbox.height };
      const insideOwnPenalty = intersectionArea(rect, ownRect) * 0.7;

      // Slightly prefer 'above' if box isn't flush with top edge, otherwise 'below'
      const preferBelow = bbox.y < heightPct + 1.5;
      const placementBias = preferBelow
        ? placement === 'below'
          ? 0
          : 0.8
        : placement === 'above'
          ? 0
          : 0.4;

      const score =
        distY * 3.0 + distX * 0.85 + boxOverlapPenalty + insideOwnPenalty + placementBias;
      candidates.push({ x, y, placement, score });
    };

    const stepY = heightPct + 0.9;
    for (let ring = 0; ring <= 5; ring++) {
      const aboveY = idealAboveY - ring * stepY;
      const belowY = idealBelowY + ring * stepY;
      for (const cx of xCandidates) {
        if (aboveY >= marginY) addCandidate(cx, aboveY, 'above');
        if (belowY + heightPct <= 100 - marginY) addCandidate(cx, belowY, 'below');
      }
    }

    // Fallback full-canvas non-overlapping scan if cluster is ultra-dense
    if (candidates.length === 0) {
      for (let gy = marginY; gy <= maxY; gy += heightPct + 0.8) {
        for (let gx = marginX; gx <= maxX; gx += 6) {
          const boxMidY = bbox.y + bbox.height / 2;
          const placement: 'above' | 'below' = gy + heightPct / 2 <= boxMidY ? 'above' : 'below';
          addCandidate(gx, gy, placement);
        }
      }
    }

    candidates.sort((a, b) => a.score - b.score);

    const best = candidates[0] ?? {
      x: idealX,
      y: idealAboveY >= marginY ? idealAboveY : clamp(idealBelowY, marginY, maxY),
      placement: idealAboveY >= marginY ? ('above' as const) : ('below' as const),
      score: 999,
    };

    const placedRect: Rect = { x: best.x, y: best.y, w: widthPct, h: heightPct };
    placedRects.push(placedRect);

    const anchorX = clamp(boxCenterX, bbox.x, bbox.x + bbox.width);
    const anchorY = best.placement === 'above' ? bbox.y : bbox.y + bbox.height;
    const labelAnchorX = clamp(anchorX, best.x + 2, best.x + widthPct - 2);
    const labelAnchorY = best.placement === 'above' ? best.y + heightPct : best.y;

    const idealYForBest = clamp(
      best.placement === 'above' ? idealAboveY : idealBelowY,
      marginY,
      maxY
    );
    const wasRepositioned =
      Math.abs(best.y - idealYForBest) > 1.8 || Math.abs(best.x - idealX) > 6;

    results.set(det.id, {
      detection: det,
      labelText: displayLabel,
      confidenceText,
      fontSizePx,
      xPct: best.x,
      yPct: best.y,
      widthPct,
      heightPct,
      placement: best.placement,
      alignSide,
      anchorX,
      anchorY,
      labelAnchorX,
      labelAnchorY,
      wasRepositioned,
    });
  }

  return detections.map((d) => results.get(d.id)!);
}
