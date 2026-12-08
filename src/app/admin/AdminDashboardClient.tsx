"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import {
  Building2,
  Users,
  Home as HomeIcon,
  Mail,
  Phone,
  MessageSquare,
  Plus,
  Trash2,
  Pencil,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  ExternalLink,
  Eye,
  EyeOff,
  UploadCloud,
  ImageIcon,
  Shield,
  Lock,
  LogOut,
  ChevronRight,
  Download,
  Layers,
  Settings,
  MapPin,
  Wallet,
  History,
  Clock,
  TrendingUp,
  AlertTriangle,
  Check,
  Filter,
  Palette,
  HardHat,
  Sparkles,
  Box,
  Truck,
  Package,
  Play,
  Video,
  Film,
  Camera,
  Hotel,
  BedDouble,
  Bath,
  Star,
  Info,
  PhoneCall,
  Sun,
  Moon,
  Key,
  ShieldCheck,
  QrCode,
  Copy,
  RefreshCw,
  Bell,
  Volume2,
  VolumeX,
  Smartphone,
  Sliders,
  Loader2,
  MessageSquareQuote,
  Quote,
  Award,
} from "lucide-react";

import { ProjectItem } from "@/modules/projects/types/projects.types";
import { 
  Creator, 
  CreatorCategory, 
  DeliverableFormat, 
  ReachTier, 
  CreatorDemographics, 
  CreatorCaseStudy, 
  CreatorRatePackage,
  CREATOR_CATEGORIES,
  CREATOR_REACH_TIERS,
} from "@/modules/creators/creators.types";
import { RentalProperty, StayProperty } from "@/modules/stay/types/stay.types";
import { StudioServiceDetail } from "@/modules/studio/types/studio.types";
import { BuildServiceDetail, MaterialCategory } from "@/modules/build/types/build.types";
import { TestimonialItem } from "@/modules/testimonials/types/testimonials.types";
import { PartnerBrand } from "@/modules/brands/types/brands.types";
import { initialAboutData } from "@/modules/about/data/about.data";
import { AboutPageData } from "@/modules/about/types/about.types";
import { initialContactData } from "@/modules/contact/data/contact.data";
import { ContactDetailsData } from "@/modules/contact/types/contact.types";
import { siteConfig } from "@/config/site";
import {
  dynamicMatch,
  buildTransactionSearchString,
  clearSensitiveAdminLocalStorage,
  parseDateYMD,
  getTimeRangeBounds,
  getPaymentMethodOptionsForRecord,
  filterFinancialRecords,
} from "./finances-shared";

import {
  getCreatorsFromDB,
  getProjectsFromDB,
  getStayRentalsFromDB,
  getStayHotelsFromDB,
  getStudioServicesFromDB,
  getBuildServicesFromDB,
  getMaterialsFromDB,
  getTestimonialsFromDB,
  getPartnerBrandsFromDB,
  getSiteSettingsFromDB,
  bumpClientCacheVersion,
  clearClientMemoryCache,
  sanitizeUrlSlug,
  ensureUniqueSlug,
  MAX_IMAGE_UPLOAD_BYTES,
  MAX_VIDEO_UPLOAD_BYTES,
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
} from "@/lib/db-service";
import { supabasePublic } from "@/lib/supabase";
import { normalizeMediaMimeType } from "@/lib/media-utils";

import {
  serverCreateSignedUploadUrl,
  serverUpsertCreator as upsertCreatorInDB,
  serverDeleteCreator as deleteCreatorFromDB,
  serverUpsertProject as upsertProjectInDB,
  serverDeleteProject as deleteProjectFromDB,
  serverUpsertStayRental as upsertStayRentalInDB,
  serverDeleteStayRental as deleteStayRentalFromDB,
  serverUpsertStayHotel as upsertStayHotelInDB,
  serverDeleteStayHotel as deleteStayHotelFromDB,
  serverUpsertStudioService as upsertStudioServiceInDB,
  serverDeleteStudioService as deleteStudioServiceFromDB,
  serverUpsertBuildService as upsertBuildServiceInDB,
  serverDeleteBuildService as deleteBuildServiceFromDB,
  serverUpsertMaterial as upsertMaterialInDB,
  serverDeleteMaterial as deleteMaterialFromDB,
  serverSaveAllMaterials as saveAllMaterialsInDB,
  serverUpsertTestimonial as upsertTestimonialInDB,
  serverDeleteTestimonial as deleteTestimonialFromDB,
  serverUpsertPartnerBrand as upsertPartnerBrandInDB,
  serverDeletePartnerBrand as deletePartnerBrandFromDB,
  serverSaveAllPartnerBrands as saveAllPartnerBrandsInDB,
  serverUpdateContactDetails as updateContactDetailsInDB,
  serverUpdateAboutContent as updateAboutContentInDB,
  serverUpdateTopCreators as updateTopCreatorsInDB,
  serverGetAdminEmail,
  serverUpdateAdminEmail,
  serverGetInquiries as getInquiriesFromDB,
  serverGetFinances as getFinancesFromDB,
  serverUpdateInquiryStatus as updateInquiryStatusInDB,
  serverDeleteInquiry as deleteInquiryFromDB,
  serverUpsertFinancialRecord as upsertFinancialRecordInDB,
  serverDeleteFinancialRecord as deleteFinancialRecordInDB,
  serverRestoreFullBackup,
  serverGetAdminBootstrap,
  type AdminBootstrapPayload,
} from "@/lib/admin-actions";
import { ConfirmDeleteModal } from "@/components/admin/ConfirmDeleteModal";

import {
  logoutAdminAction,
  changePasswordAction,
  checkSessionAction,
  getAdmin2FAStatusAction,
  beginAdmin2FAEnrollmentAction,
  confirmAdmin2FAEnrollmentAction,
  regenerateAdmin2FARecoveryCodesAction,
  disableAdmin2FAAction,
} from "./actions";

// Client-side Canvas WebP Image Optimizer returning a binary File for Supabase Storage upload
async function optimizeImageFileToWebP(file: File, maxWidth = 1400, quality = 0.82): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml" || file.type === "image/gif") {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      try {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            const baseName = file.name.replace(/\.[^/.]+$/, "") || "image";
            const optimizedFile = new File([blob], `${baseName}.webp`, {
              type: "image/webp",
              lastModified: Date.now(),
            });
            resolve(optimizedFile);
          },
          "image/webp",
          quality
        );
      } catch {
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

// Direct-to-Storage upload using server-generated Signed Upload URL (never sends binary/Base64 payload through Server Actions)
async function uploadMediaFileToStorage(
  file: File,
  folder: string,
  options?: {
    allowVideo?: boolean;
    maxWidth?: number;
    quality?: number;
    onProgress?: (percent: number) => void;
  }
): Promise<{ ok: boolean; publicUrl?: string; mediaType?: "image" | "video"; error?: string }> {
  const mime = normalizeMediaMimeType(file.type);
  const isImage = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mime);
  const isVideo = (ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(mime);

  if (!isImage && (!isVideo || !options?.allowVideo)) {
    return {
      ok: false,
      error: options?.allowVideo
        ? "Unsupported file format. Please upload JPG, PNG, WEBP, GIF, AVIF, MP4, WEBM, or MOV."
        : "Unsupported image format. Please upload JPG, PNG, WEBP, GIF, or AVIF.",
    };
  }

  const maxBytes = isVideo ? MAX_VIDEO_UPLOAD_BYTES : MAX_IMAGE_UPLOAD_BYTES;
  if (!file.size || file.size <= 0) {
    return { ok: false, error: "Selected file is empty." };
  }
  if (file.size > maxBytes) {
    const maxMB = Math.round(maxBytes / (1024 * 1024));
    const fileMB = (file.size / (1024 * 1024)).toFixed(1);
    return {
      ok: false,
      error: `File size (${fileMB} MB) exceeds the ${maxMB} MB limit for ${isVideo ? "videos" : "images"}.`,
    };
  }

  options?.onProgress?.(5);
  const fileToUpload = isImage
    ? await optimizeImageFileToWebP(file, options?.maxWidth ?? 1400, options?.quality ?? 0.82)
    : file;

  const uploadMime = normalizeMediaMimeType(fileToUpload.type || mime);
  const isUploadImage = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(uploadMime);
  const isUploadVideo = (ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(uploadMime);

  if (!isUploadImage && (!isUploadVideo || !options?.allowVideo)) {
    return {
      ok: false,
      error: options?.allowVideo
        ? "Unsupported file format. Please upload JPG, PNG, WEBP, GIF, AVIF, MP4, WEBM, or MOV."
        : "Unsupported image format. Please upload JPG, PNG, WEBP, GIF, or AVIF.",
    };
  }

  options?.onProgress?.(15);
  const signedRes = await serverCreateSignedUploadUrl({
    fileName: fileToUpload.name,
    contentType: uploadMime,
    fileSize: fileToUpload.size,
    folder,
  });

  if (!signedRes.ok || !signedRes.signedUrl || !signedRes.publicUrl) {
    return {
      ok: false,
      error: signedRes.error || "Failed to authorize media upload with Supabase Storage.",
    };
  }

  options?.onProgress?.(25);

  // Upload binary directly to Supabase Storage signed URL with real-time progress
  const xhrResult = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
    try {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", signedRes.signedUrl!, true);
      xhr.setRequestHeader("Content-Type", uploadMime);

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          const pct = Math.min(95, Math.round(25 + (ev.loaded / ev.total) * 70));
          options?.onProgress?.(pct);
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({ ok: true });
        } else {
          resolve({
            ok: false,
            error: `Storage upload rejected (HTTP ${xhr.status}).`,
          });
        }
      };

      xhr.onerror = () => {
        resolve({ ok: false, error: "Network error while uploading file to Supabase Storage." });
      };

      xhr.send(fileToUpload);
    } catch (err: any) {
      resolve({ ok: false, error: err?.message || "Upload failed." });
    }
  });

  if (!xhrResult.ok) {
    // Fallback to supabase-js uploadToSignedUrl if XHR PUT was blocked
    if (signedRes.path && signedRes.token) {
      const { error: sdkErr } = await supabasePublic.storage
        .from(signedRes.bucket || "media")
        .uploadToSignedUrl(signedRes.path, signedRes.token, fileToUpload, {
          contentType: uploadMime,
          upsert: false,
        });
      if (sdkErr) {
        return {
          ok: false,
          error: sdkErr.message || xhrResult.error || "Failed to upload media to Supabase Storage.",
        };
      }
    } else {
      return { ok: false, error: xhrResult.error || "Failed to upload media to Supabase Storage." };
    }
  }

  options?.onProgress?.(100);
  return {
    ok: true,
    publicUrl: signedRes.publicUrl,
    mediaType: isVideo ? "video" : "image",
  };
}

// Database-backed Client Inquiry type (no hardcoded demo records)
interface AdminInquiry {
  id: string;
  name: string;
  phone: string;
  email: string;
  service: string;
  budget: string;
  message: string;
  location: string;
  status: "NEW" | "IN REVIEW" | "CONTACTED" | "CLOSED";
  date: string;
}

// Income Data Types with Pending Payment tracking
export interface IncomeRecord {
  id: string;
  amount: number; // Received Amount (Actual collected income)
  totalAmount: number; // Total Project Deal / Contract Value
  pendingAmount: number; // Pending / Balance Due
  paymentStatus: "PAID" | "PARTIAL" | "PENDING";
  dueDate?: string; // Due date for pending balance
  category: string;
  clientName: string;
  clientPhone?: string;
  projectDetails: string;
  date: string; // YYYY-MM-DD
  paymentMethod: string;
  createdAt: string;
}

export interface IncomeAuditLog {
  id: string;
  action: "ADDED" | "EDITED" | "DELETED";
  description: string;
  timestamp: string;
  isoDate?: string;
}

export const INCOME_CATEGORIES = [
  "Web & Digital Development",
  "Design & Architecture",
  "Build & Construction",
  "Branding & Creative",
  "Creator Campaigns",
  "Stay & Property",
  "Other Services",
];

type TabType = "overview" | "portfolio" | "income" | "studio" | "build" | "creators" | "stays" | "testimonials" | "about" | "contact" | "inquiries" | "settings";
type TimeFilterType = "this_month" | "3_months" | "6_months" | "this_year" | "all_time";
export const STUDIO_CATEGORY_CONFIGS = {
  "DESIGN & ARCHITECTURE": {
    defaultPrice: "From ₹45 / sq.ft",
    placeholder: "e.g. From ₹45 / sq.ft or From ₹3,500 / view",
    formatHint: "sq.ft / view / facade",
    pricePresets: [
      "From ₹45 / sq.ft",
      "From ₹20 / sq.ft",
      "From ₹1,200 / sq.ft",
      "From ₹3,500 / view",
      "From ₹15,000 / facade",
      "Custom Scope",
    ],
    defaultIcon: "Box",
    icons: [
      { name: "Box", label: "Box (3D Renders / BIM)" },
      { name: "Grid", label: "Grid (Floor Planning & 2D Layouts)" },
      { name: "Sofa", label: "Sofa (Interior Designing)" },
      { name: "Building2", label: "Building2 (Architecture & Elevations)" },
      { name: "Compass", label: "Compass (Master Planning & Vastu)" },
      { name: "Layout", label: "Layout (Zoning & Space Planning)" },
    ],
  },
  "BRANDING & CREATIVE": {
    defaultPrice: "From ₹12,000 / identity",
    placeholder: "e.g. From ₹12,000 / identity or From ₹3,000 / reel",
    formatHint: "identity / creative / reel / shoot",
    pricePresets: [
      "From ₹12,000 / identity",
      "From ₹2,500 / creative",
      "From ₹3,000 / reel",
      "From ₹15,000 / shoot",
      "Custom Scope",
    ],
    defaultIcon: "Sparkles",
    icons: [
      { name: "Sparkles", label: "Sparkles (Branding & Identity System)" },
      { name: "Palette", label: "Palette (Graphic Design & Print)" },
      { name: "Film", label: "Film (Video Editing & Reels)" },
      { name: "Camera", label: "Camera (Content Creation & Shoots)" },
      { name: "Megaphone", label: "Megaphone (Campaigns & Launches)" },
      { name: "Users", label: "Users (Audience & Community Content)" },
    ],
  },
  "DIGITAL & MARKETING": {
    defaultPrice: "From ₹25,000 / site",
    placeholder: "e.g. From ₹25,000 / site or From ₹15,000 / mo",
    formatHint: "site / monthly retainer / campaign",
    pricePresets: [
      "From ₹25,000 / site",
      "From ₹15,000 / mo",
      "From ₹35,000 / campaign",
      "Monthly Retainer",
      "Custom Scope",
    ],
    defaultIcon: "Laptop",
    icons: [
      { name: "Laptop", label: "Laptop (Websites & Web Apps)" },
      { name: "Share2", label: "Share2 (Social Media Management)" },
      { name: "Target", label: "Target (Performance Marketing & Ads)" },
      { name: "TrendingUp", label: "TrendingUp (SEO & Traffic Growth)" },
      { name: "Users", label: "Users (Lead Funnels & Community)" },
      { name: "Megaphone", label: "Megaphone (Digital Announcements)" },
    ],
  },
} as const;

export const BUILD_ICON_OPTIONS = [
  { name: "HardHat", label: "HardHat (Civil Construction & Site Execution)" },
  { name: "Truck", label: "Truck (Raw Materials & Logistics)" },
  { name: "Calculator", label: "Calculator (BOQ & Cost Estimation)" },
  { name: "Briefcase", label: "Briefcase (Turnkey EPC Contracting)" },
  { name: "ShieldCheck", label: "ShieldCheck (Structural Safety & QC Audit)" },
  { name: "Layers", label: "Layers (RCC Framing & Multi-Tier Works)" },
  { name: "Compass", label: "Compass (Structural Survey & Site Layouts)" },
] as const;

export const CREATOR_DELIVERABLES: DeliverableFormat[] = [
  "4K Viral Reels & TikTok",
  "YouTube Long-Form",
  "Commercial Production",
  "Editorial Photo Stills",
  "3D / CGI Product VFX",
];

export const isVideoMedia = (url?: string): boolean => {
  if (!url) return false;
  const clean = url.trim().toLowerCase();
  return (
    clean.startsWith("data:video/") ||
    clean.includes("youtube.com") ||
    clean.includes("youtu.be") ||
    clean.includes("vimeo.com") ||
    /\.(mp4|webm|ogg|mov|m4v)($|\?)/i.test(clean)
  );
};

export const getEmbedUrl = (url?: string): string | null => {
  if (!url) return null;
  const trimmed = url.trim();
  const ytMatch = trimmed.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/
  );
  if (ytMatch) {
    return `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=1&mute=1&loop=1&playlist=${ytMatch[1]}`;
  }
  const vimeoMatch = trimmed.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1&muted=1&loop=1`;
  }
  return null;
};

type PaymentStatusFilter = "ALL" | "PAID" | "PENDING_ONLY";

export type UnifiedStayItem =
  | { kind: "rental"; item: RentalProperty }
  | { kind: "hotel"; item: StayProperty };

function computeBootstrapSyncErrors(bootstrap?: AdminBootstrapPayload | null): string[] {
  if (!bootstrap) return [];
  const failed: string[] = [];
  if (bootstrap.creators === null) failed.push("Creators");
  if (bootstrap.projects === null) failed.push("Portfolio");
  if (bootstrap.rentals === null) failed.push("Stay Rentals");
  if (bootstrap.hotels === null) failed.push("Stay Hotels");
  if (bootstrap.studioServices === null) failed.push("Studio Services");
  if (bootstrap.buildServices === null) failed.push("Build Services");
  if (bootstrap.materials === null) failed.push("Materials");
  if (bootstrap.testimonials === null) failed.push("Testimonials");
  if (bootstrap.partnerBrands === null) failed.push("Partner Brands");
  if (bootstrap.siteSettings === null) failed.push("Site Settings");
  if (bootstrap.inquiries === null) failed.push("Client Inquiries");
  if (bootstrap.finances === null) failed.push("Finances");
  return failed;
}

export default function AdminDashboardClient({
  initialBootstrap = null,
}: {
  initialBootstrap?: AdminBootstrapPayload | null;
}) {
  // Authentication State (Guarded by server-side Edge Middleware)
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [passcode, setPasscode] = useState("");
  const [showLoginPasscode, setShowLoginPasscode] = useState(false);
  const [authError, setAuthError] = useState("");

  // Navigation State
  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "error">("success");
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const [isSavingContact, setIsSavingContact] = useState<boolean>(false);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<{
    slot: string;
    message: string;
    retry?: () => void;
  } | null>(null);

  // Stays Tab Sub-Filter & Management States
  const [stayFilter, setStayFilter] = useState<"ALL" | "RENTALS" | "HOTELS">("ALL");
  const [staySearchQuery, setStaySearchQuery] = useState("");
  const [stayModalOpen, setStayModalOpen] = useState(false);
  const [stayModalType, setStayModalType] = useState<"rental" | "hotel">("rental");
  const [editingStayProperty, setEditingStayProperty] = useState<UnifiedStayItem | null>(null);
  const [viewingStayProperty, setViewingStayProperty] = useState<UnifiedStayItem | null>(null);
  const [stayPhoto, setStayPhoto] = useState<string>("");
  const [stayFurnishing, setStayFurnishing] = useState<string>("Fully Furnished");
  const [stayCategory, setStayCategory] = useState<string>("Vacation Home");

  // Live Database Hydration & Error States
  const [isHydratingDB, setIsHydratingDB] = useState<boolean>(!initialBootstrap);
  const [dbSyncErrors, setDbSyncErrors] = useState<string[]>(() =>
    computeBootstrapSyncErrors(initialBootstrap)
  );
  const [syncNonce, setSyncNonce] = useState<number>(0);

  // Reusable Centered Delete Confirmation Modal State
  const [pendingDelete, setPendingDelete] = useState<{
    title: string;
    description: string;
    confirmLabel?: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [isConfirmDeleting, setIsConfirmDeleting] = useState<boolean>(false);

  // Race-safe Inquiry Auto-Polling Refs
  const inquiryMutationEpochRef = useRef<number>(0);
  const isInquiryMutatingRef = useRef<boolean>(false);
  const deletedInquiryIdsRef = useRef<Set<string>>(new Set());
  const knownInquiryIdsRef = useRef<Set<string>>(
    new Set((initialBootstrap?.inquiries ?? []).map((inq) => inq.id))
  );
  const hasSeededInquiryIdsRef = useRef<boolean>(Boolean(initialBootstrap?.inquiries));

  // Core Data States (Populated from SSR bootstrap when available, otherwise live Supabase DB)
  const [projects, setProjects] = useState<ProjectItem[]>(() => initialBootstrap?.projects ?? []);
  const [creators, setCreators] = useState<Creator[]>(() => initialBootstrap?.creators ?? []);
  const [topCreatorIds, setTopCreatorIds] = useState<string[]>(() =>
    Array.isArray(initialBootstrap?.siteSettings?.topCreatorIds)
      ? initialBootstrap.siteSettings.topCreatorIds
      : []
  );
  const [creatorModalOpen, setCreatorModalOpen] = useState(false);
  const [editingCreator, setEditingCreator] = useState<Creator | null>(null);
  const [viewingCreator, setViewingCreator] = useState<Creator | null>(null);
  const [creatorSearchQuery, setCreatorSearchQuery] = useState("");
  const [creatorCategoryFilter, setCreatorCategoryFilter] = useState("ALL");
  const [creatorAvatar, setCreatorAvatar] = useState<string>("");
  const [creatorMediaType, setCreatorMediaType] = useState<"image" | "video">("image");
  const [creatorShowcaseMedia, setCreatorShowcaseMedia] = useState<string>("");
  const [creatorDraftPackages, setCreatorDraftPackages] = useState<CreatorRatePackage[]>([]);
  const [creatorDraftCaseStudies, setCreatorDraftCaseStudies] = useState<CreatorCaseStudy[]>([]);
  const [creatorDraftTopLocations, setCreatorDraftTopLocations] = useState<
    { name: string; percentage: number }[]
  >([]);
  const [rentals, setRentals] = useState<RentalProperty[]>(() => initialBootstrap?.rentals ?? []);
  const [hotels, setHotels] = useState<StayProperty[]>(() => initialBootstrap?.hotels ?? []);
  const [inquiries, setInquiries] = useState<AdminInquiry[]>(() => initialBootstrap?.inquiries ?? []);
  const [settings, setSettings] = useState<{
    name: string;
    phone: string;
    email: string;
    address: string;
    whatsapp: string;
  }>({
    name: siteConfig.name,
    phone: siteConfig.contact.phone,
    email: siteConfig.contact.email,
    address: siteConfig.contact.address,
    whatsapp: siteConfig.contact.whatsapp,
  });

  // Settings & Security States (Server-side 2FA — never persisted in localStorage)
  const [themeMode, setThemeMode] = useState<"light" | "dark">("light");
  const [adminEmail, setAdminEmail] = useState<string>(
    () => (initialBootstrap?.adminEmail?.ok && initialBootstrap.adminEmail.email) || "admin@designnayan.com"
  );
  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean>(
    () => Boolean(initialBootstrap?.twoFactorStatus?.ok && initialBootstrap.twoFactorStatus.enabled)
  );
  const [twoFactorSecret, setTwoFactorSecret] = useState<string>("");
  const [twoFactorQrCode, setTwoFactorQrCode] = useState<string>("");
  const [twoFactorQrDataUrl, setTwoFactorQrDataUrl] = useState<string>("");
  const [twoFactorVerifyInput, setTwoFactorVerifyInput] = useState<string>("");
  const [isSettingUp2FA, setIsSettingUp2FA] = useState<boolean>(false);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [recoveryCodesRemaining, setRecoveryCodesRemaining] = useState<number>(
    () =>
      initialBootstrap?.twoFactorStatus?.ok
        ? Number(initialBootstrap.twoFactorStatus.recoveryCodesRemaining ?? 0)
        : 0
  );
  const [isDisabling2FA, setIsDisabling2FA] = useState<boolean>(false);
  const [disable2FAPassword, setDisable2FAPassword] = useState<string>("");
  const [disable2FACode, setDisable2FACode] = useState<string>("");
  const [isRegeneratingCodes, setIsRegeneratingCodes] = useState<boolean>(false);
  const [regenerateTotpCode, setRegenerateTotpCode] = useState<string>("");

  // Login 2FA Flow
  const [twoFactorLoginStep, setTwoFactorLoginStep] = useState(false);
  const [loginOtpCode, setLoginOtpCode] = useState("");
  const [useBackupCodeLogin, setUseBackupCodeLogin] = useState(false);

  // Settings Credentials Forms
  const [emailInput, setEmailInput] = useState(
    () => (initialBootstrap?.adminEmail?.ok && initialBootstrap.adminEmail.email) || "admin@designnayan.com"
  );
  const [currentPasscodeInput, setCurrentPasscodeInput] = useState("");
  const [newPasscodeInput, setNewPasscodeInput] = useState("");
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState("");
  const [showCurrentPasscode, setShowCurrentPasscode] = useState(false);
  const [showNewPasscode, setShowNewPasscode] = useState(false);
  const [passcodeError, setPasscodeError] = useState("");
  const [passcodeSuccess, setPasscodeSuccess] = useState("");

  // System & Notification Preferences
  const [sessionTimeout, setSessionTimeout] = useState<string>("2h");
  const [soundAlertEnabled, setSoundAlertEnabled] = useState<boolean>(true);
  const [pushNotificationEnabled, setPushNotificationEnabled] = useState<boolean>(false);

  // Restore & Reset States
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [restoreJsonFile, setRestoreJsonFile] = useState<File | null>(null);
  const [restorePreviewCount, setRestorePreviewCount] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  // About Page State
  const [aboutData, setAboutData] = useState<AboutPageData>(
    () => initialBootstrap?.siteSettings?.about ?? initialAboutData
  );
  const [isSavingAbout, setIsSavingAbout] = useState(false);


  // Contact Details State
  const [contactData, setContactData] = useState<ContactDetailsData>(
    () => initialBootstrap?.siteSettings?.contact ?? initialContactData
  );

  // Testimonials & Brands States
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>(
    () => initialBootstrap?.testimonials ?? []
  );
  const [testimonialModalOpen, setTestimonialModalOpen] = useState(false);
  const [editingTestimonial, setEditingTestimonial] = useState<TestimonialItem | null>(null);
  const [testimonialSearchQuery, setTestimonialSearchQuery] = useState("");
  const [testimonialRating, setTestimonialRating] = useState<number>(5);
  const [testimonialAvatar, setTestimonialAvatar] = useState<string>("");

  const [partnerBrands, setPartnerBrands] = useState<PartnerBrand[]>(
    () => initialBootstrap?.partnerBrands ?? []
  );
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<PartnerBrand | null>(null);
  const [brandSearchQuery, setBrandSearchQuery] = useState("");
  const [testimonialsActiveSubTab, setTestimonialsActiveSubTab] = useState<"reviews" | "brands">("reviews");

  // Synchronize Testimonial modal fields when opening or editing
  useEffect(() => {
    if (testimonialModalOpen) {
      if (editingTestimonial) {
        setTestimonialRating(editingTestimonial.rating || 5);
        setTestimonialAvatar(editingTestimonial.avatar || "");
      } else {
        setTestimonialRating(5);
        setTestimonialAvatar("");
      }
    }
  }, [testimonialModalOpen, editingTestimonial]);

  // Studio & Design Services States
  const [studioServices, setStudioServices] = useState<StudioServiceDetail[]>(
    () => initialBootstrap?.studioServices ?? []
  );
  const [studioModalOpen, setStudioModalOpen] = useState(false);
  const [editingStudioService, setEditingStudioService] = useState<StudioServiceDetail | null>(null);
  const [viewingStudioService, setViewingStudioService] = useState<StudioServiceDetail | null>(null);
  const [studioSearchQuery, setStudioSearchQuery] = useState("");
  const [studioCategoryFilter, setStudioCategoryFilter] = useState("ALL");
  const [studioModalCategory, setStudioModalCategory] = useState<"DESIGN & ARCHITECTURE" | "BRANDING & CREATIVE" | "DIGITAL & MARKETING">("DESIGN & ARCHITECTURE");
  const [studioPriceGuide, setStudioPriceGuide] = useState<string>("");
  const [studioIconName, setStudioIconName] = useState<string>("Box");

  // Synchronize Studio modal fields when opening or editing
  useEffect(() => {
    if (studioModalOpen) {
      if (editingStudioService) {
        setStudioModalCategory(editingStudioService.category);
        setStudioPriceGuide(editingStudioService.priceGuide || "");
        setStudioIconName(editingStudioService.iconName || "Box");
      } else {
        const cat = "DESIGN & ARCHITECTURE";
        setStudioModalCategory(cat);
        setStudioPriceGuide(STUDIO_CATEGORY_CONFIGS[cat].defaultPrice);
        setStudioIconName(STUDIO_CATEGORY_CONFIGS[cat].defaultIcon);
      }
    }
  }, [studioModalOpen, editingStudioService]);

  // Build & Civil Services States
  const [buildServices, setBuildServices] = useState<BuildServiceDetail[]>(
    () => initialBootstrap?.buildServices ?? []
  );
  const [buildModalOpen, setBuildModalOpen] = useState(false);
  const [editingBuildService, setEditingBuildService] = useState<BuildServiceDetail | null>(null);
  const [viewingBuildService, setViewingBuildService] = useState<BuildServiceDetail | null>(null);
  const [buildSearchQuery, setBuildSearchQuery] = useState("");
  const [buildIconName, setBuildIconName] = useState<string>("HardHat");

  // Synchronize Build modal fields when opening or editing
  useEffect(() => {
    if (buildModalOpen) {
      if (editingBuildService) {
        setBuildIconName(editingBuildService.iconName || "HardHat");
      } else {
        setBuildIconName("HardHat");
      }
    }
  }, [buildModalOpen, editingBuildService]);

  // Synchronize Creator modal fields when opening or editing
  useEffect(() => {
    if (creatorModalOpen) {
      if (editingCreator) {
        setCreatorAvatar(editingCreator.avatar || "");
        if (editingCreator.videoPreviewUrl) {
          setCreatorMediaType("video");
          setCreatorShowcaseMedia(editingCreator.videoPreviewUrl);
        } else {
          setCreatorMediaType(isVideoMedia(editingCreator.featuredImage) ? "video" : "image");
          setCreatorShowcaseMedia(editingCreator.featuredImage || "");
        }
      } else {
        setCreatorAvatar("");
        setCreatorMediaType("image");
        setCreatorShowcaseMedia("");
      }
    }
  }, [creatorModalOpen, editingCreator]);

  // Synchronize Stay modal fields when opening or editing
  useEffect(() => {
    if (stayModalOpen) {
      if (editingStayProperty) {
        setStayModalType(editingStayProperty.kind);
        setStayPhoto(editingStayProperty.item.image || "");
        if (editingStayProperty.kind === "rental") {
          setStayFurnishing(editingStayProperty.item.furnishing || "Fully Furnished");
        } else {
          setStayCategory(editingStayProperty.item.category || "Vacation Home");
        }
      } else {
        setStayPhoto("");
        setStayFurnishing("Fully Furnished");
        setStayCategory("Vacation Home");
      }
    }
  }, [stayModalOpen, editingStayProperty]);

  // Wholesale Materials States
  const [materials, setMaterials] = useState<MaterialCategory[]>(
    () => initialBootstrap?.materials ?? []
  );
  const [materialModalOpen, setMaterialModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<MaterialCategory | null>(null);
  const [viewingMaterial, setViewingMaterial] = useState<MaterialCategory | null>(null);

  // Income Management States (Populated from SSR bootstrap or live Supabase DB)
  const [incomeRecords, setIncomeRecords] = useState<IncomeRecord[]>(
    () => (Array.isArray(initialBootstrap?.finances?.records) ? initialBootstrap.finances.records : [])
  );
  const [incomeAuditLogs, setIncomeAuditLogs] = useState<IncomeAuditLog[]>(
    () => (Array.isArray(initialBootstrap?.finances?.logs) ? initialBootstrap.finances.logs : [])
  );
  const [incomeTimeFilter, setIncomeTimeFilter] = useState<TimeFilterType>("this_month");
  const [incomeCategoryFilter, setIncomeCategoryFilter] = useState<string>("ALL");
  const [incomePaymentFilter, setIncomePaymentFilter] = useState<PaymentStatusFilter>("ALL");
  const [incomeSearchQuery, setIncomeSearchQuery] = useState("");

  // Modals & Mini Popups
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<IncomeRecord | null>(null);
  const [viewingIncomeDetail, setViewingIncomeDetail] = useState<IncomeRecord | null>(null);

  // Portfolio Modal States
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [viewingProjectDetail, setViewingProjectDetail] = useState<ProjectItem | null>(null);
  const [projectCoverPhoto, setProjectCoverPhoto] = useState<string>("");
  const [projectGalleryPhotos, setProjectGalleryPhotos] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [projectCategoryFilter, setProjectCategoryFilter] = useState("ALL");

  // Sync photo states whenever modal opens or active project changes
  useEffect(() => {
    if (projectModalOpen) {
      setProjectCoverPhoto(editingProject?.image || "");
      setProjectGalleryPhotos(editingProject?.gallery || (editingProject?.image ? [editingProject.image] : []));
    } else {
      setProjectCoverPhoto("");
      setProjectGalleryPhotos([]);
    }
  }, [projectModalOpen, editingProject]);

  // Generate local scannable QR code data URL from otpauth:// URI (zero external requests)
  useEffect(() => {
    let active = true;
    if (!twoFactorQrCode) {
      setTwoFactorQrDataUrl("");
      return;
    }
    QRCode.toDataURL(twoFactorQrCode, {
      width: 176,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#111827", light: "#ffffff" },
    })
      .then((dataUrl) => {
        if (active) setTwoFactorQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setTwoFactorQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [twoFactorQrCode]);

  // Load non-data UI preferences and purge legacy client-side auth keys
  useEffect(() => {
    const savedTheme = localStorage.getItem("dn_admin_theme") as "light" | "dark" | null;
    if (savedTheme === "light" || savedTheme === "dark") {
      setThemeMode(savedTheme);
      if (typeof document !== "undefined") {
        if (savedTheme === "dark") {
          document.documentElement.classList.add("dark");
        } else {
          document.documentElement.classList.remove("dark");
        }
      }
    }

    const savedEmail = localStorage.getItem("dn_admin_email");
    if (savedEmail) {
      setAdminEmail(savedEmail);
      setEmailInput(savedEmail);
    }

    // Purge any legacy client-side passcode or 2FA localStorage keys (`SEC-02` / `SEC-06`)
    try {
      localStorage.removeItem("dn_admin_passcode");
      localStorage.removeItem("dn_admin_2fa_enabled");
      localStorage.removeItem("dn_admin_2fa_secret");
      localStorage.removeItem("dn_admin_backup_codes");
    } catch {}

    const savedTimeout = localStorage.getItem("dn_admin_session_timeout");
    if (savedTimeout) {
      setSessionTimeout(savedTimeout);
    }

    const savedSound = localStorage.getItem("dn_admin_sound_alert");
    if (savedSound !== null) {
      setSoundAlertEnabled(savedSound === "true");
    }

    const savedPush = localStorage.getItem("dn_admin_push_alerts");
    if (savedPush !== null) {
      setPushNotificationEnabled(savedPush === "true");
    }
  }, []);

  // Hydrate all collections via single consolidated server bootstrap (skips redundant mount fetch when SSR-hydrated)
  useEffect(() => {
    if (syncNonce === 0 && initialBootstrap) {
      return;
    }

    let isMounted = true;
    async function syncFromSupabase() {
      if (isMounted) {
        setIsHydratingDB(true);
        setDbSyncErrors([]);
      }
      try {
        const bootstrap = await serverGetAdminBootstrap();
        if (!isMounted) return;

        const {
          creators: creatorsDB,
          projects: projectsDB,
          rentals: rentalsDB,
          hotels: hotelsDB,
          studioServices: studioDB,
          buildServices: buildDB,
          materials: materialsDB,
          testimonials: testimonialsDB,
          partnerBrands: brandsDB,
          siteSettings: settingsDB,
          inquiries: inquiriesDB,
          finances: financeDB,
          twoFactorStatus: twoFaStatusDB,
          adminEmail: adminEmailDB,
        } = bootstrap;

        const failedSections = computeBootstrapSyncErrors(bootstrap);

        if (creatorsDB !== null) {
          setCreators(creatorsDB);
          try { localStorage.setItem("dn_creators", JSON.stringify(creatorsDB)); } catch {}
        }
        if (projectsDB !== null) {
          setProjects(projectsDB);
          try { localStorage.setItem("dn_projects", JSON.stringify(projectsDB)); } catch {}
        }
        if (rentalsDB !== null) {
          setRentals(rentalsDB);
          try { localStorage.setItem("dn_stay_rentals", JSON.stringify(rentalsDB)); } catch {}
        }
        if (hotelsDB !== null) {
          setHotels(hotelsDB);
          try { localStorage.setItem("dn_stay_hotels", JSON.stringify(hotelsDB)); } catch {}
        }
        if (studioDB !== null) {
          setStudioServices(studioDB);
          try { localStorage.setItem("dn_studio_services", JSON.stringify(studioDB)); } catch {}
        }
        if (buildDB !== null) {
          setBuildServices(buildDB);
          try { localStorage.setItem("dn_build_services", JSON.stringify(buildDB)); } catch {}
        }
        if (materialsDB !== null) {
          setMaterials(materialsDB);
          try { localStorage.setItem("dn_build_materials", JSON.stringify(materialsDB)); } catch {}
        }
        if (testimonialsDB !== null) {
          setTestimonials(testimonialsDB);
          try { localStorage.setItem("dn_testimonials", JSON.stringify(testimonialsDB)); } catch {}
        }
        if (brandsDB !== null) {
          setPartnerBrands(brandsDB);
          try { localStorage.setItem("dn_partner_brands", JSON.stringify(brandsDB)); } catch {}
        }
        if (settingsDB !== null) {
          if (settingsDB?.about) {
            setAboutData(settingsDB.about);
            try { localStorage.setItem("dn_about_data", JSON.stringify(settingsDB.about)); } catch {}
          }
          if (settingsDB?.contact) {
            setContactData(settingsDB.contact);
            try { localStorage.setItem("dn_contact_details", JSON.stringify(settingsDB.contact)); } catch {}
          }
          if (Array.isArray(settingsDB?.topCreatorIds)) {
            setTopCreatorIds(settingsDB.topCreatorIds);
            try { localStorage.setItem("dn_top_creators", JSON.stringify(settingsDB.topCreatorIds)); } catch {}
          }
        }
        if (inquiriesDB !== null) {
          const filteredInquiries = inquiriesDB.filter(
            (inq) => !deletedInquiryIdsRef.current.has(inq.id)
          );
          setInquiries(filteredInquiries);
          knownInquiryIdsRef.current = new Set(filteredInquiries.map((inq) => inq.id));
          hasSeededInquiryIdsRef.current = true;
          try { localStorage.setItem("dn_inquiries", JSON.stringify(filteredInquiries)); } catch {}
        }
        if (financeDB !== null) {
          if (Array.isArray(financeDB.records)) {
            setIncomeRecords(financeDB.records);
            try { localStorage.setItem("dn_admin_income", JSON.stringify(financeDB.records)); } catch {}
          }
          if (Array.isArray(financeDB.logs)) {
            setIncomeAuditLogs(financeDB.logs);
            try { localStorage.setItem("dn_admin_income_logs", JSON.stringify(financeDB.logs)); } catch {}
          }
        }
        if (twoFaStatusDB && twoFaStatusDB.ok) {
          setTwoFactorEnabled(Boolean(twoFaStatusDB.enabled));
          setRecoveryCodesRemaining(Number(twoFaStatusDB.recoveryCodesRemaining ?? 0));
        }
        if (adminEmailDB?.ok && adminEmailDB.email) {
          setAdminEmail(adminEmailDB.email);
          setEmailInput(adminEmailDB.email);
          try { localStorage.setItem("dn_admin_email", adminEmailDB.email); } catch {}
        }

        setDbSyncErrors(failedSections);
      } catch (err: any) {
        if (String(err?.message || "").toLowerCase().includes("unauthorized")) {
          clearSensitiveAdminLocalStorage();
          clearClientMemoryCache();
          if (isMounted) {
            setIsAuthenticated(false);
            setInquiries([]);
            setIncomeRecords([]);
            setIncomeAuditLogs([]);
          }
          window.location.replace("/");
          return;
        }
        console.error("Supabase hydration error in Admin:", err);
        if (isMounted) {
          setDbSyncErrors(["Database connection"]);
        }
      } finally {
        if (isMounted) {
          setIsHydratingDB(false);
        }
      }
    }

    syncFromSupabase();
    return () => {
      isMounted = false;
    };
  }, [syncNonce, initialBootstrap]);

  // Secure Visibility-Aware 15-Second Automatic Inquiry Polling (Race-Safe against deletes & status edits)
  useEffect(() => {
    if (!isAuthenticated) return;

    let active = true;
    let inFlight = false;

    const pollInquiries = async () => {
      if (!active || inFlight) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      if (isInquiryMutatingRef.current) return;

      inFlight = true;
      const startEpoch = inquiryMutationEpochRef.current;

      try {
        const freshInquiries = await getInquiriesFromDB();
        if (!active) return;

        // Discard stale poll response if any inquiry status change or delete occurred while in flight
        if (inquiryMutationEpochRef.current !== startEpoch || isInquiryMutatingRef.current) {
          return;
        }

        if (!Array.isArray(freshInquiries)) return;

        // Deduplicate by ID and exclude any inquiry already deleted locally in this session
        const seenIds = new Set<string>();
        const cleanInquiries: AdminInquiry[] = [];
        for (const inq of freshInquiries) {
          if (!inq?.id || seenIds.has(inq.id) || deletedInquiryIdsRef.current.has(inq.id)) {
            continue;
          }
          seenIds.add(inq.id);
          cleanInquiries.push(inq);
        }

        let newCount = 0;
        if (hasSeededInquiryIdsRef.current) {
          for (const inq of cleanInquiries) {
            if (!knownInquiryIdsRef.current.has(inq.id)) {
              newCount++;
            }
          }
        }
        knownInquiryIdsRef.current = new Set(cleanInquiries.map((inq) => inq.id));
        hasSeededInquiryIdsRef.current = true;

        setInquiries((prev) => {
          if (
            prev.length === cleanInquiries.length &&
            prev.every(
              (item, idx) =>
                item.id === cleanInquiries[idx].id &&
                item.status === cleanInquiries[idx].status &&
                item.message === cleanInquiries[idx].message
            )
          ) {
            return prev;
          }
          return cleanInquiries;
        });

        try {
          localStorage.setItem("dn_inquiries", JSON.stringify(cleanInquiries));
        } catch {}

        if (newCount > 0) {
          showToast(
            newCount === 1 ? "New client inquiry received" : `${newCount} new client inquiries received`
          );
        }
      } catch (err: any) {
        if (!active) return;
        if (String(err?.message || "").toLowerCase().includes("unauthorized")) {
          clearSensitiveAdminLocalStorage();
          clearClientMemoryCache();
          setIsAuthenticated(false);
          setInquiries([]);
          setIncomeRecords([]);
          setIncomeAuditLogs([]);
          window.location.replace("/");
        }
      } finally {
        inFlight = false;
      }
    };

    const intervalId = window.setInterval(() => {
      void pollInquiries();
    }, 15_000);

    const handleVisibilityOrOnline = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        void pollInquiries();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrOnline);
    window.addEventListener("online", handleVisibilityOrOnline);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityOrOnline);
      window.removeEventListener("online", handleVisibilityOrOnline);
    };
  }, [isAuthenticated]);

  // SEC-3.3-02: BFCache / Back-Forward Navigation Guard for /admin
  // Re-verifies active server session on `pageshow` (especially when restored from browser BFCache via `event.persisted`)
  // and on tab visibility restore, immediately purging sensitive memory/storage and replacing history if unauthenticated.
  useEffect(() => {
    let active = true;

    const verifyActiveAdminSession = async (isPersistedRestore: boolean) => {
      if (isPersistedRestore) {
        // Immediately hide and clear sensitive state while re-verifying a BFCache snapshot
        setInquiries([]);
        setIncomeRecords([]);
        setIncomeAuditLogs([]);
      }
      try {
        const res = await checkSessionAction();
        if (!active) return;
        if (!res.authenticated) {
          setIsAuthenticated(false);
          setInquiries([]);
          setIncomeRecords([]);
          setIncomeAuditLogs([]);
          clearSensitiveAdminLocalStorage();
          clearClientMemoryCache();
          window.location.replace("/");
        } else if (isPersistedRestore) {
          // Force a clean server render if restored from BFCache while still authenticated
          window.location.reload();
        }
      } catch {
        if (!active) return;
        setIsAuthenticated(false);
        setInquiries([]);
        setIncomeRecords([]);
        setIncomeAuditLogs([]);
        clearSensitiveAdminLocalStorage();
        clearClientMemoryCache();
        window.location.replace("/");
      }
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      const navEntries =
        typeof performance !== "undefined" && typeof performance.getEntriesByType === "function"
          ? (performance.getEntriesByType("navigation") as PerformanceNavigationTiming[])
          : [];
      const isBackForward =
        event.persisted || (navEntries.length > 0 && navEntries[0].type === "back_forward");
      if (isBackForward) {
        verifyActiveAdminSession(true);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        verifyActiveAdminSession(false);
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      active = false;
      window.removeEventListener("pageshow", handlePageShow);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // Native Web Audio API Luxury Chime (Zero audio files or external CDNs needed)
  const playInquiryChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      // Tone 1 (E5 - 659.25Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(659.25, now);
      gain1.gain.setValueAtTime(0.18, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.35);

      // Tone 2 (B5 - 987.77Hz - Harmonic lift)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(987.77, now + 0.12);
      gain2.gain.setValueAtTime(0.22, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.6);
    } catch {}
  };

  // Web Notification API Handler for Desktop Push Alerts
  const handleTogglePushNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      showToast("Desktop push alerts are not supported in this browser");
      return;
    }

    if (!pushNotificationEnabled) {
      try {
        const permission = await Notification.requestPermission();
        if (permission === "granted") {
          setPushNotificationEnabled(true);
          try {
            localStorage.setItem("dn_admin_push_alerts", "true");
          } catch {}
          new Notification("Design Nayan Admin", {
            body: "Desktop push alerts activated! You will receive instant notifications for new client inquiries.",
            icon: "/images/logo.png",
          });
          showToast("Desktop push alerts enabled");
        } else {
          showToast("Notification permission was denied in browser");
        }
      } catch {
        showToast("Error requesting notification permissions");
      }
    } else {
      setPushNotificationEnabled(false);
      try {
        localStorage.setItem("dn_admin_push_alerts", "false");
      } catch {}
      showToast("Desktop push alerts disabled");
    }
  };

    // Auto-Logout Inactivity Idle Timer
  useEffect(() => {
    if (!isAuthenticated || sessionTimeout === "never") return;

    let timeoutMinutes = 120; // default 2 hours
    if (sessionTimeout === "15m") timeoutMinutes = 15;
    else if (sessionTimeout === "30m") timeoutMinutes = 30;
    else if (sessionTimeout === "2h") timeoutMinutes = 120;
    else if (sessionTimeout === "12h") timeoutMinutes = 720;

    const timeoutMs = timeoutMinutes * 60 * 1000;
    let lastActivity = Date.now();

    const resetTimer = () => {
      lastActivity = Date.now();
    };

    const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    const interval = setInterval(() => {
      if (Date.now() - lastActivity >= timeoutMs) {
        handleLogout();
        showToast("Session locked due to inactivity");
      }
    }, 10000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
      clearInterval(interval);
    };
  }, [isAuthenticated, sessionTimeout]);

  // Save About page changes to LocalStorage & Supabase
  const updateAboutDataWithStorage = async (data: AboutPageData): Promise<boolean> => {
    if (isMutating || uploadingSlot) return false;
    if (isHydratingDB) {
      showToast("Please wait for live About page data to finish loading.", "error");
      return false;
    }
    if (dbSyncErrors.includes("Site Settings")) {
      showToast("Cannot save About page while live Site Settings failed to load. Please Retry Sync first.", "error");
      return false;
    }
    setIsMutating(true);
    try {
      const res = await updateAboutContentInDB(data);
      if (!res.ok) {
        showToast(res.error || "Failed to save About page to database.", "error");
        return false;
      }
      setAboutData(data);
      try {
        localStorage.setItem("dn_about_data", JSON.stringify(data));
        window.dispatchEvent(new Event("storage"));
      } catch {}
      bumpClientCacheVersion();
      showToast("About page saved successfully!");
      return true;
    } catch (err) {
      console.error("Error saving about data:", err);
      showToast(err instanceof Error ? err.message : "Failed to save About page.", "error");
      return false;
    } finally {
      setIsMutating(false);
    }
  };

  // Save Contact details changes to LocalStorage & Supabase
  const updateContactDataWithStorage = async (data: ContactDetailsData): Promise<boolean> => {
    if (isMutating || isSavingContact) return false;
    setIsSavingContact(true);
    setIsMutating(true);
    try {
      const res = await updateContactDetailsInDB(data);
      if (!res.ok) {
        showToast(res.error || "Failed to update contact details in database.", "error");
        return false;
      }
      setContactData(data);
      try {
        localStorage.setItem("dn_contact_details", JSON.stringify(data));
        window.dispatchEvent(new Event("storage"));
      } catch {}
      bumpClientCacheVersion();
      showToast("Contact details updated successfully");
      return true;
    } catch (err) {
      console.error("Error saving contact data:", err);
      showToast(err instanceof Error ? err.message : "Failed to save contact details.", "error");
      return false;
    } finally {
      setIsSavingContact(false);
      setIsMutating(false);
    }
  };

  // Save Projects changes to LocalStorage
  const updateProjectsWithStorage = async (newList: ProjectItem[]) => {
    setProjects(newList);
    try {
      localStorage.setItem("dn_projects", JSON.stringify(newList));
      window.dispatchEvent(new Event("storage"));
    } catch {}
    bumpClientCacheVersion();
  };

  // Save Stays & Rentals changes to LocalStorage
  const updateRentalsWithStorage = async (newList: RentalProperty[]) => {
    setRentals(newList);
    try {
      localStorage.setItem("dn_stay_rentals", JSON.stringify(newList));
      window.dispatchEvent(new Event("storage"));
    } catch {}
    bumpClientCacheVersion();
  };

  const updateHotelsWithStorage = async (newList: StayProperty[]) => {
    setHotels(newList);
    try {
      localStorage.setItem("dn_stay_hotels", JSON.stringify(newList));
      window.dispatchEvent(new Event("storage"));
    } catch {}
    bumpClientCacheVersion();
  };

  // Save Creators changes to LocalStorage
  const updateCreatorsWithStorage = (newList: Creator[]) => {
    setCreators(newList);
    try {
      localStorage.setItem("dn_creators", JSON.stringify(newList));
      window.dispatchEvent(new Event("storage"));
    } catch {}
    bumpClientCacheVersion();
  };

  // Save Top Creators of the Month Spotlight to LocalStorage & Supabase
  const updateTopCreatorsWithStorage = async (newIds: string[]): Promise<boolean> => {
    const clamped = newIds.slice(0, 5);
    try {
      const res = await updateTopCreatorsInDB(clamped);
      if (!res.ok) {
        showToast(res.error || "Failed to update Top Creators in database.", "error");
        return false;
      }
      setTopCreatorIds(clamped);
      try {
        localStorage.setItem("dn_top_creators", JSON.stringify(clamped));
        window.dispatchEvent(new Event("storage"));
      } catch {}
      bumpClientCacheVersion();
      return true;
    } catch (err) {
      console.error("Error saving top creators:", err);
      showToast(err instanceof Error ? err.message : "Failed to update Top Creators.", "error");
      return false;
    }
  };

  // Save Income & Logs changes to LocalStorage
  const updateIncomeWithStorage = (records: IncomeRecord[], logs: IncomeAuditLog[]) => {
    setIncomeRecords(records);
    setIncomeAuditLogs(logs);
    try {
      localStorage.setItem("dn_admin_income", JSON.stringify(records));
      localStorage.setItem("dn_admin_income_logs", JSON.stringify(logs));
    } catch {}
  };

  const updateStudioServicesWithStorage = (services: StudioServiceDetail[]) => {
    setStudioServices(services);
    try {
      localStorage.setItem("dn_studio_services", JSON.stringify(services));
      window.dispatchEvent(new Event("storage"));
    } catch {}
    bumpClientCacheVersion();
  };

  const updateBuildServicesWithStorage = (services: BuildServiceDetail[]) => {
    setBuildServices(services);
    try {
      localStorage.setItem("dn_build_services", JSON.stringify(services));
      window.dispatchEvent(new Event("storage"));
    } catch {}
    bumpClientCacheVersion();
  };

  const updateMaterialsWithStorage = async (mats: MaterialCategory[]): Promise<boolean> => {
    try {
      const res = await saveAllMaterialsInDB(mats);
      if (!res.ok) {
        showToast(res.error || "Failed to save building materials to database.", "error");
        return false;
      }
      setMaterials(mats);
      try {
        localStorage.setItem("dn_build_materials", JSON.stringify(mats));
        window.dispatchEvent(new Event("storage"));
      } catch {}
      bumpClientCacheVersion();
      return true;
    } catch (err) {
      console.error("Error saving materials:", err);
      showToast(err instanceof Error ? err.message : "Failed to save building materials.", "error");
      return false;
    }
  };

  const updateTestimonialsWithStorage = (list: TestimonialItem[]) => {
    setTestimonials(list);
    try {
      localStorage.setItem("dn_testimonials", JSON.stringify(list));
      window.dispatchEvent(new Event("storage"));
    } catch {}
    bumpClientCacheVersion();
  };

  const updateBrandsWithStorage = async (list: PartnerBrand[]): Promise<boolean> => {
    try {
      const res = await saveAllPartnerBrandsInDB(list);
      if (!res.ok) {
        showToast(res.error || "Failed to save partner brands to database.", "error");
        return false;
      }
      setPartnerBrands(list);
      try {
        localStorage.setItem("dn_partner_brands", JSON.stringify(list));
        window.dispatchEvent(new Event("storage"));
      } catch {}
      bumpClientCacheVersion();
      return true;
    } catch (err) {
      console.error("Error saving partner brands:", err);
      showToast(err instanceof Error ? err.message : "Failed to save partner brands.", "error");
      return false;
    }
  };

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToastType(type);
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), type === "error" ? 5000 : 2800);
  };

  const handleLogout = async () => {
    setIsAuthenticated(false);
    setTwoFactorLoginStep(false);
    setPasscode("");
    setLoginOtpCode("");
    setCurrentPasscodeInput("");
    setNewPasscodeInput("");
    setConfirmPasscodeInput("");
    setTwoFactorSecret("");
    setTwoFactorQrCode("");
    setTwoFactorVerifyInput("");
    setBackupCodes([]);
    setIsSettingUp2FA(false);
    setIsDisabling2FA(false);
    setDisable2FAPassword("");
    setDisable2FACode("");
    setIsRegeneratingCodes(false);
    setRegenerateTotpCode("");
    setIncomeRecords([]);
    setIncomeAuditLogs([]);
    setInquiries([]);
    setViewingIncomeDetail(null);
    setEditingIncome(null);
    setIncomeModalOpen(false);
    clearSensitiveAdminLocalStorage();
    clearClientMemoryCache();
    bumpClientCacheVersion();
    try {
      await logoutAdminAction();
    } catch {}
    window.location.replace("/");
  };

  const handleToggleTheme = (mode: "light" | "dark") => {
    setThemeMode(mode);
    try {
      localStorage.setItem("dn_admin_theme", mode);
    } catch {}
    if (typeof document !== "undefined") {
      if (mode === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    }
    showToast(`Switched to ${mode === "dark" ? "Midnight Dark" : "Clean Light"} mode`);
  };

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isMutating) return;
    const trimmed = emailInput.trim().toLowerCase();
    if (!trimmed || !trimmed.includes("@")) {
      showToast("Please provide a valid email address.", "error");
      return;
    }

    setIsMutating(true);
    try {
      const res = await serverUpdateAdminEmail(trimmed);
      if (!res.ok) {
        showToast(res.error || "Failed to save admin email to database.", "error");
        return;
      }
      setAdminEmail(trimmed);
      setEmailInput(trimmed);
      try {
        localStorage.setItem("dn_admin_email", trimmed);
      } catch {}
      showToast("Admin email updated and saved to database!");
    } catch (err) {
      console.error("Error updating admin email:", err);
      showToast(err instanceof Error ? err.message : "Failed to save admin email.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  const handleUpdatePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeError("");
    setPasscodeSuccess("");

    if (!currentPasscodeInput) {
      setPasscodeError("Please enter your current passcode.");
      return;
    }

    if (newPasscodeInput.length < 10) {
      setPasscodeError("New passcode must contain at least 10 characters.");
      return;
    }

    if (new TextEncoder().encode(newPasscodeInput).byteLength > 72) {
      setPasscodeError("New passcode must not exceed 72 UTF-8 bytes.");
      return;
    }

    if (newPasscodeInput !== confirmPasscodeInput) {
      setPasscodeError("New passcodes do not match.");
      return;
    }

    try {
      const res = await changePasswordAction(currentPasscodeInput, newPasscodeInput);
      if (!res.success) {
        setPasscodeError(res.error || "Failed to update passcode.");
        return;
      }
      setCurrentPasscodeInput("");
      setNewPasscodeInput("");
      setConfirmPasscodeInput("");
      setShowCurrentPasscode(false);
      setShowNewPasscode(false);
      setPasscodeSuccess("Password updated and encrypted in database!");
      setTimeout(() => setPasscodeSuccess(""), 4000);
      showToast("Admin password updated successfully");
    } catch {
      setPasscodeError("An unexpected error occurred while updating passcode.");
    }
  };

  const handleToggle2FA = async (enable: boolean) => {
    if (isMutating) return;
    if (!enable) {
      // Open server-verified disable confirmation form (requires current password + TOTP/recovery code)
      setIsDisabling2FA((prev) => !prev);
      setDisable2FAPassword("");
      setDisable2FACode("");
      return;
    }

    setIsMutating(true);
    try {
      const res = await beginAdmin2FAEnrollmentAction(adminEmail);
      if (!res.success || !res.manualSecret || !res.otpauthUri) {
        showToast(res.error || "Failed to initialize 2FA setup on server.", "error");
        return;
      }
      setTwoFactorSecret(res.manualSecret);
      setTwoFactorQrCode(res.otpauthUri);
      setTwoFactorVerifyInput("");
      setIsSettingUp2FA(true);
      showToast("2FA enrollment secret generated on server. Enter your 6-digit code to activate.");
    } catch {
      showToast("Failed to initialize 2FA setup.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  const handleConfirm2FAActivation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isMutating) return;
    const cleanCode = twoFactorVerifyInput.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      showToast("Please enter a valid 6-digit code from your authenticator app", "error");
      return;
    }

    setIsMutating(true);
    try {
      const res = await confirmAdmin2FAEnrollmentAction(cleanCode);
      if (!res.success) {
        showToast(res.error || "Invalid verification code. Please try again.", "error");
        return;
      }

      setTwoFactorEnabled(true);
      setIsSettingUp2FA(false);
      // Clear raw TOTP secret from browser memory once activated
      setTwoFactorSecret("");
      setTwoFactorQrCode("");
      setTwoFactorVerifyInput("");
      const codes = Array.isArray(res.recoveryCodes) ? res.recoveryCodes : [];
      setBackupCodes(codes);
      setRecoveryCodesRemaining(codes.length);
      showToast("Two-Factor Authentication is now ACTIVE! Save your single-use recovery codes now.");
    } catch {
      showToast("Unexpected error activating Two-Factor Authentication.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  const handleConfirmDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isMutating) return;
    if (!disable2FAPassword) {
      showToast("Please enter your current master password to disable 2FA.", "error");
      return;
    }
    if (!disable2FACode.trim()) {
      showToast("Please enter your 6-digit authenticator code or recovery code.", "error");
      return;
    }

    setIsMutating(true);
    try {
      const res = await disableAdmin2FAAction(disable2FAPassword, disable2FACode.trim());
      if (!res.success) {
        showToast(res.error || "Failed to disable Two-Factor Authentication.", "error");
        return;
      }

      setTwoFactorEnabled(false);
      setIsSettingUp2FA(false);
      setIsDisabling2FA(false);
      setDisable2FAPassword("");
      setDisable2FACode("");
      setTwoFactorSecret("");
      setTwoFactorQrCode("");
      setBackupCodes([]);
      setRecoveryCodesRemaining(0);
      showToast("Two-Factor Authentication has been disabled on the server.");
    } catch {
      showToast("Unexpected error disabling Two-Factor Authentication.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  const handleRegenerateBackupCodes = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isRegeneratingCodes) {
      setIsRegeneratingCodes(true);
      setRegenerateTotpCode("");
      return;
    }
    if (isMutating) return;
    const cleanCode = regenerateTotpCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      showToast("Enter your current 6-digit authenticator code to regenerate recovery codes.", "error");
      return;
    }

    setIsMutating(true);
    try {
      const res = await regenerateAdmin2FARecoveryCodesAction(cleanCode);
      if (!res.success || !Array.isArray(res.recoveryCodes)) {
        showToast(res.error || "Failed to regenerate recovery codes.", "error");
        return;
      }

      setBackupCodes(res.recoveryCodes);
      setRecoveryCodesRemaining(res.recoveryCodes.length);
      setIsRegeneratingCodes(false);
      setRegenerateTotpCode("");
      showToast("Emergency recovery codes regenerated on server. Save them now!");
    } catch {
      showToast("Unexpected error regenerating recovery codes.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  const handleDownloadBackupCodes = () => {
    const text = `DESIGN NAYAN - ADMIN 2FA EMERGENCY RECOVERY CODES\nGenerated: ${new Date().toLocaleString()}\nAdmin Account: ${adminEmail}\n\nKEEP THESE RECOVERY CODES SAFE AND OFFLINE:\n\n${backupCodes.map((c, idx) => `[${idx + 1}]  ${c}`).join("\n")}\n\nEach code can be used once as an emergency backup to sign in if you lose access to your authenticator app.\nGenerated by Design Nayan Enterprise Admin Engine.`;
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DesignNayan_2FA_Recovery_Codes_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Emergency recovery codes downloaded");
  };

  const handleFullBackupDownload = () => {
    const backup = {
      projects,
      creators,
      topCreatorIds,
      testimonials,
      partnerBrands,
      rentals,
      hotels,
      inquiries,
      incomeRecords,
      incomeAuditLogs,
      studioServices,
      buildServices,
      materials,
      aboutData,
      contactData,
      settings,
      systemPreferences: {
        themeMode,
        adminEmail,
        twoFactorEnabled,
        sessionTimeout,
        soundAlertEnabled,
        pushNotificationEnabled,
      },
      exportedAt: new Date().toISOString(),
      version: "2.5.0",
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DesignNayan_FullBackup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Full database backup downloaded (.json)");
  };

  const handleRestoreFileSelect = (file: File) => {
    setRestoreJsonFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          showToast("Invalid JSON backup file structure", "error");
          return;
        }
        const count =
          (Array.isArray(parsed.projects) ? parsed.projects.length : 0) +
          (Array.isArray(parsed.creators) ? parsed.creators.length : 0) +
          (Array.isArray(parsed.rentals) ? parsed.rentals.length : 0) +
          (Array.isArray(parsed.hotels) ? parsed.hotels.length : 0) +
          (Array.isArray(parsed.studioServices) ? parsed.studioServices.length : 0) +
          (Array.isArray(parsed.buildServices) ? parsed.buildServices.length : 0) +
          (Array.isArray(parsed.materials) ? parsed.materials.length : 0) +
          (Array.isArray(parsed.testimonials) ? parsed.testimonials.length : 0) +
          (Array.isArray(parsed.partnerBrands) ? parsed.partnerBrands.length : 0) +
          (Array.isArray(parsed.inquiries) ? parsed.inquiries.length : 0) +
          (Array.isArray(parsed.incomeRecords) ? parsed.incomeRecords.length : 0);
        setRestorePreviewCount(count);
        setRestoreModalOpen(true);
      } catch {
        showToast("Invalid JSON backup file structure", "error");
      }
    };
    reader.readAsText(file);
  };

  const handleExecuteRestore = () => {
    if (!restoreJsonFile || isMutating) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      setIsMutating(true);
      try {
        const data = JSON.parse(ev.target?.result as string);
        const res = await serverRestoreFullBackup(data);
        if (!res.ok) {
          showToast(res.error || "Database restore failed. Please check the backup file.", "error");
          return;
        }

        if (Array.isArray(data.projects)) await updateProjectsWithStorage(data.projects);
        if (Array.isArray(data.creators)) updateCreatorsWithStorage(data.creators);
        if (Array.isArray(data.topCreatorIds)) {
          const clamped = data.topCreatorIds.slice(0, 5);
          setTopCreatorIds(clamped);
          try {
            localStorage.setItem("dn_top_creators", JSON.stringify(clamped));
          } catch {}
        }
        if (Array.isArray(data.testimonials)) updateTestimonialsWithStorage(data.testimonials);
        if (Array.isArray(data.partnerBrands)) {
          setPartnerBrands(data.partnerBrands);
          try {
            localStorage.setItem("dn_partner_brands", JSON.stringify(data.partnerBrands));
          } catch {}
        }
        if (Array.isArray(data.rentals)) await updateRentalsWithStorage(data.rentals);
        if (Array.isArray(data.hotels)) await updateHotelsWithStorage(data.hotels);
        if (Array.isArray(data.inquiries)) {
          setInquiries(data.inquiries);
          try {
            localStorage.setItem("dn_inquiries", JSON.stringify(data.inquiries));
          } catch {}
        }
        if (Array.isArray(data.incomeRecords)) {
          const nextLogs = Array.isArray(data.incomeAuditLogs) ? data.incomeAuditLogs : incomeAuditLogs;
          updateIncomeWithStorage(data.incomeRecords, nextLogs);
        } else if (Array.isArray(data.incomeAuditLogs)) {
          updateIncomeWithStorage(incomeRecords, data.incomeAuditLogs);
        }
        if (Array.isArray(data.studioServices)) updateStudioServicesWithStorage(data.studioServices);
        if (Array.isArray(data.buildServices)) updateBuildServicesWithStorage(data.buildServices);
        if (Array.isArray(data.materials)) {
          setMaterials(data.materials);
          try {
            localStorage.setItem("dn_build_materials", JSON.stringify(data.materials));
          } catch {}
        }
        if (data.aboutData && typeof data.aboutData === "object") {
          setAboutData(data.aboutData);
          try {
            localStorage.setItem("dn_about_data", JSON.stringify(data.aboutData));
          } catch {}
        }
        if (data.contactData && typeof data.contactData === "object") {
          setContactData(data.contactData);
          try {
            localStorage.setItem("dn_contact_details", JSON.stringify(data.contactData));
          } catch {}
        }
        if (data.settings && typeof data.settings === "object") {
          setSettings(data.settings);
        }

        bumpClientCacheVersion();
        try {
          window.dispatchEvent(new Event("storage"));
        } catch {}

        setRestoreModalOpen(false);
        setRestoreJsonFile(null);
        showToast("Database restored and synchronized successfully from backup file!");
      } catch (err) {
        console.error("Error processing restore file:", err);
        showToast(err instanceof Error ? err.message : "Error processing restore file", "error");
      } finally {
        setIsMutating(false);
      }
    };
    reader.readAsText(restoreJsonFile);
  };

  // Format Helper for Currency
  const formatINR = (num: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(num);
  };

  // Helper for Timestamp Formatter
  const getFormattedDateTime = () => {
    const d = new Date();
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  // Safe Date String Parsing to eliminate timezone offset discrepancies
  // =========================================================================
  // DYNAMIC REVENUE & PENDING CALCULATIONS (Synchronized with /admin/transactions via shared helper)
  // =========================================================================
  const {
    filteredIncome,
    periodReceivedTotal,
    periodPendingTotal,
    periodContractTotal,
    categoryBreakdown,
    activeTimeframeLabel,
    thisMonthOverviewTotal,
    totalPendingOverview,
  } = useMemo(() => {
    const { rangeStart: startOfCurrentMonth, rangeEnd: endOfCurrentMonth } =
      getTimeRangeBounds("this_month");

    // Compute month received and total pending for the Overview tab
    let monthOverviewSum = 0;
    let pendingOverviewSum = 0;
    incomeRecords.forEach((item) => {
      const itemDate = parseDateYMD(item.date);
      if (itemDate >= startOfCurrentMonth && itemDate <= endOfCurrentMonth) {
        monthOverviewSum += item.amount;
      }
      pendingOverviewSum += item.pendingAmount ?? 0;
    });

    const summary = filterFinancialRecords(incomeRecords, {
      timeFilter: incomeTimeFilter,
      categoryFilter: incomeCategoryFilter,
      paymentFilter: incomePaymentFilter,
      searchQuery: incomeSearchQuery,
    });

    // Category breakdown within chosen timeframe
    const { rangeStart, rangeEnd } = getTimeRangeBounds(incomeTimeFilter);
    const recordsInTimeframe = incomeRecords.filter((item) => {
      if (incomeTimeFilter === "all_time") return true;
      const itemDate = parseDateYMD(item.date);
      return itemDate >= rangeStart && itemDate <= rangeEnd;
    });

    const catMap: Record<string, number> = {};
    recordsInTimeframe.forEach((item) => {
      catMap[item.category] = (catMap[item.category] || 0) + item.amount;
    });

    const timeframeTotal = recordsInTimeframe.reduce((s, i) => s + i.amount, 0);
    const breakdown = Object.entries(catMap).map(([category, amount]) => ({
      category,
      amount,
      percentage: timeframeTotal > 0 ? Math.round((amount / timeframeTotal) * 100) : 0,
    }));

    return {
      filteredIncome: summary.filteredTransactions,
      periodReceivedTotal: summary.totalReceived,
      periodPendingTotal: summary.totalPending,
      periodContractTotal: summary.totalContractValue,
      categoryBreakdown: breakdown.sort((a, b) => b.amount - a.amount),
      activeTimeframeLabel: summary.activeTimeLabel,
      thisMonthOverviewTotal: monthOverviewSum,
      totalPendingOverview: pendingOverviewSum,
    };
  }, [incomeRecords, incomeTimeFilter, incomeCategoryFilter, incomePaymentFilter, incomeSearchQuery]);

  // Helper to run a media upload to Supabase Storage with loading, progress, error & retry support
  const performSlotUpload = async (
    slot: string,
    file: File,
    folder: string,
    onSuccess: (publicUrl: string) => void,
    options?: { allowVideo?: boolean; maxWidth?: number; quality?: number }
  ) => {
    setUploadError(null);
    setUploadingSlot(slot);
    setUploadProgress(5);
    const res = await uploadMediaFileToStorage(file, folder, {
      allowVideo: options?.allowVideo ?? file.type.startsWith("video/"),
      maxWidth: options?.maxWidth,
      quality: options?.quality,
      onProgress: (pct) => setUploadProgress(pct),
    });
    setUploadingSlot(null);
    setUploadProgress(0);
    if (!res.ok || !res.publicUrl) {
      const errMsg = res.error || "Media upload failed. Please try again.";
      setUploadError({
        slot,
        message: errMsg,
        retry: () => {
          void performSlotUpload(slot, file, folder, onSuccess, options);
        },
      });
      showToast(errMsg, "error");
      return;
    }
    onSuccess(res.publicUrl);
    showToast("Media uploaded to cloud storage");
  };

  // Handle Save / Add / Edit Income with Pending Calculation
  const handleSaveIncome = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isMutating) return;
    const form = e.currentTarget;
    const formData = new FormData(form);

    const rawAmountStr = String(formData.get("amount") ?? "").trim();
    const rawTotalStr = String(formData.get("totalAmount") ?? "").trim();
    const receivedAmount = Number(rawAmountStr);
    const totalContractValue = rawTotalStr !== "" ? Number(rawTotalStr) : receivedAmount;

    if (!Number.isFinite(receivedAmount) || receivedAmount < 0) {
      showToast("Received amount must be a valid non-negative number.", "error");
      return;
    }
    if (!Number.isFinite(totalContractValue) || totalContractValue < 0) {
      showToast("Total contract value must be a valid non-negative number.", "error");
      return;
    }
    if (totalContractValue < receivedAmount) {
      showToast("Total deal value cannot be lower than the received amount.", "error");
      return;
    }

    const pendingAmount = Math.max(0, totalContractValue - receivedAmount);
    
    let paymentStatus: "PAID" | "PARTIAL" | "PENDING" = "PAID";
    if (pendingAmount === 0) {
      paymentStatus = "PAID";
    } else if (receivedAmount > 0) {
      paymentStatus = "PARTIAL";
    } else {
      paymentStatus = "PENDING";
    }

    const category = formData.get("category") as string;
    const clientName = formData.get("clientName") as string;
    const clientPhone = (formData.get("clientPhone") as string) || "";
    const projectDetails = (formData.get("projectDetails") as string) || "";
    const date = (formData.get("date") as string) || new Date().toISOString().split("T")[0];
    const dueDate = (formData.get("dueDate") as string) || "";
    const paymentMethod = (formData.get("paymentMethod") as string) || "Bank Transfer";
    const timestamp = getFormattedDateTime();

    setIsMutating(true);
    try {
      if (editingIncome) {
        // EDIT ACTION
        const updatedRecord: IncomeRecord = {
          ...editingIncome,
          amount: receivedAmount,
          totalAmount: totalContractValue,
          pendingAmount,
          paymentStatus,
          dueDate,
          category,
          clientName,
          clientPhone,
          projectDetails,
          date,
          paymentMethod,
        };

        const updatedList = incomeRecords.map((r) => (r.id === editingIncome.id ? updatedRecord : r));
        const newLog: IncomeAuditLog = {
          id: `log_${Date.now()}`,
          action: "EDITED",
          description: `Edited entry: ${category} for ${clientName} — Received ${formatINR(receivedAmount)} (Pending: ${formatINR(pendingAmount)})`,
          timestamp,
          isoDate: new Date().toISOString(),
        };

        const res = await upsertFinancialRecordInDB(updatedRecord, newLog);
        if (!res.ok) {
          showToast(res.error || "Failed to update transaction in database.", "error");
          return;
        }

        updateIncomeWithStorage(updatedList, [newLog, ...incomeAuditLogs]);
        showToast("Transaction updated");

        if (viewingIncomeDetail?.id === editingIncome.id) {
          setViewingIncomeDetail(updatedRecord);
        }
      } else {
        // ADD ACTION
        const newRecord: IncomeRecord = {
          id: `inc_${Date.now()}`,
          amount: receivedAmount,
          totalAmount: totalContractValue,
          pendingAmount,
          paymentStatus,
          dueDate,
          category,
          clientName,
          clientPhone,
          projectDetails,
          date,
          paymentMethod,
          createdAt: new Date().toISOString(),
        };

        const newLog: IncomeAuditLog = {
          id: `log_${Date.now()}`,
          action: "ADDED",
          description: `Added ${formatINR(receivedAmount)} for ${category} (Client: ${clientName})${
            pendingAmount > 0 ? ` with ${formatINR(pendingAmount)} pending` : " (Paid in full)"
          }`,
          timestamp,
          isoDate: new Date().toISOString(),
        };

        const res = await upsertFinancialRecordInDB(newRecord, newLog);
        if (!res.ok) {
          showToast(res.error || "Failed to record transaction in database.", "error");
          return;
        }

        updateIncomeWithStorage([newRecord, ...incomeRecords], [newLog, ...incomeAuditLogs]);
        showToast("New transaction recorded");
      }

      setIncomeModalOpen(false);
      setEditingIncome(null);
    } catch (err) {
      console.error("Error saving income:", err);
      showToast(err instanceof Error ? err.message : "Failed to save transaction.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  // Handle Delete Income
  const handleDeleteIncome = (record: IncomeRecord) => {
    if (isMutating || isConfirmDeleting) return;
    setPendingDelete({
      title: "Delete Transaction",
      description: `Delete transaction of ${formatINR(record.amount)} for ${record.clientName}? This action will be recorded in the financial audit log.`,
      confirmLabel: "Delete Transaction",
      onConfirm: async () => {
        const timestamp = getFormattedDateTime();
        const updatedList = incomeRecords.filter((r) => r.id !== record.id);
        const newLog: IncomeAuditLog = {
          id: `log_${Date.now()}`,
          action: "DELETED",
          description: `Deleted entry: ${formatINR(record.amount)} for ${record.category} (Client: ${record.clientName})`,
          timestamp,
          isoDate: new Date().toISOString(),
        };

        setIsMutating(true);
        try {
          const res = await deleteFinancialRecordInDB(record.id, newLog);
          if (!res.ok) {
            showToast(res.error || "Failed to delete transaction from database.", "error");
            return;
          }
          updateIncomeWithStorage(updatedList, [newLog, ...incomeAuditLogs]);
          showToast("Transaction deleted");
          if (viewingIncomeDetail?.id === record.id) {
            setViewingIncomeDetail(null);
          }
        } catch (err) {
          console.error("Error deleting income from DB:", err);
          showToast(err instanceof Error ? err.message : "Failed to delete transaction.", "error");
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // Inquiry Status Handler
  const handleUpdateInquiryStatus = async (id: string, newStatus: "NEW" | "IN REVIEW" | "CONTACTED" | "CLOSED") => {
    if (isMutating) return;
    inquiryMutationEpochRef.current += 1;
    isInquiryMutatingRef.current = true;
    setIsMutating(true);
    try {
      const res = await updateInquiryStatusInDB(id, newStatus);
      if (!res.ok) {
        showToast(res.error || "Failed to update inquiry status in database.", "error");
        return;
      }
      const next = inquiries.map((inq) => (inq.id === id ? { ...inq, status: newStatus } : inq));
      setInquiries(next);
      try {
        localStorage.setItem("dn_inquiries", JSON.stringify(next));
        window.dispatchEvent(new Event("storage"));
      } catch {}
      showToast(`Status updated to ${newStatus}`);
    } catch (err) {
      console.error("Error updating inquiry status in DB:", err);
      showToast(err instanceof Error ? err.message : "Failed to update inquiry status.", "error");
    } finally {
      inquiryMutationEpochRef.current += 1;
      isInquiryMutatingRef.current = false;
      setIsMutating(false);
    }
  };

  // Delete Inquiries
  const handleDeleteInquiry = (id: string) => {
    if (isMutating || isConfirmDeleting) return;
    const targetInquiry = inquiries.find((inq) => inq.id === id);
    const label = targetInquiry?.name ? ` from ${targetInquiry.name}` : "";
    setPendingDelete({
      title: "Delete Inquiry",
      description: `Delete this inquiry record${label}? This action cannot be undone.`,
      confirmLabel: "Delete Inquiry",
      onConfirm: async () => {
        inquiryMutationEpochRef.current += 1;
        isInquiryMutatingRef.current = true;
        setIsMutating(true);
        try {
          const res = await deleteInquiryFromDB(id);
          if (!res.ok) {
            showToast(res.error || "Failed to delete inquiry from database.", "error");
            return;
          }
          deletedInquiryIdsRef.current.add(id);
          knownInquiryIdsRef.current.delete(id);
          const next = inquiries.filter((inq) => inq.id !== id);
          setInquiries(next);
          try {
            localStorage.setItem("dn_inquiries", JSON.stringify(next));
            window.dispatchEvent(new Event("storage"));
          } catch {}
          showToast("Inquiry deleted");
        } catch (err) {
          console.error("Error deleting inquiry from DB:", err);
          showToast(err instanceof Error ? err.message : "Failed to delete inquiry.", "error");
        } finally {
          inquiryMutationEpochRef.current += 1;
          isInquiryMutatingRef.current = false;
          setIsMutating(false);
        }
      },
    });
  };

  // Delete Portfolio Project
  const handleDeleteProject = (id: string) => {
    if (isMutating || isConfirmDeleting) return;
    const targetProject = projects.find((p) => p.id === id);
    setPendingDelete({
      title: "Delete Portfolio Project",
      description: targetProject?.title
        ? `Delete portfolio project "${targetProject.title}"? This will remove it from the public portfolio.`
        : "Delete this portfolio project? This will remove it from the public portfolio.",
      confirmLabel: "Delete Project",
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const res = await deleteProjectFromDB(id, targetProject?.slug);
          if (!res.ok) {
            showToast(res.error || "Failed to delete project from database.", "error");
            return;
          }
          const updated = projects.filter((p) => p.id !== id);
          await updateProjectsWithStorage(updated);
          showToast("Portfolio project deleted");
          if (viewingProjectDetail?.id === id) {
            setViewingProjectDetail(null);
          }
        } catch (err) {
          console.error("Error deleting project from DB:", err);
          showToast(err instanceof Error ? err.message : "Failed to delete project.", "error");
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // Photo Upload Handlers for Portfolio Project
  const handleCoverPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    await performSlotUpload("project-cover", file, "portfolio/covers", (url) => {
      setProjectCoverPhoto(url);
    });
  };

  const handleCoverPhotoDrop = async (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await performSlotUpload("project-cover", file, "portfolio/covers", (url) => {
      setProjectCoverPhoto(url);
    });
  };

  const handleGalleryPhotosUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const selectedFiles = Array.from(files);
    e.target.value = "";

    for (const file of selectedFiles) {
      await performSlotUpload("project-gallery", file, "portfolio/gallery", (url) => {
        setProjectGalleryPhotos((prev) => [...prev, url]);
      });
    }
  };

  const handleGalleryPhotosDrop = async (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;

    for (const file of Array.from(files)) {
      await performSlotUpload("project-gallery", file, "portfolio/gallery", (url) => {
        setProjectGalleryPhotos((prev) => [...prev, url]);
      });
    }
  };

  const removeGalleryPhoto = (indexToRemove: number) => {
    setProjectGalleryPhotos((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  // Save or Create Portfolio Project
  const handleSaveProject = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isMutating || uploadingSlot) return;
    const form = e.currentTarget;
    const formData = new FormData(form);

    const fallbackImage = "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&auto=format&fit=crop&q=80";
    const coverImage = projectCoverPhoto || editingProject?.image || fallbackImage;
    const finalGallery = projectGalleryPhotos.length > 0 
      ? projectGalleryPhotos 
      : (editingProject?.gallery && editingProject.gallery.length > 0 ? editingProject.gallery : [coverImage]);

    const titleValue = ((formData.get("title") as string) || "").trim();
    const rawSlugInput = ((formData.get("slug") as string) || "").trim();
    const otherProjectSlugs = projects
      .filter((p) => p.id !== editingProject?.id)
      .map((p) => p.slug);

    const hasExplicitCustomSlug = editingProject
      ? Boolean(rawSlugInput) && sanitizeUrlSlug(rawSlugInput, "project") !== editingProject.slug
      : Boolean(rawSlugInput);

    let resolvedSlug: string;
    if (hasExplicitCustomSlug) {
      // Never silently rewrite an administrator's manually selected slug
      resolvedSlug = sanitizeUrlSlug(rawSlugInput, "project");
    } else if (editingProject) {
      // Preserve existing URL slug when editing title without explicitly changing slug
      resolvedSlug = editingProject.slug;
    } else {
      // Auto-generated slug on create: safely deduplicate duplicate titles
      resolvedSlug = ensureUniqueSlug(titleValue, otherProjectSlugs, "project");
    }

    const projectData: ProjectItem = {
      id: editingProject ? editingProject.id : `p_${Date.now()}`,
      slug: resolvedSlug,
      title: titleValue,
      location: formData.get("location") as string,
      categoryTag: (formData.get("categoryTag") as string).toUpperCase(),
      image: coverImage,
      href: `/portfolio/${resolvedSlug}`,
      year: formData.get("year") as string,
      area: formData.get("area") as string,
      client: formData.get("client") as string,
      overview: (formData.get("overview") as string) || "",
      highlights: ((formData.get("highlights") as string) || "")
        .split("\n")
        .map((h) => h.trim())
        .filter(Boolean),
      gallery: finalGallery,
    };

    setIsMutating(true);
    try {
      const res = await upsertProjectInDB(projectData, editingProject?.slug);
      if (!res.ok) {
        showToast(res.error || "Failed to save portfolio project to database.", "error");
        return;
      }

      const persistedSlug = res.slug || projectData.slug;
      const persistedProject: ProjectItem = {
        ...projectData,
        slug: persistedSlug,
        href: `/portfolio/${persistedSlug}`,
      };

      if (editingProject) {
        const updated = projects.map((p) => (p.id === editingProject.id ? persistedProject : p));
        await updateProjectsWithStorage(updated);
        showToast("Portfolio project updated");
        if (viewingProjectDetail?.id === editingProject.id) {
          setViewingProjectDetail(persistedProject);
        }
      } else {
        const updated = [persistedProject, ...projects];
        await updateProjectsWithStorage(updated);
        showToast("Portfolio project added");
      }

      setProjectModalOpen(false);
      setEditingProject(null);
      setProjectCoverPhoto("");
      setProjectGalleryPhotos([]);
    } catch (err) {
      console.error("Error saving project in DB:", err);
      showToast(err instanceof Error ? err.message : "Failed to save portfolio project.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  // Filtered Portfolio Projects (Dynamic multi-attribute search)
  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const words = q.split(/\s+/).filter(Boolean);

    return projects.filter((p) => {
      const tag = p.categoryTag.toUpperCase();
      const matchesCat = (() => {
        if (projectCategoryFilter === "ALL") return true;
        if (tag === projectCategoryFilter) return true;
        if (projectCategoryFilter === "DESIGN & ARCHITECTURE") {
          return tag.includes("ARCH") || tag.includes("INTERIOR") || tag.includes("FLOOR") || tag.includes("RENDER");
        }
        if (projectCategoryFilter === "BRANDING & CREATIVITY") {
          return tag.includes("BRAND") || tag.includes("CREATIV");
        }
        if (projectCategoryFilter === "DIGITAL & MARKETING") {
          return tag.includes("DIGITAL") || tag.includes("MARKET") || tag.includes("DEV");
        }
        if (projectCategoryFilter === "BUILD & CONSTRUCTIONS") {
          return tag.includes("BUILD") || tag.includes("CONST") || tag.includes("COMMERCIAL");
        }
        if (projectCategoryFilter === "CREATORS") {
          return tag.includes("CREATOR");
        }
        return false;
      })();
      if (!matchesCat) return false;

      if (words.length === 0) return true;

      const searchableText = `${p.title} ${p.location} ${p.categoryTag} ${p.client || ""} ${p.area || ""} ${p.year || ""} ${p.overview || ""} ${(p.highlights || []).join(" ")}`.toLowerCase();

      return words.every((word) => searchableText.includes(word));
    });
  }, [projects, searchQuery, projectCategoryFilter]);

  // Studio Services Handlers & Filter
  const handleDeleteStudioService = (id: string) => {
    if (isMutating || isConfirmDeleting) return;
    const targetService = studioServices.find((s) => s.id === id);
    setPendingDelete({
      title: "Delete Studio Service",
      description: targetService?.title
        ? `Delete studio service "${targetService.title}"?`
        : "Delete this studio service card?",
      confirmLabel: "Delete Service",
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const res = await deleteStudioServiceFromDB(id);
          if (!res.ok) {
            showToast(res.error || "Failed to delete studio service from database.", "error");
            return;
          }
          const next = studioServices.filter((s) => s.id !== id);
          updateStudioServicesWithStorage(next);
          showToast("Studio service deleted");
        } catch (err) {
          console.error("Error deleting studio service from DB:", err);
          showToast(err instanceof Error ? err.message : "Failed to delete studio service.", "error");
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  const handleSaveStudioService = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isMutating) return;
    const form = e.currentTarget;
    const formData = new FormData(form);

    const deliverablesRaw = (formData.get("deliverables") as string) || "";
    const deliverables = deliverablesRaw.split("\n").map((d) => d.trim()).filter(Boolean);

    const specLabels = formData.getAll("specLabel") as string[];
    const specValues = formData.getAll("specValue") as string[];
    const specs = specLabels
      .map((lbl, idx) => ({
        label: lbl.trim(),
        value: (specValues[idx] || "").trim(),
      }))
      .filter((s) => s.label && s.value);

    const existingStudioIndex = editingStudioService
      ? studioServices.findIndex((s) => s.id === editingStudioService.id)
      : -1;
    const resolvedStudioOrder = editingStudioService
      ? typeof editingStudioService.displayOrder === "number"
        ? editingStudioService.displayOrder
        : existingStudioIndex >= 0
        ? existingStudioIndex
        : undefined
      : studioServices.reduce(
          (max, s, idx) =>
            Math.max(max, typeof s.displayOrder === "number" ? s.displayOrder : idx),
          -1
        ) + 1;

    const serviceData: StudioServiceDetail = {
      id: editingStudioService ? editingStudioService.id : `studio_${Date.now()}`,
      title: formData.get("title") as string,
      category: formData.get("category") as "DESIGN & ARCHITECTURE" | "BRANDING & CREATIVE" | "DIGITAL & MARKETING",
      badge: (formData.get("badge") as string) || "STUDIO SPECIAL",
      description: formData.get("description") as string,
      iconName: (formData.get("iconName") as string) || editingStudioService?.iconName || "Box",
      turnaround: formData.get("turnaround") as string,
      priceGuide: formData.get("priceGuide") as string,
      popular: formData.get("popular") === "on",
      displayOrder: resolvedStudioOrder,
      deliverables:
        deliverables.length > 0
          ? deliverables
          : editingStudioService?.deliverables || ["Standard deliverable set"],
      specs:
        specs.length > 0
          ? specs
          : editingStudioService?.specs || [
              { label: "Turnaround", value: (formData.get("turnaround") as string) || "3 - 5 Days" },
            ],
    };

    setIsMutating(true);
    try {
      const res = await upsertStudioServiceInDB(serviceData, resolvedStudioOrder);
      if (!res.ok) {
        showToast(res.error || "Failed to save studio service to database.", "error");
        return;
      }

      if (editingStudioService) {
        const next = studioServices.map((s) => (s.id === editingStudioService.id ? serviceData : s));
        updateStudioServicesWithStorage(next);
        showToast("Studio service updated");
      } else {
        const next = [...studioServices, serviceData];
        updateStudioServicesWithStorage(next);
        showToast("Studio service added");
      }

      setStudioModalOpen(false);
      setEditingStudioService(null);
    } catch (err) {
      console.error("Error saving studio service in DB:", err);
      showToast(err instanceof Error ? err.message : "Failed to save studio service.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  const filteredStudioServices = useMemo(() => {
    return studioServices.filter((s) => {
      const q = studioSearchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.badge.toLowerCase().includes(q) ||
        s.priceGuide.toLowerCase().includes(q) ||
        s.deliverables.some((d) => d.toLowerCase().includes(q));
      const matchesCat =
        studioCategoryFilter === "ALL" || s.category === studioCategoryFilter;
      return matchesSearch && matchesCat;
    });
  }, [studioServices, studioSearchQuery, studioCategoryFilter]);

  // Build Services Handlers & Filter
  const handleDeleteBuildService = (id: string) => {
    if (isMutating || isConfirmDeleting) return;
    const targetService = buildServices.find((s) => s.id === id);
    setPendingDelete({
      title: "Delete Build Service",
      description: targetService?.title
        ? `Delete build service "${targetService.title}"?`
        : "Delete this build service card?",
      confirmLabel: "Delete Service",
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const res = await deleteBuildServiceFromDB(id);
          if (!res.ok) {
            showToast(res.error || "Failed to delete build service from database.", "error");
            return;
          }
          const next = buildServices.filter((s) => s.id !== id);
          updateBuildServicesWithStorage(next);
          showToast("Build service deleted");
        } catch (err) {
          console.error("Error deleting build service from DB:", err);
          showToast(err instanceof Error ? err.message : "Failed to delete build service.", "error");
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  const handleSaveBuildService = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isMutating) return;
    const form = e.currentTarget;
    const formData = new FormData(form);

    const deliverablesRaw = (formData.get("deliverables") as string) || "";
    const deliverables = deliverablesRaw.split("\n").map((d) => d.trim()).filter(Boolean);

    const specLabels = formData.getAll("specLabel") as string[];
    const specValues = formData.getAll("specValue") as string[];
    const specs = specLabels
      .map((lbl, idx) => ({
        label: lbl.trim(),
        value: (specValues[idx] || "").trim(),
      }))
      .filter((s) => s.label && s.value);

    const existingBuildIndex = editingBuildService
      ? buildServices.findIndex((s) => s.id === editingBuildService.id)
      : -1;
    const resolvedBuildOrder = editingBuildService
      ? typeof editingBuildService.displayOrder === "number"
        ? editingBuildService.displayOrder
        : existingBuildIndex >= 0
        ? existingBuildIndex
        : undefined
      : buildServices.reduce(
          (max, s, idx) =>
            Math.max(max, typeof s.displayOrder === "number" ? s.displayOrder : idx),
          -1
        ) + 1;

    const serviceData: BuildServiceDetail = {
      id: editingBuildService ? editingBuildService.id : `build_${Date.now()}`,
      title: formData.get("title") as string,
      badge: (formData.get("badge") as string) || "CIVIL EXECUTION",
      description: formData.get("description") as string,
      iconName: (formData.get("iconName") as string) || editingBuildService?.iconName || "HardHat",
      turnaround: formData.get("turnaround") as string,
      priceGuide: formData.get("priceGuide") as string,
      popular: formData.get("popular") === "on",
      displayOrder: resolvedBuildOrder,
      deliverables:
        deliverables.length > 0
          ? deliverables
          : editingBuildService?.deliverables || ["Certified structural execution"],
      specs:
        specs.length > 0
          ? specs
          : editingBuildService?.specs || [],
    };

    setIsMutating(true);
    try {
      const res = await upsertBuildServiceInDB(serviceData, resolvedBuildOrder);
      if (!res.ok) {
        showToast(res.error || "Failed to save build service to database.", "error");
        return;
      }

      if (editingBuildService) {
        const next = buildServices.map((s) => (s.id === editingBuildService.id ? serviceData : s));
        updateBuildServicesWithStorage(next);
        showToast("Build service updated");
      } else {
        const next = [...buildServices, serviceData];
        updateBuildServicesWithStorage(next);
        showToast("Build service added");
      }

      setBuildModalOpen(false);
      setEditingBuildService(null);
    } catch (err) {
      console.error("Error saving build service in DB:", err);
      showToast(err instanceof Error ? err.message : "Failed to save build service.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  const filteredBuildServices = useMemo(() => {
    return buildServices.filter((s) => {
      const q = buildSearchQuery.toLowerCase().trim();
      return (
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.badge.toLowerCase().includes(q) ||
        s.priceGuide.toLowerCase().includes(q) ||
        s.deliverables.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [buildServices, buildSearchQuery]);

  // Wholesale Materials Handlers (Targeted Single-Record Persistence)
  const handleDeleteMaterial = (idOrCategory: string, displayLabel?: string) => {
    if (isMutating || isConfirmDeleting) return;
    const label = displayLabel || idOrCategory;
    setPendingDelete({
      title: "Delete Material Category",
      description: `Delete wholesale material category "${label}"?`,
      confirmLabel: "Delete Category",
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const res = await deleteMaterialFromDB(idOrCategory);
          if (!res.ok) {
            showToast(res.error || "Failed to delete building material from database.", "error");
            return;
          }
          const next = materials.filter(
            (m) => m.id !== idOrCategory && m.category !== idOrCategory
          );
          setMaterials(next);
          try {
            localStorage.setItem("dn_build_materials", JSON.stringify(next));
            window.dispatchEvent(new Event("storage"));
          } catch {}
          bumpClientCacheVersion();
          showToast("Wholesale category deleted");
          if (
            viewingMaterial &&
            (viewingMaterial.id === idOrCategory || viewingMaterial.category === idOrCategory)
          ) {
            setViewingMaterial(null);
          }
        } catch (err) {
          console.error("Error deleting material:", err);
          showToast(err instanceof Error ? err.message : "Failed to delete material.", "error");
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  const handleSaveMaterial = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isMutating) return;
    const form = e.currentTarget;
    const formData = new FormData(form);

    const brandsRaw = (formData.get("brands") as string) || "";
    const brands = brandsRaw
      .split(/[,\n]/)
      .map((b) => b.trim())
      .filter(Boolean);

    const existingMatIndex = editingMaterial
      ? materials.findIndex(
          (m) =>
            (editingMaterial.id && m.id === editingMaterial.id) ||
            m.category === editingMaterial.category
        )
      : -1;
    const resolvedMatOrder = editingMaterial
      ? typeof editingMaterial.displayOrder === "number"
        ? editingMaterial.displayOrder
        : existingMatIndex >= 0
        ? existingMatIndex
        : undefined
      : materials.reduce(
          (max, m, idx) =>
            Math.max(max, typeof m.displayOrder === "number" ? m.displayOrder : idx),
          -1
        ) + 1;

    const categoryData: MaterialCategory = {
      id: editingMaterial?.id || `mat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      category: (formData.get("category") as string).trim(),
      badge: (formData.get("badge") as string).trim() || "WHOLESALE SOURCING",
      desc: (formData.get("desc") as string).trim(),
      brands: brands.length > 0 ? brands : ["Authorized Mill Partner"],
      displayOrder: resolvedMatOrder,
    };

    setIsMutating(true);
    try {
      const res = await upsertMaterialInDB(categoryData, resolvedMatOrder);
      if (!res.ok) {
        showToast(res.error || "Failed to save building material to database.", "error");
        return;
      }

      const next = editingMaterial
        ? materials.map((m) =>
            (editingMaterial.id && m.id === editingMaterial.id) ||
            m.category === editingMaterial.category
              ? categoryData
              : m
          )
        : [...materials, categoryData];

      setMaterials(next);
      try {
        localStorage.setItem("dn_build_materials", JSON.stringify(next));
        window.dispatchEvent(new Event("storage"));
      } catch {}
      bumpClientCacheVersion();
      showToast(editingMaterial ? "Wholesale category updated" : "Wholesale category added");

      setMaterialModalOpen(false);
      setEditingMaterial(null);
    } catch (err) {
      console.error("Error saving material:", err);
      showToast(err instanceof Error ? err.message : "Failed to save building material.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  // Testimonials Handlers & Filters
  const handleDeleteTestimonial = (id: string) => {
    if (isMutating || isConfirmDeleting) return;
    const targetTestimonial = testimonials.find((t) => t.id === id);
    setPendingDelete({
      title: "Delete Testimonial",
      description: targetTestimonial?.name
        ? `Delete client testimonial from "${targetTestimonial.name}"?`
        : "Delete this client testimonial?",
      confirmLabel: "Delete Testimonial",
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const res = await deleteTestimonialFromDB(id);
          if (!res.ok) {
            showToast(res.error || "Failed to delete testimonial from database.", "error");
            return;
          }
          const next = testimonials.filter((t) => t.id !== id);
          updateTestimonialsWithStorage(next);
          showToast("Testimonial deleted");
        } catch (err) {
          console.error("Error deleting testimonial from DB:", err);
          showToast(err instanceof Error ? err.message : "Failed to delete testimonial.", "error");
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  const handleSaveTestimonial = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isMutating) return;
    const form = e.currentTarget;
    const formData = new FormData(form);

    const name = ((formData.get("name") as string) || "").trim();
    const role = ((formData.get("role") as string) || "").trim();
    const quote = ((formData.get("quote") as string) || "").trim();
    const avatar = testimonialAvatar.trim() || `https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80`;

    if (!name || !quote) {
      alert("Name and quote are required.");
      return;
    }

    const item: TestimonialItem = {
      id: editingTestimonial ? editingTestimonial.id : `test_${Date.now()}`,
      name,
      role: role || "Verified Client",
      rating: testimonialRating,
      avatar,
      quote,
    };

    setIsMutating(true);
    try {
      const res = await upsertTestimonialInDB(item);
      if (!res.ok) {
        showToast(res.error || "Failed to save testimonial to database.", "error");
        return;
      }

      if (editingTestimonial) {
        const next = testimonials.map((t) => (t.id === editingTestimonial.id ? item : t));
        updateTestimonialsWithStorage(next);
        showToast("Testimonial updated");
      } else {
        const next = [item, ...testimonials];
        updateTestimonialsWithStorage(next);
        showToast("Testimonial added");
      }

      setTestimonialModalOpen(false);
      setEditingTestimonial(null);
    } catch (err) {
      console.error("Error saving testimonial in DB:", err);
      showToast(err instanceof Error ? err.message : "Failed to save testimonial.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  const filteredTestimonials = useMemo(() => {
    return testimonials.filter((t) => {
      const q = testimonialSearchQuery.toLowerCase().trim();
      return (
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.role.toLowerCase().includes(q) ||
        t.quote.toLowerCase().includes(q)
      );
    });
  }, [testimonials, testimonialSearchQuery]);

  // Partner Brands Handlers & Filters (Targeted Single-Record Persistence)
  const handleDeleteBrand = (idOrName: string, displayName?: string) => {
    if (isMutating || isConfirmDeleting) return;
    const label = displayName || idOrName;
    setPendingDelete({
      title: "Remove Partner Brand",
      description: `Remove "${label}" from partner brands?`,
      confirmLabel: "Remove Brand",
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const res = await deletePartnerBrandFromDB(idOrName);
          if (!res.ok) {
            showToast(res.error || "Failed to delete partner brand from database.", "error");
            return;
          }
          const next = partnerBrands.filter(
            (b) =>
              b.id !== idOrName &&
              b.name.toLowerCase() !== idOrName.toLowerCase()
          );
          setPartnerBrands(next);
          try {
            localStorage.setItem("dn_partner_brands", JSON.stringify(next));
            window.dispatchEvent(new Event("storage"));
          } catch {}
          bumpClientCacheVersion();
          showToast("Partner brand removed");
        } catch (err) {
          console.error("Error deleting partner brand:", err);
          showToast(err instanceof Error ? err.message : "Failed to delete partner brand.", "error");
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  const handleSaveBrand = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isMutating) return;
    const form = e.currentTarget;
    const formData = new FormData(form);

    const name = ((formData.get("name") as string) || "").trim().toUpperCase();
    const category = ((formData.get("category") as string) || "").trim();

    if (!name || !category) {
      alert("Brand name and category are required.");
      return;
    }

    const existingBrandIndex = editingBrand
      ? partnerBrands.findIndex(
          (b) =>
            (editingBrand.id && b.id === editingBrand.id) ||
            b.name.toLowerCase() === editingBrand.name.toLowerCase()
        )
      : -1;
    const resolvedBrandOrder = editingBrand
      ? typeof editingBrand.displayOrder === "number"
        ? editingBrand.displayOrder
        : existingBrandIndex >= 0
        ? existingBrandIndex
        : undefined
      : partnerBrands.reduce(
          (max, b, idx) =>
            Math.max(max, typeof b.displayOrder === "number" ? b.displayOrder : idx),
          -1
        ) + 1;

    const item: PartnerBrand = {
      id: editingBrand?.id || `brand_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      category,
      displayOrder: resolvedBrandOrder,
    };

    setIsMutating(true);
    try {
      const res = await upsertPartnerBrandInDB(item, resolvedBrandOrder);
      if (!res.ok) {
        showToast(res.error || "Failed to save partner brand to database.", "error");
        return;
      }

      const next = editingBrand
        ? partnerBrands.map((b) =>
            (b.id && b.id === editingBrand.id) || b.name === editingBrand.name ? item : b
          )
        : [...partnerBrands, item];

      setPartnerBrands(next);
      try {
        localStorage.setItem("dn_partner_brands", JSON.stringify(next));
        window.dispatchEvent(new Event("storage"));
      } catch {}
      bumpClientCacheVersion();
      showToast(editingBrand ? "Partner brand updated" : "Partner brand added");

      setBrandModalOpen(false);
      setEditingBrand(null);
    } catch (err) {
      console.error("Error saving partner brand:", err);
      showToast(err instanceof Error ? err.message : "Failed to save partner brand.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  const filteredPartnerBrands = useMemo(() => {
    return partnerBrands.filter((b) => {
      const q = brandSearchQuery.toLowerCase().trim();
      return (
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
      );
    });
  }, [partnerBrands, brandSearchQuery]);

  // Creators Handlers & Multi-Field Filter
  const handleDeleteCreator = (id: string, name: string) => {
    if (isMutating || isConfirmDeleting) return;
    setPendingDelete({
      title: "Remove Creator",
      description: `Are you sure you want to remove "${name}" from the creators roster?`,
      confirmLabel: "Remove Creator",
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const res = await deleteCreatorFromDB(id);
          if (!res.ok) {
            showToast(res.error || `Failed to remove ${name} from database.`, "error");
            return;
          }

          const next = creators.filter((c) => c.id !== id);
          updateCreatorsWithStorage(next);

          if (topCreatorIds.includes(id)) {
            await updateTopCreatorsWithStorage(topCreatorIds.filter((cid) => cid !== id));
          }
          showToast(`${name} removed from roster`);
          if (viewingCreator?.id === id) setViewingCreator(null);
        } catch (err) {
          console.error("Error deleting creator from DB:", err);
          showToast(err instanceof Error ? err.message : `Failed to remove ${name}.`, "error");
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  const handleRemoveFromTop = async (creatorId: string, name?: string) => {
    if (isMutating) return;
    setIsMutating(true);
    try {
      const next = topCreatorIds.filter((id) => id !== creatorId);
      const ok = await updateTopCreatorsWithStorage(next);
      if (!ok) return;
      showToast(`${name || "Creator"} removed from Top 5 spotlight`);
    } finally {
      setIsMutating(false);
    }
  };

  const handleAssignToTopSpot = async (spotIndex: number, newCreatorId: string) => {
    if (isMutating) return;
    setIsMutating(true);
    try {
      const newIds = [...topCreatorIds];
      const existingIndex = newIds.indexOf(newCreatorId);
      if (existingIndex !== -1 && existingIndex !== spotIndex) {
        newIds.splice(existingIndex, 1);
      }
      newIds[spotIndex] = newIds[spotIndex] !== undefined ? newCreatorId : newCreatorId;
      newIds[spotIndex] = newCreatorId;
      const filtered = newIds.filter(Boolean).slice(0, 5);
      const ok = await updateTopCreatorsWithStorage(filtered);
      if (!ok) return;
      const creatorName = creators.find((c) => c.id === newCreatorId)?.name || "Creator";
      showToast(`${creatorName} assigned to Spot #${spotIndex + 1}`);
    } finally {
      setIsMutating(false);
    }
  };

  const handleSwapTopSpot = async (slotIndex: number, newCreatorId: string) => {
    if (isMutating) return;
    setIsMutating(true);
    try {
      const newIds = [...topCreatorIds];
      const existingIndex = newIds.indexOf(newCreatorId);
      if (existingIndex !== -1) {
        const temp = newIds[slotIndex];
        newIds[slotIndex] = newCreatorId;
        newIds[existingIndex] = temp;
      } else {
        newIds[slotIndex] = newCreatorId;
      }
      const ok = await updateTopCreatorsWithStorage(newIds.filter(Boolean).slice(0, 5));
      if (!ok) return;
      const creatorName = creators.find((c) => c.id === newCreatorId)?.name || "Creator";
      showToast(`Spot #${slotIndex + 1} updated to ${creatorName}`);
    } finally {
      setIsMutating(false);
    }
  };

  const handleCreatorAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    await performSlotUpload(
      "creator-avatar",
      file,
      "creators/avatars",
      (url) => {
        setCreatorAvatar(url);
      },
      { maxWidth: 600, quality: 0.85 }
    );
  };

  const handleCreatorMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    if (file.type.startsWith("video/")) {
      setCreatorMediaType("video");
      await performSlotUpload("creator-media", file, "creators/videos", (url) => {
        setCreatorShowcaseMedia(url);
      });
    } else if (file.type.startsWith("image/")) {
      setCreatorMediaType("image");
      await performSlotUpload("creator-media", file, "creators/showcase", (url) => {
        setCreatorShowcaseMedia(url);
      });
    } else {
      showToast("Unsupported file format. Please select a valid image or video file.", "error");
    }
  };

  const handleCreatorMediaDrop = async (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (file.type.startsWith("video/")) {
      setCreatorMediaType("video");
      await performSlotUpload("creator-media", file, "creators/videos", (url) => {
        setCreatorShowcaseMedia(url);
      });
    } else if (file.type.startsWith("image/")) {
      setCreatorMediaType("image");
      await performSlotUpload("creator-media", file, "creators/showcase", (url) => {
        setCreatorShowcaseMedia(url);
      });
    } else {
      showToast("Unsupported file format. Please drop a valid image or video file.", "error");
    }
  };

  // Sync controlled Creator modal draft arrays and media state whenever opening for Create or Edit
  useEffect(() => {
    if (!creatorModalOpen) return;
    setCreatorAvatar("");
    setCreatorShowcaseMedia("");
    setCreatorMediaType(editingCreator?.videoPreviewUrl ? "video" : "image");
    setCreatorDraftPackages(
      editingCreator?.packages && editingCreator.packages.length > 0
        ? editingCreator.packages.map((p) => ({ ...p }))
        : [{ title: "", deliverables: "", priceEstimate: "", turnaround: "" }]
    );
    setCreatorDraftCaseStudies(
      editingCreator?.caseStudies && editingCreator.caseStudies.length > 0
        ? editingCreator.caseStudies.map((cs) => ({ ...cs }))
        : []
    );
    setCreatorDraftTopLocations(
      editingCreator?.demographics?.topLocations && editingCreator.demographics.topLocations.length > 0
        ? editingCreator.demographics.topLocations.map((loc) => ({ ...loc }))
        : []
    );
  }, [creatorModalOpen, editingCreator]);

  const handleSaveCreator = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isMutating || uploadingSlot) return;
    const form = e.currentTarget;
    const formData = new FormData(form);

    const fallbackAvatar = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80";
    const avatarInput = (formData.get("avatarUrl") as string)?.trim();
    const avatar = creatorAvatar || avatarInput || editingCreator?.avatar || fallbackAvatar;

    const showcaseInput = (formData.get("showcaseMediaUrl") as string)?.trim();
    const rawMedia = creatorShowcaseMedia || showcaseInput || editingCreator?.videoPreviewUrl || editingCreator?.featuredImage || avatar;
    const isVideo = creatorMediaType === "video" || isVideoMedia(rawMedia);

    const featuredImage = isVideo ? (editingCreator?.featuredImage || avatar) : rawMedia;
    const videoPreviewUrl = isVideo ? rawMedia : undefined;

    // Parse formats
    const formats = formData.getAll("formats") as DeliverableFormat[];
    const validFormats = formats.length > 0 ? formats : (editingCreator?.formats || ["4K Viral Reels & TikTok"]);

    // Parse past brands
    const pastBrandsRaw = (formData.get("pastBrands") as string) || "";
    const pastBrands = pastBrandsRaw
      .split(/[,|\n]/)
      .map((b) => b.trim())
      .filter(Boolean);

    // Parse tags
    const tagsRaw = (formData.get("tags") as string) || "";
    const tags = tagsRaw
      .split(/[,|\n]/)
      .map((t) => t.trim())
      .filter(Boolean);

    // Parse all commercial packages without truncating existing packages
    const startingRateStr = ((formData.get("startingRate") as string) || "₹15,000").trim();
    const packages: CreatorRatePackage[] = creatorDraftPackages
      .map((pkg) => ({
        title: (pkg.title || "").trim(),
        deliverables: (pkg.deliverables || "").trim(),
        priceEstimate: (pkg.priceEstimate || "").trim(),
        turnaround: (pkg.turnaround || "").trim(),
      }))
      .filter((pkg) => pkg.title || pkg.priceEstimate || pkg.deliverables)
      .map((pkg) => ({
        title: pkg.title || "Standard Dedicated 4K Reel",
        deliverables: pkg.deliverables || "1x High-Retention 4K Reel + 2x Stories",
        priceEstimate: pkg.priceEstimate || startingRateStr || "₹15,000",
        turnaround: pkg.turnaround || "3 Days",
      }));

    // Parse editable audience topLocations
    const normalizedTopLocations = creatorDraftTopLocations
      .map((loc) => ({
        name: (loc.name || "").trim(),
        percentage: Math.max(0, Math.min(100, Number(loc.percentage) || 0)),
      }))
      .filter((loc) => loc.name.length > 0);

    const demographics: CreatorDemographics = {
      ageGroup: ((formData.get("ageGroup") as string) || "").trim() || editingCreator?.demographics?.ageGroup || "75% 18–34",
      genderSplit: ((formData.get("genderSplit") as string) || "").trim() || editingCreator?.demographics?.genderSplit || "50% M / 50% F",
      topLocations:
        normalizedTopLocations.length > 0
          ? normalizedTopLocations
          : editingCreator
          ? []
          : [
              { name: "India", percentage: 55 },
              { name: "United States", percentage: 25 },
              { name: "United Kingdom", percentage: 20 },
            ],
    };

    // Parse case studies in-place without duplicating entries or overwriting existing thumbnails
    const caseStudies: CreatorCaseStudy[] = creatorDraftCaseStudies
      .map((cs) => ({
        brand: (cs.brand || "").trim(),
        campaign: (cs.campaign || "").trim(),
        metric: (cs.metric || "").trim(),
        thumbnail: (cs.thumbnail || "").trim(),
      }))
      .filter((cs) => cs.brand || cs.metric || cs.campaign)
      .map((cs) => ({
        brand: cs.brand || "Featured Brand",
        campaign: cs.campaign || "Featured Campaign",
        metric: cs.metric || "High Impact Campaign",
        thumbnail: cs.thumbnail || avatar,
      }));

    const creatorData: Creator = {
      id: editingCreator ? editingCreator.id : `creator_${Date.now()}`,
      name: (formData.get("name") as string).trim(),
      handle: ((formData.get("handle") as string) || "").trim().startsWith("@")
        ? ((formData.get("handle") as string) || "").trim()
        : `@${((formData.get("handle") as string) || "creator").trim()}`,
      role: ((formData.get("role") as string) || "Visual Creator").trim(),
      category: formData.get("category") as CreatorCategory,
      formats: validFormats,
      tier: (formData.get("tier") as ReachTier) || "Rising (25K-100K)",
      location: ((formData.get("location") as string) || "Guwahati, Assam").trim(),
      avatar,
      featuredImage,
      secondaryImage: editingCreator?.secondaryImage || avatar,
      videoPreviewUrl,
      verified: formData.get("verified") === "on",
      engagementRate: parseFloat((formData.get("engagementRate") as string) || "5.0") || 5.0,
      followersCount: ((formData.get("followersCount") as string) || "50K").trim(),
      avgViews: ((formData.get("avgViews") as string) || "25K").trim(),
      startingRate: startingRateStr,
      turnaroundDays: parseInt((formData.get("turnaroundDays") as string) || "3", 10) || 3,
      bio: ((formData.get("bio") as string) || "").trim(),
      pastBrands: pastBrands.length > 0 ? pastBrands : editingCreator?.pastBrands || ["Independent Creator"],
      tags: tags.length > 0 ? tags : editingCreator?.tags || ["Reels", "Visuals"],
      demographics,
      caseStudies:
        caseStudies.length > 0
          ? caseStudies
          : editingCreator
          ? []
          : [
              {
                brand: "Featured Launch",
                campaign: "Creator Spotlight Campaign",
                metric: "1.2M Views • High ROAS",
                thumbnail: avatar,
              },
            ],
      packages:
        packages.length > 0
          ? packages
          : editingCreator
          ? []
          : [
              {
                title: "Standard Dedicated 4K Reel",
                deliverables: "1x High-Retention 4K Reel + 2x Stories",
                priceEstimate: startingRateStr || "₹15,000",
                turnaround: "3 Days",
              },
            ],
      featuredInHero: formData.get("featuredInHero") === "on",
    };

    setIsMutating(true);
    try {
      const res = await upsertCreatorInDB(creatorData);
      if (!res.ok) {
        showToast(res.error || "Failed to save creator profile to database.", "error");
        return;
      }

      if (editingCreator) {
        const next = creators.map((c) => (c.id === editingCreator.id ? creatorData : c));
        updateCreatorsWithStorage(next);
        showToast("Creator profile updated");
      } else {
        const next = [creatorData, ...creators];
        updateCreatorsWithStorage(next);
        showToast("Creator added to roster");
      }

      setCreatorModalOpen(false);
      setEditingCreator(null);
      setCreatorAvatar("");
      setCreatorShowcaseMedia("");
    } catch (err) {
      console.error("Error saving creator in DB:", err);
      showToast(err instanceof Error ? err.message : "Failed to save creator profile.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  const filteredCreators = useMemo(() => {
    const q = creatorSearchQuery.trim().toLowerCase();
    return creators.filter((c) => {
      const matchCat = creatorCategoryFilter === "ALL" || c.category === creatorCategoryFilter;
      const matchQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.handle.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [creators, creatorSearchQuery, creatorCategoryFilter]);

  // Photo Upload Handlers for Stays & Rentals
  const handleStayPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    await performSlotUpload("stay-photo", file, "stays", (url) => {
      setStayPhoto(url);
    });
  };

  const handleStayPhotoDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await performSlotUpload("stay-photo", file, "stays", (url) => {
      setStayPhoto(url);
    });
  };

  // Unified Stay Items Memo
  const unifiedStayProperties: UnifiedStayItem[] = useMemo(() => {
    const list: UnifiedStayItem[] = [
      ...rentals.map((r) => ({ kind: "rental" as const, item: r })),
      ...hotels.map((h) => ({ kind: "hotel" as const, item: h })),
    ];

    const q = staySearchQuery.trim().toLowerCase();
    return list.filter((entry) => {
      if (stayFilter === "RENTALS" && entry.kind !== "rental") return false;
      if (stayFilter === "HOTELS" && entry.kind !== "hotel") return false;

      if (!q) return true;

      if (entry.kind === "rental") {
        const r = entry.item;
        return (
          r.title.toLowerCase().includes(q) ||
          r.locality.toLowerCase().includes(q) ||
          r.city.toLowerCase().includes(q) ||
          r.propertyType.toLowerCase().includes(q) ||
          r.furnishing.toLowerCase().includes(q) ||
          r.amenities.some((a) => a.toLowerCase().includes(q))
        );
      } else {
        const h = entry.item;
        return (
          h.title.toLowerCase().includes(q) ||
          h.location.toLowerCase().includes(q) ||
          h.city.toLowerCase().includes(q) ||
          h.category.toLowerCase().includes(q) ||
          h.tag.toLowerCase().includes(q) ||
          h.amenities.some((a) => a.toLowerCase().includes(q))
        );
      }
    });
  }, [rentals, hotels, stayFilter, staySearchQuery]);

  // Save / Update Stay Property Handler
  const handleSaveStayProperty = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isMutating || uploadingSlot) return;
    const formData = new FormData(e.currentTarget);
    const title = ((formData.get("title") as string) || "").trim();
    if (!title) {
      showToast("Please enter a property title", "error");
      return;
    }

    const city = ((formData.get("city") as string) || "Guwahati").trim();
    const bedrooms = parseInt((formData.get("bedrooms") as string) || "2", 10) || 2;
    const bathrooms = parseInt((formData.get("bathrooms") as string) || "2", 10) || 2;
    const description = ((formData.get("description") as string) || "").trim();
    const amenitiesRaw = (formData.get("amenities") as string) || "";
    const amenities = amenitiesRaw
      .split(",")
      .map((a) => a.trim())
      .filter(Boolean);

    const imageUrl = (formData.get("imageUrl") as string)?.trim();
    const image =
      stayPhoto ||
      imageUrl ||
      (editingStayProperty ? editingStayProperty.item.image : "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&auto=format&fit=crop&q=80");

    setIsMutating(true);
    try {
      if (stayModalType === "rental") {
        const locality = ((formData.get("locality") as string) || `${city}, Assam`).trim();
        const propertyType = ((formData.get("propertyType") as string) || `${bedrooms} BHK Apartment`).trim();
        const monthlyRent = parseInt((formData.get("monthlyRent") as string) || "20000", 10) || 20000;
        const securityDeposit = parseInt((formData.get("securityDeposit") as string) || `${monthlyRent * 2}`, 10) || monthlyRent * 2;
        const carpetAreaSqFt = parseInt((formData.get("carpetAreaSqFt") as string) || "1200", 10) || 1200;
        const furnishing = (formData.get("furnishing") as string) || stayFurnishing || "Fully Furnished";

        const otherRentalSlugs = rentals
          .filter((r) => !(editingStayProperty?.kind === "rental" && r.id === editingStayProperty.item.id))
          .map((r) => r.slug);
        const rentalSlug =
          editingStayProperty && editingStayProperty.kind === "rental"
            ? editingStayProperty.item.slug
            : ensureUniqueSlug(title, otherRentalSlugs, "rental");

        const rentalData: RentalProperty = {
          id:
            editingStayProperty && editingStayProperty.kind === "rental"
              ? editingStayProperty.item.id
              : `rent-${Date.now()}`,
          slug: rentalSlug,
          title,
          locality,
          city,
          propertyType,
          monthlyRent,
          securityDeposit,
          carpetAreaSqFt,
          bedrooms,
          bathrooms,
          furnishing,
          image,
          amenities: amenities.length > 0 ? amenities : ["Covered Car Parking", "24/7 Power Backup", "Gated Security", "24-Hour Water"],
          description: description || `Premium ${propertyType} with modern fixtures and high accessibility in ${locality}.`,
        };

        if (editingStayProperty) {
          if (editingStayProperty.kind === "rental") {
            const res = await upsertStayRentalInDB(rentalData);
            if (!res.ok) {
              showToast(res.error || "Failed to update rental property in database.", "error");
              return;
            }
            const persistedRental = { ...rentalData, slug: res.slug || rentalData.slug };
            const next = rentals.map((r) => (r.id === editingStayProperty.item.id ? persistedRental : r));
            await updateRentalsWithStorage(next);
          } else {
            // Converted from hotel to rental — roll back new rental if old hotel deletion fails
            const upsertRes = await upsertStayRentalInDB(rentalData);
            if (!upsertRes.ok) {
              showToast(upsertRes.error || "Failed to save converted rental in database.", "error");
              return;
            }
            const delRes = await deleteStayHotelFromDB(editingStayProperty.item.id);
            if (!delRes.ok) {
              let rollbackSucceeded = false;
              let rollbackErrorDetail = "";
              try {
                const rollbackRes = await deleteStayRentalFromDB(rentalData.id);
                rollbackSucceeded = Boolean(rollbackRes?.ok);
                if (!rollbackSucceeded) {
                  rollbackErrorDetail = rollbackRes?.error || "Rollback delete failed.";
                }
              } catch (rollbackErr) {
                rollbackSucceeded = false;
                rollbackErrorDetail =
                  rollbackErr instanceof Error ? rollbackErr.message : "Unexpected rollback error.";
              }

              if (rollbackSucceeded) {
                showToast(
                  `Conversion rolled back: failed to remove previous hotel "${editingStayProperty.item.title}" (${editingStayProperty.item.id}). ${delRes.error || ""}`.trim(),
                  "error"
                );
              } else {
                showToast(
                  `CRITICAL: Conversion failed and rollback also failed (${rollbackErrorDetail}). Both original hotel "${editingStayProperty.item.title}" (${editingStayProperty.item.id}) and new rental (${rentalData.id}) may exist. Syncing database state...`,
                  "error"
                );
                try {
                  bumpClientCacheVersion();
                  const [freshRentals, freshHotels] = await Promise.all([
                    getStayRentalsFromDB(),
                    getStayHotelsFromDB(),
                  ]);
                  if (freshRentals !== null) await updateRentalsWithStorage(freshRentals);
                  if (freshHotels !== null) await updateHotelsWithStorage(freshHotels);
                } catch (syncErr) {
                  console.error("Failed to resync stays after rollback failure:", syncErr);
                }
              }
              return;
            }
            const persistedRental = { ...rentalData, slug: upsertRes.slug || rentalData.slug };
            const nextHotels = hotels.filter((h) => h.id !== editingStayProperty.item.id);
            await updateHotelsWithStorage(nextHotels);
            const nextRentals = [persistedRental, ...rentals];
            await updateRentalsWithStorage(nextRentals);
          }
          showToast("Rental property updated");
        } else {
          const res = await upsertStayRentalInDB(rentalData);
          if (!res.ok) {
            showToast(res.error || "Failed to create rental property in database.", "error");
            return;
          }
          const persistedRental = { ...rentalData, slug: res.slug || rentalData.slug };
          const next = [persistedRental, ...rentals];
          await updateRentalsWithStorage(next);
          showToast("Rental property added");
        }
      } else {
        const location = ((formData.get("location") as string) || `${city}, Assam`).trim();
        const category = (formData.get("category") as string) || stayCategory || "Vacation Home";
        const tag = ((formData.get("tag") as string) || "FEATURED STAY").trim();
        const pricePerNight = parseInt((formData.get("pricePerNight") as string) || "5000", 10) || 5000;
        const rating = parseFloat((formData.get("rating") as string) || "4.9") || 4.9;
        const reviewsCount = parseInt((formData.get("reviewsCount") as string) || "24", 10) || 24;
        const guests = parseInt((formData.get("guests") as string) || "4", 10) || 4;

        const otherHotelSlugs = hotels
          .filter((h) => !(editingStayProperty?.kind === "hotel" && h.id === editingStayProperty.item.id))
          .map((h) => h.slug);
        const hotelSlug =
          editingStayProperty && editingStayProperty.kind === "hotel"
            ? editingStayProperty.item.slug
            : ensureUniqueSlug(title, otherHotelSlugs, "stay");

        const hotelData: StayProperty = {
          id:
            editingStayProperty && editingStayProperty.kind === "hotel"
              ? editingStayProperty.item.id
              : `stay-${Date.now()}`,
          slug: hotelSlug,
          title,
          location,
          city,
          category,
          pricePerNight,
          rating,
          reviewsCount,
          image,
          tag,
          guests,
          bedrooms,
          bathrooms,
          amenities: amenities.length > 0 ? amenities : ["Panoramic Hill Views", "High-speed WiFi", "Artisan Coffee Bar", "Assamese Breakfast Included"],
          description: description || `Architect-designed boutique ${category.toLowerCase()} situated in ${location}.`,
        };

        if (editingStayProperty) {
          if (editingStayProperty.kind === "hotel") {
            const res = await upsertStayHotelInDB(hotelData);
            if (!res.ok) {
              showToast(res.error || "Failed to update hotel listing in database.", "error");
              return;
            }
            const persistedHotel = { ...hotelData, slug: res.slug || hotelData.slug };
            const next = hotels.map((h) => (h.id === editingStayProperty.item.id ? persistedHotel : h));
            await updateHotelsWithStorage(next);
          } else {
            // Converted from rental to hotel — roll back new hotel if old rental deletion fails
            const upsertRes = await upsertStayHotelInDB(hotelData);
            if (!upsertRes.ok) {
              showToast(upsertRes.error || "Failed to save converted hotel in database.", "error");
              return;
            }
            const delRes = await deleteStayRentalFromDB(editingStayProperty.item.id);
            if (!delRes.ok) {
              let rollbackSucceeded = false;
              let rollbackErrorDetail = "";
              try {
                const rollbackRes = await deleteStayHotelFromDB(hotelData.id);
                rollbackSucceeded = Boolean(rollbackRes?.ok);
                if (!rollbackSucceeded) {
                  rollbackErrorDetail = rollbackRes?.error || "Rollback delete failed.";
                }
              } catch (rollbackErr) {
                rollbackSucceeded = false;
                rollbackErrorDetail =
                  rollbackErr instanceof Error ? rollbackErr.message : "Unexpected rollback error.";
              }

              if (rollbackSucceeded) {
                showToast(
                  `Conversion rolled back: failed to remove previous rental "${editingStayProperty.item.title}" (${editingStayProperty.item.id}). ${delRes.error || ""}`.trim(),
                  "error"
                );
              } else {
                showToast(
                  `CRITICAL: Conversion failed and rollback also failed (${rollbackErrorDetail}). Both original rental "${editingStayProperty.item.title}" (${editingStayProperty.item.id}) and new hotel (${hotelData.id}) may exist. Syncing database state...`,
                  "error"
                );
                try {
                  bumpClientCacheVersion();
                  const [freshRentals, freshHotels] = await Promise.all([
                    getStayRentalsFromDB(),
                    getStayHotelsFromDB(),
                  ]);
                  if (freshRentals !== null) await updateRentalsWithStorage(freshRentals);
                  if (freshHotels !== null) await updateHotelsWithStorage(freshHotels);
                } catch (syncErr) {
                  console.error("Failed to resync stays after rollback failure:", syncErr);
                }
              }
              return;
            }
            const persistedHotel = { ...hotelData, slug: upsertRes.slug || hotelData.slug };
            const nextRentals = rentals.filter((r) => r.id !== editingStayProperty.item.id);
            await updateRentalsWithStorage(nextRentals);
            const nextHotels = [persistedHotel, ...hotels];
            await updateHotelsWithStorage(nextHotels);
          }
          showToast("Hotel / Villa listing updated");
        } else {
          const res = await upsertStayHotelInDB(hotelData);
          if (!res.ok) {
            showToast(res.error || "Failed to create hotel listing in database.", "error");
            return;
          }
          const persistedHotel = { ...hotelData, slug: res.slug || hotelData.slug };
          const next = [persistedHotel, ...hotels];
          await updateHotelsWithStorage(next);
          showToast("Hotel / Villa listing added");
        }
      }

      setStayModalOpen(false);
      setEditingStayProperty(null);
      setStayPhoto("");
    } catch (err) {
      console.error("Error saving stay property in DB:", err);
      showToast(err instanceof Error ? err.message : "Failed to save stay property.", "error");
    } finally {
      setIsMutating(false);
    }
  };

  // Delete Stay Property Handler
  const handleDeleteStayProperty = (entry: UnifiedStayItem) => {
    if (isMutating || isConfirmDeleting) return;
    setPendingDelete({
      title: entry.kind === "rental" ? "Delete Rental Listing" : "Delete Hotel / Villa Listing",
      description: `Are you sure you want to delete "${entry.item.title}"?`,
      confirmLabel: "Delete Listing",
      onConfirm: async () => {
        setIsMutating(true);
        try {
          if (entry.kind === "rental") {
            const res = await deleteStayRentalFromDB(entry.item.id);
            if (!res.ok) {
              showToast(res.error || "Failed to delete rental listing from database.", "error");
              return;
            }
            const next = rentals.filter((r) => r.id !== entry.item.id);
            await updateRentalsWithStorage(next);
            showToast("Rental listing deleted");
          } else {
            const res = await deleteStayHotelFromDB(entry.item.id);
            if (!res.ok) {
              showToast(res.error || "Failed to delete hotel listing from database.", "error");
              return;
            }
            const next = hotels.filter((h) => h.id !== entry.item.id);
            await updateHotelsWithStorage(next);
            showToast("Hotel / Villa listing deleted");
          }
          if (viewingStayProperty && viewingStayProperty.item.id === entry.item.id) {
            setViewingStayProperty(null);
          }
        } catch (err) {
          console.error("Error deleting stay property from DB:", err);
          showToast(err instanceof Error ? err.message : "Failed to delete stay listing.", "error");
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // Media Upload Handlers for About Page (Photos & Videos)
  const processAboutMediaFile = async (file: File) => {
    const isVideo = file.type.startsWith("video/");
    await performSlotUpload(
      "about-media",
      file,
      isVideo ? "about/videos" : "about/images",
      (url) => {
        setAboutData((prev) => ({
          ...prev,
          mediaUrl: url,
          mediaType: isVideo ? "video" : "image",
        }));
      }
    );
  };

  const handleAboutMediaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void processAboutMediaFile(file);
    e.target.value = "";
  };

  const handleAboutMediaDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    void processAboutMediaFile(file);
  };

  // Export Data as JSON (Reuses complete Full Backup export format)
  const handleExportData = () => {
    handleFullBackupDownload();
  };

  // -------------------------------------------------------------
  // MAIN ADMIN DASHBOARD
  // -------------------------------------------------------------
  const isDark = themeMode === "dark";

  return (
    <div className={`min-h-screen ${isDark ? "dn-admin-dark bg-stone-950 text-stone-100" : "bg-[#faf9f6] text-stone-900"} flex flex-col lg:flex-row antialiased font-sans transition-colors duration-200 relative`}>
      {/* Dark Theme Global Scoped Overrides */}
      {isDark && (
        <style>{`
          .dn-admin-dark {
            background-color: #0c0a09 !important;
            color: #fafaf9 !important;
          }
          .dn-admin-dark aside {
            background-color: #171513 !important;
            border-color: #292524 !important;
          }
          .dn-admin-dark main {
            background-color: #0c0a09 !important;
            color: #fafaf9 !important;
          }
          .dn-admin-dark .bg-white {
            background-color: #1c1917 !important;
            color: #fafaf9 !important;
          }
          .dn-admin-dark .bg-\\[\\#faf9f6\\] {
            background-color: #0c0a09 !important;
          }
          .dn-admin-dark .bg-stone-50,
          .dn-admin-dark .bg-stone-50\\/80,
          .dn-admin-dark .bg-stone-50\\/70,
          .dn-admin-dark .bg-stone-100,
          .dn-admin-dark .bg-stone-100\\/70 {
            background-color: #262220 !important;
            color: #f5f5f4 !important;
          }
          .dn-admin-dark .border-stone-200,
          .dn-admin-dark .border-stone-200\\/60,
          .dn-admin-dark .border-stone-200\\/70,
          .dn-admin-dark .border-stone-200\\/80,
          .dn-admin-dark .border-stone-100 {
            border-color: #292524 !important;
          }
          .dn-admin-dark .text-stone-900,
          .dn-admin-dark .text-stone-800 {
            color: #fafaf9 !important;
          }
          .dn-admin-dark .text-stone-700 {
            color: #e7e5e4 !important;
          }
          .dn-admin-dark .text-stone-600,
          .dn-admin-dark .text-stone-500 {
            color: #a8a29e !important;
          }
          .dn-admin-dark .text-stone-400 {
            color: #78716c !important;
          }
          .dn-admin-dark input,
          .dn-admin-dark select,
          .dn-admin-dark textarea {
            background-color: #262220 !important;
            color: #fafaf9 !important;
            border-color: #44403c !important;
          }
          .dn-admin-dark input::placeholder,
          .dn-admin-dark textarea::placeholder {
            color: #78716c !important;
          }
          .dn-admin-dark .shadow-2xs,
          .dn-admin-dark .shadow-xs,
          .dn-admin-dark .shadow-sm {
            box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.4) !important;
          }
        `}</style>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-[300] px-4 py-2.5 rounded-2xl shadow-lg flex items-center gap-2 text-xs font-medium animate-in fade-in slide-in-from-bottom-2 max-w-md ${
            toastType === "error"
              ? "bg-rose-950 text-rose-50 border border-rose-500/40"
              : "bg-stone-900 text-white"
          }`}
        >
          {toastType === "error" ? (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Media Upload Progress & Retry Banner */}
      {(uploadingSlot || uploadError) && (
        <div className="fixed bottom-20 right-6 z-[300] bg-stone-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-stone-700/80 max-w-sm w-full space-y-2 text-xs">
          {uploadingSlot ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400 shrink-0" />
                  <span>Uploading media to Supabase Storage...</span>
                </span>
                <span className="font-mono text-[11px] text-stone-300">{uploadProgress}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-stone-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-200"
                  style={{ width: `${Math.max(5, uploadProgress)}%` }}
                />
              </div>
            </>
          ) : uploadError ? (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <span className="text-rose-300 font-medium leading-snug">{uploadError.message}</span>
                <button
                  type="button"
                  onClick={() => setUploadError(null)}
                  className="text-stone-400 hover:text-white p-0.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {uploadError.retry && (
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => uploadError.retry?.()}
                    className="px-3 py-1 rounded-full bg-white text-stone-900 font-semibold text-[11px] hover:bg-stone-200 transition-colors cursor-pointer"
                  >
                    Retry Upload
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* ========================================================= */}
      {/* SIDEBAR                                                   */}
      {/* ========================================================= */}
      <aside className={`w-full lg:w-64 ${isDark ? "bg-stone-900 border-stone-800 text-stone-100" : "bg-white border-stone-200/60 text-stone-900"} border-b lg:border-b-0 lg:border-r flex flex-col justify-between shrink-0 p-5 lg:min-h-screen`}>
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-stone-100 dark:border-stone-800">
            <div className="flex items-center gap-2.5">
              <Link href="/" target="_blank" className="inline-flex items-center select-none" title="Visit Design Nayan Website">
                <img
                  src={isDark ? "/images/logo-white.png" : "/images/logo.png"}
                  alt="Design Nayan"
                  className="h-7 sm:h-8 w-auto object-contain transition-transform hover:scale-[1.02]"
                />
              </Link>
              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${isDark ? "bg-stone-800 text-stone-300 border-stone-700" : "bg-stone-100 text-stone-600 border-stone-200/60"} border uppercase`}>
                Admin
              </span>
            </div>
            <Link
              href="/"
              target="_blank"
              title="Open website"
              className={`p-1.5 rounded-xl ${isDark ? "text-stone-400 hover:text-stone-200 hover:bg-stone-800" : "text-stone-400 hover:text-stone-700 hover:bg-stone-50"} transition-colors`}
            >
              <ExternalLink className="w-4 h-4" />
            </Link>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            {[
              { id: "overview", label: "Overview", icon: Layers, count: null },
              { id: "income", label: "Finances & Revenue", icon: Wallet, count: null },
              {
                id: "inquiries",
                label: "Inquiries",
                icon: Mail,
                count: isHydratingDB
                  ? null
                  : inquiries.filter((i) => i.status === "NEW").length > 0
                  ? inquiries.filter((i) => i.status === "NEW").length
                  : null,
                isBadge: true,
              },
              { id: "studio", label: "Studio Services", icon: Palette, count: isHydratingDB ? "…" : studioServices.length },
              { id: "build", label: "Build & Civil", icon: HardHat, count: isHydratingDB ? "…" : buildServices.length },
              { id: "creators", label: "Creators", icon: Users, count: isHydratingDB ? "…" : creators.length },
              { id: "stays", label: "Stay & Rentals", icon: HomeIcon, count: isHydratingDB ? "…" : rentals.length + hotels.length },
              { id: "portfolio", label: "Portfolio", icon: Building2, count: isHydratingDB ? "…" : projects.length },
              { id: "testimonials", label: "Testimonials & Brands", icon: MessageSquareQuote, count: isHydratingDB ? "…" : testimonials.length + partnerBrands.length },
              { id: "about", label: "About Page", icon: Info, count: null },
              { id: "contact", label: "Contact Info", icon: PhoneCall, count: null },
              { id: "settings", label: "Settings", icon: Settings, count: null },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as TabType)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-2xl text-xs font-medium transition-all cursor-pointer ${
                    isActive
                      ? isDark
                        ? "bg-white text-stone-900 shadow-xs"
                        : "bg-stone-900 text-white shadow-xs"
                      : isDark
                      ? "text-stone-300 hover:text-white hover:bg-stone-800/80"
                      : "text-stone-600 hover:text-stone-900 hover:bg-stone-100/70"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? (isDark ? "text-stone-900" : "text-white") : "text-stone-400"}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.count !== null && (
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        item.isBadge
                          ? "bg-rose-500 text-white"
                          : isActive
                          ? isDark
                            ? "bg-stone-900/10 text-stone-900"
                            : "bg-white/20 text-white"
                          : isDark
                          ? "bg-stone-800 text-stone-300"
                          : "bg-stone-100 text-stone-600"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Minimal Footer */}
        <div className="pt-4 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-[11px] text-stone-400">
          <span className="font-medium tracking-tight">Design Nayan Admin</span>
          <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-500 font-semibold">v2.5</span>
        </div>
      </aside>

      {/* ========================================================= */}
      {/* MAIN CONTENT                                              */}
      {/* ========================================================= */}
      <main className="flex-1 p-6 sm:p-8 lg:p-10 overflow-y-auto max-w-6xl">
        {/* Database Sync Error Banner */}
        {!isHydratingDB && dbSyncErrors.length > 0 && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-rose-900">Unable to load live data for some sections</p>
                <p className="text-rose-700 font-normal">
                  Failed to fetch: {dbSyncErrors.join(", ")}. Showing only verified database records.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSyncNonce((n) => n + 1)}
              className="px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium flex items-center gap-1.5 self-start sm:self-auto shrink-0 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Sync</span>
            </button>
          </div>
        )}

        {/* ------------------------------------------------------- */}
        {/* TAB 1: OVERVIEW                                         */}
        {/* ------------------------------------------------------- */}
        {activeTab === "overview" && (
          <div className="space-y-8 animate-in fade-in">
            {/* Top Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200/60">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl sm:text-3xl font-semibold text-stone-900 tracking-tight">Overview</h1>
                {isHydratingDB ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200/80 text-[11px] font-medium flex items-center gap-1.5">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Syncing database...</span>
                  </span>
                ) : (
                  inquiries.filter((i) => i.status === "NEW").length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("inquiries")}
                      className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/60 text-[11px] font-semibold flex items-center gap-1.5 hover:bg-rose-100 transition-colors cursor-pointer"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                      <span>{inquiries.filter((i) => i.status === "NEW").length} New Inquiries</span>
                    </button>
                  )
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setEditingIncome(null);
                    setIncomeModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-medium text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Income</span>
                </button>

                <button
                  onClick={() => {
                    setEditingProject(null);
                    setProjectModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-900 font-medium text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Project</span>
                </button>
              </div>
            </div>

            {/* PURE TYPOGRAPHY METRICS - ROW 1: TWO COLUMNS (No Boxy Cards, No Subtexts, Direct On Screen) */}
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-8 sm:gap-14 pb-2 pt-1">
              {/* Metric 1: This Month Income */}
              <div
                onClick={() => setActiveTab("income")}
                className="cursor-pointer group space-y-1"
              >
                <span className="text-xs font-medium text-stone-400 tracking-wide uppercase block">
                  This Month Income
                </span>
                {isHydratingDB ? (
                  <div className="h-10 sm:h-12 w-44 rounded-xl bg-stone-200/70 animate-pulse mt-1" />
                ) : (
                  <span className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-stone-900 block group-hover:text-stone-600 transition-colors">
                    {formatINR(thisMonthOverviewTotal)}
                  </span>
                )}
              </div>

              {/* Metric 2: Pending Income */}
              <div
                onClick={() => setActiveTab("income")}
                className="cursor-pointer group space-y-1"
              >
                <span className="text-xs font-medium text-stone-400 tracking-wide uppercase block">
                  Pending Income
                </span>
                {isHydratingDB ? (
                  <div className="h-10 sm:h-12 w-44 rounded-xl bg-stone-200/70 animate-pulse mt-1" />
                ) : (
                  <span className={`text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight block transition-colors ${
                    totalPendingOverview > 0
                      ? "text-rose-600 group-hover:text-rose-700"
                      : "text-stone-900 group-hover:text-stone-600"
                  }`}>
                    {formatINR(totalPendingOverview)}
                  </span>
                )}
              </div>
            </div>

            {/* PURE TYPOGRAPHY METRICS - ROW 2: FIVE COLUMNS (No Boxy Cards, Direct On Screen) */}
            <div className="w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6 sm:gap-8 pb-3 pt-2">
              {/* 1. Portfolio */}
              <div
                onClick={() => setActiveTab("portfolio")}
                className="cursor-pointer group space-y-0.5"
              >
                <span className="text-xs font-medium text-stone-400 tracking-wide uppercase block mb-1">
                  Portfolio
                </span>
                {isHydratingDB ? (
                  <div className="h-9 w-12 rounded-lg bg-stone-200/70 animate-pulse" />
                ) : (
                  <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900 block group-hover:text-stone-600 transition-colors">
                    {projects.length}
                  </span>
                )}
                <span className="text-xs text-stone-500 font-normal pt-1 block">
                  Architectural works
                </span>
              </div>

              {/* 2. Stay */}
              <div
                onClick={() => setActiveTab("stays")}
                className="cursor-pointer group space-y-0.5"
              >
                <span className="text-xs font-medium text-stone-400 tracking-wide uppercase block mb-1">
                  Stay
                </span>
                {isHydratingDB ? (
                  <div className="h-9 w-12 rounded-lg bg-stone-200/70 animate-pulse" />
                ) : (
                  <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900 block group-hover:text-stone-600 transition-colors">
                    {rentals.length + hotels.length}
                  </span>
                )}
                <span className="text-xs text-stone-500 font-normal pt-1 block">
                  Rentals & Hotels
                </span>
              </div>

              {/* 3. Studio */}
              <div
                onClick={() => setActiveTab("studio")}
                className="cursor-pointer group space-y-0.5"
              >
                <span className="text-xs font-medium text-stone-400 tracking-wide uppercase block mb-1">
                  Studio
                </span>
                {isHydratingDB ? (
                  <div className="h-9 w-12 rounded-lg bg-stone-200/70 animate-pulse" />
                ) : (
                  <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900 block group-hover:text-stone-600 transition-colors">
                    {studioServices.length}
                  </span>
                )}
                <span className="text-xs text-stone-500 font-normal pt-1 block">
                  Design & Interior
                </span>
              </div>

              {/* 4. Build */}
              <div
                onClick={() => setActiveTab("build")}
                className="cursor-pointer group space-y-0.5"
              >
                <span className="text-xs font-medium text-stone-400 tracking-wide uppercase block mb-1">
                  Build
                </span>
                {isHydratingDB ? (
                  <div className="h-9 w-12 rounded-lg bg-stone-200/70 animate-pulse" />
                ) : (
                  <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900 block group-hover:text-stone-600 transition-colors">
                    {buildServices.length}
                  </span>
                )}
                <span className="text-xs text-stone-500 font-normal pt-1 block">
                  Civil & Materials
                </span>
              </div>

              {/* 5. Creators */}
              <div
                onClick={() => setActiveTab("creators")}
                className="cursor-pointer group space-y-0.5"
              >
                <span className="text-xs font-medium text-stone-400 tracking-wide uppercase block mb-1">
                  Creators
                </span>
                {isHydratingDB ? (
                  <div className="h-9 w-12 rounded-lg bg-stone-200/70 animate-pulse" />
                ) : (
                  <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900 block group-hover:text-stone-600 transition-colors">
                    {creators.length}
                  </span>
                )}
                <span className="text-xs text-stone-500 font-normal pt-1 block">
                  Agency roster
                </span>
              </div>
            </div>

            {/* Quick Glance: Recent Leads (Individual Cards, No Group Back Card) */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-stone-900 tracking-tight">Latest Client Inquiries</h2>
                <button
                  onClick={() => setActiveTab("inquiries")}
                  className="text-xs text-stone-600 hover:text-stone-900 font-medium flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>View all ({isHydratingDB ? "…" : inquiries.length})</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-3">
                {isHydratingDB ? (
                  [0, 1].map((idx) => (
                    <div
                      key={idx}
                      className="p-4 sm:p-5 rounded-2xl bg-white border border-stone-200/60 shadow-2xs flex items-center justify-between gap-3 animate-pulse"
                    >
                      <div className="space-y-2 flex-1">
                        <div className="h-4 w-40 rounded-md bg-stone-200/80" />
                        <div className="h-3 w-64 rounded-md bg-stone-100" />
                      </div>
                      <div className="h-7 w-24 rounded-full bg-stone-100 shrink-0" />
                    </div>
                  ))
                ) : inquiries.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-white border border-stone-200/60 shadow-2xs text-center space-y-1">
                    <p className="text-sm font-medium text-stone-700">No client inquiries yet</p>
                    <p className="text-xs text-stone-400 font-normal">
                      New inquiries submitted from your public website will appear here.
                    </p>
                  </div>
                ) : (
                  inquiries.slice(0, 3).map((inq) => (
                    <div
                      key={inq.id}
                      className="p-4 sm:p-5 rounded-2xl bg-white border border-stone-200/60 shadow-2xs hover:border-stone-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm sm:text-base font-semibold text-stone-900">{inq.name}</span>
                          <span
                            className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                              inq.status === "NEW"
                                ? "bg-rose-50 text-rose-700 border border-rose-200/60"
                                : inq.status === "IN REVIEW"
                                ? "bg-amber-50 text-amber-800 border border-amber-200/60"
                                : "bg-emerald-50 text-emerald-800 border border-emerald-200/60"
                            }`}
                          >
                            {inq.status}
                          </span>
                          <span className="text-xs text-stone-400 font-normal">{inq.date}</span>
                        </div>
                        <div className="text-xs text-stone-500 font-normal">
                          <span className="text-stone-700 font-medium">{inq.service}</span> &bull; <span>{inq.budget}</span> &bull; {inq.location}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={`https://wa.me/${inq.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                            `Hi ${inq.name}! Thank you for contacting Design Nayan regarding ${inq.service}.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="py-1.5 px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium flex items-center gap-1.5 transition-colors shadow-xs"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------- */}
        {/* TAB 2: PORTFOLIO                                        */}
        {/* ------------------------------------------------------- */}
        {activeTab === "portfolio" && (
          <div className="space-y-6 animate-in fade-in">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200/60">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold text-stone-900 tracking-tight">Portfolio</h1>
              </div>

              <button
                onClick={() => {
                  setEditingProject(null);
                  setProjectModalOpen(true);
                }}
                className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-medium text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Project</span>
              </button>
            </div>

            {/* Search Bar & Category Tabs */}
            <div className="space-y-3.5">
              {/* Full-Fledged Search Bar */}
              <div className="relative flex items-center bg-white rounded-2xl border border-stone-200/80 shadow-2xs focus-within:ring-2 focus-within:ring-stone-900/10 focus-within:border-stone-400 transition-all">
                <Search className="w-4 h-4 text-stone-400 ml-4 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search portfolio by project title, location, client, or service keywords..."
                  className="w-full pl-3 pr-3 py-3 bg-transparent text-stone-900 text-sm focus:outline-none placeholder:text-stone-400 font-normal"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="mr-3 text-stone-400 hover:text-stone-700 text-xs font-semibold px-2 py-1 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer shrink-0"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Below Search Bar: Category Tabs */}
              <div className="flex items-center gap-1.5 bg-stone-200/50 p-1.5 rounded-2xl overflow-x-auto no-scrollbar w-full">
                {[
                  "ALL",
                  "DESIGN & ARCHITECTURE",
                  "BRANDING & CREATIVITY",
                  "DIGITAL & MARKETING",
                  "BUILD & CONSTRUCTIONS",
                  "CREATORS",
                ].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setProjectCategoryFilter(cat)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all shrink-0 cursor-pointer ${
                      projectCategoryFilter === cat
                        ? "bg-white text-stone-900 shadow-xs font-semibold"
                        : "text-stone-600 hover:text-stone-900 hover:bg-stone-200/60"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Visual Portfolio Cards or Empty State */}
            {filteredProjects.length === 0 ? (
              <div className="bg-white border border-stone-200/60 rounded-3xl p-10 sm:p-14 text-center space-y-3 shadow-2xs">
                <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center mx-auto text-stone-400">
                  <Search className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-stone-900 text-base">No matching projects found</h3>
                <p className="text-xs text-stone-500 max-w-sm mx-auto">
                  {searchQuery ? (
                    <>No portfolio projects match &ldquo;{searchQuery}&rdquo;{projectCategoryFilter !== "ALL" ? ` in ${projectCategoryFilter}` : ""}.</>
                  ) : (
                    <>No projects available in the {projectCategoryFilter} category yet.</>
                  )}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setProjectCategoryFilter("ALL");
                    }}
                    className="px-4 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition-colors cursor-pointer"
                  >
                    Clear All Filters
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProjects.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => setViewingProjectDetail(p)}
                    className="bg-white border border-stone-200/60 rounded-3xl overflow-hidden shadow-2xs hover:border-stone-300 hover:shadow-md transition-all flex flex-col justify-between group cursor-pointer"
                  >
                    <div className="relative h-44 w-full bg-stone-100 overflow-hidden">
                      <Image
                        src={p.image}
                        alt={p.title}
                        fill
                        unoptimized
                        className="object-cover group-hover:scale-102 transition-transform duration-500"
                      />
                      <div className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-stone-900/70 backdrop-blur-md text-white text-[10px] font-medium uppercase tracking-wider">
                        {p.categoryTag}
                      </div>
                    </div>

                    <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="font-semibold text-stone-900 text-sm sm:text-base group-hover:text-stone-700 transition-colors">
                          {p.title}
                        </h3>
                        <div className="text-xs text-stone-500 font-normal flex items-center gap-1 mt-1">
                          <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                          <span>{p.location}</span>
                        </div>
                        <div className="text-xs text-stone-400 font-normal mt-0.5">
                          {p.year} &bull; {p.area}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewingProjectDetail(p);
                          }}
                          className="text-xs font-medium text-stone-600 hover:text-stone-900 flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingProject(p);
                              setProjectModalOpen(true);
                            }}
                            className="px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteProject(p.id);
                            }}
                            className="p-1.5 rounded-full text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------- */}
        {/* TAB 3: FINANCES & REVENUE (Synchronized Filters & KPIs) */}
        {/* ------------------------------------------------------- */}
        {activeTab === "income" && (
          <div className="space-y-8 animate-in fade-in">
            {/* Top Bar with Single "Log New Transaction" Action */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200/60">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold text-stone-900 tracking-tight">Finances & Revenue</h1>
              </div>

              {/* ONLY 1 LOG BUTTON HERE */}
              <button
                onClick={() => {
                  setEditingIncome(null);
                  setIncomeModalOpen(true);
                }}
                className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-medium text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log New Transaction</span>
              </button>
            </div>

            {/* Global Range & Category Control Center */}
            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
              {/* Timeframe Range Pills - with comfortable right padding so 'All Time' is never cut off */}
              <div className="inline-flex items-center gap-1 bg-stone-200/50 p-1.5 pr-2.5 rounded-full overflow-x-auto no-scrollbar max-w-full shrink-0">
                {[
                  { id: "this_month", label: "This Month" },
                  { id: "3_months", label: "3 Months" },
                  { id: "6_months", label: "6 Months" },
                  { id: "this_year", label: "This Year" },
                  { id: "all_time", label: "All Time" },
                ].map((tf) => (
                  <button
                    key={tf.id}
                    onClick={() => setIncomeTimeFilter(tf.id as TimeFilterType)}
                    className={`px-3.5 py-1 rounded-full text-xs font-medium transition-all shrink-0 cursor-pointer whitespace-nowrap ${
                      incomeTimeFilter === tf.id
                        ? "bg-white text-stone-900 shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>

              {/* Category Filter Selector */}
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-medium text-stone-400 shrink-0">Category:</span>
                <select
                  value={incomeCategoryFilter}
                  onChange={(e) => setIncomeCategoryFilter(e.target.value)}
                  className="px-3.5 py-1.5 rounded-full bg-white border border-stone-200/60 text-xs font-medium text-stone-800 focus:outline-none cursor-pointer shadow-2xs"
                >
                  <option value="ALL">All Categories</option>
                  {INCOME_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* PURE TYPOGRAPHY METRICS - 3 COLUMNS (Static & Perfectly Aligned on Center Horizontal Line) */}
            <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-10 pb-2 pt-1">
              {/* Metric 1: Received Income */}
              <div className="flex flex-col justify-between">
                <span className="text-xs font-medium text-stone-400 tracking-wide uppercase block h-5 truncate mb-1">
                  Received Income ({activeTimeframeLabel})
                </span>
                <div className="h-10 sm:h-12 flex items-center">
                  <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900 block truncate">
                    {formatINR(periodReceivedTotal)}
                  </span>
                </div>
                <span className="text-xs text-stone-500 font-normal pt-1 block h-5 truncate">
                  {incomeCategoryFilter === "ALL" ? "All services" : incomeCategoryFilter} &bull; Cleared in bank
                </span>
              </div>

              {/* Metric 2: Pending Balance */}
              <div className="flex flex-col justify-between">
                <span className="text-xs font-medium text-stone-400 tracking-wide uppercase block h-5 truncate mb-1">
                  Pending Balance ({activeTimeframeLabel})
                </span>
                <div className="h-10 sm:h-12 flex items-center">
                  <span className={`text-3xl sm:text-4xl font-semibold tracking-tight block truncate ${periodPendingTotal > 0 ? "text-rose-600" : "text-stone-400"}`}>
                    {formatINR(periodPendingTotal)}
                  </span>
                </div>
                <div className="text-xs text-stone-500 font-normal pt-1 flex items-center gap-1 h-5 truncate">
                  {periodPendingTotal > 0 ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
                      <span className="text-rose-600 font-medium truncate">Awaiting client collection</span>
                    </>
                  ) : (
                    <span className="truncate">Zero pending balance</span>
                  )}
                </div>
              </div>

              {/* Metric 3: Total Contract Deal Value */}
              <div className="flex flex-col justify-between">
                <span className="text-xs font-medium text-stone-400 tracking-wide uppercase block h-5 truncate mb-1">
                  Total Deal Value ({activeTimeframeLabel})
                </span>
                <div className="h-10 sm:h-12 flex items-center">
                  <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900 block truncate">
                    {formatINR(periodContractTotal)}
                  </span>
                </div>
                <span
                  className="text-xs text-stone-500 font-normal pt-1 block h-5 truncate"
                  title={`Received (${formatINR(periodReceivedTotal)}) + Pending (${formatINR(periodPendingTotal)})`}
                >
                  Received ({formatINR(periodReceivedTotal)}) + Pending ({formatINR(periodPendingTotal)})
                </span>
              </div>
            </div>

            {/* Category Breakdown (Shown when "All Categories" is active) */}
            {incomeCategoryFilter === "ALL" && categoryBreakdown.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-stone-900 tracking-tight">
                  Category Share ({activeTimeframeLabel})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {categoryBreakdown.map((cat) => (
                    <div
                      key={cat.category}
                      onClick={() => setIncomeCategoryFilter(cat.category)}
                      className="p-4 rounded-3xl bg-white border border-stone-200/60 shadow-2xs space-y-2 hover:border-stone-300 transition-all cursor-pointer"
                      title="Click to filter by this category"
                    >
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span className="text-stone-700 truncate pr-2">{cat.category}</span>
                        <span className="text-stone-900 font-semibold">{cat.percentage}%</span>
                      </div>
                      <div className="text-base font-semibold text-stone-900">{formatINR(cat.amount)}</div>
                      <div className="w-full bg-stone-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-stone-900 h-full rounded-full transition-all"
                          style={{ width: `${cat.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TRANSACTIONS SECTION */}
            <div className="space-y-4 pt-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-stone-900 tracking-tight">
                  Transactions ({filteredIncome.length})
                </h2>

                {/* Payment Status Segmented Tabs */}
                <div className="inline-flex items-center gap-1 bg-stone-200/50 p-1 rounded-full self-start sm:self-auto">
                  <button
                    onClick={() => setIncomePaymentFilter("ALL")}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                      incomePaymentFilter === "ALL" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setIncomePaymentFilter("PENDING_ONLY")}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                      incomePaymentFilter === "PENDING_ONLY" ? "bg-white text-rose-600 shadow-xs font-semibold" : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    Pending Only
                  </button>
                  <button
                    onClick={() => setIncomePaymentFilter("PAID")}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                      incomePaymentFilter === "PAID" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    Paid Only
                  </button>
                </div>
              </div>

              {/* SEARCH BAR */}
              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={incomeSearchQuery}
                  onChange={(e) => setIncomeSearchQuery(e.target.value)}
                  placeholder="Search transactions by client, amount, or notes..."
                  className="w-full pl-10 pr-14 py-2.5 rounded-2xl bg-white border border-stone-200/60 text-stone-900 text-xs focus:border-stone-400 focus:outline-none transition-all placeholder:text-stone-400 shadow-2xs"
                />
                {incomeSearchQuery && (
                  <button
                    onClick={() => setIncomeSearchQuery("")}
                    className="absolute right-3.5 top-2.5 text-stone-400 hover:text-stone-700 text-xs cursor-pointer font-medium"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Header directly above the Transactions list (matching the History list placement) */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-stone-400 font-normal">Click any row to open the complete details</span>
                <Link
                  href="/admin/transactions"
                  className="px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium flex items-center gap-1 transition-colors"
                >
                  <span>View All</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Transactions List Stream */}
              <div className="bg-white border border-stone-200/60 rounded-3xl overflow-hidden divide-y divide-stone-100 shadow-2xs">
                {isHydratingDB ? (
                  <div className="p-8 space-y-3 animate-pulse">
                    {[0, 1].map((idx) => (
                      <div key={idx} className="flex items-center justify-between gap-4">
                        <div className="space-y-2 flex-1">
                          <div className="h-4 w-44 rounded-md bg-stone-200/80" />
                          <div className="h-3 w-56 rounded-md bg-stone-100" />
                        </div>
                        <div className="h-5 w-24 rounded-md bg-stone-200/80" />
                      </div>
                    ))}
                  </div>
                ) : incomeRecords.length === 0 ? (
                  <div className="p-10 text-center space-y-1">
                    <p className="text-stone-700 text-sm font-medium">No financial transactions recorded yet</p>
                    <p className="text-stone-400 text-xs font-normal">
                      Use Log Income to record your first client payment.
                    </p>
                  </div>
                ) : filteredIncome.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-stone-500 text-xs font-normal">No transactions match your current selection.</p>
                    <button
                      onClick={() => {
                        setIncomeTimeFilter("all_time");
                        setIncomeCategoryFilter("ALL");
                        setIncomePaymentFilter("ALL");
                        setIncomeSearchQuery("");
                      }}
                      className="text-xs font-medium text-stone-900 hover:underline cursor-pointer"
                    >
                      Reset all filters
                    </button>
                  </div>
                ) : (
                  filteredIncome.map((rec) => {
                    const isPending = (rec.pendingAmount || 0) > 0;
                    return (
                      <div
                        key={rec.id}
                        onClick={() => setViewingIncomeDetail(rec)}
                        className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-stone-50/60 transition-colors cursor-pointer group"
                      >
                        <div className="space-y-1 flex-1">
                          <h3 className="text-sm sm:text-base font-semibold text-stone-900 tracking-tight group-hover:text-stone-700 transition-colors">
                            {rec.clientName}
                          </h3>

                          <div className="text-xs text-stone-500 flex flex-wrap items-center gap-1.5 font-normal">
                            <span className="text-stone-700 font-medium tracking-wide">
                              {rec.category}
                            </span>
                            <span>&bull;</span>
                            <span>{rec.date}</span>
                            <span>&bull;</span>
                            <span>{rec.paymentMethod}</span>
                          </div>

                          {rec.projectDetails && (
                            <p className="text-xs text-stone-400 line-clamp-1 font-normal pt-0.5">{rec.projectDetails}</p>
                          )}
                        </div>

                        {/* Amount & Actions */}
                        <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0">
                          <div className="text-left sm:text-right">
                            <div className="text-base sm:text-lg font-semibold tracking-tight text-stone-900">
                              {formatINR(rec.amount)}
                            </div>
                            {isPending ? (
                              <div className="text-xs font-medium text-rose-600">
                                {formatINR(rec.pendingAmount)} pending
                              </div>
                            ) : (
                              <div className="text-xs font-normal text-stone-400">
                                Fully cleared
                              </div>
                            )}
                          </div>

                          <div
                            className="flex items-center gap-1.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() => {
                                setEditingIncome(rec);
                                setIncomeModalOpen(true);
                              }}
                              className="px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition-colors cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteIncome(rec)}
                              className="p-1.5 rounded-full text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Delete transaction"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Audit History & Activity Log */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-stone-500" />
                  <h2 className="text-base font-semibold text-stone-900 tracking-tight">Audit History & Activity Log</h2>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-stone-400 hidden sm:inline font-normal">Permanent owner ledger</span>
                  <Link
                    href="/admin/history"
                    className="px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium flex items-center gap-1 transition-colors"
                  >
                    <span>View All</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              <div className="bg-white border border-stone-200/60 rounded-3xl p-4 sm:p-5 shadow-2xs divide-y divide-stone-100 max-h-80 overflow-y-auto">
                {isHydratingDB ? (
                  <div className="p-4 flex items-center justify-center gap-2 text-xs text-stone-400 font-normal">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Loading audit history...</span>
                  </div>
                ) : incomeAuditLogs.length === 0 ? (
                  <div className="p-4 text-center text-xs text-stone-400 font-normal">No activity logged yet.</div>
                ) : (
                  incomeAuditLogs.map((log) => (
                    <div key={log.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[9px] font-medium px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            log.action === "ADDED"
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200/60"
                              : log.action === "EDITED"
                              ? "bg-amber-50 text-amber-800 border border-amber-200/60"
                              : "bg-rose-50 text-rose-800 border border-rose-200/60"
                          }`}
                        >
                          {log.action}
                        </span>
                        <span className="text-stone-700 font-normal">{log.description}</span>
                      </div>
                      <div className="text-[11px] text-stone-400 flex items-center gap-1 shrink-0 font-normal">
                        <Clock className="w-3 h-3" />
                        <span>{log.timestamp}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------- */}
        {/* TAB: STUDIO SERVICES                                    */}
        {/* ------------------------------------------------------- */}
        {activeTab === "studio" && (
          <div className="space-y-8 animate-in fade-in">
            {/* Top Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200/60">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold text-stone-900 tracking-tight">Studio Services</h1>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditingStudioService(null);
                    setStudioModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Service</span>
                </button>
              </div>
            </div>

            {/* Pure Typography Metric Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-1 pb-4">
              <div>
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900">
                  {studioServices.length}
                </div>
                <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider mt-1">
                  Total Services
                </div>
              </div>
              <div>
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900">
                  {studioServices.filter((s) => s.category === "DESIGN & ARCHITECTURE").length}
                </div>
                <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider mt-1">
                  Design & Arch
                </div>
              </div>
              <div>
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900">
                  {studioServices.filter((s) => s.category === "BRANDING & CREATIVE").length}
                </div>
                <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider mt-1">
                  Branding & Creative
                </div>
              </div>
              <div>
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900">
                  {studioServices.filter((s) => s.category === "DIGITAL & MARKETING").length}
                </div>
                <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider mt-1">
                  Digital & Media
                </div>
              </div>
            </div>

            {/* Filter and Dynamic Search Bar */}
            <div className="space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                {/* Dynamic Search */}
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search services, deliverables, keywords..."
                    value={studioSearchQuery}
                    onChange={(e) => setStudioSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-9 py-2 rounded-2xl bg-white border border-stone-200/80 text-stone-900 text-xs placeholder:text-stone-400 focus:outline-none focus:border-stone-400 transition-colors shadow-2xs"
                  />
                  {studioSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setStudioSearchQuery("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Category Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(
                    [
                      { id: "ALL", label: "All" },
                      { id: "DESIGN & ARCHITECTURE", label: "Design & Arch" },
                      { id: "BRANDING & CREATIVE", label: "Branding" },
                      { id: "DIGITAL & MARKETING", label: "Digital" },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setStudioCategoryFilter(cat.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                        studioCategoryFilter === cat.id
                          ? "bg-stone-900 text-white shadow-xs"
                          : "bg-white border border-stone-200/80 text-stone-600 hover:text-stone-900 hover:bg-stone-50"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Services Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredStudioServices.length === 0 ? (
                <div className="col-span-full py-16 text-center bg-white border border-stone-200/60 rounded-3xl">
                  <Palette className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                  <h3 className="text-sm font-semibold text-stone-900">No services found</h3>
                  <p className="text-xs text-stone-500 mt-1">Try searching for something else or add a new service.</p>
                  {(studioSearchQuery || studioCategoryFilter !== "ALL") && (
                    <button
                      type="button"
                      onClick={() => {
                        setStudioSearchQuery("");
                        setStudioCategoryFilter("ALL");
                      }}
                      className="mt-3 px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition-colors"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              ) : (
                filteredStudioServices.map((service) => (
                  <div
                    key={service.id}
                    onClick={() => setViewingStudioService(service)}
                    className="bg-white border border-stone-200/60 rounded-3xl p-5 sm:p-6 shadow-2xs hover:border-stone-400 hover:shadow-xs transition-all flex flex-col justify-between group cursor-pointer"
                  >
                    <div className="space-y-3">
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold text-stone-400 uppercase tracking-wider">
                          {service.category}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {service.popular && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/60">
                              Popular
                            </span>
                          )}
                          {service.badge && (
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                              {service.badge}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Title & Description */}
                      <div>
                        <h3 className="text-base font-semibold text-stone-900 tracking-tight group-hover:text-stone-700 transition-colors">
                          {service.title}
                        </h3>
                        <p className="text-xs text-stone-500 font-normal mt-1.5 leading-relaxed line-clamp-2">
                          {service.description}
                        </p>
                      </div>
                    </div>

                    {/* Bottom Metadata & Actions */}
                    <div className="pt-4 mt-4 border-t border-stone-100 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[10px] text-stone-400 font-normal">Pricing / Turnaround</div>
                        <div className="text-xs font-semibold text-stone-900">
                          {service.priceGuide}{" "}
                          <span className="text-[11px] font-normal text-stone-500">· {service.turnaround}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStudioService(service);
                            setStudioModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition-colors cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStudioService(service.id)}
                          className="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-medium transition-colors cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ------------------------------------------------------- */}
        {/* TAB: BUILD & CIVIL SERVICES                             */}
        {/* ------------------------------------------------------- */}
        {activeTab === "build" && (
          <div className="space-y-8 animate-in fade-in">
            {/* Top Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200/60">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold text-stone-900 tracking-tight">Build & Civil</h1>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditingBuildService(null);
                    setBuildModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Service</span>
                </button>
              </div>
            </div>

            {/* Pure Typography Metric Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-1 pb-4">
              <div>
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900">
                  {buildServices.length}
                </div>
                <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider mt-1">
                  Total Civil Services
                </div>
              </div>
              <div>
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900">
                  {buildServices.filter((s) => s.popular).length}
                </div>
                <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider mt-1">
                  Popular Packages
                </div>
              </div>
              <div>
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900">
                  {buildServices.reduce((acc, s) => acc + (s.deliverables?.length || 0), 0)}
                </div>
                <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider mt-1">
                  Total Deliverables
                </div>
              </div>
              <div>
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900">
                  {buildServices.reduce((acc, s) => acc + (s.specs?.length || 0), 0)}
                </div>
                <div className="text-[11px] font-medium text-stone-500 uppercase tracking-wider mt-1">
                  Guaranteed Specs
                </div>
              </div>
            </div>

            {/* Dynamic Search Bar */}
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search civil services, materials, specs..."
                value={buildSearchQuery}
                onChange={(e) => setBuildSearchQuery(e.target.value)}
                className="w-full pl-10 pr-9 py-2 rounded-2xl bg-white border border-stone-200/80 text-stone-900 text-xs placeholder:text-stone-400 focus:outline-none focus:border-stone-400 transition-colors shadow-2xs"
              />
              {buildSearchQuery && (
                <button
                  type="button"
                  onClick={() => setBuildSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Services Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredBuildServices.length === 0 ? (
                <div className="col-span-full py-16 text-center bg-white border border-stone-200/60 rounded-3xl">
                  <HardHat className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                  <h3 className="text-sm font-semibold text-stone-900">No civil services found</h3>
                  <p className="text-xs text-stone-500 mt-1">Try searching for something else or add a new package.</p>
                  {buildSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setBuildSearchQuery("")}
                      className="mt-3 px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition-colors"
                    >
                      Clear Search
                    </button>
                  )}
                </div>
              ) : (
                filteredBuildServices.map((service) => (
                  <div
                    key={service.id}
                    onClick={() => setViewingBuildService(service)}
                    className="bg-white border border-stone-200/60 rounded-3xl p-5 sm:p-6 shadow-2xs hover:border-stone-400 hover:shadow-xs transition-all flex flex-col justify-between group cursor-pointer"
                  >
                    <div className="space-y-3">
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold text-stone-400 uppercase tracking-wider">
                          Turnkey Civil
                        </span>
                        <div className="flex items-center gap-1.5">
                          {service.popular && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/60">
                              Popular
                            </span>
                          )}
                          {service.badge && (
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                              {service.badge}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Title & Description */}
                      <div>
                        <h3 className="text-base font-semibold text-stone-900 tracking-tight group-hover:text-stone-700 transition-colors">
                          {service.title}
                        </h3>
                        <p className="text-xs text-stone-500 font-normal mt-1.5 leading-relaxed line-clamp-2">
                          {service.description}
                        </p>
                      </div>
                    </div>

                    {/* Bottom Metadata & Actions */}
                    <div className="pt-4 mt-4 border-t border-stone-100 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[10px] text-stone-400 font-normal">Pricing / Timeline</div>
                        <div className="text-xs font-semibold text-stone-900">
                          {service.priceGuide}{" "}
                          <span className="text-[11px] font-normal text-stone-500">· {service.turnaround}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBuildService(service);
                            setBuildModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition-colors cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBuildService(service.id)}
                          className="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-medium transition-colors cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* ------------------------------------------------------- */}
            {/* WHOLESALE MATERIALS SECTION                             */}
            {/* ------------------------------------------------------- */}
            <div className="pt-8 border-t border-stone-200/60 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-stone-900 tracking-tight">Wholesale Building Materials</h2>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingMaterial(null);
                    setMaterialModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium transition-all flex items-center gap-1.5 shadow-xs cursor-pointer self-start sm:self-auto"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Material Category</span>
                </button>
              </div>

              {/* Wholesale Materials Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
                {materials.map((mat, index) => (
                  <div
                    key={index}
                    onClick={() => setViewingMaterial(mat)}
                    className="bg-white border border-stone-200/60 rounded-3xl p-5 shadow-2xs hover:border-stone-400 hover:shadow-xs transition-all flex flex-col justify-between group cursor-pointer"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/60 uppercase">
                          {mat.badge}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-semibold text-stone-900 tracking-tight group-hover:text-stone-700 transition-colors">
                          {mat.category}
                        </h3>
                        <p className="text-xs text-stone-500 font-normal mt-1 leading-relaxed line-clamp-2">
                          {mat.desc}
                        </p>
                      </div>

                      <div className="pt-1">
                        <div className="text-[10px] font-medium text-stone-400 uppercase tracking-wider mb-1">
                          Partner Brands
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {mat.brands.slice(0, 3).map((brand) => (
                            <span
                              key={brand}
                              className="text-[10.5px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 font-medium"
                            >
                              {brand}
                            </span>
                          ))}
                          {mat.brands.length > 3 && (
                            <span className="text-[10px] text-stone-400 px-1.5 py-0.5">
                              +{mat.brands.length - 3} more
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 mt-4 border-t border-stone-100 flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMaterial(mat);
                          setMaterialModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition-colors cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMaterial(mat.id || mat.category, mat.category)}
                        className="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-medium transition-colors cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------- */}
        {/* TAB 4: CREATORS                                         */}
        {/* ------------------------------------------------------- */}
        {activeTab === "creators" && (
          <div className="space-y-6 animate-in fade-in">
            {/* Header: Simple Heading & Add Creator Action */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200/60">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold text-stone-900 tracking-tight">Creators</h1>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditingCreator(null);
                    setCreatorAvatar("");
                    setCreatorShowcaseMedia("");
                    setCreatorMediaType("image");
                    setCreatorModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Creator</span>
                </button>
              </div>
            </div>

            {/* Top Creators of the Month Spotlight Section (5 Spots) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h2 className={`text-sm sm:text-base font-semibold tracking-tight uppercase ${
                    isDark ? "text-stone-100" : "text-stone-800"
                  }`}>
                    Top Creators of the Month
                  </h2>
                  <span className={`text-xs font-normal ${
                    isDark ? "text-rose-400" : "text-rose-600"
                  }`}>
                    ({isHydratingDB ? "…" : topCreatorIds.filter((id) => creators.some((c) => c.id === id)).length} / 5 assigned)
                  </span>
                </div>
              </div>

              {/* 5 Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                {[0, 1, 2, 3, 4].map((slotIndex) => {
                  const creatorId = topCreatorIds[slotIndex];
                  const creator = creators.find((c) => c.id === creatorId);
                  const slotLabels = [
                    { title: "#1 Spotlight", badge: "Center Peak" },
                    { title: "#2 Rank", badge: "Left Wing" },
                    { title: "#3 Rank", badge: "Right Wing" },
                    { title: "#4 Rank", badge: "Outer Left" },
                    { title: "#5 Rank", badge: "Outer Right" },
                  ];
                  const meta = slotLabels[slotIndex];

                  return (
                    <div
                      key={slotIndex}
                      className={`relative rounded-2xl p-4 border transition-all flex flex-col justify-between min-h-[170px] ${
                        creator
                          ? slotIndex === 0
                            ? isDark
                              ? "bg-stone-900 border-rose-900/60 shadow-xs ring-1 ring-rose-900/40"
                              : "bg-white border-rose-300 shadow-xs ring-1 ring-rose-200/50"
                            : isDark
                            ? "bg-stone-900 border-stone-800 shadow-xs hover:border-stone-700"
                            : "bg-white border-stone-200/90 shadow-xs hover:border-stone-300"
                          : isDark
                          ? "bg-stone-900/40 border-stone-800 border-dashed hover:border-stone-700"
                          : "bg-white/70 border-stone-300 border-dashed hover:border-rose-300"
                      }`}
                    >
                      {/* Card Header (No dividing line) */}
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs font-medium ${
                            slotIndex === 0
                              ? isDark ? "text-rose-400" : "text-rose-600"
                              : isDark ? "text-stone-200" : "text-stone-700"
                          }`}>
                            {meta.title}
                          </span>
                          <span className={`text-[10px] font-normal ${
                            isDark ? "text-stone-400" : "text-stone-500"
                          }`}>
                            · {meta.badge}
                          </span>
                        </div>
                        {creator && (
                          <button
                            type="button"
                            onClick={() => handleRemoveFromTop(creator.id, creator.name)}
                            className={`p-1 rounded-md transition-colors cursor-pointer ${
                              isDark
                                ? "text-stone-400 hover:text-rose-400 hover:bg-stone-800"
                                : "text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                            }`}
                            title="Remove from Top 5 list"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {creator ? (
                        <div className="py-2 space-y-2">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-10 h-10 rounded-full overflow-hidden shrink-0 border ${
                              isDark ? "border-stone-700 bg-stone-800" : "border-stone-200 bg-stone-100"
                            }`}>
                              <img src={creator.avatar} alt={creator.name} className="w-full h-full object-cover" />
                            </div>
                            <div className="min-w-0">
                              <div className={`text-xs sm:text-sm font-medium truncate ${
                                isDark ? "text-stone-100" : "text-stone-800"
                              }`}>
                                {creator.name}
                              </div>
                              <div className={`text-[11px] font-normal truncate ${
                                isDark ? "text-stone-400" : "text-stone-500"
                              }`}>
                                {creator.category}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[11px]">
                            <span className={`font-mono font-normal ${
                              isDark ? "text-stone-400" : "text-stone-500"
                            }`}>{creator.handle}</span>
                            <span className={`font-medium ${
                              isDark ? "text-rose-400" : "text-rose-600"
                            }`}>{creator.followersCount}</span>
                          </div>

                          {/* Quick Swap Dropdown */}
                          <select
                            value={creator.id}
                            onChange={(e) => {
                              const newId = e.target.value;
                              if (newId === "__remove__") {
                                handleRemoveFromTop(creator.id, creator.name);
                              } else if (newId && newId !== creator.id) {
                                handleSwapTopSpot(slotIndex, newId);
                              }
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-normal outline-none cursor-pointer transition-all ${
                              isDark
                                ? "bg-stone-800 border-stone-700 text-stone-200 hover:border-stone-600"
                                : "bg-stone-50 border-stone-200 text-stone-700 hover:border-rose-300 hover:bg-white"
                            }`}
                          >
                            <option value={creator.id}>Keep: {creator.name}</option>
                            <option value="__remove__">✕ Remove from Top 5</option>
                            <optgroup label="Swap with other creator:">
                              {creators
                                .filter((c) => !topCreatorIds.includes(c.id))
                                .map((c) => (
                                  <option key={c.id} value={c.id}>
                                    Swap: {c.name} ({c.category})
                                  </option>
                                ))}
                            </optgroup>
                          </select>
                        </div>
                      ) : (
                        <div className="py-4 text-center space-y-2 flex-1 flex flex-col justify-center items-center">
                          <span className={`text-xs font-medium ${
                            isDark ? "text-stone-400" : "text-stone-600"
                          }`}>
                            Empty Spot #{slotIndex + 1}
                          </span>

                          {/* Assign dropdown */}
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                handleAssignToTopSpot(slotIndex, e.target.value);
                                e.target.value = "";
                              }
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-normal outline-none cursor-pointer transition-all ${
                              isDark
                                ? "bg-stone-800 border-stone-700 text-stone-300 hover:border-stone-600"
                                : "bg-white border-stone-200 text-stone-700 hover:border-rose-400 shadow-2xs"
                            }`}
                          >
                            <option value="">+ Assign Creator...</option>
                            {creators
                              .filter((c) => !topCreatorIds.includes(c.id))
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name} ({c.category})
                                </option>
                              ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Search Bar & Category Filter Chips */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={creatorSearchQuery}
                  onChange={(e) => setCreatorSearchQuery(e.target.value)}
                  placeholder="Search creators by name, handle, role, location..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-stone-200/80 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400 shadow-2xs"
                />
                {creatorSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setCreatorSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {["ALL", ...CREATOR_CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCreatorCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      creatorCategoryFilter === cat
                        ? "bg-stone-900 text-white"
                        : "bg-stone-100 hover:bg-stone-200 text-stone-600"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid of Creators */}
            {filteredCreators.length === 0 ? (
              <div className="p-12 text-center bg-stone-50 rounded-3xl border border-stone-200/60 space-y-2">
                <p className="text-stone-700 font-medium text-sm">No creators found</p>
                <p className="text-stone-400 text-xs">Try adjusting your search query or category filter</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredCreators.map((c) => {
                  const hasVideo = Boolean(c.videoPreviewUrl || isVideoMedia(c.featuredImage));
                  const isTop = topCreatorIds.includes(c.id);
                  const topRank = isTop ? topCreatorIds.indexOf(c.id) + 1 : null;

                  return (
                    <div
                      key={c.id}
                      onClick={() => setViewingCreator(c)}
                      className="p-5 rounded-3xl bg-white border border-stone-200/60 shadow-2xs space-y-4 hover:border-stone-400 hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between group"
                    >
                      <div className="space-y-3.5">
                        {/* Top: Avatar, Name, Handle, Verified & Media Badge */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 h-12 rounded-full relative overflow-hidden bg-stone-100 shrink-0 border border-stone-200">
                              <img
                                src={c.avatar}
                                alt={c.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-stone-900 text-sm truncate group-hover:text-stone-700 transition-colors">
                                  {c.name}
                                </span>
                                {c.verified && (
                                  <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-stone-900 text-white font-mono font-medium shrink-0">
                                    PRO
                                  </span>
                                )}
                              </div>
                              <div className="text-stone-400 text-xs font-mono truncate">{c.handle}</div>
                            </div>
                          </div>

                          {/* Media Type & Top Badges */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isTop && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-200/80 flex items-center gap-1 shrink-0">
                                <Star className="w-2.5 h-2.5 fill-current" />
                                <span>Top #{topRank}</span>
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 flex items-center gap-1 ${
                                hasVideo
                                  ? "bg-red-50 text-red-700 border border-red-200/60"
                                  : "bg-stone-100 text-stone-600"
                              }`}
                            >
                              {hasVideo ? (
                                <>
                                  <Play className="w-2.5 h-2.5 fill-current" />
                                  <span>Reel / Video</span>
                                </>
                              ) : (
                                <>
                                  <Camera className="w-2.5 h-2.5" />
                                  <span>Photo</span>
                                </>
                              )}
                            </span>
                          </div>
                        </div>

                        {/* Role & Category */}
                        <div>
                          <p className="text-xs text-stone-700 font-medium line-clamp-1">{c.role}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[11px] text-stone-500 truncate">{c.category}</span>
                            <span className="text-stone-300">·</span>
                            <span className="text-[11px] text-stone-400 font-mono truncate">{c.tier}</span>
                          </div>
                        </div>

                        {/* Metrics Bar */}
                        <div className="grid grid-cols-3 gap-2 py-2 px-3 bg-stone-50/70 rounded-2xl border border-stone-100 text-center">
                          <div>
                            <div className="text-[10px] text-stone-400 uppercase font-medium">Reach</div>
                            <div className="text-xs font-bold text-stone-900 mt-0.5">{c.followersCount}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-stone-400 uppercase font-medium">Avg Views</div>
                            <div className="text-xs font-bold text-stone-900 mt-0.5">{c.avgViews}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-stone-400 uppercase font-medium">Engagement</div>
                            <div className="text-xs font-bold text-red-600 mt-0.5">{c.engagementRate}%</div>
                          </div>
                        </div>
                      </div>

                      {/* Bottom Footer: Starting Price, SLA & Actions */}
                      <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                        <div>
                          <span className="text-stone-400 text-[10px] block uppercase font-medium">Starting</span>
                          <span className="text-xs font-semibold text-stone-900">
                            {c.startingRate}{" "}
                            <span className="text-[10px] font-normal text-stone-500">· {c.turnaroundDays}d SLA</span>
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          {isTop ? (
                            <button
                              type="button"
                              onClick={() => handleRemoveFromTop(c.id, c.name)}
                              className="px-2.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/60 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                              title="Remove from Top 5 Spotlight (keeps creator in normal roster)"
                            >
                              <Star className="w-3 h-3 fill-current text-rose-500" />
                              <span>Top #{topRank}</span>
                            </button>
                          ) : topCreatorIds.length < 5 ? (
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...topCreatorIds, c.id];
                                updateTopCreatorsWithStorage(next);
                                showToast(`${c.name} assigned to Top Creators spotlight`);
                              }}
                              className="px-2.5 py-1.5 rounded-full bg-stone-100 hover:bg-rose-50 hover:text-rose-600 text-stone-600 text-xs font-medium transition-colors cursor-pointer flex items-center gap-1"
                              title="Set as Top of Month"
                            >
                              <Star className="w-3 h-3 text-stone-400" />
                              <span>Set as Top</span>
                            </button>
                          ) : (
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value !== "") {
                                  const spotIdx = parseInt(e.target.value, 10);
                                  handleAssignToTopSpot(spotIdx, c.id);
                                  e.target.value = "";
                                }
                              }}
                              className="px-2 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 text-xs font-medium outline-none cursor-pointer"
                              title="Replace a spot in Top 5"
                            >
                              <option value="">☆ Make Top 5...</option>
                              <option value="0">Spot #1 (Center)</option>
                              <option value="1">Spot #2</option>
                              <option value="2">Spot #3</option>
                              <option value="3">Spot #4</option>
                              <option value="4">Spot #5</option>
                            </select>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setEditingCreator(c);
                              setCreatorModalOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition-colors cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCreator(c.id, c.name)}
                            className="p-1.5 rounded-full text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Creator"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------- */}
        {/* TAB 5: STAYS & RENTALS                                  */}
        {/* ------------------------------------------------------- */}
        {activeTab === "stays" && (
          <div className="space-y-6 animate-in fade-in">
            {/* Header: Simple heading with no subtext, Add Property Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200/60">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold text-stone-900 tracking-tight">Stay & Properties</h1>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingStayProperty(null);
                  setStayModalType("rental");
                  setStayPhoto("");
                  setStayModalOpen(true);
                }}
                className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium flex items-center gap-1.5 transition-all shadow-xs cursor-pointer self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Property</span>
              </button>
            </div>

            {/* Search Bar & Unified Filter Selector */}
            <div className="space-y-3">
              <div className="relative w-full">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={staySearchQuery}
                  onChange={(e) => setStaySearchQuery(e.target.value)}
                  placeholder="Search properties by title, locality, city, type or amenities..."
                  className="w-full pl-9 pr-8 py-2.5 rounded-2xl bg-white border border-stone-200/80 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-400 transition-all shadow-2xs"
                />
                {staySearchQuery && (
                  <button
                    type="button"
                    onClick={() => setStaySearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Selector Pills: All Properties, Rentals, Hotels & Villas */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {[
                  { id: "ALL", label: `All Properties (${rentals.length + hotels.length})` },
                  { id: "RENTALS", label: `Rentals (${rentals.length})` },
                  { id: "HOTELS", label: `Hotels & Villas (${hotels.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStayFilter(tab.id as "ALL" | "RENTALS" | "HOTELS")}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                      stayFilter === tab.id
                        ? "bg-stone-900 text-white shadow-2xs"
                        : "bg-white text-stone-600 border border-stone-200/70 hover:bg-stone-50"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Properties Grid */}
            {unifiedStayProperties.length === 0 ? (
              <div className="bg-white border border-stone-200/60 rounded-3xl p-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-stone-100 text-stone-400 flex items-center justify-center mx-auto">
                  <HomeIcon className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-semibold text-stone-800">No properties found</h3>
                <p className="text-xs text-stone-500 max-w-sm mx-auto">
                  {staySearchQuery
                    ? `No listings match "${staySearchQuery}". Try clearing search keywords.`
                    : "No properties registered in this category yet."}
                </p>
                <div className="pt-2 flex items-center justify-center gap-2">
                  {staySearchQuery && (
                    <button
                      type="button"
                      onClick={() => setStaySearchQuery("")}
                      className="px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium cursor-pointer"
                    >
                      Clear Search
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingStayProperty(null);
                      setStayModalType(stayFilter === "HOTELS" ? "hotel" : "rental");
                      setStayPhoto("");
                      setStayModalOpen(true);
                    }}
                    className="px-4 py-1.5 rounded-full bg-stone-900 text-white text-xs font-medium cursor-pointer"
                  >
                    Add First Property
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {unifiedStayProperties.map((entry) => {
                  const isRental = entry.kind === "rental";
                  const rental = isRental ? (entry.item as RentalProperty) : null;
                  const hotel = !isRental ? (entry.item as StayProperty) : null;

                  return (
                    <div
                      key={entry.item.id}
                      onClick={() => setViewingStayProperty(entry)}
                      className="bg-white border border-stone-200/60 rounded-3xl overflow-hidden shadow-2xs hover:border-stone-300 hover:shadow-xs transition-all group flex flex-col justify-between cursor-pointer"
                    >
                      <div>
                        {/* Cover Image & Pill Overlays */}
                        <div className="h-44 sm:h-48 relative overflow-hidden bg-stone-100">
                          <Image
                            src={entry.item.image}
                            alt={entry.item.title}
                            fill
                            unoptimized
                            className="object-cover group-hover:scale-103 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/60 via-transparent to-transparent opacity-60" />

                          {/* Kind / Category Badge */}
                          <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-stone-900 font-semibold text-[11px] shadow-xs flex items-center gap-1.5">
                            {isRental ? (
                              <>
                                <HomeIcon className="w-3 h-3 text-stone-600" />
                                <span>Rental &bull; {rental?.propertyType}</span>
                              </>
                            ) : (
                              <>
                                <Hotel className="w-3 h-3 text-rose-600" />
                                <span>{hotel?.category}</span>
                              </>
                            )}
                          </div>

                          {/* Price Tag */}
                          <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-stone-900/80 backdrop-blur-md text-white font-medium text-xs shadow-xs">
                            {isRental
                              ? `₹${rental?.monthlyRent.toLocaleString()} / mo`
                              : `₹${hotel?.pricePerNight.toLocaleString()} / night`}
                          </div>

                          {/* Tag (if Hotel has one) */}
                          {!isRental && hotel?.tag && (
                            <div className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-full bg-rose-600/90 text-white font-bold text-[10px] tracking-wider uppercase shadow-xs">
                              {hotel.tag}
                            </div>
                          )}
                        </div>

                        {/* Card Body */}
                        <div className="p-4 space-y-2.5">
                          <div>
                            <h3 className="font-semibold text-stone-900 text-sm sm:text-base leading-snug line-clamp-1 group-hover:text-stone-700 transition-colors">
                              {entry.item.title}
                            </h3>
                            <div className="text-xs text-stone-500 font-normal flex items-center gap-1 mt-1">
                              <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              <span className="truncate">
                                {isRental
                                  ? rental?.locality
                                  : `${hotel?.location}, ${hotel?.city}`}
                              </span>
                            </div>
                          </div>

                          {/* Key Specs Bar */}
                          <div className="bg-stone-50/80 rounded-2xl p-2.5 border border-stone-100 flex items-center justify-between text-xs text-stone-600">
                            {isRental ? (
                              <>
                                <div className="flex items-center gap-1 font-medium text-stone-800">
                                  <BedDouble className="w-3.5 h-3.5 text-stone-400" />
                                  <span>{rental?.bedrooms} BHK</span>
                                </div>
                                <span className="text-stone-300">&bull;</span>
                                <span>{rental?.carpetAreaSqFt} sq.ft</span>
                                <span className="text-stone-300">&bull;</span>
                                <span className="truncate text-stone-500 font-normal">{rental?.furnishing}</span>
                              </>
                            ) : (
                              <>
                                <div className="flex items-center gap-1 font-semibold text-stone-900">
                                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                  <span>{hotel?.rating} ({hotel?.reviewsCount})</span>
                                </div>
                                <span className="text-stone-300">&bull;</span>
                                <div className="flex items-center gap-1 text-stone-600">
                                  <Users className="w-3.5 h-3.5 text-stone-400" />
                                  <span>{hotel?.guests} Guests</span>
                                </div>
                                <span className="text-stone-300">&bull;</span>
                                <span>{hotel?.bedrooms} Beds</span>
                              </>
                            )}
                          </div>

                          {/* Description Snippet */}
                          <p className="text-xs text-stone-500 line-clamp-2 leading-relaxed">
                            {entry.item.description}
                          </p>
                        </div>
                      </div>

                      {/* Card Footer Actions */}
                      <div
                        className="px-4 py-3 border-t border-stone-100 flex items-center justify-between bg-stone-50/40"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setViewingStayProperty(entry)}
                          className="text-xs text-stone-600 hover:text-stone-900 font-medium flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5 text-stone-400" />
                          <span>Preview</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStayProperty(entry);
                              setStayModalType(entry.kind);
                              setStayPhoto(entry.item.image || "");
                              setStayModalOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition-colors cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStayProperty(entry)}
                            className="p-1.5 rounded-full text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Listing"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------- */}
        {/* TAB 6: INQUIRIES & LEADS CRM                            */}
        {/* ------------------------------------------------------- */}
        {activeTab === "inquiries" && (
          <div className="space-y-6 animate-in fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200/60">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold text-stone-900 tracking-tight">Client Inquiries</h1>
              </div>

              <button
                onClick={handleExportData}
                className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium flex items-center gap-1.5 transition-colors self-start sm:self-auto cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-stone-500" />
                <span>Export CSV</span>
              </button>
            </div>

            <div className="space-y-4">
              {isHydratingDB ? (
                [0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="p-5 rounded-3xl bg-white border border-stone-200/60 shadow-2xs space-y-3 animate-pulse"
                  >
                    <div className="h-4 w-48 rounded-md bg-stone-200/80" />
                    <div className="h-3 w-72 rounded-md bg-stone-100" />
                    <div className="h-14 w-full rounded-2xl bg-stone-100/80" />
                  </div>
                ))
              ) : inquiries.length === 0 ? (
                <div className="p-12 rounded-3xl bg-white border border-stone-200/60 shadow-2xs text-center space-y-1.5">
                  <p className="text-sm font-semibold text-stone-800">No client inquiries yet</p>
                  <p className="text-xs text-stone-400 font-normal">
                    New inquiries submitted from your public website will appear here automatically.
                  </p>
                </div>
              ) : (
                inquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="p-5 rounded-3xl bg-white border border-stone-200/60 shadow-2xs space-y-3.5 hover:border-stone-300 transition-all"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm sm:text-base font-semibold text-stone-900">{inq.name}</span>
                          <span
                            className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                              inq.status === "NEW"
                                ? "bg-rose-50 text-rose-700 border border-rose-200/60"
                                : inq.status === "IN REVIEW"
                                ? "bg-amber-50 text-amber-800 border border-amber-200/60"
                                : "bg-emerald-50 text-emerald-800 border border-emerald-200/60"
                            }`}
                          >
                            {inq.status}
                          </span>
                          <span className="text-xs text-stone-400 font-normal">{inq.date}</span>
                        </div>
                        <div className="text-xs text-stone-500 font-normal flex flex-wrap gap-x-4">
                          <span>📞 {inq.phone}</span>
                          <span>✉️ {inq.email}</span>
                          <span>📍 {inq.location}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={inq.status}
                          onChange={(e) =>
                            handleUpdateInquiryStatus(
                              inq.id,
                              e.target.value as "NEW" | "IN REVIEW" | "CONTACTED" | "CLOSED"
                            )
                          }
                          className="px-3.5 py-1.5 rounded-full bg-stone-50 border border-stone-200/80 text-xs font-medium text-stone-800 focus:outline-none cursor-pointer"
                        >
                          <option value="NEW">Status: NEW</option>
                          <option value="IN REVIEW">Status: IN REVIEW</option>
                          <option value="CONTACTED">Status: CONTACTED</option>
                          <option value="CLOSED">Status: CLOSED</option>
                        </select>

                        <button
                          onClick={() => handleDeleteInquiry(inq.id)}
                          className="p-1.5 rounded-full text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-stone-50/70 text-xs space-y-1">
                      <div className="flex items-center justify-between text-stone-700 font-medium">
                        <span>Service: <strong className="text-stone-900 font-semibold">{inq.service}</strong></span>
                        <span>Budget: <strong className="text-stone-900 font-semibold">{inq.budget}</strong></span>
                      </div>
                      <p className="text-stone-600 pt-1 leading-relaxed font-normal">{inq.message}</p>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href={`https://wa.me/${inq.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                          `Hi ${inq.name}! Thank you for contacting Design Nayan regarding ${inq.service}.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-1.5 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs flex items-center gap-1.5 transition-colors shadow-xs"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Chat on WhatsApp</span>
                      </a>

                      <a
                        href={`tel:${inq.phone}`}
                        className="py-1.5 px-4 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 font-medium text-xs flex items-center gap-1.5 transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5 text-stone-500" />
                        <span>Call Client</span>
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ------------------------------------------------------- */}
        {/* TAB: TESTIMONIALS & PARTNER BRANDS                      */}
        {/* ------------------------------------------------------- */}
        {activeTab === "testimonials" && (
          <div className="space-y-6 animate-in fade-in max-w-6xl">
            {/* Header */}
            <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b ${isDark ? "border-stone-800" : "border-stone-200/60"}`}>
              <div>
                <h1 className={`text-2xl sm:text-3xl font-semibold tracking-tight ${isDark ? "text-white" : "text-stone-900"}`}>
                  Testimonials & Brands
                </h1>
              </div>

              {/* Sub-tab Switcher */}
              <div className={`flex items-center gap-1.5 p-1 rounded-xl border ${isDark ? "bg-stone-900 border-stone-800" : "bg-stone-100 border-stone-200"}`}>
                <button
                  type="button"
                  onClick={() => setTestimonialsActiveSubTab("reviews")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    testimonialsActiveSubTab === "reviews"
                      ? isDark
                        ? "bg-stone-800 text-white shadow-xs"
                        : "bg-white text-stone-900 shadow-xs"
                      : isDark
                      ? "text-stone-400 hover:text-stone-200"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  Client Reviews ({testimonials.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTestimonialsActiveSubTab("brands")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    testimonialsActiveSubTab === "brands"
                      ? isDark
                        ? "bg-stone-800 text-white shadow-xs"
                        : "bg-white text-stone-900 shadow-xs"
                      : isDark
                      ? "text-stone-400 hover:text-stone-200"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  Partner Brands ({partnerBrands.length})
                </button>
              </div>
            </div>

            {/* SUB-TAB 1: CLIENT TESTIMONIALS */}
            {testimonialsActiveSubTab === "reviews" && (
              <div className="space-y-6">
                {/* Action Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? "text-stone-500" : "text-stone-400"}`} />
                    <input
                      type="text"
                      placeholder="Search reviews by name, role, quote..."
                      value={testimonialSearchQuery}
                      onChange={(e) => setTestimonialSearchQuery(e.target.value)}
                      className={`w-full pl-9 pr-4 py-2 text-xs rounded-xl border transition-colors outline-none ${
                        isDark
                          ? "bg-stone-900 border-stone-800 text-white placeholder-stone-500 focus:border-stone-700"
                          : "bg-white border-stone-200 text-stone-900 placeholder-stone-400 focus:border-stone-400"
                      }`}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingTestimonial(null);
                      setTestimonialRating(5);
                      setTestimonialAvatar("");
                      setTestimonialModalOpen(true);
                    }}
                    className={`px-4 py-2 rounded-full ${
                      isDark
                        ? "bg-white text-stone-900 hover:bg-stone-200"
                        : "bg-stone-900 hover:bg-stone-800 text-white"
                    } text-xs font-medium flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Testimonial</span>
                  </button>
                </div>

                {/* Testimonial Cards Grid */}
                {filteredTestimonials.length === 0 ? (
                  <div className={`p-12 text-center rounded-2xl border ${isDark ? "bg-stone-900/50 border-stone-800" : "bg-stone-50 border-stone-200"}`}>
                    <MessageSquareQuote className={`w-8 h-8 mx-auto mb-2 ${isDark ? "text-stone-600" : "text-stone-400"}`} />
                    <p className={`text-sm font-medium ${isDark ? "text-stone-300" : "text-stone-700"}`}>No testimonials found</p>
                    <p className={`text-xs mt-1 ${isDark ? "text-stone-500" : "text-stone-400"}`}>Add client reviews to highlight satisfied clients across your website.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredTestimonials.map((t) => (
                      <div
                        key={t.id}
                        className={`p-5 rounded-2xl border flex flex-col justify-between transition-all ${
                          isDark
                            ? "bg-stone-900/70 border-stone-800 hover:border-stone-700"
                            : "bg-white border-stone-200 hover:border-stone-300 shadow-xs hover:shadow-md"
                        }`}
                      >
                        <div>
                          {/* Stars */}
                          <div className="flex items-center gap-1 text-rose-600 mb-3">
                            {[...Array(5)].map((_, i) => (
                              <Star
                                key={i}
                                className={`w-3.5 h-3.5 ${i < t.rating ? "fill-rose-600 text-rose-600" : isDark ? "text-stone-700" : "text-stone-200"}`}
                              />
                            ))}
                            <span className="text-[10px] font-mono text-neutral-400 ml-1">({t.rating}/5)</span>
                          </div>

                          {/* Quote */}
                          <p className={`text-xs leading-relaxed mb-4 line-clamp-4 ${isDark ? "text-stone-300" : "text-stone-700"}`}>
                            &ldquo;{t.quote}&rdquo;
                          </p>
                        </div>

                        {/* Author & Action buttons */}
                        <div className={`pt-3 border-t flex items-center justify-between gap-3 ${isDark ? "border-stone-800" : "border-stone-100"}`}>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={t.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"}
                              alt={t.name}
                              className="w-8 h-8 rounded-full object-cover shrink-0 border border-stone-200"
                            />
                            <div className="min-w-0">
                              <p className={`text-xs font-bold truncate ${isDark ? "text-white" : "text-stone-900"}`}>{t.name}</p>
                              <p className={`text-[10px] truncate ${isDark ? "text-stone-400" : "text-stone-500"}`}>{t.role}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTestimonial(t);
                                setTestimonialRating(t.rating);
                                setTestimonialAvatar(t.avatar);
                                setTestimonialModalOpen(true);
                              }}
                              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                                isDark
                                  ? "border-stone-700 hover:bg-stone-800 text-stone-300"
                                  : "border-stone-200 hover:bg-stone-100 text-stone-700"
                              }`}
                              title="Edit Review"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTestimonial(t.id)}
                              className="p-1.5 rounded-lg border border-red-200/50 hover:bg-red-50 text-red-600 transition-colors cursor-pointer"
                              title="Delete Review"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SUB-TAB 2: PARTNER BRANDS */}
            {testimonialsActiveSubTab === "brands" && (
              <div className="space-y-6">
                {/* Action Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? "text-stone-500" : "text-stone-400"}`} />
                    <input
                      type="text"
                      placeholder="Search brands by name, category..."
                      value={brandSearchQuery}
                      onChange={(e) => setBrandSearchQuery(e.target.value)}
                      className={`w-full pl-9 pr-4 py-2 text-xs rounded-xl border transition-colors outline-none ${
                        isDark
                          ? "bg-stone-900 border-stone-800 text-white placeholder-stone-500 focus:border-stone-700"
                          : "bg-white border-stone-200 text-stone-900 placeholder-stone-400 focus:border-stone-400"
                      }`}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingBrand(null);
                      setBrandModalOpen(true);
                    }}
                    className={`px-4 py-2 rounded-full ${
                      isDark
                        ? "bg-white text-stone-900 hover:bg-stone-200"
                        : "bg-stone-900 hover:bg-stone-800 text-white"
                    } text-xs font-medium flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Partner Brand</span>
                  </button>
                </div>

                {/* Brands Grid */}
                {filteredPartnerBrands.length === 0 ? (
                  <div className={`p-12 text-center rounded-2xl border ${isDark ? "bg-stone-900/50 border-stone-800" : "bg-stone-50 border-stone-200"}`}>
                    <Award className={`w-8 h-8 mx-auto mb-2 ${isDark ? "text-stone-600" : "text-stone-400"}`} />
                    <p className={`text-sm font-medium ${isDark ? "text-stone-300" : "text-stone-700"}`}>No partner brands found</p>
                    <p className={`text-xs mt-1 ${isDark ? "text-stone-500" : "text-stone-400"}`}>Add partner material brands to feature in the marquee banner.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {filteredPartnerBrands.map((b, idx) => (
                      <div
                        key={`${b.name}-${idx}`}
                        className={`p-4 rounded-xl border flex flex-col justify-between transition-all group ${
                          isDark
                            ? "bg-stone-900/70 border-stone-800 hover:border-stone-700"
                            : "bg-white border-stone-200 hover:border-stone-300 shadow-2xs hover:shadow-xs"
                        }`}
                      >
                        <div>
                          <p className={`text-sm font-black font-mono tracking-wider truncate mb-1 ${isDark ? "text-white" : "text-stone-900"}`}>
                            {b.name}
                          </p>
                          <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold font-mono tracking-wider ${
                            isDark ? "bg-stone-800 text-stone-300" : "bg-stone-100 text-stone-600"
                          }`}>
                            {b.category}
                          </span>
                        </div>

                        <div className={`pt-3 mt-3 border-t flex items-center justify-end gap-1 ${isDark ? "border-stone-800" : "border-stone-100"}`}>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBrand(b);
                              setBrandModalOpen(true);
                            }}
                            className={`p-1 rounded-md border transition-colors cursor-pointer ${
                              isDark
                                ? "border-stone-700 hover:bg-stone-800 text-stone-300"
                                : "border-stone-200 hover:bg-stone-100 text-stone-700"
                            }`}
                            title="Edit Brand"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBrand(b.id || b.name, b.name)}
                            className="p-1 rounded-md border border-red-200/50 hover:bg-red-50 text-red-600 transition-colors cursor-pointer"
                            title="Delete Brand"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------- */}
        {/* TAB: ABOUT US CONFIGURATION                             */}
        {/* ------------------------------------------------------- */}
        {activeTab === "about" && (
          <div className="space-y-6 animate-in fade-in max-w-4xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200/60">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold text-stone-900 tracking-tight">About Us Page</h1>
              </div>

              <Link
                href="/about"
                target="_blank"
                className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
              >
                <ExternalLink className="w-3.5 h-3.5 text-stone-500" />
                <span>View Live Page</span>
              </Link>
            </div>

            {!isHydratingDB && dbSyncErrors.includes("Site Settings") && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-semibold text-rose-900">Unable to load live About page content</p>
                    <p className="text-rose-700 font-normal">
                      Saving is disabled until live Site Settings are loaded from Supabase to prevent overwriting existing database content with defaults.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSyncNonce((n) => n + 1)}
                  className="px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium flex items-center gap-1.5 self-start sm:self-auto shrink-0 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Sync</span>
                </button>
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (isHydratingDB || dbSyncErrors.includes("Site Settings")) {
                  showToast("Cannot save About page until live Site Settings load cleanly.", "error");
                  return;
                }
                setIsSavingAbout(true);
                try {
                  await updateAboutDataWithStorage(aboutData);
                } finally {
                  setIsSavingAbout(false);
                }
              }}
              className="space-y-6"
            >
              {/* 1. Header & Intro */}
              <div className="bg-white border border-stone-200/60 rounded-3xl p-6 sm:p-7 shadow-2xs space-y-4">
                <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
                  <Sparkles className="w-4 h-4 text-rose-600" />
                  <h3 className="text-sm font-semibold text-stone-900">Header & Intro Section</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Eyebrow / Tagline</label>
                    <input
                      type="text"
                      value={aboutData.tagline}
                      onChange={(e) => setAboutData({ ...aboutData, tagline: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Main Headline</label>
                    <input
                      type="text"
                      value={aboutData.headline}
                      onChange={(e) => setAboutData({ ...aboutData, headline: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-400"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-stone-700">Intro Narrative / Description</label>
                  <textarea
                    rows={3}
                    value={aboutData.description}
                    onChange={(e) => setAboutData({ ...aboutData, description: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-400 resize-none"
                  />
                </div>
              </div>

              {/* 2. Media Showcase (Photo & Video Compatible) */}
              <div className="bg-white border border-stone-200/60 rounded-3xl p-6 sm:p-7 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Video className="w-4 h-4 text-rose-600" />
                    <div>
                      <h3 className="text-sm font-semibold text-stone-900">Featured Media Container</h3>
                      <p className="text-[11px] text-stone-500">Supports both photos and high-resolution video presentations</p>
                    </div>
                  </div>

                  {/* Switcher */}
                  <div className="inline-flex items-center gap-1 bg-stone-100 p-1 rounded-2xl self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setAboutData({ ...aboutData, mediaType: "image" })}
                      className={`px-3 py-1 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                        aboutData.mediaType === "image" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-500 hover:text-stone-900"
                      }`}
                    >
                      📷 Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => setAboutData({ ...aboutData, mediaType: "video" })}
                      className={`px-3 py-1 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                        aboutData.mediaType === "video" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-500 hover:text-stone-900"
                      }`}
                    >
                      🎥 Video
                    </button>
                  </div>
                </div>

                {aboutData.mediaUrl ? (
                  <div className="relative rounded-2xl overflow-hidden border border-stone-200 bg-stone-950 aspect-[16/9] max-h-60 group">
                    {getEmbedUrl(aboutData.mediaUrl) ? (
                      <iframe
                        src={getEmbedUrl(aboutData.mediaUrl)!}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        title="About Video Preview"
                      />
                    ) : (aboutData.mediaType === "video" || isVideoMedia(aboutData.mediaUrl)) ? (
                      <video
                        key={aboutData.mediaUrl}
                        src={aboutData.mediaUrl}
                        controls
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        key={aboutData.mediaUrl}
                        src={aboutData.mediaUrl}
                        alt="About media preview"
                        className="w-full h-full object-cover"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setAboutData({ ...aboutData, mediaUrl: "" })}
                      className="absolute top-3 right-3 p-1.5 rounded-full bg-stone-900/80 text-white hover:bg-stone-900 transition-colors cursor-pointer z-10"
                      title="Remove Media"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleAboutMediaDrop}
                    className="border-2 border-dashed border-stone-200 hover:border-stone-400 rounded-2xl p-6 text-center bg-stone-50/50 hover:bg-stone-50 transition-all cursor-pointer relative"
                  >
                    <input
                      type="file"
                      accept="image/*,video/*"
                      onChange={handleAboutMediaUpload}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                    <UploadCloud className="w-8 h-8 text-stone-400 mx-auto mb-1.5" />
                    <p className="text-xs font-semibold text-stone-800">
                      Drop local {aboutData.mediaType === "video" ? "video" : "photo"} here, or click to upload
                    </p>
                    <p className="text-[10px] text-stone-400 mt-0.5">
                      Images up to 10 MB (auto-optimized to WebP) and videos up to 50 MB supported via direct cloud upload.
                    </p>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-stone-700">Or Direct Media URL</label>
                  <input
                    type="url"
                    value={aboutData.mediaUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      const isVid = isVideoMedia(val) || Boolean(getEmbedUrl(val));
                      const isImg =
                        val.startsWith("data:image/") ||
                        val.includes("unsplash.com") ||
                        /\.(jpg|jpeg|png|webp|avif|gif)($|\?)/i.test(val);
                      setAboutData({
                        ...aboutData,
                        mediaUrl: val,
                        ...(isVid ? { mediaType: "video" } : isImg ? { mediaType: "image" } : {}),
                      });
                    }}
                    placeholder="https://images.unsplash.com/... or https://www.youtube.com/watch?v=... or .mp4"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-400"
                  />
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[10px] text-stone-400">Quick preset:</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAboutData({
                          ...aboutData,
                          mediaType: "image",
                          mediaUrl:
                            "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1000&auto=format&fit=crop&q=80",
                        })
                      }
                      className="px-2 py-0.5 rounded-md bg-stone-100 hover:bg-stone-200 text-[10px] text-stone-600 cursor-pointer transition-colors"
                    >
                      Studio Photo (Default)
                    </button>
                  </div>
                  <p className="text-[11px] text-stone-500 pt-1">
                    Note: Uploading or changing media updates the preview above. Click &ldquo;Save About Page Changes&rdquo; below to persist the media URL in the database.
                  </p>
                </div>
              </div>

              {/* 3. Stats Bar */}
              <div className="bg-white border border-stone-200/60 rounded-3xl p-6 sm:p-7 shadow-2xs space-y-4">
                <div className="border-b border-stone-100 pb-3">
                  <h3 className="text-sm font-semibold text-stone-900">Key Statistics Bar</h3>
                  <p className="text-[11px] text-stone-500">Edit the 4 primary stats displayed below the hero header</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {aboutData.stats.map((s, idx) => (
                    <div key={idx} className="p-3.5 rounded-2xl bg-stone-50/70 border border-stone-200/80 space-y-2">
                      <div>
                        <label className="text-[10px] text-stone-400 uppercase font-medium">Metric Value</label>
                        <input
                          type="text"
                          value={s.value}
                          onChange={(e) => {
                            const next = [...aboutData.stats];
                            next[idx] = { ...next[idx], value: e.target.value };
                            setAboutData({ ...aboutData, stats: next });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-bold text-rose-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-400 uppercase font-medium">Metric Label</label>
                        <input
                          type="text"
                          value={s.label}
                          onChange={(e) => {
                            const next = [...aboutData.stats];
                            next[idx] = { ...next[idx], label: e.target.value };
                            setAboutData({ ...aboutData, stats: next });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 text-[11px] text-stone-700 focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4. Philosophy & Why Us */}
              <div className="bg-white border border-stone-200/60 rounded-3xl p-6 sm:p-7 shadow-2xs space-y-4">
                <div className="border-b border-stone-100 pb-3">
                  <h3 className="text-sm font-semibold text-stone-900">Philosophy & Why Choose Us</h3>
                  <p className="text-[11px] text-stone-500">Value proposition text displayed alongside the media container</p>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-stone-700">Section Title</label>
                  <input
                    type="text"
                    value={aboutData.philosophyTitle}
                    onChange={(e) => setAboutData({ ...aboutData, philosophyTitle: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Paragraph 1</label>
                    <textarea
                      rows={3}
                      value={aboutData.philosophyParagraph1}
                      onChange={(e) => setAboutData({ ...aboutData, philosophyParagraph1: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none resize-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Paragraph 2</label>
                    <textarea
                      rows={3}
                      value={aboutData.philosophyParagraph2}
                      onChange={(e) => setAboutData({ ...aboutData, philosophyParagraph2: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none resize-none"
                    />
                  </div>
                </div>

                {/* Highlights List */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-stone-700">Key Highlights / Checkpoints</label>
                    <button
                      type="button"
                      onClick={() =>
                        setAboutData({
                          ...aboutData,
                          philosophyHighlights: [...aboutData.philosophyHighlights, "New Service Guarantee"],
                        })
                      }
                      className="text-xs text-rose-600 hover:text-rose-700 font-medium cursor-pointer"
                    >
                      + Add Point
                    </button>
                  </div>

                  <div className="space-y-2">
                    {aboutData.philosophyHighlights.map((hl, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0" />
                        <input
                          type="text"
                          value={hl}
                          onChange={(e) => {
                            const next = [...aboutData.philosophyHighlights];
                            next[idx] = e.target.value;
                            setAboutData({ ...aboutData, philosophyHighlights: next });
                          }}
                          className="flex-1 px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900 focus:bg-white focus:outline-none"
                        />
                        {aboutData.philosophyHighlights.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = aboutData.philosophyHighlights.filter((_, i) => i !== idx);
                              setAboutData({ ...aboutData, philosophyHighlights: next });
                            }}
                            className="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 5. Execution Process Steps */}
              <div className="bg-white border border-stone-200/60 rounded-3xl p-6 sm:p-7 shadow-2xs space-y-4">
                <div className="border-b border-stone-100 pb-3">
                  <h3 className="text-sm font-semibold text-stone-900">Execution Process Steps</h3>
                  <p className="text-[11px] text-stone-500">Configure each phase in the 5-step workflow</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Process Tagline</label>
                    <input
                      type="text"
                      value={aboutData.processTagline}
                      onChange={(e) => setAboutData({ ...aboutData, processTagline: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Process Title</label>
                    <input
                      type="text"
                      value={aboutData.processTitle}
                      onChange={(e) => setAboutData({ ...aboutData, processTitle: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  {aboutData.processSteps.map((step, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-stone-50/70 border border-stone-200/80 space-y-2">
                      <div className="flex items-center gap-3">
                        <input
                          type="text"
                          value={step.step}
                          onChange={(e) => {
                            const next = [...aboutData.processSteps];
                            next[idx] = { ...next[idx], step: e.target.value };
                            setAboutData({ ...aboutData, processSteps: next });
                          }}
                          className="w-16 px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-bold text-rose-600 font-mono text-center focus:outline-none"
                        />
                        <input
                          type="text"
                          value={step.title}
                          onChange={(e) => {
                            const next = [...aboutData.processSteps];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setAboutData({ ...aboutData, processSteps: next });
                          }}
                          placeholder="Step Title"
                          className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-stone-900 focus:outline-none"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={step.description}
                        onChange={(e) => {
                          const next = [...aboutData.processSteps];
                          next[idx] = { ...next[idx], description: e.target.value };
                          setAboutData({ ...aboutData, processSteps: next });
                        }}
                        placeholder="Description of this phase"
                        className="w-full px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs text-stone-600 focus:outline-none resize-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Save Bar */}
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={isSavingAbout || isMutating || Boolean(uploadingSlot) || isHydratingDB || dbSyncErrors.includes("Site Settings")}
                  className="px-6 py-2.5 rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-medium text-xs transition-all shadow-xs cursor-pointer flex items-center gap-2"
                >
                  {isHydratingDB ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Loading Live Data...</span>
                    </>
                  ) : dbSyncErrors.includes("Site Settings") ? (
                    <span>Sync Required Before Saving</span>
                  ) : isSavingAbout || isMutating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving to Database...</span>
                    </>
                  ) : uploadingSlot === "about-media" ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Uploading Media ({uploadProgress}%)...</span>
                    </>
                  ) : (
                    <span>Save About Page Changes</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ------------------------------------------------------- */}
        {/* TAB: CONTACT DETAILS CONFIGURATION                      */}
        {/* ------------------------------------------------------- */}
        {activeTab === "contact" && (
          <div className="space-y-6 animate-in fade-in max-w-3xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200/60">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold text-stone-900 tracking-tight">Contact Information</h1>
              </div>

              <Link
                href="/contact"
                target="_blank"
                className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
              >
                <ExternalLink className="w-3.5 h-3.5 text-stone-500" />
                <span>View Live Contact Page</span>
              </Link>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await updateContactDataWithStorage(contactData);
              }}
              className="space-y-6"
            >
              {/* 1. Hotlines & Direct Channels */}
              <div className="bg-white border border-stone-200/60 rounded-3xl p-6 sm:p-7 shadow-2xs space-y-4">
                <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
                  <Phone className="w-4 h-4 text-rose-600" />
                  <h3 className="text-sm font-semibold text-stone-900">Hotlines & Direct Communication</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Phone Hotline Number</label>
                    <input
                      type="text"
                      value={contactData.phone}
                      onChange={(e) => setContactData({ ...contactData, phone: e.target.value })}
                      placeholder="+91 84729 34031"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Phone Display Format</label>
                    <input
                      type="text"
                      value={contactData.phoneDisplay}
                      onChange={(e) => setContactData({ ...contactData, phoneDisplay: e.target.value })}
                      placeholder="+91 84729 34031"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Official Email</label>
                    <input
                      type="email"
                      value={contactData.email}
                      onChange={(e) => setContactData({ ...contactData, email: e.target.value })}
                      placeholder="hello@designnayan.com"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">WhatsApp Link / Number</label>
                    <input
                      type="text"
                      value={contactData.whatsapp}
                      onChange={(e) => setContactData({ ...contactData, whatsapp: e.target.value })}
                      placeholder="https://wa.me/918472934031"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Office & Operations */}
              <div className="bg-white border border-stone-200/60 rounded-3xl p-6 sm:p-7 shadow-2xs space-y-4">
                <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
                  <MapPin className="w-4 h-4 text-rose-600" />
                  <h3 className="text-sm font-semibold text-stone-900">Head Office & Regional Reach</h3>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Physical Office Location</label>
                    <input
                      type="text"
                      value={contactData.address}
                      onChange={(e) => setContactData({ ...contactData, address: e.target.value })}
                      placeholder="Guwahati, Assam, India"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Operating Coverage Narrative</label>
                    <textarea
                      rows={2}
                      value={contactData.regionSubtext}
                      onChange={(e) => setContactData({ ...contactData, regionSubtext: e.target.value })}
                      placeholder="We operate across Assam, Northeast India, and provide digital solutions globally."
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none resize-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Business Working Hours</label>
                    <input
                      type="text"
                      value={contactData.workingHours}
                      onChange={(e) => setContactData({ ...contactData, workingHours: e.target.value })}
                      placeholder="Monday – Saturday: 9:00 AM – 7:00 PM IST"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Social Media Handles */}
              <div className="bg-white border border-stone-200/60 rounded-3xl p-6 sm:p-7 shadow-2xs space-y-4">
                <div className="border-b border-stone-100 pb-3">
                  <h3 className="text-sm font-semibold text-stone-900">Social Media Links</h3>
                  <p className="text-[11px] text-stone-500">Official agency channels linked across the web platform</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Instagram</label>
                    <input
                      type="url"
                      value={contactData.instagram}
                      onChange={(e) => setContactData({ ...contactData, instagram: e.target.value })}
                      placeholder="https://instagram.com/designnayan"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Facebook</label>
                    <input
                      type="url"
                      value={contactData.facebook}
                      onChange={(e) => setContactData({ ...contactData, facebook: e.target.value })}
                      placeholder="https://facebook.com/designnayan"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">LinkedIn</label>
                    <input
                      type="url"
                      value={contactData.linkedin}
                      onChange={(e) => setContactData({ ...contactData, linkedin: e.target.value })}
                      placeholder="https://linkedin.com/company/designnayan"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Save Button */}
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={isSavingContact || isMutating}
                  className="px-6 py-2.5 rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-medium text-xs transition-all shadow-xs cursor-pointer flex items-center gap-2"
                >
                  {isSavingContact || isMutating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving Contact Details...</span>
                    </>
                  ) : (
                    <span>Save Contact Details</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ------------------------------------------------------- */}
        {/* TAB 7: SETTINGS & SECURITY                              */}
        {/* ------------------------------------------------------- */}
        {activeTab === "settings" && (
          <div className="space-y-8 animate-in fade-in max-w-3xl pb-16">
            {/* Header: Clean, confident, no pills, no subtext */}
            <div className={`pb-4 border-b ${isDark ? "border-stone-800" : "border-stone-200/80"}`}>
              <h1 className={`text-2xl sm:text-3xl font-semibold tracking-tight ${isDark ? "text-white" : "text-stone-900"}`}>
                Settings & Security
              </h1>
            </div>

            {/* 1. APPEARANCE */}
            <div className={`pt-2 pb-6 border-b ${isDark ? "border-stone-800" : "border-stone-200/80"} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
              <h2 className={`text-sm font-semibold tracking-tight ${isDark ? "text-stone-100" : "text-stone-900"}`}>
                Appearance
              </h2>

              <div className={`inline-flex items-center p-1 rounded-xl border ${
                isDark ? "bg-stone-900 border-stone-800" : "bg-stone-100/80 border-stone-200/70"
              }`}>
                <button
                  type="button"
                  onClick={() => handleToggleTheme("light")}
                  className={`px-4 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-all cursor-pointer ${
                    !isDark
                      ? "bg-white text-stone-900 shadow-2xs font-semibold"
                      : "text-stone-400 hover:text-stone-200"
                  }`}
                >
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleTheme("dark")}
                  className={`px-4 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-all cursor-pointer ${
                    isDark
                      ? "bg-stone-800 text-stone-100 shadow-2xs font-semibold"
                      : "text-stone-500 hover:text-stone-900"
                  }`}
                >
                  <Moon className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Dark</span>
                </button>
              </div>
            </div>

            {/* 2. TWO-FACTOR AUTHENTICATION */}
            <div className={`pt-2 pb-6 border-b ${isDark ? "border-stone-800" : "border-stone-200/80"} space-y-4`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h2 className={`text-sm font-semibold tracking-tight ${isDark ? "text-stone-100" : "text-stone-900"}`}>
                    Two-Factor Authentication
                  </h2>
                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                    twoFactorEnabled
                      ? isDark ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : isDark ? "bg-stone-800 text-stone-400 border border-stone-700" : "bg-stone-100 text-stone-600 border border-stone-200"
                  }`}>
                    {twoFactorEnabled ? "Active" : isSettingUp2FA ? "Setup In Progress" : "Disabled"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {isSettingUp2FA && !twoFactorEnabled && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsSettingUp2FA(false);
                        setTwoFactorSecret("");
                        setTwoFactorQrCode("");
                        setTwoFactorQrDataUrl("");
                        setTwoFactorVerifyInput("");
                      }}
                      className={`px-3 py-2 rounded-xl text-xs font-medium cursor-pointer ${
                        isDark ? "text-stone-400 hover:text-white" : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      Cancel Setup
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggle2FA(!twoFactorEnabled)}
                    className={`px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer self-start sm:self-auto ${
                      twoFactorEnabled
                        ? isDark
                          ? "bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30"
                          : "bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200"
                        : isDark
                          ? "bg-white text-stone-900 hover:bg-stone-200"
                          : "bg-stone-900 text-white hover:bg-stone-800"
                    }`}
                  >
                    {twoFactorEnabled ? "Disable 2FA" : isSettingUp2FA ? "Regenerate QR" : "Enable 2FA"}
                  </button>
                </div>
              </div>

              {/* Setup Mode: Scan QR Code & Enter 6-digit confirmation */}
              {isSettingUp2FA && !twoFactorEnabled && (
                <div className={`p-5 rounded-2xl border ${
                  isDark ? "bg-stone-900/60 border-stone-800" : "bg-stone-50/70 border-stone-200"
                } space-y-5 mt-4`}>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    <span className={`text-xs font-semibold ${isDark ? "text-stone-200" : "text-stone-800"}`}>
                      Step 1: Scan QR Code with Google Authenticator, Microsoft Authenticator or Apple Keychain
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                    {/* Left: Local Scannable QR Code + Manual Provisioning Key & URI */}
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      {twoFactorQrDataUrl ? (
                        <img
                          src={twoFactorQrDataUrl}
                          alt="Scan with your authenticator app"
                          width={160}
                          height={160}
                          className="w-40 h-40 rounded-2xl bg-white p-2 border border-stone-200 shadow-xs shrink-0"
                        />
                      ) : (
                        <div className="w-40 h-40 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex flex-col items-center justify-center text-emerald-500 shrink-0 p-2 text-center">
                          <QrCode className="w-7 h-7 mb-1" />
                          <span className="text-[10px] font-semibold uppercase tracking-wider">Generating QR...</span>
                        </div>
                      )}

                      <div className="space-y-2 text-center sm:text-left min-w-0">
                        <label className={`text-xs font-medium block ${isDark ? "text-stone-300" : "text-stone-700"}`}>
                          Manual Entry Secret Key:
                        </label>
                        <div className="flex items-center justify-center sm:justify-start gap-2">
                          <code className={`px-2 py-1 rounded-lg font-mono text-xs font-semibold break-all ${
                            isDark ? "bg-stone-800 text-stone-200" : "bg-stone-200/70 text-stone-800"
                          }`}>
                            {twoFactorSecret || "Generating..."}
                          </code>
                          {twoFactorSecret && (
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(twoFactorSecret);
                                setCopiedKey(true);
                                showToast("Secret key copied");
                                setTimeout(() => setCopiedKey(false), 2000);
                              }}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                isDark ? "hover:bg-stone-800 text-stone-400 hover:text-white" : "hover:bg-stone-200 text-stone-500 hover:text-stone-900"
                              }`}
                              title="Copy Secret Key"
                            >
                              {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>
                        {twoFactorQrCode && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(twoFactorQrCode);
                                showToast("Provisioning URI (otpauth://) copied");
                              }}
                              className={`text-[11px] font-medium underline underline-offset-2 cursor-pointer ${
                                isDark ? "text-emerald-400 hover:text-emerald-300" : "text-emerald-700 hover:text-emerald-800"
                              }`}
                            >
                              Copy otpauth:// Provisioning URI
                            </button>
                          </div>
                        )}
                        <p className="text-[11px] text-stone-400">
                          Works with Google Authenticator, Microsoft Authenticator, 1Password & Apple Passwords.
                        </p>
                      </div>
                    </div>

                    {/* Right: Confirmation input */}
                    <form onSubmit={handleConfirm2FAActivation} className="space-y-3">
                      <label className={`text-xs font-medium block ${isDark ? "text-stone-300" : "text-stone-700"}`}>
                        Step 2: Enter the 6-digit code shown in your authenticator app
                      </label>
                      <input
                        type="text"
                        value={twoFactorVerifyInput}
                        onChange={(e) => setTwoFactorVerifyInput(e.target.value)}
                        placeholder="e.g. 582910"
                        maxLength={6}
                        required
                        className={`w-full px-4 py-2.5 rounded-xl font-mono text-center tracking-widest text-base ${
                          isDark
                            ? "bg-stone-800/80 border-stone-700 text-white placeholder:text-stone-500"
                            : "bg-white border-stone-300 text-stone-900 placeholder:text-stone-400"
                        } border focus:outline-none`}
                      />
                      <button
                        type="submit"
                        disabled={isMutating}
                        className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>{isMutating ? "Verifying..." : "Verify & Activate 2FA"}</span>
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* Active State View: Already enabled */}
              {twoFactorEnabled && (
                <div className={`p-5 rounded-2xl border ${
                  isDark ? "bg-stone-900/60 border-stone-800" : "bg-stone-50/70 border-stone-200"
                } space-y-5 mt-4`}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Left: Pairing Info */}
                    <div className="flex items-center gap-4">
                      <div className="w-20 h-20 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0">
                        <ShieldCheck className="w-8 h-8" />
                      </div>
                      <div className="space-y-1.5">
                        <label className={`text-xs font-medium block ${isDark ? "text-stone-300" : "text-stone-700"}`}>
                          Server-Side TOTP Protection
                        </label>
                        <div className="flex items-center gap-2">
                          <code className={`px-2 py-1 rounded-lg font-mono text-xs font-semibold ${
                            isDark ? "bg-stone-800 text-stone-200" : "bg-stone-200/70 text-stone-800"
                          }`}>
                            Encrypted at rest (AES-256-GCM)
                          </code>
                        </div>
                        <p className="text-[11px] text-emerald-500 font-medium flex items-center gap-1">
                          <Check className="w-3 h-3" /> Authenticator protection is armed ({recoveryCodesRemaining} recovery code(s) available)
                        </p>
                      </div>
                    </div>

                    {/* Right: Emergency Backup Codes */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className={`text-xs font-medium ${isDark ? "text-stone-300" : "text-stone-700"}`}>
                          Single-Use Recovery Codes
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRegenerateBackupCodes()}
                          className={`text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                            isDark ? "text-stone-400 hover:text-white" : "text-stone-500 hover:text-stone-900"
                          }`}
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>{isRegeneratingCodes ? "Cancel" : "Regenerate"}</span>
                        </button>
                      </div>

                      {isRegeneratingCodes && (
                        <form onSubmit={handleRegenerateBackupCodes} className="flex items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={regenerateTotpCode}
                            onChange={(e) => setRegenerateTotpCode(e.target.value)}
                            placeholder="6-digit TOTP code"
                            maxLength={6}
                            required
                            className={`flex-1 px-3 py-1.5 rounded-lg font-mono text-xs border ${
                              isDark ? "bg-stone-800 border-stone-700 text-white" : "bg-white border-stone-300 text-stone-900"
                            }`}
                          />
                          <button
                            type="submit"
                            disabled={isMutating}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium cursor-pointer"
                          >
                            Confirm
                          </button>
                        </form>
                      )}

                      {backupCodes.length > 0 ? (
                        <>
                          <div className="grid grid-cols-3 gap-1.5">
                            {backupCodes.map((code, idx) => (
                              <div
                                key={idx}
                                className={`py-1 px-2 rounded-lg text-center font-mono text-[11px] font-medium border ${
                                  isDark ? "bg-stone-900 border-stone-800 text-stone-300" : "bg-white border-stone-200 text-stone-800"
                                }`}
                              >
                                {code}
                              </div>
                            ))}
                          </div>

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(backupCodes.join("\n"));
                                setCopiedCodes(true);
                                showToast("Backup codes copied");
                                setTimeout(() => setCopiedCodes(false), 2000);
                              }}
                              className={`flex-1 py-1 px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                                isDark ? "bg-stone-800 border-stone-700 text-stone-200 hover:bg-stone-700" : "bg-stone-100 border-stone-200 text-stone-700 hover:bg-stone-200"
                              }`}
                            >
                              {copiedCodes ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copiedCodes ? "Copied" : "Copy Codes"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleDownloadBackupCodes}
                              className={`flex-1 py-1 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                                isDark ? "bg-white text-stone-900 hover:bg-stone-200" : "bg-stone-900 text-white hover:bg-stone-800"
                              }`}
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download .txt</span>
                            </button>
                          </div>
                        </>
                      ) : (
                        <p className="text-[11px] text-stone-400">
                          Recovery codes are hashed at rest on the server ({recoveryCodesRemaining} unused code(s) remaining). Click Regenerate with your authenticator code to issue a fresh set.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Fresh Authentication Form to Disable 2FA */}
                  {isDisabling2FA && (
                    <form
                      onSubmit={handleConfirmDisable2FA}
                      className={`pt-4 border-t ${isDark ? "border-stone-800" : "border-stone-200"} space-y-3`}
                    >
                      <div className="text-xs font-semibold text-rose-500">
                        Confirm Disabling 2FA (Requires Master Password + Current 2FA / Recovery Code)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="password"
                          value={disable2FAPassword}
                          onChange={(e) => setDisable2FAPassword(e.target.value)}
                          placeholder="Current master password"
                          required
                          className={`px-3.5 py-2 rounded-xl text-xs border ${
                            isDark ? "bg-stone-800 border-stone-700 text-white" : "bg-white border-stone-300 text-stone-900"
                          }`}
                        />
                        <input
                          type="text"
                          value={disable2FACode}
                          onChange={(e) => setDisable2FACode(e.target.value)}
                          placeholder="6-digit TOTP or recovery code"
                          required
                          className={`px-3.5 py-2 rounded-xl text-xs font-mono border ${
                            isDark ? "bg-stone-800 border-stone-700 text-white" : "bg-white border-stone-300 text-stone-900"
                          }`}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={isMutating}
                          className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          {isMutating ? "Verifying..." : "Confirm Disable 2FA"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsDisabling2FA(false)}
                          className={`px-3 py-2 rounded-xl text-xs font-medium cursor-pointer ${
                            isDark ? "text-stone-400 hover:text-white" : "text-stone-600 hover:text-stone-900"
                          }`}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>

            {/* 3. ADMIN CREDENTIALS */}
            <div className={`pt-2 pb-6 border-b ${isDark ? "border-stone-800" : "border-stone-200/80"} space-y-6`}>
              <h2 className={`text-sm font-semibold tracking-tight ${isDark ? "text-stone-100" : "text-stone-900"}`}>
                Admin Credentials
              </h2>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                {/* Email Form */}
                <form onSubmit={handleUpdateEmail} className="space-y-3">
                  <label className={`block text-xs font-medium ${isDark ? "text-stone-300" : "text-stone-700"}`}>
                    Admin Email
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      required
                      placeholder="admin@designnayan.com"
                      className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl text-xs transition-all border ${
                        isDark
                          ? "bg-stone-900 border-stone-800 text-white placeholder:text-stone-500 focus:border-stone-600 focus:outline-none"
                          : "bg-white border-stone-200 text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none"
                      }`}
                    />
                    <Mail className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-3" />
                  </div>
                  <button
                    type="submit"
                    className={`px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                      isDark ? "bg-white text-stone-900 hover:bg-stone-200" : "bg-stone-900 text-white hover:bg-stone-800"
                    }`}
                  >
                    Save Email
                  </button>
                </form>

                {/* Passcode Form */}
                <form onSubmit={handleUpdatePasscode} className="space-y-3">
                  <label className={`block text-xs font-medium ${isDark ? "text-stone-300" : "text-stone-700"}`}>
                    Admin Passcode
                  </label>

                  {passcodeError && (
                    <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{passcodeError}</span>
                    </div>
                  )}

                  {passcodeSuccess && (
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{passcodeSuccess}</span>
                    </div>
                  )}

                  <div className="relative">
                    <input
                      type={showCurrentPasscode ? "text" : "password"}
                      value={currentPasscodeInput}
                      onChange={(e) => setCurrentPasscodeInput(e.target.value)}
                      required
                      placeholder="Current passcode"
                      className={`w-full pl-9 pr-9 py-2.5 rounded-xl text-xs transition-all border ${
                        isDark
                          ? "bg-stone-900 border-stone-800 text-white placeholder:text-stone-500 focus:border-stone-600 focus:outline-none"
                          : "bg-white border-stone-200 text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none"
                      }`}
                    />
                    <Key className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-3" />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPasscode(!showCurrentPasscode)}
                      className="absolute right-3 top-3 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type={showNewPasscode ? "text" : "password"}
                      value={newPasscodeInput}
                      onChange={(e) => setNewPasscodeInput(e.target.value)}
                      required
                      minLength={6}
                      placeholder="New passcode"
                      className={`w-full px-3 py-2.5 rounded-xl text-xs transition-all border ${
                        isDark
                          ? "bg-stone-900 border-stone-800 text-white placeholder:text-stone-500 focus:border-stone-600 focus:outline-none"
                          : "bg-white border-stone-200 text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none"
                      }`}
                    />
                    <input
                      type={showNewPasscode ? "text" : "password"}
                      value={confirmPasscodeInput}
                      onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                      required
                      minLength={6}
                      placeholder="Confirm passcode"
                      className={`w-full px-3 py-2.5 rounded-xl text-xs transition-all border ${
                        isDark
                          ? "bg-stone-900 border-stone-800 text-white placeholder:text-stone-500 focus:border-stone-600 focus:outline-none"
                          : "bg-white border-stone-200 text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none"
                      }`}
                    />
                  </div>

                  <button
                    type="submit"
                    className={`px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                      isDark ? "bg-white text-stone-900 hover:bg-stone-200" : "bg-stone-900 text-white hover:bg-stone-800"
                    }`}
                  >
                    Update Passcode
                  </button>
                </form>
              </div>
            </div>

            {/* 4. SYSTEM PREFERENCES */}
            <div className={`pt-2 pb-6 border-b ${isDark ? "border-stone-800" : "border-stone-200/80"} space-y-4`}>
              <h2 className={`text-sm font-semibold tracking-tight ${isDark ? "text-stone-100" : "text-stone-900"}`}>
                System Preferences
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className={`block text-xs font-medium ${isDark ? "text-stone-300" : "text-stone-700"}`}>
                    Auto-Logout Timeout
                  </label>
                  <select
                    value={sessionTimeout}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSessionTimeout(val);
                      try {
                        localStorage.setItem("dn_admin_session_timeout", val);
                      } catch {}
                      showToast(`Inactivity timeout set to: ${val}`);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-xs border cursor-pointer ${
                      isDark ? "bg-stone-900 border-stone-800 text-stone-200 focus:outline-none" : "bg-white border-stone-200 text-stone-900 focus:outline-none"
                    }`}
                  >
                    <option value="15m">15 Minutes</option>
                    <option value="30m">30 Minutes</option>
                    <option value="2h">2 Hours</option>
                    <option value="12h">12 Hours</option>
                    <option value="never">Never</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className={`block text-xs font-medium ${isDark ? "text-stone-300" : "text-stone-700"}`}>
                    Inquiry Sound Alert
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !soundAlertEnabled;
                      setSoundAlertEnabled(next);
                      try {
                        localStorage.setItem("dn_admin_sound_alert", next ? "true" : "false");
                      } catch {}
                      if (next) {
                        playInquiryChime();
                      }
                      showToast(next ? "Sound alerts enabled (preview chime played)" : "Sound alerts muted");
                    }}
                    className={`w-full py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-between transition-all cursor-pointer ${
                      soundAlertEnabled
                        ? isDark ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : isDark ? "bg-stone-900 border-stone-800 text-stone-400" : "bg-white border-stone-200 text-stone-600"
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      {soundAlertEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                      <span>{soundAlertEnabled ? "Sound ON" : "Sound Muted"}</span>
                    </span>
                    <span className="text-[10px] font-semibold">{soundAlertEnabled ? "Active" : "Off"}</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className={`block text-xs font-medium ${isDark ? "text-stone-300" : "text-stone-700"}`}>
                    Desktop Push Alerts
                  </label>
                  <button
                    type="button"
                    onClick={handleTogglePushNotifications}
                    className={`w-full py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-between transition-all cursor-pointer ${
                      pushNotificationEnabled
                        ? isDark ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : isDark ? "bg-stone-900 border-stone-800 text-stone-400" : "bg-white border-stone-200 text-stone-600"
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5" />
                      <span>{pushNotificationEnabled ? "Push ON" : "Push OFF"}</span>
                    </span>
                    <span className="text-[10px] font-semibold">{pushNotificationEnabled ? "Active" : "Off"}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 5. DATABASE BACKUP & RESTORE */}
            <div className={`pt-2 pb-6 border-b ${isDark ? "border-stone-800" : "border-stone-200/80"} space-y-4`}>
              <h2 className={`text-sm font-semibold tracking-tight ${isDark ? "text-stone-100" : "text-stone-900"}`}>
                Database Backup & Restore
              </h2>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleFullBackupDownload}
                  className={`px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer flex items-center gap-2 ${
                    isDark ? "bg-white text-stone-900 hover:bg-stone-200" : "bg-stone-900 text-white hover:bg-stone-800"
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Backup (.json)</span>
                </button>

                <label className={`px-4 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer flex items-center gap-2 ${
                  isDark ? "bg-stone-900 border-stone-800 text-stone-200 hover:bg-stone-800" : "bg-white border-stone-200 text-stone-800 hover:bg-stone-50"
                }`}>
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Upload & Restore (.json)</span>
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleRestoreFileSelect(file);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>

            {/* 6. SESSION & SIGN OUT */}
            <div className="pt-2 pb-6 space-y-4">
              <h2 className={`text-sm font-semibold tracking-tight ${isDark ? "text-stone-100" : "text-stone-900"}`}>
                Session & Account
              </h2>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-xs">
                  <span className={`inline-flex items-center gap-1.5 ${isDark ? "text-stone-400" : "text-stone-600"}`}>
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>Logged in as <strong>{adminEmail}</strong></span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className={`px-4 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer flex items-center gap-2 self-start sm:self-auto ${
                    isDark
                      ? "bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-rose-500/30"
                      : "bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200"
                  }`}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ========================================================= */}
      {/* MINI POPUP MODAL: TRANSACTION DETAILS                     */}
      {/* ========================================================= */}
      {viewingIncomeDetail && (
        <div 
          className="fixed inset-0 z-[160] bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setViewingIncomeDetail(null)}
        >
          <div 
            className="bg-white border border-stone-200/80 rounded-3xl max-w-lg w-full p-6 sm:p-7 space-y-6 shadow-2xl my-8 text-stone-900 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700">
                  {viewingIncomeDetail.category}
                </span>
                <span className="text-xs text-stone-400 font-normal">{viewingIncomeDetail.date}</span>
              </div>
              <button
                onClick={() => setViewingIncomeDetail(null)}
                className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Client Info Header */}
            <div className="space-y-1">
              <h2 className="text-xl font-semibold tracking-tight text-stone-900">{viewingIncomeDetail.clientName}</h2>
              <div className="text-xs text-stone-500 font-normal flex flex-wrap items-center gap-x-4">
                <span>Payment Mode: <strong className="text-stone-800 font-medium">{viewingIncomeDetail.paymentMethod}</strong></span>
                {viewingIncomeDetail.clientPhone && <span>Phone: {viewingIncomeDetail.clientPhone}</span>}
              </div>
            </div>

            {/* Financial Health Mini Card */}
            <div className="p-4 rounded-2xl bg-stone-50/70 border border-stone-200/60 space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-[11px] font-medium text-stone-400 uppercase tracking-wider block">
                    Received Amount
                  </span>
                  <span className="text-2xl font-semibold text-stone-900 tracking-tight">
                    {formatINR(viewingIncomeDetail.amount)}
                  </span>
                  <span className="text-[10px] text-emerald-700 font-medium block mt-0.5">
                    Actual Income in Bank
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-medium text-stone-400 uppercase tracking-wider block">
                    Pending Balance
                  </span>
                  <span className={`text-2xl font-semibold tracking-tight ${(viewingIncomeDetail.pendingAmount || 0) > 0 ? "text-rose-600" : "text-stone-400"}`}>
                    {formatINR(viewingIncomeDetail.pendingAmount || 0)}
                  </span>
                  <span className="text-[10px] text-stone-500 font-normal block mt-0.5">
                    {(viewingIncomeDetail.pendingAmount || 0) > 0 ? "Awaiting Collection" : "Fully Cleared"}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-stone-200/60 flex items-center justify-between text-xs font-normal text-stone-700">
                <span>Total Project Contract Value</span>
                <span className="text-stone-900 font-semibold">{formatINR(viewingIncomeDetail.totalAmount || viewingIncomeDetail.amount)}</span>
              </div>

              {viewingIncomeDetail.dueDate && (viewingIncomeDetail.pendingAmount || 0) > 0 && (
                <div className="pt-2 border-t border-stone-200/60 text-xs text-rose-700 flex items-center justify-between font-medium">
                  <span>Balance Due Date:</span>
                  <span className="font-semibold">{viewingIncomeDetail.dueDate}</span>
                </div>
              )}
            </div>

            {/* Project Scope Description */}
            <div className="space-y-1.5">
              <h3 className="text-xs font-medium text-stone-400 uppercase tracking-wider">Project Scope & Notes</h3>
              <p className="text-xs text-stone-600 leading-relaxed bg-stone-50/50 p-3.5 rounded-2xl border border-stone-200/60 font-normal">
                {viewingIncomeDetail.projectDetails || "No additional project notes logged."}
              </p>
            </div>

            {/* Action Buttons inside Mini Page */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100">
              <div className="flex items-center gap-2">
                {viewingIncomeDetail.clientPhone && (
                  <a
                    href={`https://wa.me/${viewingIncomeDetail.clientPhone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                      `Hi ${viewingIncomeDetail.clientName}! Regarding your project with Design Nayan (${viewingIncomeDetail.category}): We have recorded payment of ${formatINR(viewingIncomeDetail.amount)}.${
                        (viewingIncomeDetail.pendingAmount || 0) > 0
                          ? ` The pending balance is ${formatINR(viewingIncomeDetail.pendingAmount)}.`
                          : " Thank you for the complete payment!"
                      }`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium flex items-center gap-1.5 transition-colors shadow-xs"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>WhatsApp Client</span>
                  </a>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setEditingIncome(viewingIncomeDetail);
                    setIncomeModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium transition-colors cursor-pointer"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDeleteIncome(viewingIncomeDetail)}
                  className="px-4 py-2 rounded-full hover:bg-rose-50 text-rose-600 text-xs font-medium transition-colors cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: LOG / EDIT INCOME (With Pending Calculation)       */}
      {/* ========================================================= */}
      {incomeModalOpen && (
        <div className="fixed inset-0 z-[170] bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-stone-200/80 rounded-3xl max-w-lg w-full p-6 sm:p-7 space-y-5 shadow-2xl my-8 text-stone-900">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h2 className="text-base font-semibold text-stone-900 tracking-tight">
                  {editingIncome ? "Edit Transaction" : "Log New Transaction"}
                </h2>
                <p className="text-xs text-stone-400 font-normal">Stored privately in owner database</p>
              </div>
              <button
                onClick={() => {
                  setIncomeModalOpen(false);
                  setEditingIncome(null);
                }}
                className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveIncome} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Received Amount */}
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Received Amount (in ₹) *
                  </label>
                  <input
                    type="number"
                    name="amount"
                    required
                    min="0"
                    step="any"
                    defaultValue={editingIncome?.amount ?? ""}
                    placeholder="e.g. 100000"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-semibold"
                  />
                  <span className="text-[10px] text-emerald-700 font-medium block mt-0.5">
                    Counts toward total collected income
                  </span>
                </div>

                {/* Total Contract / Deal Value */}
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Total Contract Value (₹) *
                  </label>
                  <input
                    type="number"
                    name="totalAmount"
                    required
                    min="0"
                    step="any"
                    defaultValue={editingIncome?.totalAmount ?? editingIncome?.amount ?? ""}
                    placeholder="e.g. 150000"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-semibold"
                  />
                  <span className="text-[10px] text-stone-400 font-normal block mt-0.5">
                    Difference calculates pending balance
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Category *
                  </label>
                  <select
                    name="category"
                    defaultValue={editingIncome?.category || INCOME_CATEGORIES[0]}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-medium cursor-pointer"
                  >
                    {INCOME_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Client Name *
                  </label>
                  <input
                    type="text"
                    name="clientName"
                    required
                    defaultValue={editingIncome?.clientName || ""}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Client Phone (Optional)
                  </label>
                  <input
                    type="text"
                    name="clientPhone"
                    defaultValue={editingIncome?.clientPhone || ""}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    name="date"
                    required
                    defaultValue={editingIncome?.date || new Date().toISOString().split("T")[0]}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Payment Mode
                  </label>
                  <select
                    name="paymentMethod"
                    defaultValue={editingIncome?.paymentMethod || "Bank Transfer"}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-medium cursor-pointer"
                  >
                    {getPaymentMethodOptionsForRecord(editingIncome?.paymentMethod).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Balance Due Date (If Pending)
                  </label>
                  <input
                    type="date"
                    name="dueDate"
                    defaultValue={editingIncome?.dueDate || ""}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Project Scope / Deliverables
                </label>
                <textarea
                  name="projectDetails"
                  rows={2}
                  defaultValue={editingIncome?.projectDetails || ""}
                  placeholder="e.g. Milestone 1 received, final elevation delivery pending..."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => {
                    setIncomeModalOpen(false);
                    setEditingIncome(null);
                  }}
                  className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-5 py-2 rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-medium text-xs transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {isMutating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isMutating ? "Saving..." : editingIncome ? "Save Changes" : "Save Transaction"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: ADD / EDIT PORTFOLIO PROJECT                       */}
      {/* ========================================================= */}
      {projectModalOpen && (
        <div 
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => {
            setProjectModalOpen(false);
            setEditingProject(null);
          }}
        >
          <div 
            className="relative bg-white rounded-3xl border border-stone-200/80 shadow-2xl w-full max-w-xl max-h-[85vh] flex flex-col my-auto text-stone-900 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 p-5 sm:p-6 pb-3.5 border-b border-stone-100 flex items-center justify-between">
              <h2 className="text-base font-semibold text-stone-900 tracking-tight">
                {editingProject ? "Edit Portfolio Project" : "Add Portfolio Project"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setProjectModalOpen(false);
                  setEditingProject(null);
                }}
                className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProject} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Project Title *
                    </label>
                    <input
                      type="text"
                      name="title"
                      required
                      defaultValue={editingProject?.title || ""}
                      placeholder="e.g. Modern Villa, Brand Identity System"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      URL Slug <span className="text-[10px] font-normal text-stone-400">(Optional — leave unchanged on edit to preserve live link)</span>
                    </label>
                    <input
                      type="text"
                      name="slug"
                      defaultValue={editingProject?.slug || ""}
                      placeholder="Auto-generated from title (e.g. modern-villa-guwahati)"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs font-mono focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Service Category *
                    </label>
                    <select
                      name="categoryTag"
                      defaultValue={
                        editingProject?.categoryTag === "BRANDING & CREATIVITY" || editingProject?.categoryTag === "BRANDING"
                          ? "BRANDING & CREATIVITY"
                          : editingProject?.categoryTag === "DIGITAL & MARKETING" || editingProject?.categoryTag === "DEVELOPMENT"
                          ? "DIGITAL & MARKETING"
                          : editingProject?.categoryTag === "BUILD & CONSTRUCTIONS" || editingProject?.categoryTag === "CONSTRUCTION" || editingProject?.categoryTag === "COMMERCIAL"
                          ? "BUILD & CONSTRUCTIONS"
                          : editingProject?.categoryTag === "CREATORS"
                          ? "CREATORS"
                          : "DESIGN & ARCHITECTURE"
                      }
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-medium cursor-pointer"
                    >
                      <option value="DESIGN & ARCHITECTURE">DESIGN & ARCHITECTURE</option>
                      <option value="BRANDING & CREATIVITY">BRANDING & CREATIVITY</option>
                      <option value="DIGITAL & MARKETING">DIGITAL & MARKETING</option>
                      <option value="BUILD & CONSTRUCTIONS">BUILD & CONSTRUCTIONS</option>
                      <option value="CREATORS">CREATORS</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Location / Domain *
                    </label>
                    <input
                      type="text"
                      name="location"
                      required
                      defaultValue={editingProject?.location || ""}
                      placeholder="e.g. Guwahati, Assam or Pan-India / Remote"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Year Completed
                    </label>
                    <input
                      type="text"
                      name="year"
                      defaultValue={editingProject?.year || "2024"}
                      placeholder="e.g. 2024"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Scale / Area / Deliverable
                    </label>
                    <input
                      type="text"
                      name="area"
                      defaultValue={editingProject?.area || "3,500 sq.ft"}
                      placeholder="e.g. 3,500 sq.ft or Complete Identity"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Client / Organization Name
                    </label>
                    <input
                      type="text"
                      name="client"
                      defaultValue={editingProject?.client || ""}
                      placeholder="e.g. Private Client, Tech Startup, Commercial Developer"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5 flex items-center justify-between">
                      <span>Cover Photo *</span>
                      <span className="text-[11px] font-normal text-stone-400">Featured hero showcase</span>
                    </label>

                    {projectCoverPhoto ? (
                      <div className="relative rounded-2xl overflow-hidden border border-stone-200/80 bg-stone-50 group shadow-2xs">
                        <div className="relative h-48 w-full bg-stone-100">
                          <img
                            src={projectCoverPhoto}
                            alt="Cover preview"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-stone-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                            <label className="px-3.5 py-1.5 rounded-full bg-white text-stone-900 text-xs font-semibold shadow-md hover:bg-stone-100 cursor-pointer transition-all flex items-center gap-1.5">
                              <UploadCloud className="w-3.5 h-3.5" />
                              <span>Replace Photo</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleCoverPhotoUpload}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => setProjectCoverPhoto("")}
                              className="px-3.5 py-1.5 rounded-full bg-rose-600 text-white text-xs font-semibold shadow-md hover:bg-rose-700 cursor-pointer transition-all flex items-center gap-1.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                        <div className="p-2.5 bg-stone-50 border-t border-stone-100 flex items-center justify-between text-[11px]">
                          <span className="flex items-center gap-1.5 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Photo selected from device</span>
                          </span>
                          <label className="text-stone-600 hover:text-stone-900 font-medium cursor-pointer underline">
                            Change photo
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={handleCoverPhotoUpload}
                            />
                          </label>
                        </div>
                      </div>
                    ) : (
                      <label
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={handleCoverPhotoDrop}
                        className="border-2 border-dashed border-stone-300 hover:border-stone-400 bg-stone-50/60 hover:bg-stone-50 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all group"
                      >
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleCoverPhotoUpload}
                        />
                        <div className="w-11 h-11 rounded-full bg-white shadow-2xs border border-stone-200/80 flex items-center justify-center text-stone-500 group-hover:scale-105 transition-transform mb-2">
                          <UploadCloud className="w-5 h-5 text-stone-700" />
                        </div>
                        <div className="text-xs font-semibold text-stone-900">
                          Click to upload cover photo or drag & drop
                        </div>
                        <div className="text-[11px] text-stone-400 mt-0.5">
                          Upload JPG, PNG, or WEBP from your local storage
                        </div>
                      </label>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Project Overview / Narrative
                  </label>
                  <textarea
                    name="overview"
                    rows={3}
                    defaultValue={editingProject?.overview || ""}
                    placeholder="Comprehensive description of the client's brief, design ethos, engineering solutions, and deliverables..."
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none leading-relaxed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Key Highlights & Features (One per line)
                  </label>
                  <textarea
                    name="highlights"
                    rows={3}
                    defaultValue={editingProject?.highlights?.join("\n") || ""}
                    placeholder="Structural reinforced concrete framing&#10;Italian marble floor tiling&#10;Integrated smart lighting automation"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none leading-relaxed"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-stone-700">
                      Project Gallery Photos
                    </label>
                    <span className="text-[11px] text-stone-400 font-medium">
                      {projectGalleryPhotos.length} {projectGalleryPhotos.length === 1 ? "photo" : "photos"} selected
                    </span>
                  </div>

                  {projectGalleryPhotos.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 mb-3">
                      {projectGalleryPhotos.map((img, idx) => (
                        <div key={idx} className="relative aspect-[4/3] rounded-xl overflow-hidden border border-stone-200/80 bg-stone-100 group shadow-2xs">
                          <img
                            src={img}
                            alt={`Gallery ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removeGalleryPhoto(idx)}
                            className="absolute top-1.5 right-1.5 p-1 rounded-full bg-stone-900/80 text-white hover:bg-rose-600 transition-colors cursor-pointer shadow-xs"
                            title="Remove photo"
                          >
                            <X className="w-3 h-3" />
                          </button>
                          <div className="absolute bottom-1 left-1.5 text-[9px] font-bold font-mono px-1.5 py-0.5 rounded bg-stone-900/70 text-white backdrop-blur-xs">
                            #{idx + 1}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <label
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleGalleryPhotosDrop}
                    className="border-2 border-dashed border-stone-300 hover:border-stone-400 bg-stone-50/60 hover:bg-stone-50 rounded-2xl p-4.5 flex flex-col items-center justify-center text-center cursor-pointer transition-all group"
                  >
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={handleGalleryPhotosUpload}
                    />
                    <div className="w-9 h-9 rounded-full bg-white shadow-2xs border border-stone-200/80 flex items-center justify-center text-stone-500 group-hover:scale-105 transition-transform mb-1.5">
                      <ImageIcon className="w-4 h-4 text-stone-700" />
                    </div>
                    <div className="text-xs font-semibold text-stone-900">
                      {projectGalleryPhotos.length > 0 ? "Add More Gallery Photos" : "Upload Gallery Photos from device"}
                    </div>
                    <div className="text-[11px] text-stone-400 mt-0.5">
                      Select multiple images from your local drive or drag & drop
                    </div>
                  </label>
                </div>
              </div>

              <div className="shrink-0 p-4 sm:p-6 pt-3.5 border-t border-stone-100 flex items-center justify-end gap-2 bg-stone-50/50 rounded-b-3xl">
                <button
                  type="button"
                  onClick={() => {
                    setProjectModalOpen(false);
                    setEditingProject(null);
                  }}
                  className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating || Boolean(uploadingSlot)}
                  className="px-5 py-2 rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-medium text-xs transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {(isMutating || Boolean(uploadingSlot)) && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {uploadingSlot
                      ? `Uploading (${uploadProgress}%)...`
                      : isMutating
                      ? "Saving..."
                      : editingProject
                      ? "Save Changes"
                      : "Publish Project"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: IN-ADMIN PORTFOLIO DETAIL PREVIEW                  */}
      {/* ========================================================= */}
      {viewingProjectDetail && (
        <div
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => setViewingProjectDetail(null)}
        >
          <div
            className="relative bg-white rounded-3xl border border-stone-200/80 shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col my-auto text-stone-900 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Pinned Header */}
            <div className="shrink-0 p-5 sm:p-6 pb-3.5 border-b border-stone-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-stone-900 text-white uppercase tracking-wider">
                  {viewingProjectDetail.categoryTag}
                </span>
                <span className="text-xs text-stone-500 font-normal flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                  <span>{viewingProjectDetail.location}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewingProjectDetail(null)}
                className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {/* Cover Image */}
              <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden bg-stone-100 border border-stone-200/80 shadow-2xs">
                <img
                  src={viewingProjectDetail.image}
                  alt={viewingProjectDetail.title}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Title & Slug Info */}
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
                  {viewingProjectDetail.title}
                </h2>
                <div className="text-xs text-stone-500 mt-1 flex items-center gap-1.5">
                  <span>URL Path:</span>
                  <code className="text-stone-700 bg-stone-100 px-2 py-0.5 rounded text-[11px] font-mono">
                    /portfolio/{viewingProjectDetail.slug}
                  </code>
                </div>
              </div>

              {/* Specs Pill Grid */}
              <div className="grid grid-cols-3 gap-3 bg-stone-50 p-4 rounded-2xl border border-stone-200/60 text-center">
                <div>
                  <div className="text-[10px] text-stone-400 uppercase font-semibold tracking-wider">Area / Scale</div>
                  <div className="text-xs sm:text-sm font-semibold text-stone-900 mt-1 font-mono">{viewingProjectDetail.area || "—"}</div>
                </div>
                <div>
                  <div className="text-[10px] text-stone-400 uppercase font-semibold tracking-wider">Year Completed</div>
                  <div className="text-xs sm:text-sm font-semibold text-stone-900 mt-1 font-mono">{viewingProjectDetail.year || "—"}</div>
                </div>
                <div>
                  <div className="text-[10px] text-stone-400 uppercase font-semibold tracking-wider">Client Type</div>
                  <div className="text-xs sm:text-sm font-semibold text-stone-900 mt-1 truncate">{viewingProjectDetail.client || "—"}</div>
                </div>
              </div>

              {/* Overview / Narrative */}
              {viewingProjectDetail.overview && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-1.5">
                    About This Project
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-600 leading-relaxed bg-stone-50/50 p-4 rounded-2xl border border-stone-200/60 font-normal">
                    {viewingProjectDetail.overview}
                  </p>
                </div>
              )}

              {/* Key Highlights */}
              {viewingProjectDetail.highlights && viewingProjectDetail.highlights.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
                    Key Highlights & Scope
                  </h3>
                  <div className="space-y-2.5 bg-stone-50/50 p-4 rounded-2xl border border-stone-200/60">
                    {viewingProjectDetail.highlights.map((h, i) => (
                      <div key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-stone-700 font-normal">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Gallery Grid */}
              {viewingProjectDetail.gallery && viewingProjectDetail.gallery.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
                    Project Gallery ({viewingProjectDetail.gallery.length} Images)
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {viewingProjectDetail.gallery.map((img, idx) => (
                      <div key={idx} className="aspect-[4/3] rounded-xl overflow-hidden border border-stone-200/80 bg-stone-100 shadow-2xs">
                        <img
                          src={img}
                          alt={`Gallery ${idx + 1}`}
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Pinned Footer */}
            <div className="shrink-0 p-4 sm:p-6 pt-3.5 border-t border-stone-100 flex items-center justify-between bg-stone-50/50 rounded-b-3xl">
              <button
                type="button"
                onClick={() => setViewingProjectDetail(null)}
                className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const p = viewingProjectDetail;
                    setViewingProjectDetail(null);
                    setEditingProject(p);
                    setProjectModalOpen(true);
                  }}
                  className="px-5 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-medium text-xs transition-all shadow-xs cursor-pointer"
                >
                  Edit Project
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* STUDIO SERVICE MODAL (ADD / EDIT)                         */}
      {/* ========================================================= */}
      {studioModalOpen && (
        <div 
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => {
            setStudioModalOpen(false);
            setEditingStudioService(null);
          }}
        >
          <div 
            className="relative bg-white rounded-3xl border border-stone-200/80 shadow-2xl w-full max-w-xl max-h-[85vh] flex flex-col my-auto text-stone-900 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 p-5 sm:p-6 pb-3.5 border-b border-stone-100 flex items-center justify-between">
              <h2 className="text-base font-semibold text-stone-900 tracking-tight">
                {editingStudioService ? "Edit Studio Service" : "Add Studio Service"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setStudioModalOpen(false);
                  setEditingStudioService(null);
                }}
                className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStudioService} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Service Title *
                    </label>
                    <input
                      type="text"
                      name="title"
                      required
                      defaultValue={editingStudioService?.title || ""}
                      placeholder="e.g. Architectural Planning & 3D BIM"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Category Pillar *
                    </label>
                    <select
                      name="category"
                      value={studioModalCategory}
                      onChange={(e) => {
                        const newCat = e.target.value as "DESIGN & ARCHITECTURE" | "BRANDING & CREATIVE" | "DIGITAL & MARKETING";
                        setStudioModalCategory(newCat);
                        if (!editingStudioService) {
                          setStudioPriceGuide(STUDIO_CATEGORY_CONFIGS[newCat].defaultPrice);
                          setStudioIconName(STUDIO_CATEGORY_CONFIGS[newCat].defaultIcon);
                        }
                      }}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-medium cursor-pointer"
                    >
                      <option value="DESIGN & ARCHITECTURE">DESIGN & ARCHITECTURE</option>
                      <option value="BRANDING & CREATIVE">BRANDING & CREATIVE</option>
                      <option value="DIGITAL & MARKETING">DIGITAL & MARKETING</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Badge / Tagline
                    </label>
                    <input
                      type="text"
                      name="badge"
                      defaultValue={editingStudioService?.badge || "STUDIO SPECIAL"}
                      placeholder="e.g. ARCHITECTURE & PLANNING"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-stone-700">
                        Price Guide *
                      </label>
                      <span className="text-[11px] text-stone-400 font-normal">
                        Format: {STUDIO_CATEGORY_CONFIGS[studioModalCategory].formatHint}
                      </span>
                    </div>
                    <input
                      type="text"
                      name="priceGuide"
                      required
                      value={studioPriceGuide}
                      onChange={(e) => setStudioPriceGuide(e.target.value)}
                      placeholder={STUDIO_CATEGORY_CONFIGS[studioModalCategory].placeholder}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-medium"
                    />
                    {/* Quick clickable format pills for easy owner customization */}
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
                      <span className="text-[10px] text-stone-400 shrink-0 uppercase tracking-wider font-semibold">
                        Quick Formats:
                      </span>
                      {STUDIO_CATEGORY_CONFIGS[studioModalCategory].pricePresets.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setStudioPriceGuide(preset)}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] shrink-0 border transition-all cursor-pointer ${
                            studioPriceGuide === preset
                              ? "bg-stone-900 text-white border-stone-900 font-semibold shadow-2xs"
                              : "bg-stone-100 hover:bg-stone-200 text-stone-700 border-stone-200/80"
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Turnaround / Timeline *
                    </label>
                    <input
                      type="text"
                      name="turnaround"
                      required
                      defaultValue={editingStudioService?.turnaround || "2 - 3 Weeks"}
                      placeholder="e.g. 2 - 3 Weeks"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Suggested Icon *
                    </label>
                    <select
                      name="iconName"
                      value={studioIconName}
                      onChange={(e) => setStudioIconName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-medium cursor-pointer"
                    >
                      {STUDIO_CATEGORY_CONFIGS[studioModalCategory].icons.map((ic) => (
                        <option key={ic.name} value={ic.name}>
                          {ic.label}
                        </option>
                      ))}
                      {!STUDIO_CATEGORY_CONFIGS[studioModalCategory].icons.some((i) => i.name === studioIconName) && (
                        <option value={studioIconName}>
                          {studioIconName} (Current)
                        </option>
                      )}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 pt-6">
                    <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                      <input
                        type="checkbox"
                        name="popular"
                        defaultChecked={editingStudioService?.popular || false}
                        className="w-4 h-4 rounded text-stone-900 border-stone-300 focus:ring-0"
                      />
                      <span>Highlight as Popular</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Description *
                  </label>
                  <textarea
                    name="description"
                    rows={2}
                    required
                    defaultValue={editingStudioService?.description || ""}
                    placeholder="Comprehensive description of the service and studio capability..."
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Deliverables (One per line)
                  </label>
                  <textarea
                    name="deliverables"
                    rows={3}
                    defaultValue={editingStudioService?.deliverables?.join("\n") || ""}
                    placeholder="Conceptual Master Plans & Zoning&#10;Photorealistic 3D Visuals & Fly-through&#10;Municipal Approval Drawings"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-mono"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-stone-700">
                      Specifications (Key & Value pairs)
                    </label>
                    <span className="text-[11px] text-stone-400 font-normal">
                      Leave empty if not required
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      name="specLabel"
                      defaultValue={editingStudioService?.specs?.[0]?.label || ""}
                      placeholder="e.g. Scope / Software / Tech Stack"
                      className="px-3 py-2 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none"
                    />
                    <input
                      type="text"
                      name="specValue"
                      defaultValue={editingStudioService?.specs?.[0]?.value || ""}
                      placeholder="e.g. 4K UHD / AutoCAD / Next.js & React"
                      className="px-3 py-2 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      name="specLabel"
                      defaultValue={editingStudioService?.specs?.[1]?.label || ""}
                      placeholder="e.g. Formats / Compliance / Deliverables"
                      className="px-3 py-2 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none"
                    />
                    <input
                      type="text"
                      name="specValue"
                      defaultValue={editingStudioService?.specs?.[1]?.value || ""}
                      placeholder="e.g. PDF, CAD (DWG) / GMC / Master Brand Kit"
                      className="px-3 py-2 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      name="specLabel"
                      defaultValue={editingStudioService?.specs?.[2]?.label || ""}
                      placeholder="e.g. Turnaround / Cadence / Speed"
                      className="px-3 py-2 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none"
                    />
                    <input
                      type="text"
                      name="specValue"
                      defaultValue={editingStudioService?.specs?.[2]?.value || ""}
                      placeholder="e.g. 48 - 72 Hours / 3-4 Posts per Week"
                      className="px-3 py-2 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="shrink-0 p-4 sm:p-6 pt-3 border-t border-stone-100 flex items-center justify-end gap-2 bg-stone-50/50 rounded-b-3xl">
                <button
                  type="button"
                  onClick={() => {
                    setStudioModalOpen(false);
                    setEditingStudioService(null);
                  }}
                  className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-5 py-2 rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-medium text-xs transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {isMutating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isMutating ? "Saving..." : editingStudioService ? "Save Service" : "Add Service"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* BUILD & CIVIL SERVICE MODAL (ADD / EDIT)                 */}
      {/* ========================================================= */}
      {buildModalOpen && (
        <div 
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => {
            setBuildModalOpen(false);
            setEditingBuildService(null);
          }}
        >
          <div 
            className="relative bg-white rounded-3xl border border-stone-200/80 shadow-2xl w-full max-w-xl max-h-[85vh] flex flex-col my-auto text-stone-900 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 p-5 sm:p-6 pb-3.5 border-b border-stone-100 flex items-center justify-between">
              <h2 className="text-base font-semibold text-stone-900 tracking-tight">
                {editingBuildService ? "Edit Build Package" : "Add Build Package"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setBuildModalOpen(false);
                  setEditingBuildService(null);
                }}
                className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBuildService} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Service / Package Title *
                    </label>
                    <input
                      type="text"
                      name="title"
                      required
                      defaultValue={editingBuildService?.title || ""}
                      placeholder="e.g. Turnkey RCC Construction"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Badge / Tagline
                    </label>
                    <input
                      type="text"
                      name="badge"
                      defaultValue={editingBuildService?.badge || "CIVIL EXECUTION"}
                      placeholder="e.g. FOUNDATION TO FINISH"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Price Guide *
                    </label>
                    <input
                      type="text"
                      name="priceGuide"
                      required
                      defaultValue={editingBuildService?.priceGuide || "₹1,850 - ₹2,400 / sq.ft"}
                      placeholder="e.g. ₹1,850 / sq.ft"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Timeline / Turnaround *
                    </label>
                    <input
                      type="text"
                      name="turnaround"
                      required
                      defaultValue={editingBuildService?.turnaround || "6 - 12 Months"}
                      placeholder="e.g. 6 - 12 Months"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Suggested Icon *
                    </label>
                    <select
                      name="iconName"
                      value={buildIconName}
                      onChange={(e) => setBuildIconName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-medium cursor-pointer"
                    >
                      {BUILD_ICON_OPTIONS.map((ic) => (
                        <option key={ic.name} value={ic.name}>
                          {ic.label}
                        </option>
                      ))}
                      {!BUILD_ICON_OPTIONS.some((i) => i.name === buildIconName) && (
                        <option value={buildIconName}>
                          {buildIconName} (Current)
                        </option>
                      )}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 pt-6">
                    <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                      <input
                        type="checkbox"
                        name="popular"
                        defaultChecked={editingBuildService?.popular || false}
                        className="w-4 h-4 rounded text-stone-900 border-stone-300 focus:ring-0"
                      />
                      <span>Highlight as Popular</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Description *
                  </label>
                  <textarea
                    name="description"
                    rows={2}
                    required
                    defaultValue={editingBuildService?.description || ""}
                    placeholder="Detailed scope and engineering specifications..."
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Scope Deliverables (One per line)
                  </label>
                  <textarea
                    name="deliverables"
                    rows={3}
                    defaultValue={editingBuildService?.deliverables?.join("\n") || ""}
                    placeholder="Earthwork excavation & PCC raft foundation&#10;Fe550D TMT Reinforcement & M25 Ready-Mix Concrete&#10;Brick masonry & double-coat exterior plaster"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-mono"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-stone-700">
                      Specifications (Key & Value pairs)
                    </label>
                    <span className="text-[10px] text-stone-400">Optional · Technical Standards</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      name="specLabel"
                      defaultValue={editingBuildService?.specs?.[0]?.label || ""}
                      placeholder="Label: e.g. Compliance, Grade"
                      className="px-3 py-2 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none placeholder:text-stone-400"
                    />
                    <input
                      type="text"
                      name="specValue"
                      defaultValue={editingBuildService?.specs?.[0]?.value || ""}
                      placeholder="Value: e.g. IS 456 / Zone V Seismic"
                      className="px-3 py-2 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none placeholder:text-stone-400"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      name="specLabel"
                      defaultValue={editingBuildService?.specs?.[1]?.label || ""}
                      placeholder="Label: e.g. Materials, Cement Brand"
                      className="px-3 py-2 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none placeholder:text-stone-400"
                    />
                    <input
                      type="text"
                      name="specValue"
                      defaultValue={editingBuildService?.specs?.[1]?.value || ""}
                      placeholder="Value: e.g. Tata Tiscon / Ultratech M25"
                      className="px-3 py-2 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none placeholder:text-stone-400"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      name="specLabel"
                      defaultValue={editingBuildService?.specs?.[2]?.label || ""}
                      placeholder="Label: e.g. Supervision, Warranty"
                      className="px-3 py-2 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none placeholder:text-stone-400"
                    />
                    <input
                      type="text"
                      name="specValue"
                      defaultValue={editingBuildService?.specs?.[2]?.value || ""}
                      placeholder="Value: e.g. Site Engineer On-Duty"
                      className="px-3 py-2 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none placeholder:text-stone-400"
                    />
                  </div>
                </div>
              </div>

              <div className="shrink-0 p-4 sm:p-6 pt-3 border-t border-stone-100 flex items-center justify-end gap-2 bg-stone-50/50 rounded-b-3xl">
                <button
                  type="button"
                  onClick={() => {
                    setBuildModalOpen(false);
                    setEditingBuildService(null);
                  }}
                  className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-5 py-2 rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-medium text-xs transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {isMutating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isMutating ? "Saving..." : editingBuildService ? "Save Package" : "Add Package"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* WHOLESALE MATERIAL MODAL (ADD / EDIT)                     */}
      {/* ========================================================= */}
      {materialModalOpen && (
        <div 
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => {
            setMaterialModalOpen(false);
            setEditingMaterial(null);
          }}
        >
          <div 
            className="relative bg-white rounded-3xl border border-stone-200/80 shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col my-auto text-stone-900 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 p-5 sm:p-6 pb-3.5 border-b border-stone-100 flex items-center justify-between">
              <h2 className="text-base font-semibold text-stone-900 tracking-tight">
                {editingMaterial ? "Edit Material Category" : "Add Material Category"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setMaterialModalOpen(false);
                  setEditingMaterial(null);
                }}
                className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMaterial} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Category Name *
                  </label>
                  <input
                    type="text"
                    name="category"
                    required
                    defaultValue={editingMaterial?.category || ""}
                    placeholder="e.g. Structural Steel (TMT)"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Badge / Grade Tag
                  </label>
                  <input
                    type="text"
                    name="badge"
                    defaultValue={editingMaterial?.badge || "FE 550D EARTHQUAKE REBARS"}
                    placeholder="e.g. FE 550D EARTHQUAKE REBARS"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Partner Brands (Comma or line separated) *
                  </label>
                  <input
                    type="text"
                    name="brands"
                    required
                    defaultValue={editingMaterial?.brands?.join(", ") || ""}
                    placeholder="e.g. Tata Tiscon, Jindal Panther, Sail, Kamdhenu"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Material Specification & Scope *
                  </label>
                  <textarea
                    name="desc"
                    rows={3}
                    required
                    defaultValue={editingMaterial?.desc || ""}
                    placeholder="e.g. Fe 500D & 550D high-ductility earthquake-resistant rebars with certified mill test reports."
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="shrink-0 p-4 sm:p-6 pt-3 border-t border-stone-100 flex items-center justify-end gap-2 bg-stone-50/50 rounded-b-3xl">
                <button
                  type="button"
                  onClick={() => {
                    setMaterialModalOpen(false);
                    setEditingMaterial(null);
                  }}
                  className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-5 py-2 rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-medium text-xs transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {isMutating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isMutating ? "Saving..." : editingMaterial ? "Save Material" : "Add Material"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* STUDIO SERVICE DETAIL PREVIEW MODAL                       */}
      {/* ========================================================= */}
      {viewingStudioService && (
        <div 
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => setViewingStudioService(null)}
        >
          <div 
            className="relative bg-white rounded-3xl border border-stone-200/80 shadow-2xl max-w-lg w-full max-h-[85vh] flex flex-col my-auto text-stone-900 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="shrink-0 p-5 sm:p-6 pb-3 border-b border-stone-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 uppercase">
                  {viewingStudioService.category}
                </span>
                {viewingStudioService.popular && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/60">
                    Popular
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setViewingStudioService(null)}
                className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-xl font-semibold text-stone-900 tracking-tight">
                  {viewingStudioService.title}
                </h2>
                {viewingStudioService.badge && (
                  <div className="text-xs font-medium text-stone-500 mt-0.5">
                    {viewingStudioService.badge}
                  </div>
                )}
              </div>

              {/* Price & Turnaround Box */}
              <div className="p-4 rounded-2xl bg-stone-50/70 border border-stone-200/60 flex items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] text-stone-400 font-normal uppercase tracking-wider block">Price Guide</span>
                  <span className="text-xl font-semibold text-stone-900 tracking-tight">{viewingStudioService.priceGuide}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-stone-400 font-normal uppercase tracking-wider block">Turnaround</span>
                  <span className="text-sm font-semibold text-stone-700">{viewingStudioService.turnaround}</span>
                </div>
              </div>

              {/* Scope Description */}
              <div>
                <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider mb-1.5">Overview & Scope</h3>
                <p className="text-xs text-stone-600 leading-relaxed bg-stone-50/50 p-3.5 rounded-2xl border border-stone-200/60 font-normal">
                  {viewingStudioService.description}
                </p>
              </div>

              {/* Full Deliverables */}
              {viewingStudioService.deliverables && viewingStudioService.deliverables.length > 0 && (
                <div>
                  <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider mb-2">Key Deliverables</h3>
                  <div className="space-y-1.5 bg-stone-50/40 p-3.5 rounded-2xl border border-stone-200/60">
                    {viewingStudioService.deliverables.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs text-stone-700">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Specifications */}
              {viewingStudioService.specs && viewingStudioService.specs.length > 0 && (
                <div>
                  <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider mb-2">Specifications</h3>
                  <div className="grid grid-cols-2 gap-2 bg-stone-50/40 p-3.5 rounded-2xl border border-stone-200/60">
                    {viewingStudioService.specs.map((s, idx) => (
                      <div key={idx} className="text-xs">
                        <div className="text-[10px] text-stone-400 uppercase">{s.label}</div>
                        <div className="text-stone-800 font-medium">{s.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="shrink-0 p-4 sm:p-6 pt-3 border-t border-stone-100 flex items-center justify-end gap-2 bg-stone-50/50 rounded-b-3xl">
              <button
                type="button"
                onClick={() => setViewingStudioService(null)}
                className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const s = viewingStudioService;
                  setViewingStudioService(null);
                  setEditingStudioService(s);
                  setStudioModalOpen(true);
                }}
                className="px-5 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-medium text-xs transition-all shadow-xs cursor-pointer"
              >
                Edit Service
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* BUILD SERVICE DETAIL PREVIEW MODAL                        */}
      {/* ========================================================= */}
      {viewingBuildService && (
        <div 
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => setViewingBuildService(null)}
        >
          <div 
            className="relative bg-white rounded-3xl border border-stone-200/80 shadow-2xl max-w-lg w-full max-h-[85vh] flex flex-col my-auto text-stone-900 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="shrink-0 p-5 sm:p-6 pb-3 border-b border-stone-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 uppercase">
                  Turnkey Civil Package
                </span>
                {viewingBuildService.popular && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/60">
                    Popular
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setViewingBuildService(null)}
                className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-xl font-semibold text-stone-900 tracking-tight">
                  {viewingBuildService.title}
                </h2>
                {viewingBuildService.badge && (
                  <div className="text-xs font-medium text-stone-500 mt-0.5">
                    {viewingBuildService.badge}
                  </div>
                )}
              </div>

              {/* Price & Timeline Box */}
              <div className="p-4 rounded-2xl bg-stone-50/70 border border-stone-200/60 flex items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] text-stone-400 font-normal uppercase tracking-wider block">Price Guide</span>
                  <span className="text-xl font-semibold text-stone-900 tracking-tight">{viewingBuildService.priceGuide}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-stone-400 font-normal uppercase tracking-wider block">Timeline</span>
                  <span className="text-sm font-semibold text-stone-700">{viewingBuildService.turnaround}</span>
                </div>
              </div>

              {/* Scope Description */}
              <div>
                <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider mb-1.5">Engineering Scope & Specifications</h3>
                <p className="text-xs text-stone-600 leading-relaxed bg-stone-50/50 p-3.5 rounded-2xl border border-stone-200/60 font-normal">
                  {viewingBuildService.description}
                </p>
              </div>

              {/* Full Scope Deliverables */}
              {viewingBuildService.deliverables && viewingBuildService.deliverables.length > 0 && (
                <div>
                  <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider mb-2">Scope Deliverables</h3>
                  <div className="space-y-1.5 bg-stone-50/40 p-3.5 rounded-2xl border border-stone-200/60">
                    {viewingBuildService.deliverables.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs text-stone-700">
                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Specifications */}
              {viewingBuildService.specs && viewingBuildService.specs.length > 0 && (
                <div>
                  <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider mb-2">Engineering Compliance</h3>
                  <div className="grid grid-cols-2 gap-2 bg-stone-50/40 p-3.5 rounded-2xl border border-stone-200/60">
                    {viewingBuildService.specs.map((s, idx) => (
                      <div key={idx} className="text-xs">
                        <div className="text-[10px] text-stone-400 uppercase">{s.label}</div>
                        <div className="text-stone-800 font-medium">{s.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="shrink-0 p-4 sm:p-6 pt-3 border-t border-stone-100 flex items-center justify-end gap-2 bg-stone-50/50 rounded-b-3xl">
              <button
                type="button"
                onClick={() => setViewingBuildService(null)}
                className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const s = viewingBuildService;
                  setViewingBuildService(null);
                  setEditingBuildService(s);
                  setBuildModalOpen(true);
                }}
                className="px-5 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-medium text-xs transition-all shadow-xs cursor-pointer"
              >
                Edit Package
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* WHOLESALE MATERIAL DETAIL PREVIEW MODAL                   */}
      {/* ========================================================= */}
      {viewingMaterial && (
        <div 
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => setViewingMaterial(null)}
        >
          <div 
            className="relative bg-white rounded-3xl border border-stone-200/80 shadow-2xl max-w-lg w-full max-h-[85vh] flex flex-col my-auto text-stone-900 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="shrink-0 p-5 sm:p-6 pb-3 border-b border-stone-100 flex items-center justify-between">
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/60 uppercase">
                {viewingMaterial.badge}
              </span>
              <button
                type="button"
                onClick={() => setViewingMaterial(null)}
                className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-xl font-semibold text-stone-900 tracking-tight">
                  {viewingMaterial.category}
                </h2>
                <div className="text-xs text-stone-500 mt-1">
                  Direct factory wholesale material sourcing across North East
                </div>
              </div>

              <div>
                <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider mb-1.5">Material Overview</h3>
                <p className="text-xs text-stone-600 leading-relaxed bg-stone-50/50 p-3.5 rounded-2xl border border-stone-200/60 font-normal">
                  {viewingMaterial.desc}
                </p>
              </div>

              <div>
                <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider mb-2">Partner Mills & Authorized Brands</h3>
                <div className="flex flex-wrap gap-2 bg-stone-50/40 p-3.5 rounded-2xl border border-stone-200/60">
                  {viewingMaterial.brands.map((brand, idx) => (
                    <span
                      key={idx}
                      className="text-xs font-medium px-3 py-1 rounded-full bg-stone-900 text-white shadow-2xs"
                    >
                      {brand}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="shrink-0 p-4 sm:p-6 pt-3 border-t border-stone-100 flex items-center justify-end gap-2 bg-stone-50/50 rounded-b-3xl">
              <button
                type="button"
                onClick={() => setViewingMaterial(null)}
                className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const m = viewingMaterial;
                  setViewingMaterial(null);
                  setEditingMaterial(m);
                  setMaterialModalOpen(true);
                }}
                className="px-5 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-medium text-xs transition-all shadow-xs cursor-pointer"
              >
                Edit Category
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* CREATOR PROFILE DETAIL PREVIEW MODAL                      */}
      {/* ========================================================= */}
      {viewingCreator && (
        <div 
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => setViewingCreator(null)}
        >
          <div 
            className="relative bg-white rounded-3xl border border-stone-200/80 shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col my-auto text-stone-900 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="shrink-0 p-5 sm:p-6 pb-3 border-b border-stone-100 flex items-center justify-between">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700">
                  {viewingCreator.category}
                </span>
                {viewingCreator.verified && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-stone-900 text-white flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Verified Roster
                  </span>
                )}
                <span className="text-[10px] font-mono text-stone-400">
                  {viewingCreator.tier}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewingCreator(null)}
                className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              {/* Profile Card Header */}
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 rounded-2xl overflow-hidden bg-stone-100 shrink-0 border border-stone-200 shadow-2xs">
                  <img
                    src={viewingCreator.avatar}
                    alt={viewingCreator.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl font-bold text-stone-900 tracking-tight">
                    {viewingCreator.name}
                  </h2>
                  <div className="text-xs font-mono text-stone-500 font-medium">
                    {viewingCreator.handle}
                  </div>
                  <div className="text-xs text-red-600 font-medium mt-0.5">
                    {viewingCreator.role}
                  </div>
                </div>
              </div>

              {/* Showcase Media: Video or Photo */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider">
                    Featured Showcase {Boolean(viewingCreator.videoPreviewUrl || isVideoMedia(viewingCreator.featuredImage)) ? "(Video Reel)" : "(Photo Still)"}
                  </h3>
                  <span className="text-[10px] text-stone-400">
                    {viewingCreator.location}
                  </span>
                </div>

                <div className="relative rounded-2xl overflow-hidden bg-stone-950 border border-stone-200 aspect-video sm:aspect-16/9 flex items-center justify-center">
                  {Boolean(viewingCreator.videoPreviewUrl || isVideoMedia(viewingCreator.featuredImage)) ? (
                    <video
                      src={viewingCreator.videoPreviewUrl || viewingCreator.featuredImage}
                      controls
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={viewingCreator.featuredImage || viewingCreator.avatar}
                      alt={viewingCreator.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              </div>

              {/* 4 KPIs Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-2xl bg-stone-50 border border-stone-100">
                  <div className="text-[10px] uppercase font-medium text-stone-400">Reach</div>
                  <div className="text-base font-bold text-stone-900 mt-0.5">{viewingCreator.followersCount}</div>
                </div>
                <div className="p-3 rounded-2xl bg-stone-50 border border-stone-100">
                  <div className="text-[10px] uppercase font-medium text-stone-400">Avg Views</div>
                  <div className="text-base font-bold text-stone-900 mt-0.5">{viewingCreator.avgViews}</div>
                </div>
                <div className="p-3 rounded-2xl bg-red-50/60 border border-red-100">
                  <div className="text-[10px] uppercase font-medium text-red-700">Engagement</div>
                  <div className="text-base font-bold text-red-600 mt-0.5">{viewingCreator.engagementRate}%</div>
                </div>
                <div className="p-3 rounded-2xl bg-stone-50 border border-stone-100">
                  <div className="text-[10px] uppercase font-medium text-stone-400">Turnaround</div>
                  <div className="text-base font-bold text-stone-900 mt-0.5">{viewingCreator.turnaroundDays} Days</div>
                </div>
              </div>

              {/* Bio */}
              {viewingCreator.bio && (
                <div>
                  <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider mb-1.5">Creative Bio</h3>
                  <p className="text-xs text-stone-600 leading-relaxed bg-stone-50/50 p-3.5 rounded-2xl border border-stone-200/60">
                    {viewingCreator.bio}
                  </p>
                </div>
              )}

              {/* Deliverables & Formats */}
              {viewingCreator.formats && viewingCreator.formats.length > 0 && (
                <div>
                  <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider mb-2">Deliverable Formats</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {viewingCreator.formats.map((fmt, i) => (
                      <span key={i} className="text-xs font-medium px-2.5 py-1 rounded-full bg-stone-100 text-stone-700">
                        {fmt}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Past Brands & Tags */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {viewingCreator.pastBrands && viewingCreator.pastBrands.length > 0 && (
                  <div>
                    <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider mb-1.5">Brand Collaborations</h3>
                    <div className="flex flex-wrap gap-1">
                      {viewingCreator.pastBrands.map((b, i) => (
                        <span key={i} className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-stone-100 text-stone-700">
                          {b}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {viewingCreator.tags && viewingCreator.tags.length > 0 && (
                  <div>
                    <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider mb-1.5">Specialties</h3>
                    <div className="flex flex-wrap gap-1">
                      {viewingCreator.tags.map((t, i) => (
                        <span key={i} className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-stone-100 text-stone-600">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Pricing Packages */}
              {viewingCreator.packages && viewingCreator.packages.length > 0 && (
                <div>
                  <h3 className="text-[11px] font-medium text-stone-400 uppercase tracking-wider mb-2">Rate Packages</h3>
                  <div className="space-y-2">
                    {viewingCreator.packages.map((pkg, i) => (
                      <div key={i} className="p-3 rounded-2xl bg-stone-50/60 border border-stone-200/60 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-semibold text-stone-900">{pkg.title}</div>
                          <div className="text-stone-500 text-[11px] mt-0.5">{pkg.deliverables}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold text-stone-900">{pkg.priceEstimate}</div>
                          <div className="text-[10px] text-stone-400">{pkg.turnaround}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="shrink-0 p-4 sm:p-6 pt-3 border-t border-stone-100 flex items-center justify-between gap-2 bg-stone-50/50 rounded-b-3xl">
              <button
                type="button"
                onClick={() => handleDeleteCreator(viewingCreator.id, viewingCreator.name)}
                className="px-3.5 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 font-medium text-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewingCreator(null)}
                  className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const c = viewingCreator;
                    setViewingCreator(null);
                    setEditingCreator(c);
                    setCreatorModalOpen(true);
                  }}
                  className="px-5 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-medium text-xs transition-all shadow-xs cursor-pointer"
                >
                  Edit Profile
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* CREATOR ADD / EDIT MODAL (PHOTO & VIDEO SUPPORTED)         */}
      {/* ========================================================= */}
      {creatorModalOpen && (
        <div 
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => {
            setCreatorModalOpen(false);
            setEditingCreator(null);
            setCreatorAvatar("");
            setCreatorShowcaseMedia("");
          }}
        >
          <div 
            className="relative bg-white rounded-3xl border border-stone-200/80 shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col my-auto text-stone-900 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="shrink-0 p-5 sm:p-6 pb-3.5 border-b border-stone-100 flex items-center justify-between">
              <h2 className="text-base font-semibold text-stone-900 tracking-tight">
                {editingCreator ? "Edit Creator Profile" : "Add New Creator"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setCreatorModalOpen(false);
                  setEditingCreator(null);
                  setCreatorAvatar("");
                  setCreatorShowcaseMedia("");
                }}
                className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSaveCreator} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
                
                {/* 1. Basic Identity */}
                <div className="space-y-3.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400">1. Creator Identity</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        name="name"
                        required
                        defaultValue={editingCreator?.name || ""}
                        placeholder="e.g. Kai Vance"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Handle / Social Tag *
                      </label>
                      <input
                        type="text"
                        name="handle"
                        required
                        defaultValue={editingCreator?.handle || ""}
                        placeholder="e.g. @kaivance.raw"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-mono"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Specialty Role / Headline *
                      </label>
                      <input
                        type="text"
                        name="role"
                        required
                        defaultValue={editingCreator?.role || ""}
                        placeholder="e.g. Cinematic Fashion & Visual Storyteller"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Category *
                      </label>
                      <select
                        name="category"
                        defaultValue={editingCreator?.category || "High Fashion & Luxury"}
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-medium cursor-pointer"
                      >
                        {CREATOR_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Reach Tier *
                      </label>
                      <select
                        name="tier"
                        defaultValue={editingCreator?.tier || "Prime (100K-500K)"}
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none font-medium cursor-pointer"
                      >
                        {CREATOR_REACH_TIERS.map((tier) => (
                          <option key={tier} value={tier}>
                            {tier}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Base Location
                      </label>
                      <input
                        type="text"
                        name="location"
                        defaultValue={editingCreator?.location || ""}
                        placeholder="e.g. Guwahati • London"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-4 pt-3">
                      <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                        <input
                          type="checkbox"
                          name="verified"
                          defaultChecked={editingCreator ? editingCreator.verified : true}
                          className="w-4 h-4 rounded text-stone-900 border-stone-300 focus:ring-0"
                        />
                        <span>Verified Vetted Creator</span>
                      </label>

                      <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                        <input
                          type="checkbox"
                          name="featuredInHero"
                          defaultChecked={editingCreator?.featuredInHero || false}
                          className="w-4 h-4 rounded text-stone-900 border-stone-300 focus:ring-0"
                        />
                        <span>Highlight in Hero</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* 2. Media Suite: Photo & Video Supported */}
                <div className="space-y-3.5 pt-4 border-t border-stone-100">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400">2. Media & Showreel (Photo & Video Supported)</h3>
                  </div>

                  {/* Profile Avatar */}
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1.5">
                      Profile Avatar / Headshot
                    </label>
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full overflow-hidden bg-stone-100 shrink-0 border border-stone-200 flex items-center justify-center">
                        {creatorAvatar ? (
                          <img src={creatorAvatar} alt="Avatar preview" className="w-full h-full object-cover" />
                        ) : editingCreator?.avatar ? (
                          <img src={editingCreator.avatar} alt="Avatar preview" className="w-full h-full object-cover" />
                        ) : (
                          <ImageIcon className="w-5 h-5 text-stone-300" />
                        )}
                      </div>
                      <div className="flex-1 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <label className="px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5">
                            <UploadCloud className="w-3.5 h-3.5" />
                            <span>Upload Avatar Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleCreatorAvatarUpload}
                              className="hidden"
                            />
                          </label>
                          {creatorAvatar && (
                            <button
                              type="button"
                              onClick={() => setCreatorAvatar("")}
                              className="text-[11px] text-rose-600 hover:underline"
                            >
                              Reset
                            </button>
                          )}
                        </div>
                        <input
                          type="url"
                          name="avatarUrl"
                          defaultValue={editingCreator?.avatar || ""}
                          placeholder="Or paste avatar image URL (https://...)"
                          className="w-full px-3 py-1.5 rounded-xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Featured Showcase Media: Photo or Video Toggle */}
                  <div className="p-4 rounded-2xl bg-stone-50/60 border border-stone-200/80 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-stone-800">
                        Featured Showcase Media (Image or Video)
                      </label>

                      {/* Mode Segmented Controls */}
                      <div className="inline-flex items-center p-0.5 bg-stone-200/60 rounded-full text-[11px]">
                        <button
                          type="button"
                          onClick={() => setCreatorMediaType("image")}
                          className={`px-3 py-1 rounded-full font-medium transition-all cursor-pointer ${
                            creatorMediaType === "image"
                              ? "bg-white text-stone-900 shadow-xs"
                              : "text-stone-600 hover:text-stone-900"
                          }`}
                        >
                          Photo / Stills
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreatorMediaType("video")}
                          className={`px-3 py-1 rounded-full font-medium transition-all cursor-pointer flex items-center gap-1 ${
                            creatorMediaType === "video"
                              ? "bg-red-600 text-white shadow-xs"
                              : "text-stone-600 hover:text-stone-900"
                          }`}
                        >
                          <Play className="w-2.5 h-2.5 fill-current" />
                          <span>Video / Reel</span>
                        </button>
                      </div>
                    </div>

                    {/* Preview Area */}
                    {creatorShowcaseMedia ? (
                      <div className="relative rounded-2xl overflow-hidden border border-stone-200 bg-black group">
                        <div className="relative h-44 w-full flex items-center justify-center">
                          {creatorMediaType === "video" || isVideoMedia(creatorShowcaseMedia) ? (
                            <video
                              src={creatorShowcaseMedia}
                              controls
                              autoPlay
                              muted
                              loop
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <img
                              src={creatorShowcaseMedia}
                              alt="Showcase preview"
                              className="w-full h-full object-cover"
                            />
                          )}
                          <div className="absolute top-2 right-2 flex items-center gap-1.5">
                            <label className="px-3 py-1 rounded-full bg-white/90 backdrop-blur-xs text-stone-900 text-xs font-semibold shadow-md hover:bg-white cursor-pointer transition-all flex items-center gap-1">
                              <UploadCloud className="w-3 h-3" />
                              <span>Replace</span>
                              <input
                                type="file"
                                accept={creatorMediaType === "video" ? "video/*" : "image/*"}
                                onChange={handleCreatorMediaUpload}
                                className="hidden"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => setCreatorShowcaseMedia("")}
                              className="p-1 rounded-full bg-rose-600 text-white shadow-md hover:bg-rose-700 cursor-pointer transition-all"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="p-2.5 bg-stone-50 border-t border-stone-100 flex items-center justify-between text-[11px]">
                          <span className="flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            {creatorMediaType === "video" || isVideoMedia(creatorShowcaseMedia) ? "Video Reel Ready" : "Photo Stills Ready"}
                          </span>
                        </div>
                      </div>
                    ) : (
                      /* Upload Dropzone */
                      <div
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={handleCreatorMediaDrop}
                        className="p-5 border-2 border-dashed border-stone-200 hover:border-stone-400 rounded-2xl text-center space-y-2 bg-white transition-colors"
                      >
                        <div className="w-10 h-10 rounded-full bg-stone-100 text-stone-500 mx-auto flex items-center justify-center">
                          {creatorMediaType === "video" ? (
                            <Play className="w-5 h-5 ml-0.5 fill-current text-red-600" />
                          ) : (
                            <UploadCloud className="w-5 h-5 text-stone-600" />
                          )}
                        </div>
                        <div className="text-xs text-stone-700 font-medium">
                          Upload local {creatorMediaType === "video" ? "4K Video Reel (.mp4, .webm, .mov)" : "High-Res Photo (.jpg, .png, .webp)"}
                        </div>
                        <p className="text-[11px] text-stone-400">
                          Drag and drop or select file directly from your computer
                        </p>
                        <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium cursor-pointer transition-colors shadow-xs">
                          <UploadCloud className="w-3.5 h-3.5" />
                          <span>Browse {creatorMediaType === "video" ? "Video Reel" : "Photo"}</span>
                          <input
                            type="file"
                            accept={creatorMediaType === "video" ? "video/*" : "image/*"}
                            onChange={handleCreatorMediaUpload}
                            className="hidden"
                          />
                        </label>
                      </div>
                    )}

                    <div>
                      <input
                        type="text"
                        name="showcaseMediaUrl"
                        defaultValue={editingCreator?.videoPreviewUrl || editingCreator?.featuredImage || ""}
                        placeholder="Or enter direct URL (e.g. https://... or /videos/reel.mp4)"
                        className="w-full px-3.5 py-2 rounded-xl bg-white border border-stone-200 text-stone-900 text-xs focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Performance & Commercials */}
                <div className="space-y-3.5 pt-4 border-t border-stone-100">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400">3. Metrics & Commercials</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Followers / Reach *
                      </label>
                      <input
                        type="text"
                        name="followersCount"
                        required
                        defaultValue={editingCreator?.followersCount || "450K"}
                        placeholder="e.g. 890K"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Average Views *
                      </label>
                      <input
                        type="text"
                        name="avgViews"
                        required
                        defaultValue={editingCreator?.avgViews || "180K"}
                        placeholder="e.g. 450K"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Engagement Rate (%) *
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        name="engagementRate"
                        required
                        defaultValue={editingCreator?.engagementRate || 5.8}
                        placeholder="e.g. 6.4"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Starting Commercial Rate *
                      </label>
                      <input
                        type="text"
                        name="startingRate"
                        required
                        defaultValue={editingCreator?.startingRate || "₹25,000"}
                        placeholder="e.g. ₹25,000 or $1,800"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Turnaround SLA (Days) *
                      </label>
                      <input
                        type="number"
                        name="turnaroundDays"
                        required
                        defaultValue={editingCreator?.turnaroundDays || 3}
                        placeholder="e.g. 3"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. Deliverable Formats */}
                <div className="space-y-2 pt-4 border-t border-stone-100">
                  <label className="block text-xs font-medium text-stone-700">
                    Deliverable Formats
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CREATOR_DELIVERABLES.map((fmt) => (
                      <label key={fmt} className="flex items-center gap-2 p-2 rounded-xl bg-stone-50/80 border border-stone-200/70 text-xs text-stone-700 cursor-pointer hover:bg-stone-100">
                        <input
                          type="checkbox"
                          name="formats"
                          value={fmt}
                          defaultChecked={editingCreator?.formats?.includes(fmt) ?? true}
                          className="w-4 h-4 rounded text-stone-900 border-stone-300"
                        />
                        <span>{fmt}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* 5. Creative Bio */}
                <div className="pt-4 border-t border-stone-100">
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Creative Bio & Aesthetic Manifesto
                  </label>
                  <textarea
                    name="bio"
                    rows={3}
                    defaultValue={editingCreator?.bio || ""}
                    placeholder="Describe the creator's signature visual style, storytelling focus, and commercial aesthetics..."
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none leading-relaxed"
                  />
                </div>

                {/* 6. Past Brands & Specialties */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-4 border-t border-stone-100">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Past Brand Collaborations (Comma separated)
                    </label>
                    <input
                      type="text"
                      name="pastBrands"
                      defaultValue={editingCreator?.pastBrands?.join(", ") || ""}
                      placeholder="e.g. Prada, Balenciaga, Gentle Monster, Sony"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Specialty Tags (Comma separated)
                    </label>
                    <input
                      type="text"
                      name="tags"
                      defaultValue={editingCreator?.tags?.join(", ") || ""}
                      placeholder="e.g. Luxury, Cinematography, Reels, Direction"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50/80 border border-stone-200/80 text-stone-900 text-xs focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* 7. Commercial Packages (Optional — Supports All Existing & New Packages) */}
                <div className="space-y-3 pt-4 border-t border-stone-100">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-stone-700">
                      Rate Packages ({creatorDraftPackages.length})
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setCreatorDraftPackages((prev) => [
                          ...prev,
                          { title: "", deliverables: "", priceEstimate: "", turnaround: "" },
                        ])
                      }
                      className="px-2.5 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Package</span>
                    </button>
                  </div>

                  {creatorDraftPackages.length === 0 ? (
                    <p className="text-[11px] text-stone-400 italic">No packages configured. Click &ldquo;Add Package&rdquo; to add one.</p>
                  ) : (
                    creatorDraftPackages.map((pkg, idx) => (
                      <div key={idx} className="p-3.5 rounded-2xl bg-stone-50/70 border border-stone-200/70 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="text-[11px] font-semibold text-stone-600">Package {idx + 1}</div>
                          <button
                            type="button"
                            onClick={() =>
                              setCreatorDraftPackages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[11px] text-stone-400 hover:text-rose-600 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={pkg.title}
                            onChange={(e) =>
                              setCreatorDraftPackages((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                              )
                            }
                            placeholder="Title: e.g. Dedicated 4K Reel"
                            className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={pkg.deliverables}
                            onChange={(e) =>
                              setCreatorDraftPackages((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, deliverables: e.target.value } : item))
                              )
                            }
                            placeholder="Deliverables: e.g. 1x 4K Reel + 2x Stories"
                            className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={pkg.priceEstimate}
                            onChange={(e) =>
                              setCreatorDraftPackages((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, priceEstimate: e.target.value } : item))
                              )
                            }
                            placeholder="Price: e.g. ₹25,000"
                            className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={pkg.turnaround}
                            onChange={(e) =>
                              setCreatorDraftPackages((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, turnaround: e.target.value } : item))
                              )
                            }
                            placeholder="Turnaround: e.g. 3 Days"
                            className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none"
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* 8. Demographics, Top Locations & Case Studies (Optional) */}
                <div className="space-y-3 pt-4 border-t border-stone-100">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-stone-700">
                      Audience Demographics
                    </label>
                    <span className="text-[10px] text-stone-400">Optional · Data Insights</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      name="ageGroup"
                      defaultValue={editingCreator?.demographics?.ageGroup || ""}
                      placeholder="Age Split: e.g. 78% 18–34"
                      className="px-3 py-2 rounded-xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none"
                    />
                    <input
                      type="text"
                      name="genderSplit"
                      defaultValue={editingCreator?.demographics?.genderSplit || ""}
                      placeholder="Gender: e.g. 52% M / 48% F"
                      className="px-3 py-2 rounded-xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none"
                    />
                  </div>

                  {/* Top Audience Locations */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-stone-600">
                        Top Audience Locations ({creatorDraftTopLocations.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCreatorDraftTopLocations((prev) => [...prev, { name: "", percentage: 0 }])
                        }
                        className="px-2.5 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Location</span>
                      </button>
                    </div>
                    {creatorDraftTopLocations.map((loc, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={loc.name}
                          onChange={(e) =>
                            setCreatorDraftTopLocations((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                            )
                          }
                          placeholder="Location: e.g. India"
                          className="col-span-7 px-3 py-2 rounded-xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none"
                        />
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={loc.percentage}
                          onChange={(e) =>
                            setCreatorDraftTopLocations((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, percentage: Number(e.target.value) || 0 } : item
                              )
                            )
                          }
                          placeholder="%"
                          className="col-span-3 px-3 py-2 rounded-xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setCreatorDraftTopLocations((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="col-span-2 text-[11px] text-stone-400 hover:text-rose-600 cursor-pointer text-right"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Case Studies */}
                  <div className="space-y-2 pt-2 border-t border-stone-100">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-stone-600">
                        Featured Case Studies ({creatorDraftCaseStudies.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCreatorDraftCaseStudies((prev) => [
                            ...prev,
                            { brand: "", campaign: "", metric: "", thumbnail: "" },
                          ])
                        }
                        className="px-2.5 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Case Study</span>
                      </button>
                    </div>
                    {creatorDraftCaseStudies.map((cs, idx) => (
                      <div key={idx} className="p-3 rounded-2xl bg-stone-50/70 border border-stone-200/70 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-stone-600">Case Study {idx + 1}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setCreatorDraftCaseStudies((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[11px] text-stone-400 hover:text-rose-600 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={cs.brand}
                            onChange={(e) =>
                              setCreatorDraftCaseStudies((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, brand: e.target.value } : item))
                              )
                            }
                            placeholder="Brand: e.g. Balenciaga"
                            className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={cs.campaign}
                            onChange={(e) =>
                              setCreatorDraftCaseStudies((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, campaign: e.target.value } : item))
                              )
                            }
                            placeholder="Campaign Title"
                            className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={cs.metric}
                            onChange={(e) =>
                              setCreatorDraftCaseStudies((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, metric: e.target.value } : item))
                              )
                            }
                            placeholder="Metric: e.g. 2.8M Views • 6.4x ROAS"
                            className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none"
                          />
                        </div>
                        <input
                          type="text"
                          value={cs.thumbnail}
                          onChange={(e) =>
                            setCreatorDraftCaseStudies((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, thumbnail: e.target.value } : item))
                            )
                          }
                          placeholder="Thumbnail URL or path (leave blank to default to creator avatar)"
                          className="w-full px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-[11px] text-stone-700 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>

              </div>

              {/* Form Footer */}
              <div className="shrink-0 p-4 sm:p-6 pt-3 border-t border-stone-100 flex items-center justify-end gap-2 bg-stone-50/50 rounded-b-3xl">
                <button
                  type="button"
                  onClick={() => {
                    setCreatorModalOpen(false);
                    setEditingCreator(null);
                    setCreatorAvatar("");
                    setCreatorShowcaseMedia("");
                  }}
                  className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating || Boolean(uploadingSlot)}
                  className="px-5 py-2 rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-medium text-xs transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {(isMutating || Boolean(uploadingSlot)) && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {uploadingSlot
                      ? `Uploading (${uploadProgress}%)...`
                      : isMutating
                      ? "Saving..."
                      : editingCreator
                      ? "Update Creator"
                      : "Add Creator to Roster"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* MODAL: STAY & PROPERTY DETAIL PREVIEW                  */}
      {/* ======================================================= */}
      {viewingStayProperty && (
        <div
          onClick={() => setViewingStayProperty(null)}
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-stone-200/80 overflow-hidden animate-in zoom-in-95 duration-150"
          >
            {/* Header */}
            <div className="shrink-0 p-4 sm:p-5 border-b border-stone-100 flex items-center justify-between bg-stone-50/50">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
                <span className="text-xs font-semibold text-stone-900 uppercase tracking-wider font-mono">
                  {viewingStayProperty.kind === "rental" ? "Rental Property Preview" : "Hotel & Villa Preview"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewingStayProperty(null)}
                className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
              {/* Cover Image & Badges */}
              <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden bg-stone-900">
                <img
                  src={viewingStayProperty.item.image}
                  alt={viewingStayProperty.item.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3">
                  <span className="px-3 py-1 rounded-full bg-stone-950/80 backdrop-blur-md text-[11px] font-bold tracking-wider text-white uppercase font-mono shadow-sm">
                    {viewingStayProperty.kind === "rental"
                      ? (viewingStayProperty.item as RentalProperty).propertyType
                      : (viewingStayProperty.item as StayProperty).category}
                  </span>
                </div>
                <div className="absolute bottom-3 left-3 right-3 bg-gradient-to-t from-stone-950/85 via-stone-950/50 to-transparent p-3 sm:p-4 rounded-xl text-white">
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-[10px] text-white font-medium mb-1">
                    <MapPin className="w-3 h-3 text-white shrink-0" />
                    <span>
                      {viewingStayProperty.kind === "rental"
                        ? (viewingStayProperty.item as RentalProperty).locality
                        : (viewingStayProperty.item as StayProperty).location}
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-white leading-tight">
                    {viewingStayProperty.item.title}
                  </h2>
                </div>
              </div>

              {/* Specs Metric Grid */}
              {viewingStayProperty.kind === "rental" ? (
                (() => {
                  const r = viewingStayProperty.item as RentalProperty;
                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-stone-50/70 p-3.5 rounded-2xl border border-stone-200/80 text-center">
                      <div>
                        <div className="text-[10px] text-stone-500 uppercase font-mono">Monthly Rent</div>
                        <div className="text-sm font-bold text-stone-900 mt-0.5 font-mono">₹{r.monthlyRent.toLocaleString()}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-stone-500 uppercase font-mono">Deposit</div>
                        <div className="text-sm font-bold text-stone-900 mt-0.5 font-mono">₹{r.securityDeposit.toLocaleString()}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-stone-500 uppercase font-mono">Carpet Area</div>
                        <div className="text-sm font-bold text-stone-900 mt-0.5">{r.carpetAreaSqFt} sq.ft</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-stone-500 uppercase font-mono">Bedrooms</div>
                        <div className="text-sm font-bold text-stone-900 mt-0.5">{r.bedrooms} BHK &bull; {r.bathrooms} Bath</div>
                      </div>
                    </div>
                  );
                })()
              ) : (
                (() => {
                  const h = viewingStayProperty.item as StayProperty;
                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-stone-50/70 p-3.5 rounded-2xl border border-stone-200/80 text-center">
                      <div>
                        <div className="text-[10px] text-stone-500 uppercase font-mono">Nightly Tariff</div>
                        <div className="text-sm font-bold text-stone-900 mt-0.5 font-mono">₹{h.pricePerNight.toLocaleString()}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-stone-500 uppercase font-mono">Rating</div>
                        <div className="text-sm font-bold text-stone-900 mt-0.5 flex items-center justify-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span>{h.rating} ({h.reviewsCount})</span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-stone-500 uppercase font-mono">Guest Capacity</div>
                        <div className="text-sm font-bold text-stone-900 mt-0.5">{h.guests} Guests</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-stone-500 uppercase font-mono">Bed & Bath</div>
                        <div className="text-sm font-bold text-stone-900 mt-0.5">{h.bedrooms} Bed &bull; {h.bathrooms} Bath</div>
                      </div>
                    </div>
                  );
                })()
              )}

              {/* Description */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-900 font-mono">
                  Description & Overview
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {viewingStayProperty.item.description}
                </p>
              </div>

              {/* Amenities */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-900 font-mono">
                  Features & Amenities
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {viewingStayProperty.item.amenities.map((amenity, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-stone-700 bg-stone-50 p-2 rounded-xl border border-stone-100">
                      <CheckCircle2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>{amenity}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="shrink-0 p-4 border-t border-stone-100 flex items-center justify-between bg-stone-50/50">
              <button
                type="button"
                onClick={() => setViewingStayProperty(null)}
                className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
              >
                Close
              </button>

              <button
                type="button"
                onClick={() => {
                  const toEdit = viewingStayProperty;
                  setViewingStayProperty(null);
                  setEditingStayProperty(toEdit);
                  setStayModalType(toEdit.kind);
                  setStayPhoto(toEdit.item.image || "");
                  setStayModalOpen(true);
                }}
                className="px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-medium text-xs transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <Pencil className="w-3 h-3" />
                <span>Edit Property</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* MODAL: ADD / EDIT STAY OR RENTAL PROPERTY               */}
      {/* ======================================================= */}
      {stayModalOpen && (
        <div
          onClick={() => {
            setStayModalOpen(false);
            setEditingStayProperty(null);
            setStayPhoto("");
          }}
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-stone-200/80 overflow-hidden animate-in zoom-in-95 duration-150"
          >
            {/* Modal Header */}
            <div className="shrink-0 p-4 sm:p-5 border-b border-stone-100 bg-stone-50/50 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base sm:text-lg font-semibold text-stone-900">
                    {editingStayProperty ? "Edit Property Listing" : "Add New Property"}
                  </h2>
                  <p className="text-xs text-stone-500">
                    Switch property type below to configure rental or vacation stay fields
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStayModalOpen(false);
                    setEditingStayProperty(null);
                    setStayPhoto("");
                  }}
                  className="p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Top Segmented Selector: Rentals vs Hotels & Villas */}
              <div className="grid grid-cols-2 gap-1.5 bg-stone-200/60 p-1 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setStayModalType("rental")}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    stayModalType === "rental"
                      ? "bg-white text-stone-900 shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <HomeIcon className="w-3.5 h-3.5 text-stone-700" />
                  <span>🏡 Rental Property (Monthly)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStayModalType("hotel")}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    stayModalType === "hotel"
                      ? "bg-white text-stone-900 shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <Hotel className="w-3.5 h-3.5 text-rose-600" />
                  <span>🏨 Hotel / Luxury Villa (Nightly)</span>
                </button>
              </div>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleSaveStayProperty} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {/* 1. Property Photo Upload */}
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-stone-700">
                    Property Photo (Upload or URL) *
                  </label>

                  {stayPhoto ? (
                    <div className="relative rounded-2xl overflow-hidden border border-stone-200 bg-stone-100 aspect-[16/9] max-h-48">
                      <img src={stayPhoto} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setStayPhoto("")}
                        className="absolute top-2 right-2 p-1.5 rounded-full bg-stone-900/80 text-white hover:bg-stone-900 transition-colors cursor-pointer"
                        title="Remove photo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={handleStayPhotoDrop}
                      className="border-2 border-dashed border-stone-200 hover:border-stone-400 rounded-2xl p-4 text-center bg-stone-50/50 hover:bg-stone-50 transition-all cursor-pointer relative"
                    >
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleStayPhotoUpload}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                      <UploadCloud className="w-7 h-7 text-stone-400 mx-auto mb-1" />
                      <p className="text-xs font-medium text-stone-700">Drop local photo here or click to browse</p>
                      <p className="text-[10px] text-stone-400 mt-0.5">Supports PNG, JPG, WebP from your device</p>
                    </div>
                  )}

                  <input
                    type="url"
                    name="imageUrl"
                    defaultValue={editingStayProperty?.item.image || ""}
                    placeholder="Or enter direct image URL (https://...)"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-400"
                  />
                </div>

                {/* 2. Common: Title & City */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Property Title *</label>
                    <input
                      type="text"
                      name="title"
                      required
                      defaultValue={editingStayProperty?.item.title || ""}
                      placeholder={stayModalType === "rental" ? "e.g. Luxury 3 BHK High-Rise Flat" : "e.g. Kaziranga Eco Luxury Villa"}
                      className="w-full px-3 py-2 rounded-xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">City / District *</label>
                    <input
                      type="text"
                      name="city"
                      required
                      defaultValue={editingStayProperty?.item.city || "Guwahati"}
                      placeholder="e.g. Guwahati, Shillong"
                      className="w-full px-3 py-2 rounded-xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-400"
                    />
                  </div>
                </div>

                {/* 3. DYNAMIC FIELDS ACCORDING TO TYPE */}
                {stayModalType === "rental" ? (
                  /* RENTAL FIELDS */
                  <div className="p-3.5 rounded-2xl bg-stone-50/70 border border-stone-200/70 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                        <HomeIcon className="w-3.5 h-3.5 text-stone-600" />
                        <span>Rental Specific Details</span>
                      </span>
                      <span className="text-[10px] text-stone-400">Monthly Lease Scheme</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-stone-700">Locality / Landmark *</label>
                        <input
                          type="text"
                          name="locality"
                          required
                          defaultValue={
                            editingStayProperty && editingStayProperty.kind === "rental"
                              ? (editingStayProperty.item as RentalProperty).locality
                              : ""
                          }
                          placeholder="e.g. GS Road, Guwahati"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-stone-700">Property Type *</label>
                        <input
                          type="text"
                          name="propertyType"
                          required
                          defaultValue={
                            editingStayProperty && editingStayProperty.kind === "rental"
                              ? (editingStayProperty.item as RentalProperty).propertyType
                              : "3 BHK Apartment"
                          }
                          placeholder="e.g. 3 BHK Apartment, 2 BHK Builder Floor"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-stone-700">Monthly Rent (₹) *</label>
                        <input
                          type="number"
                          name="monthlyRent"
                          required
                          defaultValue={
                            editingStayProperty && editingStayProperty.kind === "rental"
                              ? (editingStayProperty.item as RentalProperty).monthlyRent
                              : 25000
                          }
                          placeholder="₹ / month"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-stone-700">Security Deposit (₹)</label>
                        <input
                          type="number"
                          name="securityDeposit"
                          defaultValue={
                            editingStayProperty && editingStayProperty.kind === "rental"
                              ? (editingStayProperty.item as RentalProperty).securityDeposit
                              : 50000
                          }
                          placeholder="Deposit ₹"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-stone-700">Carpet Area (sq.ft)</label>
                        <input
                          type="number"
                          name="carpetAreaSqFt"
                          defaultValue={
                            editingStayProperty && editingStayProperty.kind === "rental"
                              ? (editingStayProperty.item as RentalProperty).carpetAreaSqFt
                              : 1400
                          }
                          placeholder="e.g. 1400"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-stone-700">Furnishing Status</label>
                      <select
                        name="furnishing"
                        value={stayFurnishing}
                        onChange={(e) => setStayFurnishing(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400"
                      >
                        <option value="Fully Furnished">Fully Furnished</option>
                        <option value="Semi-Furnished">Semi-Furnished</option>
                        <option value="Unfurnished">Unfurnished</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  /* HOTEL / VILLA FIELDS */
                  <div className="p-3.5 rounded-2xl bg-stone-50/70 border border-stone-200/70 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                        <Hotel className="w-3.5 h-3.5 text-rose-600" />
                        <span>Hotel & Vacation Stay Details</span>
                      </span>
                      <span className="text-[10px] text-stone-400">Nightly Guest Tariff</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-stone-700">Full Location / Address *</label>
                        <input
                          type="text"
                          name="location"
                          required
                          defaultValue={
                            editingStayProperty && editingStayProperty.kind === "hotel"
                              ? (editingStayProperty.item as StayProperty).location
                              : ""
                          }
                          placeholder="e.g. Kaziranga Border, Upper Shillong"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-stone-700">Category *</label>
                        <select
                          name="category"
                          value={stayCategory}
                          onChange={(e) => setStayCategory(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400"
                        >
                          <option value="Vacation Home">Vacation Home</option>
                          <option value="Boutique Hotel">Boutique Hotel</option>
                          <option value="Architectural Homestay">Architectural Homestay</option>
                          <option value="Luxury Villa">Luxury Villa</option>
                          <option value="Eco Resort">Eco Resort</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-stone-700">Tariff (₹ / night) *</label>
                        <input
                          type="number"
                          name="pricePerNight"
                          required
                          defaultValue={
                            editingStayProperty && editingStayProperty.kind === "hotel"
                              ? (editingStayProperty.item as StayProperty).pricePerNight
                              : 6500
                          }
                          placeholder="₹ / night"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-stone-700">Guests Capacity</label>
                        <input
                          type="number"
                          name="guests"
                          defaultValue={
                            editingStayProperty && editingStayProperty.kind === "hotel"
                              ? (editingStayProperty.item as StayProperty).guests
                              : 6
                          }
                          placeholder="e.g. 6"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-stone-700">Rating (★)</label>
                        <input
                          type="number"
                          step="0.01"
                          name="rating"
                          defaultValue={
                            editingStayProperty && editingStayProperty.kind === "hotel"
                              ? (editingStayProperty.item as StayProperty).rating
                              : 4.9
                          }
                          placeholder="e.g. 4.9"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-stone-700">Reviews Count</label>
                        <input
                          type="number"
                          name="reviewsCount"
                          defaultValue={
                            editingStayProperty && editingStayProperty.kind === "hotel"
                              ? (editingStayProperty.item as StayProperty).reviewsCount
                              : 36
                          }
                          placeholder="e.g. 36"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-stone-700">Tag / Badge</label>
                      <input
                        type="text"
                        name="tag"
                        defaultValue={
                          editingStayProperty && editingStayProperty.kind === "hotel"
                            ? (editingStayProperty.item as StayProperty).tag
                            : "FEATURED STAY"
                        }
                        placeholder="e.g. FEATURED STAY, POPULAR, RIVER VIEW, HILL VIEW"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-400"
                      />
                    </div>
                  </div>
                )}

                {/* 4. Bedrooms & Bathrooms */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Bedrooms Count *</label>
                    <input
                      type="number"
                      name="bedrooms"
                      required
                      defaultValue={editingStayProperty?.item.bedrooms || 2}
                      placeholder="e.g. 2"
                      className="w-full px-3 py-2 rounded-xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-stone-700">Bathrooms Count *</label>
                    <input
                      type="number"
                      name="bathrooms"
                      required
                      defaultValue={editingStayProperty?.item.bathrooms || 2}
                      placeholder="e.g. 2"
                      className="w-full px-3 py-2 rounded-xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-400"
                    />
                  </div>
                </div>

                {/* 5. Amenities */}
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-stone-700">
                    Amenities & Features (Comma separated)
                  </label>
                  <input
                    type="text"
                    name="amenities"
                    defaultValue={editingStayProperty?.item.amenities.join(", ") || ""}
                    placeholder="e.g. 24/7 Power Backup, Covered Car Parking, High-speed WiFi"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-400"
                  />
                  {/* Quick Amenities Suggestion Chips */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <span className="text-[10px] text-stone-400 mr-1 self-center">Quick suggestions:</span>
                    {(stayModalType === "rental"
                      ? ["Covered Car Parking", "24/7 Power Backup", "Gated Security", "Modular Kitchen", "High-speed Elevator", "WiFi Ready", "Balcony View"]
                      : ["Scenic Hill Views", "Infinity Pool", "Private Chef", "High-speed WiFi", "Bonfire & BBQ", "Breakfast Included", "Heated Jacuzzi"]
                    ).map((sugg) => (
                      <button
                        key={sugg}
                        type="button"
                        onClick={(e) => {
                          const form = (e.target as HTMLElement).closest("form");
                          const input = form?.querySelector<HTMLInputElement>("input[name='amenities']");
                          if (input) {
                            const cur = input.value.trim();
                            if (!cur.includes(sugg)) {
                              input.value = cur ? `${cur}, ${sugg}` : sugg;
                            }
                          }
                        }}
                        className="px-2 py-0.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-[10px] text-stone-600 transition-colors cursor-pointer"
                      >
                        + {sugg}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 6. Description */}
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-stone-700">Full Description *</label>
                  <textarea
                    name="description"
                    rows={3}
                    required
                    defaultValue={editingStayProperty?.item.description || ""}
                    placeholder="Describe property highlights, architectural quality, furnishings, surroundings..."
                    className="w-full px-3 py-2 rounded-xl bg-stone-50/80 border border-stone-200/80 text-xs text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-stone-400 resize-none"
                  />
                </div>
              </div>

              {/* Form Footer */}
              <div className="shrink-0 p-4 sm:p-5 border-t border-stone-100 flex items-center justify-end gap-2 bg-stone-50/50 rounded-b-3xl">
                <button
                  type="button"
                  onClick={() => {
                    setStayModalOpen(false);
                    setEditingStayProperty(null);
                    setStayPhoto("");
                  }}
                  className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating || Boolean(uploadingSlot)}
                  className="px-5 py-2 rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-medium text-xs transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {(isMutating || Boolean(uploadingSlot)) && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {uploadingSlot
                      ? `Uploading (${uploadProgress}%)...`
                      : isMutating
                      ? "Saving..."
                      : editingStayProperty
                      ? "Update Property"
                      : "Save Property"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: RESTORE DATABASE BACKUP CONFIRMATION              */}
      {/* ========================================================= */}
      {restoreModalOpen && (
        <div className="fixed inset-0 z-[200] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className={`border rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-5 shadow-2xl animate-in fade-in zoom-in-95 ${
            isDark ? "bg-stone-900 border-stone-800 text-stone-100" : "bg-white border-stone-200/80 text-stone-900"
          }`}>
            <div className="flex items-center gap-3 pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center border border-amber-500/20">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold tracking-tight">Restore Database Backup?</h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 font-normal">Overwrites existing local data</p>
              </div>
            </div>

            <div className="space-y-3 text-xs leading-relaxed">
              <p>
                You are about to restore system data from:
              </p>
              <div className="p-3 rounded-2xl bg-stone-100 dark:bg-stone-800/80 font-mono text-[11px] truncate">
                📄 {restoreJsonFile?.name}
              </div>
              {restorePreviewCount !== null && (
                <p className="text-emerald-600 dark:text-emerald-400 font-medium">
                  ✓ Verified: Contains {restorePreviewCount} catalog items, projects, and services.
                </p>
              )}
              <p className="text-stone-500 dark:text-stone-400 text-[11px]">
                Restoring will update all projects, creators, stay listings, services, and finances to match this backup file.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setRestoreModalOpen(false);
                  setRestoreJsonFile(null);
                }}
                className={`px-4 py-2 rounded-full text-xs font-medium cursor-pointer ${
                  isDark ? "bg-stone-800 hover:bg-stone-700 text-stone-300" : "bg-stone-100 hover:bg-stone-200 text-stone-700"
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteRestore}
                className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Confirm & Restore</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT TESTIMONIAL                            */}
      {/* ========================================================= */}
      {testimonialModalOpen && (
        <div
          onClick={() => {
            setTestimonialModalOpen(false);
            setEditingTestimonial(null);
          }}
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl max-w-xl w-full max-h-[85vh] flex flex-col shadow-2xl border overflow-hidden animate-in zoom-in-95 duration-150 ${
              isDark ? "bg-stone-900 border-stone-800 text-stone-100" : "bg-white border-stone-200/80 text-stone-900"
            }`}
          >
            {/* Modal Header */}
            <div className={`shrink-0 p-5 border-b flex items-center justify-between ${
              isDark ? "bg-stone-900/80 border-stone-800" : "bg-stone-50/50 border-stone-100"
            }`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/10 flex items-center justify-center text-rose-500">
                  <MessageSquareQuote className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-semibold">
                    {editingTestimonial ? "Edit Client Testimonial" : "Add Client Testimonial"}
                  </h2>
                  <p className="text-xs text-stone-500">
                    Client review will reflect in home page & testimonials catalog
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTestimonialModalOpen(false);
                  setEditingTestimonial(null);
                }}
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  isDark ? "text-stone-400 hover:text-stone-200 hover:bg-stone-800" : "text-stone-400 hover:text-stone-700 hover:bg-stone-100"
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Form */}
            <form onSubmit={handleSaveTestimonial} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Client Name *
                </label>
                <input
                  name="name"
                  type="text"
                  required
                  defaultValue={editingTestimonial?.name || ""}
                  placeholder="e.g. Maya Lin"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all ${
                    isDark
                      ? "bg-stone-800/80 border-stone-700 focus:border-rose-500 text-stone-100"
                      : "bg-white border-stone-300 focus:border-rose-500 text-stone-900"
                  }`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Role, Company or Location *
                </label>
                <input
                  name="role"
                  type="text"
                  required
                  defaultValue={editingTestimonial?.role || ""}
                  placeholder="e.g. Design Director, Studio Arte | Milan"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all ${
                    isDark
                      ? "bg-stone-800/80 border-stone-700 focus:border-rose-500 text-stone-100"
                      : "bg-white border-stone-300 focus:border-rose-500 text-stone-900"
                  }`}
                />
              </div>

              {/* Star Rating */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Rating ({testimonialRating} / 5 Stars)
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setTestimonialRating(star)}
                      className={`p-1.5 rounded-lg transition-transform hover:scale-110 cursor-pointer ${
                        star <= testimonialRating ? "text-amber-400" : "text-stone-300 dark:text-stone-700"
                      }`}
                    >
                      <Star className="w-5 h-5 fill-current" />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-medium text-stone-500">
                    {testimonialRating} {testimonialRating === 1 ? "Star" : "Stars"}
                  </span>
                </div>
              </div>

              {/* Avatar URL & Presets */}
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Client Avatar / Photo URL
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 border border-stone-300 dark:border-stone-700 bg-stone-100 dark:bg-stone-800 flex items-center justify-center">
                    {testimonialAvatar ? (
                      <img
                        src={testimonialAvatar}
                        alt="Avatar preview"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = "none";
                        }}
                      />
                    ) : (
                      <span className="text-xs font-bold text-stone-400">NA</span>
                    )}
                  </div>
                  <input
                    type="url"
                    value={testimonialAvatar}
                    onChange={(e) => setTestimonialAvatar(e.target.value)}
                    placeholder="https://images.unsplash.com/photo-..."
                    className={`flex-1 px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all ${
                      isDark
                        ? "bg-stone-800/80 border-stone-700 focus:border-rose-500 text-stone-100"
                        : "bg-white border-stone-300 focus:border-rose-500 text-stone-900"
                    }`}
                  />
                </div>
                {/* Quick Avatar Presets */}
                <div className="flex items-center gap-2 pt-1 overflow-x-auto pb-1">
                  <span className="text-[11px] text-stone-400 shrink-0">Presets:</span>
                  {[
                    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80",
                    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80",
                    "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=120&auto=format&fit=crop&q=80",
                    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&auto=format&fit=crop&q=80",
                    "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=120&auto=format&fit=crop&q=80"
                  ].map((url, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setTestimonialAvatar(url)}
                      className={`w-7 h-7 rounded-full overflow-hidden border shrink-0 transition-transform hover:scale-110 cursor-pointer ${
                        testimonialAvatar === url ? "ring-2 ring-rose-500" : "border-stone-200 dark:border-stone-700"
                      }`}
                    >
                      <img src={url} alt={`Preset ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Quote */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Client Quote / Review *
                </label>
                <textarea
                  name="quote"
                  rows={4}
                  required
                  defaultValue={editingTestimonial?.quote || ""}
                  placeholder="Share the client's direct quote, feedback on architectural quality, communication, timelines, or craft..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all resize-none ${
                    isDark
                      ? "bg-stone-800/80 border-stone-700 focus:border-rose-500 text-stone-100"
                      : "bg-white border-stone-300 focus:border-rose-500 text-stone-900"
                  }`}
                />
              </div>

              {/* Modal Footer Buttons */}
              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setTestimonialModalOpen(false);
                    setEditingTestimonial(null);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    isDark ? "bg-stone-800 hover:bg-stone-700 text-stone-300" : "bg-stone-100 hover:bg-stone-200 text-stone-700"
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold text-xs shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {isMutating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{isMutating ? "Saving..." : editingTestimonial ? "Save Changes" : "Add Testimonial"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT PARTNER BRAND                           */}
      {/* ========================================================= */}
      {brandModalOpen && (
        <div
          onClick={() => {
            setBrandModalOpen(false);
            setEditingBrand(null);
          }}
          className="fixed inset-0 z-[250] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl max-w-md w-full shadow-2xl border overflow-hidden animate-in zoom-in-95 duration-150 ${
              isDark ? "bg-stone-900 border-stone-800 text-stone-100" : "bg-white border-stone-200/80 text-stone-900"
            }`}
          >
            {/* Modal Header */}
            <div className={`p-5 border-b flex items-center justify-between ${
              isDark ? "bg-stone-900/80 border-stone-800" : "bg-stone-50/50 border-stone-100"
            }`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-500">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-semibold">
                    {editingBrand ? "Edit Partner Brand" : "Add Partner Brand"}
                  </h2>
                  <p className="text-xs text-stone-500">
                    Displayed in the marquee on the home page
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBrandModalOpen(false);
                  setEditingBrand(null);
                }}
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  isDark ? "text-stone-400 hover:text-stone-200 hover:bg-stone-800" : "text-stone-400 hover:text-stone-700 hover:bg-stone-100"
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSaveBrand} className="p-5 sm:p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Brand Name *
                </label>
                <input
                  name="name"
                  type="text"
                  required
                  defaultValue={editingBrand?.name || ""}
                  placeholder="e.g. ACNE STUDIOS, AESOP, KINFORK"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold tracking-wider outline-none transition-all uppercase ${
                    isDark
                      ? "bg-stone-800/80 border-stone-700 focus:border-amber-500 text-stone-100"
                      : "bg-white border-stone-300 focus:border-amber-500 text-stone-900"
                  }`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Category / Industry *
                </label>
                <input
                  name="category"
                  type="text"
                  required
                  defaultValue={editingBrand?.category || ""}
                  placeholder="e.g. Fashion, Luxury, Hospitality, Architecture"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all ${
                    isDark
                      ? "bg-stone-800/80 border-stone-700 focus:border-amber-500 text-stone-100"
                      : "bg-white border-stone-300 focus:border-amber-500 text-stone-900"
                  }`}
                />
              </div>

              {/* Modal Footer Buttons */}
              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setBrandModalOpen(false);
                    setEditingBrand(null);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    isDark ? "bg-stone-800 hover:bg-stone-700 text-stone-300" : "bg-stone-100 hover:bg-stone-200 text-stone-700"
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-semibold text-xs shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {isMutating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{isMutating ? "Saving..." : editingBrand ? "Save Brand" : "Add Brand"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(pendingDelete)}
        title={pendingDelete?.title || "Confirm Deletion"}
        description={pendingDelete?.description || "Are you sure you want to delete this item?"}
        confirmLabel={pendingDelete?.confirmLabel || "Delete"}
        isDeleting={isConfirmDeleting}
        onCancel={() => {
          if (!isConfirmDeleting) {
            setPendingDelete(null);
          }
        }}
        onConfirm={async () => {
          if (!pendingDelete || isConfirmDeleting) return;
          setIsConfirmDeleting(true);
          try {
            await pendingDelete.onConfirm();
            setPendingDelete(null);
          } finally {
            setIsConfirmDeleting(false);
          }
        }}
      />

    </div>
  );
}
