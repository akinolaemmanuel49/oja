import { forwardRef, useCallback, useRef, useState } from "react";
import { cn } from "../cn";

// ---------------------------------------------------------------------------
// Slider — tactile pointer-capture dual-thumb range
// ---------------------------------------------------------------------------

export interface SliderProps {
  min?: number;
  max?: number;
  step?: number;
  minStepsBetweenThumbs?: number;
  value?: [number, number];
  onValueChange?: (value: [number, number]) => void;
  className?: string;
  disabled?: boolean;
  accentColor?: string;
  formatTooltip?: (value: number) => string;
}

export const Slider = forwardRef<HTMLDivElement, SliderProps>(
  (
    {
      min = 0,
      max = 100,
      step = 1,
      minStepsBetweenThumbs = 0,
      value = [min, max],
      onValueChange,
      className,
      disabled = false,
      accentColor,
      formatTooltip,
    },
    ref,
  ) => {
    const trackRef = useRef<HTMLDivElement | null>(null);
    const activeThumbRef = useRef<0 | 1 | null>(null);
    const dragRectRef = useRef<{ left: number; width: number } | null>(null);

    const [activeThumb, setActiveThumb] = useState<0 | 1 | null>(null);
    const [hoveredThumb, setHoveredThumb] = useState<0 | 1 | null>(null);

    const safeMax = max > min ? max : min + Math.max(step, 1);
    const span = safeMax - min;
    const minGap = Math.min(span, Math.max(step, minStepsBetweenThumbs * step));

    const lo = Math.max(min, Math.min(value[0], safeMax));
    const hi = Math.max(lo, Math.min(value[1], safeMax));

    const toPct = (v: number) => ((v - min) / span) * 100;

    const captureTrackRect = useCallback(() => {
      const track = trackRef.current;
      if (!track) return null;
      const rect = track.getBoundingClientRect();
      const cached = { left: rect.left, width: rect.width };
      dragRectRef.current = cached;
      return cached;
    }, []);

    const clientXToValue = useCallback(
      (clientX: number) => {
        const rect =
          dragRectRef.current ?? trackRef.current?.getBoundingClientRect();
        if (!rect || rect.width <= 0) return min;
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const raw = min + ratio * span;
        const snapped = Math.round((raw - min) / step) * step + min;
        return Math.max(min, Math.min(safeMax, snapped));
      },
      [min, safeMax, span, step],
    );

    const commitThumbValue = useCallback(
      (thumb: 0 | 1, candidate: number) => {
        if (disabled) return;
        if (thumb === 0) {
          const nextLo = Math.max(min, Math.min(candidate, hi - minGap));
          onValueChange?.([nextLo, hi]);
        } else {
          const nextHi = Math.min(safeMax, Math.max(candidate, lo + minGap));
          onValueChange?.([lo, nextHi]);
        }
      },
      [disabled, min, safeMax, lo, hi, minGap, onValueChange],
    );

    const beginDrag = (
      thumb: 0 | 1,
      pointerId: number,
      captureEl: HTMLDivElement | null,
    ) => {
      captureTrackRect();
      activeThumbRef.current = thumb;
      setActiveThumb(thumb);
      captureEl?.setPointerCapture(pointerId);
    };

    const handlePointerDownTrack = (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      e.preventDefault();
      e.stopPropagation();

      captureTrackRect();
      const targetVal = clientXToValue(e.clientX);
      const distLo = Math.abs(targetVal - lo);
      const distHi = Math.abs(targetVal - hi);
      const thumb: 0 | 1 =
        distLo === distHi ? (targetVal >= hi ? 1 : 0) : distLo < distHi ? 0 : 1;

      beginDrag(thumb, e.pointerId, e.currentTarget);
      commitThumbValue(thumb, targetVal);
    };

    const handlePointerMoveTrack = (e: React.PointerEvent<HTMLDivElement>) => {
      const thumb = activeThumbRef.current;
      if (thumb === null || disabled) return;
      const nextVal = clientXToValue(e.clientX);
      commitThumbValue(thumb, nextVal);
    };

    const handlePointerUpTrack = (e: React.PointerEvent<HTMLDivElement>) => {
      if (activeThumbRef.current === null) return;
      activeThumbRef.current = null;
      dragRectRef.current = null;
      setActiveThumb(null);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    };

    const handleThumbKeyDown = (
      thumb: 0 | 1,
      e: React.KeyboardEvent<HTMLDivElement>,
    ) => {
      if (disabled) return;
      const current = thumb === 0 ? lo : hi;
      const bigStep = Math.max(step, Math.round(span / 10 / step) * step);
      let next: number | null = null;

      switch (e.key) {
        case "ArrowLeft":
        case "ArrowDown":
          next = current - step;
          break;
        case "ArrowRight":
        case "ArrowUp":
          next = current + step;
          break;
        case "PageDown":
          next = current - bigStep;
          break;
        case "PageUp":
          next = current + bigStep;
          break;
        case "Home":
          next = min;
          break;
        case "End":
          next = safeMax;
          break;
      }

      if (next !== null) {
        e.preventDefault();
        commitThumbValue(thumb, next);
      }
    };

    const loPct = toPct(lo);
    const hiPct = toPct(hi);

    return (
      <div
        ref={ref}
        className={cn(
          "relative flex w-full select-none items-center py-2",
          disabled && "opacity-50 pointer-events-none",
          className,
        )}
      >
        <div
          ref={trackRef}
          onPointerDown={handlePointerDownTrack}
          onPointerMove={handlePointerMoveTrack}
          onPointerUp={handlePointerUpTrack}
          onPointerCancel={handlePointerUpTrack}
          className="relative flex h-5 w-full touch-none items-center cursor-pointer"
        >
          {/* Base recessed track */}
          <div className="relative h-1.5 w-full rounded-full bg-zinc-200">
            {/* Active fill */}
            <div
              className={cn(
                "absolute inset-y-0 rounded-full bg-primary",
                activeThumb === null && "transition-[left,width] duration-75",
              )}
              style={{
                left: `${loPct}%`,
                width: `${Math.max(0, hiPct - loPct)}%`,
                ...(accentColor ? { backgroundColor: accentColor } : {}),
              }}
            />
          </div>

          {([0, 1] as const).map((idx) => {
            const isMin = idx === 0;
            const thumbVal = isMin ? lo : hi;
            const pct = isMin ? loPct : hiPct;
            const isActive = activeThumb === idx;
            const isHovered = hoveredThumb === idx;
            const showTip = Boolean(formatTooltip && (isActive || isHovered));

            return (
              <div
                key={idx}
                role="slider"
                tabIndex={disabled ? -1 : 0}
                aria-label={isMin ? "Minimum price" : "Maximum price"}
                aria-valuemin={isMin ? min : lo}
                aria-valuemax={isMin ? hi : safeMax}
                aria-valuenow={thumbVal}
                onKeyDown={(e) => handleThumbKeyDown(idx, e)}
                onMouseEnter={() => setHoveredThumb(idx)}
                onMouseLeave={() =>
                  setHoveredThumb((prev) => (prev === idx ? null : prev))
                }
                onPointerDown={(e) => {
                  if (disabled) return;
                  e.preventDefault();
                  e.stopPropagation();
                  beginDrag(idx, e.pointerId, trackRef.current);
                }}
                style={{
                  left: `${pct}%`,
                  borderColor: accentColor || undefined,
                }}
                className={cn(
                  "absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-4 w-4 rounded-full border-2 border-primary bg-white shadow-sm transition-transform",
                  "hover:scale-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10",
                  isHovered && "z-10",
                  isActive && "scale-115 ring-4 ring-black/10 z-20",
                )}
              >
                {showTip && formatTooltip && (
                  <span className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 rounded-md bg-zinc-900 px-2 py-0.5 text-[11px] font-medium tabular-nums text-white shadow-md whitespace-nowrap z-20">
                    {formatTooltip(thumbVal)}
                    <span className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-zinc-900" />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  },
);
Slider.displayName = "Slider";
