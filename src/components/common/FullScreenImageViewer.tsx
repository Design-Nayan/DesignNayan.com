"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  ImageOff,
} from "lucide-react";

export interface ViewerImageItem {
  src: string;
  alt: string;
  caption?: string;
}

export const VIEWER_MIN_SCALE = 1;
export const VIEWER_MAX_SCALE = 4;
export const VIEWER_ZOOM_STEP = 0.5;
export const VIEWER_DOUBLE_TAP_SCALE = 2.25;

export function normalizeViewerSrc(src: unknown): string | null {
  if (typeof src !== "string") return null;
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("/") ||
    /^https?:\/\//i.test(trimmed) ||
    /^data:image\//i.test(trimmed) ||
    /^blob:/i.test(trimmed)
  ) {
    return trimmed;
  }
  return null;
}

export function clampViewerScale(scale: number): number {
  if (!Number.isFinite(scale)) return VIEWER_MIN_SCALE;
  return Math.min(VIEWER_MAX_SCALE, Math.max(VIEWER_MIN_SCALE, Number(scale.toFixed(3))));
}

export function clampViewerOffset(
  offset: { x: number; y: number },
  scale: number,
  viewport: { width: number; height: number }
): { x: number; y: number } {
  if (!Number.isFinite(scale) || scale <= VIEWER_MIN_SCALE) {
    return { x: 0, y: 0 };
  }
  const safeWidth = Math.max(1, Number.isFinite(viewport.width) ? viewport.width : 1024);
  const safeHeight = Math.max(1, Number.isFinite(viewport.height) ? viewport.height : 768);
  const maxX = Math.max(0, ((scale - 1) * safeWidth) / 2);
  const maxY = Math.max(0, ((scale - 1) * safeHeight) / 2);

  return {
    x: Math.min(maxX, Math.max(-maxX, Number.isFinite(offset.x) ? offset.x : 0)),
    y: Math.min(maxY, Math.max(-maxY, Number.isFinite(offset.y) ? offset.y : 0)),
  };
}

interface FullScreenImageViewerProps {
  isOpen: boolean;
  onClose: () => void;
  src?: string | null;
  alt?: string;
  caption?: string;
  images?: ViewerImageItem[];
  initialIndex?: number;
}

export function FullScreenImageViewer({
  isOpen,
  onClose,
  src,
  alt = "Full-screen image preview",
  caption,
  images,
  initialIndex = 0,
}: FullScreenImageViewerProps) {
  const [mounted, setMounted] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [scale, setScale] = useState(VIEWER_MIN_SCALE);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [imageLoadError, setImageLoadError] = useState(false);

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Drag / pan refs (mouse + single-finger touch)
  const dragStartRef = useRef<{ x: number; y: number; originX: number; originY: number } | null>(null);
  // Pinch-to-zoom refs (two-finger touch)
  const pinchStartRef = useRef<{ distance: number; startScale: number } | null>(null);
  // Double-tap detection ref
  const lastTapTimeRef = useRef<number>(0);

  const resolvedImages: ViewerImageItem[] = React.useMemo(() => {
    if (Array.isArray(images) && images.length > 0) {
      return images;
    }
    if (src) {
      return [{ src, alt, caption }];
    }
    return [];
  }, [images, src, alt, caption]);

  const safeIndex =
    resolvedImages.length > 0
      ? Math.min(Math.max(0, activeIndex), resolvedImages.length - 1)
      : 0;
  const activeItem = resolvedImages[safeIndex] || null;
  const activeSrc = normalizeViewerSrc(activeItem?.src);
  const hasMultiple = resolvedImages.length > 1;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync activeIndex when opening or initialIndex changes
  useEffect(() => {
    if (isOpen) {
      const clampedIdx =
        resolvedImages.length > 0
          ? Math.min(Math.max(0, initialIndex), resolvedImages.length - 1)
          : 0;
      setActiveIndex(clampedIdx);
    }
  }, [isOpen, initialIndex, resolvedImages.length]);

  // Reset zoom, pan, and error state whenever image changes or viewer opens
  useEffect(() => {
    setScale(VIEWER_MIN_SCALE);
    setOffset({ x: 0, y: 0 });
    setImageLoadError(false);
    setIsDragging(false);
    dragStartRef.current = null;
    pinchStartRef.current = null;
  }, [isOpen, activeSrc, safeIndex]);

  const getViewportSize = useCallback(() => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      return { width: rect.width, height: rect.height };
    }
    if (typeof window !== "undefined") {
      return { width: window.innerWidth, height: window.innerHeight };
    }
    return { width: 1024, height: 768 };
  }, []);

  const applyScale = useCallback(
    (nextScaleRaw: number) => {
      const nextScale = clampViewerScale(nextScaleRaw);
      setScale(nextScale);
      setOffset((prev) => clampViewerOffset(prev, nextScale, getViewportSize()));
    },
    [getViewportSize]
  );

  const handleZoomIn = useCallback(() => {
    setScale((prev) => {
      const next = clampViewerScale(prev + VIEWER_ZOOM_STEP);
      setOffset((off) => clampViewerOffset(off, next, getViewportSize()));
      return next;
    });
  }, [getViewportSize]);

  const handleZoomOut = useCallback(() => {
    setScale((prev) => {
      const next = clampViewerScale(prev - VIEWER_ZOOM_STEP);
      setOffset((off) => clampViewerOffset(off, next, getViewportSize()));
      return next;
    });
  }, [getViewportSize]);

  const handleResetZoom = useCallback(() => {
    setScale(VIEWER_MIN_SCALE);
    setOffset({ x: 0, y: 0 });
  }, []);

  const handleToggleDoubleZoom = useCallback(() => {
    setScale((prev) => {
      const next = prev > 1.1 ? VIEWER_MIN_SCALE : VIEWER_DOUBLE_TAP_SCALE;
      setOffset((off) =>
        next <= VIEWER_MIN_SCALE ? { x: 0, y: 0 } : clampViewerOffset(off, next, getViewportSize())
      );
      return next;
    });
  }, [getViewportSize]);

  const handlePrev = useCallback(() => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev - 1 + resolvedImages.length) % resolvedImages.length);
  }, [hasMultiple, resolvedImages.length]);

  const handleNext = useCallback(() => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev + 1) % resolvedImages.length);
  }, [hasMultiple, resolvedImages.length]);

  // Lock background scroll, manage focus, and capture keyboard events (Escape closes viewer only)
  useEffect(() => {
    if (!isOpen) return;

    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    const originalBodyOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === "-") {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === "0") {
        e.preventDefault();
        handleResetZoom();
      } else if (e.key === "ArrowLeft" && hasMultiple) {
        e.preventDefault();
        handlePrev();
      } else if (e.key === "ArrowRight" && hasMultiple) {
        e.preventDefault();
        handleNext();
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;
      if (previouslyFocusedRef.current && typeof previouslyFocusedRef.current.focus === "function") {
        previouslyFocusedRef.current.focus();
      }
    };
  }, [isOpen, onClose, handleZoomIn, handleZoomOut, handleResetZoom, handlePrev, handleNext, hasMultiple]);

  // Keep pan clamped on viewport resize
  useEffect(() => {
    if (!isOpen) return;
    const handleResize = () => {
      setOffset((prev) => clampViewerOffset(prev, scale, getViewportSize()));
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isOpen, scale, getViewportSize]);

  if (!mounted || !isOpen) return null;

  // Desktop mouse wheel zoom
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    applyScale(scale + delta);
  };

  // Desktop mouse drag panning when zoomed
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (scale <= VIEWER_MIN_SCALE) return;
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current || scale <= VIEWER_MIN_SCALE) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(
      clampViewerOffset(
        { x: dragStartRef.current.originX + dx, y: dragStartRef.current.originY + dy },
        scale,
        getViewportSize()
      )
    );
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  // Mobile touch gestures: pinch-to-zoom, double-tap zoom, and pan while zoomed
  const getTouchDistance = (touches: React.TouchList): number => {
    if (touches.length < 2) return 0;
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.touches.length === 2) {
      dragStartRef.current = null;
      setIsDragging(false);
      pinchStartRef.current = {
        distance: getTouchDistance(e.touches),
        startScale: scale,
      };
      return;
    }

    if (e.touches.length === 1) {
      pinchStartRef.current = null;
      const now = Date.now();
      if (now - lastTapTimeRef.current < 300) {
        lastTapTimeRef.current = 0;
        handleToggleDoubleZoom();
        return;
      }
      lastTapTimeRef.current = now;

      if (scale > VIEWER_MIN_SCALE) {
        setIsDragging(true);
        dragStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          originX: offset.x,
          originY: offset.y,
        };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.touches.length === 2 && pinchStartRef.current && pinchStartRef.current.distance > 0) {
      const currentDistance = getTouchDistance(e.touches);
      const ratio = currentDistance / pinchStartRef.current.distance;
      applyScale(pinchStartRef.current.startScale * ratio);
      return;
    }

    if (e.touches.length === 1 && dragStartRef.current && scale > VIEWER_MIN_SCALE) {
      const dx = e.touches[0].clientX - dragStartRef.current.x;
      const dy = e.touches[0].clientY - dragStartRef.current.y;
      setOffset(
        clampViewerOffset(
          { x: dragStartRef.current.originX + dx, y: dragStartRef.current.originY + dy },
          scale,
          getViewportSize()
        )
      );
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.touches.length < 2) {
      pinchStartRef.current = null;
    }
    if (e.touches.length === 0) {
      setIsDragging(false);
      dragStartRef.current = null;
    }
  };

  const zoomPercent = Math.round(scale * 100);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={activeItem?.alt || "Full-screen image viewer"}
      data-lenis-prevent="true"
      onClick={onClose}
      className="fixed inset-0 z-[400] bg-neutral-950/95 backdrop-blur-md flex flex-col select-none animate-in fade-in duration-150 motion-reduce:animate-none"
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
        paddingLeft: "env(safe-area-inset-left)",
        paddingRight: "env(safe-area-inset-right)",
      }}
    >
      {/* Top Toolbar — clicking controls never closes backdrop */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="shrink-0 flex items-center justify-between gap-3 px-3 sm:px-6 py-3 border-b border-white/10 bg-neutral-950/80 backdrop-blur-md z-20"
      >
        <div className="min-w-0 flex items-center gap-2.5">
          {hasMultiple && (
            <span className="px-2.5 py-1 rounded-full bg-white/10 text-white text-[11px] font-mono font-semibold shrink-0">
              {safeIndex + 1} / {resolvedImages.length}
            </span>
          )}
          <span className="text-xs sm:text-sm font-medium text-neutral-200 truncate">
            {activeItem?.caption || activeItem?.alt || "Image Preview"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={scale <= VIEWER_MIN_SCALE}
            aria-label="Zoom out"
            title="Zoom out (-)"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <span
            aria-live="polite"
            className="min-w-[46px] text-center text-[11px] font-mono font-semibold text-neutral-200"
          >
            {zoomPercent}%
          </span>

          <button
            type="button"
            onClick={handleZoomIn}
            disabled={scale >= VIEWER_MAX_SCALE}
            aria-label="Zoom in"
            title="Zoom in (+)"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleResetZoom}
            disabled={scale <= VIEWER_MIN_SCALE && offset.x === 0 && offset.y === 0}
            aria-label="Reset zoom"
            title="Reset zoom (0)"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close image viewer"
            title="Close (Esc)"
            className="ml-1 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white text-neutral-950 hover:bg-neutral-200 flex items-center justify-center transition-colors motion-reduce:transition-none cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>

      {/* Main Image Stage */}
      <div
        ref={stageRef}
        onWheel={handleWheel}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden p-3 sm:p-6"
        style={{ touchAction: "none" }}
      >
        {/* Previous / Next gallery arrows */}
        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePrev();
              }}
              aria-label="Previous image"
              title="Previous image (Left Arrow)"
              className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-neutral-900/80 hover:bg-neutral-800 border border-white/15 text-white flex items-center justify-center transition-colors motion-reduce:transition-none cursor-pointer shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleNext();
              }}
              aria-label="Next image"
              title="Next image (Right Arrow)"
              className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-neutral-900/80 hover:bg-neutral-800 border border-white/15 text-white flex items-center justify-center transition-colors motion-reduce:transition-none cursor-pointer shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        {/* Image Wrapper — clicking image does NOT close the viewer */}
        {!activeSrc || imageLoadError ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col items-center justify-center gap-2 px-6 py-8 rounded-2xl bg-neutral-900/90 border border-white/10 text-neutral-300 text-center max-w-sm"
          >
            <ImageOff className="w-8 h-8 text-neutral-400" />
            <p className="text-sm font-medium text-white">Image unavailable</p>
            <p className="text-xs text-neutral-400">
              This image could not be loaded. Press Close or Escape to return.
            </p>
          </div>
        ) : (
          <div
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={handleToggleDoubleZoom}
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className={`relative flex items-center justify-center max-w-full max-h-full ${
              scale > VIEWER_MIN_SCALE
                ? isDragging
                  ? "cursor-grabbing"
                  : "cursor-grab"
                : "cursor-zoom-in"
            }`}
            style={{ touchAction: "none" }}
          >
            <img
              src={activeSrc}
              alt={activeItem?.alt || "Full-screen preview"}
              draggable={false}
              onError={() => setImageLoadError(true)}
              className={`max-w-[92vw] max-h-[82vh] w-auto h-auto object-contain rounded-lg shadow-2xl will-change-transform ${
                isDragging ? "" : "transition-transform duration-150 ease-out motion-reduce:transition-none"
              }`}
              style={{
                transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
                transformOrigin: "center center",
              }}
            />
          </div>
        )}
      </div>

      {/* Subtle Helper Hint Footer */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="shrink-0 py-2 px-4 text-center text-[11px] text-neutral-400 border-t border-white/10 bg-neutral-950/70"
      >
        <span className="hidden sm:inline">
          Double-click or scroll to zoom &bull; Drag to pan when zoomed &bull; Press Esc to close
        </span>
        <span className="sm:hidden">
          Pinch or double-tap to zoom &bull; Drag to pan when zoomed
        </span>
      </div>
    </div>,
    document.body
  );
}

interface ZoomableImageGalleryTriggerProps {
  src: string;
  alt: string;
  caption?: string;
  images?: ViewerImageItem[];
  initialIndex?: number;
  className?: string;
  imgClassName?: string;
}

/**
 * Lightweight client trigger for Server Component galleries (e.g. /portfolio/[slug]).
 * Preserves exact container layout and opens FullScreenImageViewer on click or Enter/Space.
 */
export function ZoomableImageTrigger({
  src,
  alt,
  caption,
  images,
  initialIndex = 0,
  className = "",
  imgClassName = "w-full h-full object-cover",
}: ZoomableImageGalleryTriggerProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`View ${alt} full screen`}
        className={`relative block w-full h-full text-left cursor-zoom-in group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 ${className}`}
      >
        <img src={src} alt={alt} className={imgClassName} />
        <span
          aria-hidden="true"
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-neutral-950/70 group-hover:bg-neutral-950/90 text-white backdrop-blur-md flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity motion-reduce:transition-none border border-white/15 shadow-md"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </span>
      </button>

      <FullScreenImageViewer
        isOpen={open}
        onClose={() => setOpen(false)}
        src={src}
        alt={alt}
        caption={caption}
        images={images}
        initialIndex={initialIndex}
      />
    </>
  );
}
