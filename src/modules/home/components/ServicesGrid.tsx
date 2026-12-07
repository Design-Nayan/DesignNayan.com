"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  Box, 
  Grid, 
  Sofa, 
  Building2, 
  Compass, 
  Palette, 
  Sparkles, 
  Laptop, 
  Share2, 
  Target, 
  Film, 
  Layout, 
  Camera, 
  HardHat, 
  Truck, 
  Calculator,
  Briefcase,
  Megaphone,
  TrendingUp,
  Users,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  RefreshCw
} from "lucide-react";
import { allServices, serviceCategories, ServiceItem } from "../data/home.data";
import { StudioServiceDetail } from "@/modules/studio/types/studio.types";
import { BuildServiceDetail } from "@/modules/build/types/build.types";
import { getStudioServicesFromDB, getBuildServicesFromDB, clearClientMemoryCache } from "@/lib/db-service";
import { cn } from "@/lib/utils";
import {
  CATALOG_CACHE_VERSION_KEY,
  readClientCacheVersionToken,
  type CatalogLoadStatus,
  type ServerHydratedList,
} from "@/lib/catalog-state";

interface ServicesGridProps {
  isFullPage?: boolean;
  initialStudioServices?: ServerHydratedList<StudioServiceDetail>;
  initialBuildServices?: ServerHydratedList<BuildServiceDetail>;
}

const computeActiveServices = (
  savedStudio?: StudioServiceDetail[] | null,
  savedBuild?: BuildServiceDetail[] | null
): ServiceItem[] => {
  const hasStudio = Array.isArray(savedStudio);
  const hasBuild = Array.isArray(savedBuild);

  if (!hasStudio && !hasBuild) {
    return allServices;
  }

  // Lookups for saved services from Admin
  const studioMap = new Map<string, StudioServiceDetail>();
  if (hasStudio) {
    savedStudio.forEach((s) => studioMap.set(s.id, s));
  }

  const buildMap = new Map<string, BuildServiceDetail>();
  if (hasBuild) {
    savedBuild.forEach((b) => buildMap.set(b.id, b));
  }

  const result: ServiceItem[] = [];
  const seenIds = new Set<string>();

  // 1. Maintain the balanced curated layout from allServices, updating any edited items
  for (const base of allServices) {
    if (base.destinationHub === "STUDIO" || base.destinationHub === "CREATORS") {
      if (hasStudio) {
        const updated = studioMap.get(base.id);
        if (updated) {
          const isCreatorsHub = base.destinationHub === "CREATORS";
          result.push({
            id: updated.id,
            title: updated.title,
            description: updated.description,
            category: updated.category,
            iconName: updated.iconName || base.iconName,
            link: isCreatorsHub ? base.link : `/studio?service=${updated.id}`,
            destinationHub: isCreatorsHub ? "CREATORS" : "STUDIO",
          });
          seenIds.add(updated.id);
        }
      } else {
        result.push(base);
        seenIds.add(base.id);
      }
    } else if (base.destinationHub === "BUILD") {
      if (hasBuild) {
        const updated = buildMap.get(base.id);
        if (updated) {
          result.push({
            id: updated.id,
            title: updated.title,
            description: updated.description,
            category: "BUILD & CONSTRUCTION",
            iconName: updated.iconName || base.iconName,
            link: `/build?service=${updated.id}`,
            destinationHub: "BUILD",
          });
          seenIds.add(updated.id);
        }
      } else {
        result.push(base);
        seenIds.add(base.id);
      }
    } else {
      result.push(base);
      seenIds.add(base.id);
    }
  }

  // 2. Append any newly added Studio services created in Admin (ignoring IDs already seen)
  if (hasStudio) {
    for (const s of savedStudio) {
      if (!seenIds.has(s.id)) {
        result.push({
          id: s.id,
          title: s.title,
          description: s.description,
          category: s.category,
          iconName: s.iconName || "Sparkles",
          link: `/studio?service=${s.id}`,
          destinationHub: "STUDIO",
        });
        seenIds.add(s.id);
      }
    }
  }

  // 3. Append any newly added Build services created in Admin (ignoring IDs already seen)
  if (hasBuild) {
    for (const b of savedBuild) {
      if (!seenIds.has(b.id)) {
        result.push({
          id: b.id,
          title: b.title,
          description: b.description,
          category: "BUILD & CONSTRUCTION",
          iconName: b.iconName || "HardHat",
          link: `/build?service=${b.id}`,
          destinationHub: "BUILD",
        });
        seenIds.add(b.id);
      }
    }
  }

  return result;
};

export function ServicesGrid({
  isFullPage = false,
  initialStudioServices,
  initialBuildServices,
}: ServicesGridProps) {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const hasInitialBoth = Boolean(initialStudioServices && initialBuildServices);
  const initialReady =
    initialStudioServices?.status === "ready" && initialBuildServices?.status === "ready";
  const initialError =
    initialStudioServices?.status === "error" || initialBuildServices?.status === "error";

  const [servicesList, setServicesList] = useState<ServiceItem[]>(() =>
    initialReady
      ? computeActiveServices(initialStudioServices!.items, initialBuildServices!.items)
      : []
  );
  const [status, setStatus] = useState<CatalogLoadStatus>(() =>
    hasInitialBoth ? (initialError ? "error" : "ready") : "loading"
  );
  const statusRef = useRef<CatalogLoadStatus>(status);
  const requestIdRef = useRef(0);
  const lastCacheTokenRef = useRef<string | null>(readClientCacheVersionToken());

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    if (!initialStudioServices || !initialBuildServices) return;
    if (initialStudioServices.status === "ready" && initialBuildServices.status === "ready") {
      setServicesList(computeActiveServices(initialStudioServices.items, initialBuildServices.items));
      setStatus("ready");
    } else if (statusRef.current !== "ready") {
      setStatus("error");
    }
  }, [initialStudioServices, initialBuildServices]);

  const fetchLatest = useCallback((options?: { background?: boolean; forceRefresh?: boolean }) => {
    const reqId = ++requestIdRef.current;
    if (options?.forceRefresh) {
      clearClientMemoryCache();
    }
    if (!options?.background) {
      setStatus("loading");
    }
    Promise.all([getStudioServicesFromDB(), getBuildServicesFromDB()])
      .then(([dbStudio, dbBuild]) => {
        if (reqId !== requestIdRef.current) return;
        if (dbStudio !== null && dbBuild !== null) {
          setServicesList(computeActiveServices(dbStudio, dbBuild));
          setStatus("ready");
        } else if (!options?.background || statusRef.current !== "ready") {
          setStatus("error");
        }
      })
      .catch(() => {
        if (reqId !== requestIdRef.current) return;
        if (!options?.background || statusRef.current !== "ready") {
          setStatus("error");
        }
      });
  }, []);

  useEffect(() => {
    if (!hasInitialBoth) {
      fetchLatest({ background: false });
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key !== CATALOG_CACHE_VERSION_KEY || !e.newValue) return;
      if (e.newValue === lastCacheTokenRef.current) return;
      lastCacheTokenRef.current = e.newValue;
      fetchLatest({ background: true, forceRefresh: true });
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      requestIdRef.current += 1;
      window.removeEventListener("storage", handleStorage);
    };
  }, [hasInitialBoth, fetchLatest]);

  const isAll = selectedCategory === "ALL";

  const filteredServices = isAll
    ? servicesList
    : servicesList.filter((s) => s.category === selectedCategory);

  const getServiceIcon = (iconName: string, destinationHub?: string) => {
    const isBuild = destinationHub === "BUILD";
    const isCreators = destinationHub === "CREATORS";
    const iconProps = { 
      className: cn(
        "w-4 h-4 sm:w-5 sm:h-5 stroke-[1.75] transition-colors",
        isBuild ? "text-amber-600" : isCreators ? "text-rose-600" : "text-rose-500"
      ) 
    };
    switch (iconName) {
      case "Box":
        return <Box {...iconProps} />;
      case "Grid":
        return <Grid {...iconProps} />;
      case "Sofa":
        return <Sofa {...iconProps} />;
      case "Building2":
        return <Building2 {...iconProps} />;
      case "Compass":
        return <Compass {...iconProps} />;
      case "Palette":
        return <Palette {...iconProps} />;
      case "Sparkles":
        return <Sparkles {...iconProps} />;
      case "Laptop":
        return <Laptop {...iconProps} />;
      case "Share2":
        return <Share2 {...iconProps} />;
      case "Target":
        return <Target {...iconProps} />;
      case "Film":
        return <Film {...iconProps} />;
      case "Layout":
        return <Layout {...iconProps} />;
      case "Camera":
        return <Camera {...iconProps} />;
      case "HardHat":
        return <HardHat {...iconProps} />;
      case "Truck":
        return <Truck {...iconProps} />;
      case "Calculator":
        return <Calculator {...iconProps} />;
      case "Briefcase":
        return <Briefcase {...iconProps} />;
      case "Megaphone":
        return <Megaphone {...iconProps} />;
      case "TrendingUp":
        return <TrendingUp {...iconProps} />;
      case "Users":
        return <Users {...iconProps} />;
      default:
        return <Sparkles {...iconProps} />;
    }
  };

  return (
    <section id="services" className="py-14 sm:py-24 px-4 sm:px-6 bg-neutral-50/60 border-t border-neutral-100">
      <div className="max-w-7xl mx-auto">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-12">
          <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.2em] text-rose-600 uppercase block mb-1.5 sm:mb-2 font-mono">
            WHAT WE DO
          </span>
          <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-neutral-950 tracking-tight">
            All Services. <span className="text-rose-600">One Place.</span>
          </h2>
          <p className="text-xs sm:text-sm text-neutral-500 mt-2 max-w-lg mx-auto font-normal">
            Click any service to navigate directly to its dedicated section in Studio, Build, or Creators.
          </p>
        </div>

        {/* Mobile Swipeable Category Tabs */}
        <div className="flex items-center sm:justify-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-2 sm:pb-0 mb-6 sm:mb-14 -mx-4 px-4 sm:mx-0 sm:px-0">
          {serviceCategories.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  setIsExpanded(false);
                }}
                className={cn(
                  "shrink-0 px-3.5 sm:px-5 py-1.5 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer active:scale-95",
                  isSelected
                    ? "bg-rose-600 text-white shadow-md shadow-rose-600/20"
                    : "bg-white hover:bg-neutral-100 text-neutral-700 border border-neutral-200"
                )}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Compact App-Style Grid: 2 columns on mobile, 3 on tablet, 5 on desktop (2 rows by default in ALL) */}
        {status === "loading" ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4 md:gap-5 mb-8 sm:mb-10">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="p-5 rounded-2xl bg-white border border-neutral-200/80 space-y-3 animate-pulse">
                <div className="w-10 h-10 rounded-xl bg-neutral-200/80" />
                <div className="h-4 w-3/4 bg-neutral-200/80 rounded" />
                <div className="h-3 w-full bg-neutral-200/60 rounded" />
              </div>
            ))}
          </div>
        ) : status === "error" ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center space-y-3 mb-8 sm:mb-10">
            <AlertCircle className="w-6 h-6 text-rose-600 mx-auto" />
            <p className="text-sm font-semibold text-neutral-900">Unable to load services right now.</p>
            <button
              type="button"
              onClick={() => fetchLatest({ background: false, forceRefresh: true })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        ) : filteredServices.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center space-y-2 mb-8 sm:mb-10">
            <p className="text-sm font-semibold text-neutral-900">No services available in this category yet.</p>
          </div>
        ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4 md:gap-5 mb-8 sm:mb-10">
          {filteredServices.map((service, idx) => {
            // Visibility: 2 rows by default in ALL tab (mobile: 4 items, tablet: 6 items, desktop: 10 items)
            let visibilityClass = "flex";
            if (isAll && !isExpanded) {
              if (idx < 4) {
                visibilityClass = "flex";
              } else if (idx < 6) {
                visibilityClass = "hidden md:flex";
              } else if (idx < 10) {
                visibilityClass = "hidden lg:flex";
              } else {
                visibilityClass = "hidden";
              }
            }

            const isBuild = service.destinationHub === "BUILD";
            const isCreators = service.destinationHub === "CREATORS";

            return (
              <Link
                key={`${service.destinationHub}-${service.id}-${idx}`}
                href={service.link}
                onClick={(e) => {
                  if (!e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) {
                    e.preventDefault();
                    router.push(service.link);
                  }
                }}
                className={cn(
                  "p-3.5 sm:p-5 lg:p-6 rounded-2xl bg-white border transition-all duration-300 flex flex-col justify-between group active:scale-[0.98] cursor-pointer shadow-2xs hover:shadow-lg select-none",
                  isBuild
                    ? "border-neutral-200/80 hover:border-amber-400 hover:shadow-amber-500/10"
                    : isCreators
                    ? "border-neutral-200/80 hover:border-rose-400 hover:shadow-rose-500/10"
                    : "border-neutral-200/80 hover:border-rose-400/80 hover:shadow-rose-500/5",
                  visibilityClass
                )}
              >
                <div>
                  {/* Top: Icon + Destination Hub Pill */}
                  <div className="flex items-center justify-between gap-1.5 mb-2.5 sm:mb-3 lg:mb-4">
                    <div className={cn(
                      "w-8 h-8 sm:w-10 sm:h-10 lg:w-11 lg:h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105",
                      isBuild
                        ? "bg-amber-50/80 border border-amber-200/70 group-hover:bg-amber-100/90"
                        : isCreators
                        ? "bg-rose-50/90 border border-rose-200/70 group-hover:bg-rose-100"
                        : "bg-rose-50/70 border border-rose-100 group-hover:bg-rose-100/80"
                    )}>
                      {getServiceIcon(service.iconName, service.destinationHub)}
                    </div>

                    <span className={cn(
                      "text-[8.5px] sm:text-[9.5px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border shrink-0",
                      isBuild
                        ? "bg-amber-50 text-amber-700 border-amber-200/80"
                        : isCreators
                        ? "bg-rose-50 text-rose-700 border-rose-200/80"
                        : "bg-neutral-100 text-neutral-600 border-neutral-200/80"
                    )}>
                      {service.destinationHub}
                    </span>
                  </div>

                  <h3 className={cn(
                    "text-xs sm:text-sm lg:text-base font-bold text-neutral-900 mb-1 transition-colors line-clamp-1",
                    isBuild
                      ? "group-hover:text-amber-600"
                      : "group-hover:text-rose-600"
                  )}>
                    {service.title}
                  </h3>

                  <p className="text-[10px] sm:text-xs text-neutral-500 leading-relaxed line-clamp-2">
                    {service.description}
                  </p>
                </div>

                {/* Bottom Route Indicator */}
                <div className="pt-2.5 sm:pt-3 lg:pt-4 mt-1 border-t border-neutral-100 sm:border-t-0 flex items-center justify-between">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold transition-colors",
                      isBuild
                        ? "text-amber-600 group-hover:text-amber-700"
                        : isCreators
                        ? "text-rose-600 group-hover:text-rose-700"
                        : "text-rose-600 group-hover:text-rose-700"
                    )}
                  >
                    <span>
                      {isBuild
                        ? "Explore Build"
                        : isCreators
                        ? "Explore Creators"
                        : "Explore Studio"}
                    </span>
                    <ArrowRight className="w-2.5 h-2.5 sm:w-3 sm:h-3 group-hover:translate-x-1 transition-transform" />
                  </span>
                </div>
              </Link>
            );

          })}
        </div>
        )}

        {/* View All Services / Show Less Toggle Button (Unified for Mobile, Tablet & Desktop) */}
        {isAll && status === "ready" && filteredServices.length > 0 && (
          <div className="flex justify-center pt-1 sm:pt-2">
            <button
              onClick={() => {
                if (isExpanded) {
                  const el = document.getElementById("services");
                  if (el) {
                    el.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }
                setIsExpanded(!isExpanded);
              }}
              className="inline-flex items-center justify-center gap-2 px-7 sm:px-9 py-3 sm:py-3.5 rounded-xl bg-white hover:bg-neutral-100 text-neutral-900 font-bold text-xs uppercase tracking-wider border border-neutral-300 transition-all shadow-xs active:scale-95 cursor-pointer select-none group"
            >
              <span>{isExpanded ? "SHOW LESS" : "VIEW ALL SERVICES"}</span>
              {isExpanded ? (
                <ChevronUp className="w-3.5 h-3.5 group-hover:-translate-y-0.5 transition-transform text-neutral-600" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 group-hover:translate-y-0.5 transition-transform text-neutral-600" />
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
