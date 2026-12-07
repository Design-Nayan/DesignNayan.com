"use client";

import React, { useState } from "react";
import Link from "next/link";
import { 
  X, 
  MapPin, 
  CheckCircle2, 
  ArrowRight, 
  MessageSquare,
  Maximize2
} from "lucide-react";
import { ProjectItem } from "../types/projects.types";
import { formatWhatsAppUrl, subscribeToContactWhatsapp } from "@/lib/whatsapp";
import { siteConfig } from "@/config/site";
import { FullScreenImageViewer, ViewerImageItem } from "@/components/common/FullScreenImageViewer";

interface ProjectModalProps {
  project: ProjectItem | null;
  onClose: () => void;
}

export function ProjectModal({ project, onClose }: ProjectModalProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [whatsappRaw, setWhatsappRaw] = useState<string>(siteConfig.contact.whatsapp);

  React.useEffect(() => {
    return subscribeToContactWhatsapp(setWhatsappRaw);
  }, []);

  // Close on Escape key and prevent background scroll while open
  React.useEffect(() => {
    if (!project) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [project, onClose]);

  if (!project) return null;

  const currentHero = selectedImage || project.image;
  const uniqueGallery: string[] = [];
  if (project.image) uniqueGallery.push(project.image);
  for (const imgUrl of project.gallery || []) {
    if (imgUrl && !uniqueGallery.includes(imgUrl)) uniqueGallery.push(imgUrl);
  }
  const viewerImages: ViewerImageItem[] = uniqueGallery.map((url, idx) => ({
    src: url,
    alt: idx === 0 ? project.title : `${project.title} — View ${idx + 1}`,
    caption: `${project.title} • ${project.location}`,
  }));
  const viewerStartIndex = Math.max(0, uniqueGallery.indexOf(currentHero));

  return (
    <div
      onClick={onClose}
      data-lenis-prevent="true"
      className="fixed inset-0 z-[200] bg-neutral-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-200 font-sans"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        data-lenis-prevent="true"
        className="bg-white rounded-2xl sm:rounded-3xl max-w-2xl w-full max-h-[88vh] sm:max-h-[90vh] flex flex-col shadow-2xl border border-neutral-200 text-neutral-900 relative my-auto overflow-hidden"
      >
        
        {/* Floating Close Button - Highly visible, z-30, never covered by navbar */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-neutral-950/85 hover:bg-neutral-950 text-white backdrop-blur-md flex items-center justify-center text-sm font-bold z-30 shadow-xl active:scale-95 transition-transform cursor-pointer border border-white/20"
          aria-label="Close modal"
          title="Close (Esc)"
        >
          <X className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        {/* Scrollable Modal Content */}
        <div
          data-lenis-prevent="true"
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          className="overflow-y-auto overscroll-contain flex-1 min-h-0 p-4 sm:p-6 space-y-4 sm:space-y-6"
        >
          
          {/* Project Hero Image */}
          <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full bg-neutral-900 rounded-xl sm:rounded-2xl overflow-hidden -mt-1 sm:mt-0 group">
            <button
              type="button"
              onClick={() => setViewerOpen(true)}
              aria-label={`View ${project.title} full screen`}
              className="block w-full h-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
            >
              <img
                src={currentHero}
                alt={project.title}
                className="w-full h-full object-cover"
              />
            </button>
            <div className="absolute top-3 left-3 sm:top-4 sm:left-4 pointer-events-none">
              <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-md bg-neutral-950/80 backdrop-blur-md text-[9px] sm:text-xs font-bold tracking-wider text-white uppercase font-mono shadow-sm">
                {project.categoryTag}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setViewerOpen(true)}
              aria-label={`Expand ${project.title} image`}
              title="View full screen"
              className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-10 w-8 h-8 rounded-full bg-neutral-950/75 hover:bg-neutral-950 text-white backdrop-blur-md flex items-center justify-center border border-white/20 shadow-md cursor-pointer transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <div className="absolute bottom-2 left-2 right-12 sm:bottom-4 sm:left-4 sm:right-14 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3 sm:p-4 rounded-xl text-white pointer-events-none">
              <div className="flex items-center gap-1 text-[10px] sm:text-xs text-rose-400 font-semibold mb-0.5">
                <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                <span>{project.location}</span>
              </div>
              <h2 className="text-base sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
                {project.title}
              </h2>
            </div>
          </div>

          <FullScreenImageViewer
            isOpen={viewerOpen}
            onClose={() => setViewerOpen(false)}
            images={viewerImages}
            initialIndex={viewerStartIndex}
          />

          {/* Key Project Specs Pill Grid */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 bg-neutral-50 p-2.5 sm:p-3.5 rounded-xl border border-neutral-200/80 text-center">
            <div>
              <div className="text-[9px] sm:text-[10px] text-neutral-500 uppercase font-mono">Area / Scale</div>
              <div className="text-[11px] sm:text-xs font-bold text-neutral-950 font-mono mt-0.5">{project.area}</div>
            </div>
            <div>
              <div className="text-[9px] sm:text-[10px] text-neutral-500 uppercase font-mono">Completed</div>
              <div className="text-[11px] sm:text-xs font-bold text-neutral-950 font-mono mt-0.5">{project.year}</div>
            </div>
            <div>
              <div className="text-[9px] sm:text-[10px] text-neutral-500 uppercase font-mono">Client Type</div>
              <div className="text-[11px] sm:text-xs font-bold text-neutral-950 mt-0.5 truncate">{project.client}</div>
            </div>
          </div>

          {/* Project Overview */}
          <div className="space-y-1">
            <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-neutral-900 font-mono">
              Project Overview & Scope
            </h3>
            <p className="text-[11px] sm:text-xs text-neutral-600 leading-relaxed font-normal">
              {project.overview}
            </p>
          </div>

          {/* Project Highlights Checklist */}
          <div className="space-y-1.5">
            <h3 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-neutral-900 font-mono">
              Execution Highlights
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {project.highlights.map((highlight, idx) => (
                <div key={idx} className="flex items-start gap-1.5 text-[11px] sm:text-sm text-neutral-700">
                  <CheckCircle2 className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                  <span>{highlight}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Photo Gallery Thumbnails */}
          {project.gallery && project.gallery.length > 1 && (
            <div className="space-y-1.5">
              <h3 className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-neutral-500 font-mono">
                Project Gallery
              </h3>
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {project.gallery.map((imgUrl, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedImage(imgUrl)}
                    className={`relative w-16 sm:w-20 aspect-[4/3] rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                      currentHero === imgUrl ? "border-rose-600 scale-95" : "border-neutral-200 hover:border-neutral-400"
                    }`}
                  >
                    <img src={imgUrl} alt={`Thumbnail ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-3 sm:pt-4 pb-1 sm:pb-0 border-t border-neutral-100 flex flex-row items-center gap-2 sm:gap-3">
            <a
              href={formatWhatsAppUrl(
                whatsappRaw,
                `Hi Design Nayan! I was looking at your project *${project.title}* (${project.categoryTag} in ${project.location}) in your portfolio. I would like to discuss a similar project for my space.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-3 px-2 sm:px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] sm:text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all text-center whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>WhatsApp Us</span>
            </a>

            <Link
              href={`/contact?service=${encodeURIComponent(project.categoryTag)}&project=${encodeURIComponent(project.title)}`}
              onClick={onClose}
              className="flex-1 py-3 px-2 sm:px-4 rounded-xl bg-neutral-950 hover:bg-rose-600 text-white text-[11px] sm:text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all text-center whitespace-nowrap"
            >
              <span>Contact Us</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}
