import { supabasePublic, supabaseAdmin } from "./supabase";
import { normalizeMediaMimeType } from "./media-utils";
import type { Creator } from "@/modules/creators/creators.types";
import type { ProjectItem } from "@/modules/projects/types/projects.types";
import type { RentalProperty, StayProperty } from "@/modules/stay/types/stay.types";
import type { StudioServiceDetail } from "@/modules/studio/types/studio.types";
import type { BuildServiceDetail, MaterialCategory } from "@/modules/build/types/build.types";
import type { TestimonialItem } from "@/modules/testimonials/types/testimonials.types";
import type { PartnerBrand } from "@/modules/brands/types/brands.types";
import type { AboutPageData } from "@/modules/about/types/about.types";
import type { ContactDetailsData } from "@/modules/contact/types/contact.types";
import type { IncomeRecord, IncomeAuditLog } from "@/app/admin/finances-shared";

export interface MutationResult {
  ok: boolean;
  error?: string;
  slug?: string;
}

export function sanitizeUrlSlug(raw: string | null | undefined, fallbackPrefix = "item"): string {
  const cleaned = String(raw || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);

  return cleaned || `${fallbackPrefix}-${Date.now().toString(36)}`;
}

export function ensureUniqueSlug(
  rawSlug: string | null | undefined,
  existingSlugs: Iterable<string>,
  fallbackPrefix = "item"
): string {
  const base = sanitizeUrlSlug(rawSlug, fallbackPrefix);
  const taken = new Set<string>();
  for (const s of existingSlugs) {
    if (typeof s === "string" && s.trim()) {
      taken.add(s.trim().toLowerCase());
    }
  }
  if (!taken.has(base)) {
    return base;
  }
  let counter = 2;
  while (taken.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export interface SignedUploadUrlResult {
  ok: boolean;
  signedUrl?: string;
  token?: string;
  path?: string;
  publicUrl?: string;
  bucket?: string;
  error?: string;
}

export const MEDIA_STORAGE_BUCKET = "media";
export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB
export const MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024; // 50MB

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
] as const;

export const ALLOWED_VIDEO_MIME_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export const MIME_TO_STORAGE_EXTENSION: Readonly<Record<string, string>> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

/**
 * Resolve a safe canonical file extension strictly from a validated MIME type (`SEC-3.3-03`).
 * Never derives or falls back to any client-supplied filename extension.
 */
export function resolveStorageExtensionFromMimeType(contentType: string): string | null {
  const normalized = normalizeMediaMimeType(contentType);
  return MIME_TO_STORAGE_EXTENSION[normalized] ?? null;
}

function formatSupabaseError(err: unknown, fallbackMessage: string): string {
  if (!err) return fallbackMessage;
  if (typeof err === "string") return err;
  if (typeof err === "object") {
    const anyErr = err as any;
    const causeCode = anyErr?.cause?.code || "";
    const causeMsg = anyErr?.cause?.message || "";
    const msg = anyErr?.message || fallbackMessage;
    if (
      msg.toLowerCase().includes("fetch failed") ||
      causeCode === "ENOTFOUND" ||
      causeMsg.includes("ENOTFOUND")
    ) {
      return `Unable to reach Supabase database (${causeCode || "network/DNS error"}). Please verify the Supabase project is active and reachable.`;
    }
    if (anyErr?.details) {
      return `${msg} (${anyErr.details})`;
    }
    return msg;
  }
  return fallbackMessage;
}

function checkServiceRoleConfigured(): MutationResult | null {
  if (typeof window === "undefined" && !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false,
      error: "Server configuration error: SUPABASE_SERVICE_ROLE_KEY is missing.",
    };
  }
  return null;
}

export async function createSignedMediaUploadUrlInDB(params: {
  fileName: string;
  contentType: string;
  fileSize: number;
  folder: string;
}): Promise<SignedUploadUrlResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { fileName, contentType, fileSize, folder } = params;
    const normalizedType = normalizeMediaMimeType(contentType);
    const isImage = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(normalizedType);
    const isVideo = (ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(normalizedType);

    if (!isImage && !isVideo) {
      return {
        ok: false,
        error: `Unsupported file type "${contentType || "unknown"}". Allowed formats: JPG, PNG, WEBP, GIF, AVIF, MP4, WEBM, MOV.`,
      };
    }

    const maxBytes = isVideo ? MAX_VIDEO_UPLOAD_BYTES : MAX_IMAGE_UPLOAD_BYTES;
    if (!fileSize || fileSize <= 0) {
      return { ok: false, error: "Selected file is empty." };
    }
    if (fileSize > maxBytes) {
      const limitMB = Math.round(maxBytes / (1024 * 1024));
      const actualMB = (fileSize / (1024 * 1024)).toFixed(1);
      return {
        ok: false,
        error: `File size (${actualMB} MB) exceeds the maximum allowed ${isVideo ? "video" : "image"} size of ${limitMB} MB.`,
      };
    }

    // 1. Inspect existing bucket before creating
    const { data: existingBucket, error: getBucketErr } =
      await supabaseAdmin.storage.getBucket(MEDIA_STORAGE_BUCKET);

    if (getBucketErr || !existingBucket) {
      const errMsg = (getBucketErr?.message || "").toLowerCase();
      const isNotFound =
        errMsg.includes("not found") ||
        errMsg.includes("does not exist") ||
        (getBucketErr as any)?.status === 404 ||
        (getBucketErr as any)?.statusCode === "404";

      if (isNotFound) {
        const { error: createBucketErr } = await supabaseAdmin.storage.createBucket(
          MEDIA_STORAGE_BUCKET,
          {
            public: true,
            fileSizeLimit: MAX_VIDEO_UPLOAD_BYTES,
            allowedMimeTypes: [
              ...ALLOWED_IMAGE_MIME_TYPES,
              ...ALLOWED_VIDEO_MIME_TYPES,
            ],
          }
        );
        if (createBucketErr) {
          throw createBucketErr;
        }
      } else if (getBucketErr) {
        throw getBucketErr;
      }
    }

    // 2. Build sanitized storage path (`SEC-3.3-03`: derive extension strictly from validated MIME type, never from fileName)
    const allowedFolders = new Set([
      "projects",
      "portfolio/covers",
      "portfolio/gallery",
      "creators",
      "creators/avatars",
      "creators/videos",
      "creators/showcase",
      "stays",
      "about",
      "about/images",
      "about/videos",
      "general",
    ]);
    const normalizedFolder =
      typeof folder === "string" ? folder.trim().replace(/^\/+|\/+$/g, "") : "";
    const safeFolder = allowedFolders.has(normalizedFolder) ? normalizedFolder : "general";

    const ext = resolveStorageExtensionFromMimeType(normalizedType);
    if (!ext) {
      return {
        ok: false,
        error: `Unsupported file type "${contentType || "unknown"}". Allowed formats: JPG, PNG, WEBP, GIF, AVIF, MP4, WEBM, MOV.`,
      };
    }

    const baseName = fileName
      .replace(/\.[^/.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, "-")
      .replace(/-+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 48) || "media";

    const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const objectPath = `${safeFolder}/${uniqueSuffix}-${baseName}.${ext}`;

    // 3. Create short-lived signed upload URL on the server (upsert disabled — unique object paths prevent overwrite)
    const { data: signedData, error: signedErr } = await supabaseAdmin.storage
      .from(MEDIA_STORAGE_BUCKET)
      .createSignedUploadUrl(objectPath, { upsert: false });

    if (signedErr || !signedData?.signedUrl || !signedData?.token) {
      throw signedErr || new Error("Failed to generate signed upload URL.");
    }

    const { data: publicUrlData } = supabaseAdmin.storage
      .from(MEDIA_STORAGE_BUCKET)
      .getPublicUrl(objectPath);

    if (!publicUrlData?.publicUrl) {
      throw new Error("Failed to resolve public URL for storage object.");
    }

    return {
      ok: true,
      signedUrl: signedData.signedUrl,
      token: signedData.token,
      path: objectPath,
      publicUrl: publicUrlData.publicUrl,
      bucket: MEDIA_STORAGE_BUCKET,
    };
  } catch (err) {
    console.error("Error creating signed media upload URL:", err);
    return {
      ok: false,
      error: formatSupabaseError(err, "Failed to initialize media upload with Supabase Storage."),
    };
  }
}

// -------------------------------------------------------------
// CLIENT-SIDE REQUEST DEDUPLICATION & 60s TTL MEMORY CACHE
// Prevents duplicate queries on same-page components (e.g. Navbar + Footer)
// and cuts redundant Supabase reads during navigation by ~80%
// -------------------------------------------------------------
const CACHE_TTL_MS = 60_000;
const memoryCache = new Map<string, { data: any; timestamp: number; version: string }>();
const inFlightRequests = new Map<string, Promise<any>>();
let cacheBumpSequence = 0;

function getCacheVersion(): string {
  if (typeof window === "undefined") return "server";
  try {
    return localStorage.getItem("dn_cache_version") || "v0";
  } catch {
    return "v0";
  }
}

export function bumpClientCacheVersion(): void {
  if (typeof window === "undefined") return;
  try {
    cacheBumpSequence += 1;
    const token = `${Date.now()}-${cacheBumpSequence}-${Math.random().toString(36).slice(2, 6)}`;
    localStorage.setItem("dn_cache_version", token);
    memoryCache.clear();
    inFlightRequests.clear();
  } catch {}
}

/**
 * Purge all client-side in-memory query caches and in-flight request promises
 * on logout, session revocation, or authentication failure (`SEC-3.3-02`).
 */
export function clearClientMemoryCache(): void {
  memoryCache.clear();
  inFlightRequests.clear();
}

async function withCache<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  // Always fetch fresh on the server
  if (typeof window === "undefined") {
    return fetcher();
  }

  const version = getCacheVersion();
  const cached = memoryCache.get(key);
  const now = Date.now();

  if (cached && cached.version === version && now - cached.timestamp < CACHE_TTL_MS) {
    return cached.data as T;
  }

  const existingInFlight = inFlightRequests.get(key);
  if (existingInFlight) {
    return existingInFlight as Promise<T>;
  }

  const requestPromise = fetcher()
    .then((result) => {
      if (result !== null) {
        memoryCache.set(key, { data: result, timestamp: Date.now(), version });
      }
      inFlightRequests.delete(key);
      return result;
    })
    .catch((err) => {
      inFlightRequests.delete(key);
      throw err;
    });

  inFlightRequests.set(key, requestPromise);
  return requestPromise;
}

// -------------------------------------------------------------
// 1. CREATORS
// -------------------------------------------------------------
export function normalizeCreatorCurrencyString(
  rawRate: string | null | undefined,
  fallback = ""
): string {
  const rate = typeof rawRate === "string" && rawRate.trim() ? rawRate.trim() : fallback;
  if (!rate.includes("$")) return rate;
  const num = parseInt(rate.replace(/[^0-9]/g, ""), 10);
  if (!Number.isFinite(num)) return rate.replace(/\$/g, "₹");
  return `₹${(num >= 1000 ? num * 10 : num * 100).toLocaleString("en-IN")}`;
}

export function normalizeCreatorRates<T extends Creator>(creator: T): T {
  const startingRate = normalizeCreatorCurrencyString(creator.startingRate, "₹15,000");
  const packages = Array.isArray(creator.packages)
    ? creator.packages.map((pkg) => ({
        ...pkg,
        priceEstimate: normalizeCreatorCurrencyString(pkg?.priceEstimate, ""),
      }))
    : [];
  return {
    ...creator,
    startingRate,
    packages,
  };
}

export function normalizeCreatorsList(list: Creator[]): Creator[] {
  if (!Array.isArray(list)) return [];
  return list.map((c) => normalizeCreatorRates(c));
}

export async function getCreatorsFromDB(): Promise<Creator[] | null> {
  return withCache("creators", async () => {
    try {
      const { data, error } = await supabasePublic
        .from("creators")
        .select("*")
        .order("created_at", { ascending: false });

      if (error || !data) throw error;

      return data.map((r: any) =>
        normalizeCreatorRates({
          id: r.id,
          name: r.name,
          handle: r.handle,
          role: r.role,
          category: r.category,
          formats: r.formats || [],
          tier: r.tier,
          location: r.location,
          avatar: r.avatar,
          featuredImage: r.featured_image,
          secondaryImage: r.secondary_image,
          verified: r.verified ?? true,
          engagementRate: Number(r.engagement_rate) || 5.0,
          followersCount: r.followers_count,
          avgViews: r.avg_views,
          startingRate: r.starting_rate,
          turnaroundDays: r.turnaround_days || 3,
          bio: r.bio || "",
          pastBrands: r.past_brands || [],
          tags: r.tags || [],
          demographics: r.demographics || { topLocations: [], ageGroup: "", genderSplit: "" },
          caseStudies: r.case_studies || [],
          packages: r.packages || [],
          videoPreviewUrl: r.video_preview_url || undefined,
          featuredInHero: r.featured_in_hero ?? false,
        })
      );
    } catch (err) {
      console.error("Error fetching creators:", err);
      return null;
    }
  });
}

export async function upsertCreatorInDB(creator: Creator): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const row = {
      id: creator.id,
      name: creator.name,
      handle: creator.handle,
      role: creator.role,
      category: creator.category,
      formats: creator.formats,
      tier: creator.tier,
      location: creator.location,
      avatar: creator.avatar,
      featured_image: creator.featuredImage,
      secondary_image: creator.secondaryImage || creator.avatar,
      verified: creator.verified,
      engagement_rate: creator.engagementRate,
      followers_count: creator.followersCount,
      avg_views: creator.avgViews,
      starting_rate: creator.startingRate,
      turnaround_days: creator.turnaroundDays,
      bio: creator.bio,
      past_brands: creator.pastBrands,
      tags: creator.tags,
      demographics: creator.demographics,
      case_studies: creator.caseStudies,
      packages: creator.packages,
      video_preview_url: creator.videoPreviewUrl || null,
      featured_in_hero: creator.featuredInHero || false,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin.from("creators").upsert(row);
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error upserting creator in DB:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to save creator in database.") };
  }
}

export async function deleteCreatorFromDB(id: string): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { error } = await supabaseAdmin.from("creators").delete().eq("id", id);
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error deleting creator from DB:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to delete creator from database.") };
  }
}

// -------------------------------------------------------------
// 2. PROJECTS (PORTFOLIO)
// -------------------------------------------------------------
export async function getProjectsFromDB(): Promise<ProjectItem[] | null> {
  return withCache("projects", async () => {
    try {
      const { data, error } = await supabasePublic
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });

      if (error || !data) throw error;

      return data.map((r: any) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        location: r.location,
        categoryTag: r.category_tag,
        image: r.image,
        href: r.href || `/portfolio/${r.slug}`,
        year: r.year,
        area: r.area,
        client: r.client,
        overview: r.overview,
        highlights: r.highlights || [],
        gallery: r.gallery || [],
      }));
    } catch (err) {
      console.error("Error fetching projects:", err);
      return null;
    }
  });
}

function isPostgresUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const anyErr = err as any;
  const code = String(anyErr?.code || "");
  const msg = String(anyErr?.message || "").toLowerCase();
  return code === "23505" || msg.includes("duplicate key value violates unique constraint");
}

export async function upsertProjectInDB(project: ProjectItem): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const resolvedSlug = sanitizeUrlSlug(project.slug || project.title, "project");

    const row = {
      id: project.id,
      slug: resolvedSlug,
      title: project.title,
      location: project.location,
      category_tag: project.categoryTag,
      image: project.image,
      href: `/portfolio/${resolvedSlug}`,
      year: project.year,
      area: project.area,
      client: project.client,
      overview: project.overview,
      highlights: project.highlights || [],
      gallery: project.gallery || [],
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin.from("projects").upsert(row);
    if (error) {
      if (isPostgresUniqueViolation(error)) {
        return {
          ok: false,
          error: "This URL slug is already in use by another project. Please choose a different URL slug.",
        };
      }
      throw error;
    }
    return { ok: true, slug: resolvedSlug };
  } catch (err) {
    console.error("Error upserting project in DB:", err);
    if (isPostgresUniqueViolation(err)) {
      return {
        ok: false,
        error: "This URL slug is already in use by another project. Please choose a different URL slug.",
      };
    }
    return { ok: false, error: formatSupabaseError(err, "Failed to save project in database.") };
  }
}

export async function deleteProjectFromDB(id: string): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { data: existing } = await supabaseAdmin
      .from("projects")
      .select("slug")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabaseAdmin.from("projects").delete().eq("id", id);
    if (error) throw error;
    return { ok: true, slug: typeof existing?.slug === "string" ? existing.slug : undefined };
  } catch (err) {
    console.error("Error deleting project from DB:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to delete project from database.") };
  }
}

// -------------------------------------------------------------
// 3. STAY RENTALS & HOTELS
// -------------------------------------------------------------
export async function getStayRentalsFromDB(): Promise<RentalProperty[] | null> {
  return withCache("stay_rentals", async () => {
    try {
      const { data, error } = await supabasePublic
        .from("stay_rentals")
        .select("*")
        .order("created_at", { ascending: false });

      if (error || !data) throw error;

      return data.map((r: any) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        locality: r.locality,
        city: r.city,
        propertyType: r.property_type,
        monthlyRent: Number(r.monthly_rent),
        securityDeposit: Number(r.security_deposit),
        carpetAreaSqFt: Number(r.carpet_area_sqft),
        bedrooms: Number(r.bedrooms),
        bathrooms: Number(r.bathrooms),
        furnishing: r.furnishing,
        image: r.image,
        amenities: r.amenities || [],
        description: r.description || "",
      }));
    } catch (err) {
      console.error("Error fetching rentals:", err);
      return null;
    }
  });
}

export async function upsertStayRentalInDB(rental: RentalProperty): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const resolvedSlug = sanitizeUrlSlug(rental.slug || rental.title, "rental");

    const row = {
      id: rental.id,
      slug: resolvedSlug,
      title: rental.title,
      locality: rental.locality,
      city: rental.city,
      property_type: rental.propertyType,
      monthly_rent: rental.monthlyRent,
      security_deposit: rental.securityDeposit,
      carpet_area_sqft: rental.carpetAreaSqFt,
      bedrooms: rental.bedrooms,
      bathrooms: rental.bathrooms,
      furnishing: rental.furnishing,
      image: rental.image,
      amenities: rental.amenities,
      description: rental.description,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin.from("stay_rentals").upsert(row);
    if (error) {
      if (isPostgresUniqueViolation(error)) {
        return {
          ok: false,
          error: "This URL slug is already in use by another rental listing. Please choose a different title or slug.",
        };
      }
      throw error;
    }
    return { ok: true, slug: resolvedSlug };
  } catch (err) {
    console.error("Error upserting rental in DB:", err);
    if (isPostgresUniqueViolation(err)) {
      return {
        ok: false,
        error: "This URL slug is already in use by another rental listing. Please choose a different title or slug.",
      };
    }
    return { ok: false, error: formatSupabaseError(err, "Failed to save rental listing in database.") };
  }
}

export async function deleteStayRentalFromDB(id: string): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { error } = await supabaseAdmin.from("stay_rentals").delete().eq("id", id);
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error deleting rental from DB:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to delete rental listing from database.") };
  }
}

export async function getStayHotelsFromDB(): Promise<StayProperty[] | null> {
  return withCache("stay_hotels", async () => {
    try {
      const { data, error } = await supabasePublic
        .from("stay_hotels")
        .select("*")
        .order("created_at", { ascending: false });

      if (error || !data) throw error;

      return data.map((h: any) => ({
        id: h.id,
        slug: h.slug,
        title: h.title,
        location: h.location,
        city: h.city,
        category: h.category,
        pricePerNight: Number(h.price_per_night),
        rating: Number(h.rating) || 4.8,
        reviewsCount: Number(h.reviews_count) || 0,
        image: h.image,
        tag: h.tag || "",
        guests: Number(h.guests) || 2,
        bedrooms: Number(h.bedrooms) || 1,
        bathrooms: Number(h.bathrooms) || 1,
        amenities: h.amenities || [],
        description: h.description || "",
      }));
    } catch (err) {
      console.error("Error fetching hotels:", err);
      return null;
    }
  });
}

export async function upsertStayHotelInDB(hotel: StayProperty): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const resolvedSlug = sanitizeUrlSlug(hotel.slug || hotel.title, "stay");

    const row = {
      id: hotel.id,
      slug: resolvedSlug,
      title: hotel.title,
      location: hotel.location,
      city: hotel.city,
      category: hotel.category,
      price_per_night: hotel.pricePerNight,
      rating: hotel.rating,
      reviews_count: hotel.reviewsCount,
      image: hotel.image,
      tag: hotel.tag,
      guests: hotel.guests,
      bedrooms: hotel.bedrooms,
      bathrooms: hotel.bathrooms,
      amenities: hotel.amenities,
      description: hotel.description,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin.from("stay_hotels").upsert(row);
    if (error) {
      if (isPostgresUniqueViolation(error)) {
        return {
          ok: false,
          error: "This URL slug is already in use by another hotel/villa listing. Please choose a different title or slug.",
        };
      }
      throw error;
    }
    return { ok: true, slug: resolvedSlug };
  } catch (err) {
    console.error("Error upserting hotel in DB:", err);
    if (isPostgresUniqueViolation(err)) {
      return {
        ok: false,
        error: "This URL slug is already in use by another hotel/villa listing. Please choose a different title or slug.",
      };
    }
    return { ok: false, error: formatSupabaseError(err, "Failed to save hotel/villa listing in database.") };
  }
}

export async function deleteStayHotelFromDB(id: string): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { error } = await supabaseAdmin.from("stay_hotels").delete().eq("id", id);
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error deleting hotel from DB:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to delete hotel/villa listing from database.") };
  }
}

// -------------------------------------------------------------
// 4. STUDIO SERVICES & BUILD SERVICES
// -------------------------------------------------------------
export async function getStudioServicesFromDB(): Promise<StudioServiceDetail[] | null> {
  return withCache("studio_services", async () => {
    try {
      const { data, error } = await supabasePublic
        .from("studio_services")
        .select("*")
        .order("display_order", { ascending: true })
        .order("id", { ascending: true });

      if (error || !data) throw error;

      return data.map((s: any, idx: number) => ({
        id: s.id,
        title: s.title,
        category: s.category,
        badge: s.badge || "",
        description: s.description,
        iconName: s.icon_name,
        deliverables: s.deliverables || [],
        specs: s.specs || [],
        priceGuide: s.price_guide,
        turnaround: s.turnaround,
        popular: s.popular ?? false,
        displayOrder: typeof s.display_order === "number" ? s.display_order : idx,
      }));
    } catch (err) {
      console.error("Error fetching studio services:", err);
      return null;
    }
  });
}

async function resolveServiceDisplayOrder(
  table: "studio_services" | "build_services",
  id: string,
  explicitOrder?: number,
  modelOrder?: number
): Promise<number> {
  if (typeof explicitOrder === "number" && Number.isFinite(explicitOrder)) {
    return explicitOrder;
  }
  if (typeof modelOrder === "number" && Number.isFinite(modelOrder)) {
    return modelOrder;
  }

  const { data: existingRow } = await supabaseAdmin
    .from(table)
    .select("display_order")
    .eq("id", id)
    .maybeSingle();

  if (existingRow && typeof existingRow.display_order === "number") {
    return existingRow.display_order;
  }

  const { data: maxRow } = await supabaseAdmin
    .from(table)
    .select("display_order")
    .order("display_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const maxOrder = typeof maxRow?.display_order === "number" ? maxRow.display_order : -1;
  return maxOrder + 1;
}

export async function upsertStudioServiceInDB(
  service: StudioServiceDetail,
  order?: number
): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const resolvedOrder = await resolveServiceDisplayOrder(
      "studio_services",
      service.id,
      order,
      service.displayOrder
    );

    const row = {
      id: service.id,
      title: service.title,
      category: service.category,
      badge: service.badge,
      description: service.description,
      icon_name: service.iconName,
      deliverables: service.deliverables,
      specs: service.specs,
      price_guide: service.priceGuide,
      turnaround: service.turnaround,
      popular: service.popular || false,
      display_order: resolvedOrder,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin.from("studio_services").upsert(row, { onConflict: "id" });
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error upserting studio service:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to save studio service in database.") };
  }
}

export async function deleteStudioServiceFromDB(id: string): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { error } = await supabaseAdmin.from("studio_services").delete().eq("id", id);
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error deleting studio service:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to delete studio service from database.") };
  }
}

export async function getBuildServicesFromDB(): Promise<BuildServiceDetail[] | null> {
  return withCache("build_services", async () => {
    try {
      const { data, error } = await supabasePublic
        .from("build_services")
        .select("*")
        .order("display_order", { ascending: true })
        .order("id", { ascending: true });

      if (error || !data) throw error;

      return data.map((b: any, idx: number) => ({
        id: b.id,
        title: b.title,
        badge: b.badge || "",
        description: b.description,
        iconName: b.icon_name,
        deliverables: b.deliverables || [],
        specs: b.specs || [],
        priceGuide: b.price_guide,
        turnaround: b.turnaround,
        popular: b.popular ?? false,
        displayOrder: typeof b.display_order === "number" ? b.display_order : idx,
      }));
    } catch (err) {
      console.error("Error fetching build services:", err);
      return null;
    }
  });
}

export async function upsertBuildServiceInDB(
  service: BuildServiceDetail,
  order?: number
): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const resolvedOrder = await resolveServiceDisplayOrder(
      "build_services",
      service.id,
      order,
      service.displayOrder
    );

    const row = {
      id: service.id,
      title: service.title,
      badge: service.badge,
      description: service.description,
      icon_name: service.iconName,
      deliverables: service.deliverables,
      specs: service.specs,
      price_guide: service.priceGuide,
      turnaround: service.turnaround,
      popular: service.popular || false,
      display_order: resolvedOrder,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin.from("build_services").upsert(row, { onConflict: "id" });
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error upserting build service:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to save build service in database.") };
  }
}

export async function deleteBuildServiceFromDB(id: string): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { error } = await supabaseAdmin.from("build_services").delete().eq("id", id);
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error deleting build service:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to delete build service from database.") };
  }
}

// -------------------------------------------------------------
// 5. BUILDING MATERIALS (Targeted CRUD + Upsert-First Bulk Sync)
// -------------------------------------------------------------
export async function getMaterialsFromDB(): Promise<MaterialCategory[] | null> {
  return withCache("materials", async () => {
    try {
      const { data, error } = await supabasePublic
        .from("building_materials")
        .select("*")
        .order("display_order", { ascending: true })
        .order("id", { ascending: true });

      if (error || !data) throw error;

      return data.map((m: any, idx: number) => ({
        id: m.id,
        category: m.category,
        brands: m.brands || [],
        desc: m.description,
        badge: m.badge || "",
        displayOrder: typeof m.display_order === "number" ? m.display_order : idx,
      }));
    } catch (err) {
      console.error("Error fetching materials:", err);
      return null;
    }
  });
}

function generateCollisionFreeId(prefix: string, usedIds: Set<string>): string {
  let candidate = "";
  do {
    candidate = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  } while (usedIds.has(candidate));
  usedIds.add(candidate);
  return candidate;
}

export async function upsertMaterialInDB(
  material: MaterialCategory,
  order?: number
): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { data: existingRows, error: fetchErr } = await supabaseAdmin
      .from("building_materials")
      .select("id, category, display_order");
    if (fetchErr) throw fetchErr;

    const existingList = existingRows || [];
    const usedIds = new Set<string>(existingList.map((r: any) => String(r.id)));

    const matchedExisting = existingList.find(
      (r: any) =>
        (material.id && r.id === material.id) ||
        (!material.id &&
          String(r.category || "").toLowerCase().trim() ===
            String(material.category || "").toLowerCase().trim())
    );

    const recordId =
      material.id ||
      matchedExisting?.id ||
      generateCollisionFreeId("mat", usedIds);

    let resolvedOrder: number;
    if (typeof order === "number" && Number.isFinite(order)) {
      resolvedOrder = order;
    } else if (typeof material.displayOrder === "number" && Number.isFinite(material.displayOrder)) {
      resolvedOrder = material.displayOrder;
    } else if (matchedExisting && typeof matchedExisting.display_order === "number") {
      resolvedOrder = matchedExisting.display_order;
    } else {
      const maxOrder = existingList.reduce(
        (max: number, r: any) =>
          typeof r.display_order === "number" && r.display_order > max ? r.display_order : max,
        -1
      );
      resolvedOrder = maxOrder + 1;
    }

    const row = {
      id: recordId,
      category: material.category,
      brands: material.brands,
      description: material.desc,
      badge: material.badge,
      display_order: resolvedOrder,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin
      .from("building_materials")
      .upsert(row, { onConflict: "id" });
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error upserting material in DB:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to save building material in database.") };
  }
}

export async function deleteMaterialFromDB(idOrCategory: string): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const cleanTarget = (idOrCategory || "").trim();
    if (!cleanTarget) {
      return { ok: false, error: "Material identifier is required for deletion." };
    }

    const { data: existingRows, error: fetchErr } = await supabaseAdmin
      .from("building_materials")
      .select("id, category");
    if (fetchErr) throw fetchErr;

    const match = (existingRows || []).find(
      (r: any) =>
        r.id === cleanTarget ||
        String(r.category || "").toLowerCase().trim() === cleanTarget.toLowerCase()
    );

    if (!match) {
      return { ok: true };
    }

    const { error: delErr } = await supabaseAdmin
      .from("building_materials")
      .delete()
      .eq("id", match.id);
    if (delErr) throw delErr;
    return { ok: true };
  } catch (err) {
    console.error("Error deleting material from DB:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to delete building material from database.") };
  }
}

export async function saveAllMaterialsInDB(
  materials: MaterialCategory[],
  options?: { allowEmptyDelete?: boolean }
): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    if (!Array.isArray(materials)) {
      return { ok: false, error: "Invalid materials collection provided." };
    }

    const { data: existingRows, error: fetchErr } = await supabaseAdmin
      .from("building_materials")
      .select("id, category, display_order");
    if (fetchErr) throw fetchErr;

    const existingList = existingRows || [];
    const existingIds = existingList.map((r: any) => String(r.id));

    if (materials.length === 0) {
      if (options?.allowEmptyDelete && existingIds.length > 0) {
        const { error: delErr } = await supabaseAdmin
          .from("building_materials")
          .delete()
          .in("id", existingIds);
        if (delErr) throw delErr;
      }
      return { ok: true };
    }

    const usedIds = new Set<string>(existingIds);
    const batchIds = new Set<string>();
    const existingByCategory = new Map<string, string>();
    for (const r of existingList) {
      const catKey = String(r.category || "").toLowerCase().trim();
      if (catKey && !existingByCategory.has(catKey)) {
        existingByCategory.set(catKey, String(r.id));
      }
    }

    const nowIso = new Date().toISOString();
    const rows = materials.map((m, idx) => {
      const catKey = String(m.category || "").toLowerCase().trim();
      let candidateId = (m.id || "").trim() || existingByCategory.get(catKey) || "";
      if (!candidateId || batchIds.has(candidateId)) {
        candidateId = generateCollisionFreeId("mat", usedIds);
      }
      batchIds.add(candidateId);
      usedIds.add(candidateId);

      return {
        id: candidateId,
        category: m.category,
        brands: Array.isArray(m.brands) ? m.brands : [],
        description: m.desc,
        badge: m.badge || "",
        display_order: typeof m.displayOrder === "number" ? m.displayOrder : idx,
        updated_at: nowIso,
      };
    });

    // 1. Upsert first — if this fails, zero existing records are lost
    const { error: upsertErr } = await supabaseAdmin
      .from("building_materials")
      .upsert(rows, { onConflict: "id" });
    if (upsertErr) throw upsertErr;

    // 2. Prune genuinely stale IDs only after upsert succeeded
    const staleIds = existingIds.filter((id) => !batchIds.has(id));
    if (staleIds.length > 0) {
      const { error: pruneErr } = await supabaseAdmin
        .from("building_materials")
        .delete()
        .in("id", staleIds);
      if (pruneErr) throw pruneErr;
    }

    return { ok: true };
  } catch (err) {
    console.error("Error saving materials:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to save building materials in database.") };
  }
}

// -------------------------------------------------------------
// 6. TESTIMONIALS & PARTNER BRANDS
// -------------------------------------------------------------
export async function getTestimonialsFromDB(): Promise<TestimonialItem[] | null> {
  return withCache("testimonials", async () => {
    try {
      const { data, error } = await supabasePublic
        .from("testimonials")
        .select("*")
        .order("created_at", { ascending: false });

      if (error || !data) throw error;

      return data.map((t: any) => ({
        id: t.id,
        quote: t.quote,
        name: t.name,
        role: t.role,
        rating: t.rating || 5,
        avatar: t.avatar,
      }));
    } catch (err) {
      console.error("Error fetching testimonials:", err);
      return null;
    }
  });
}

export async function upsertTestimonialInDB(testimonial: TestimonialItem): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const row = {
      id: testimonial.id,
      quote: testimonial.quote,
      name: testimonial.name,
      role: testimonial.role,
      rating: testimonial.rating || 5,
      avatar: testimonial.avatar,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin.from("testimonials").upsert(row);
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error upserting testimonial:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to save testimonial in database.") };
  }
}

export async function deleteTestimonialFromDB(id: string): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { error } = await supabaseAdmin.from("testimonials").delete().eq("id", id);
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error deleting testimonial:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to delete testimonial from database.") };
  }
}

export async function getPartnerBrandsFromDB(): Promise<PartnerBrand[] | null> {
  return withCache("partner_brands", async () => {
    try {
      const { data, error } = await supabasePublic
        .from("partner_brands")
        .select("*")
        .order("display_order", { ascending: true })
        .order("id", { ascending: true });

      if (error || !data) throw error;

      return data.map((b: any, idx: number) => ({
        id: b.id,
        name: b.name,
        category: b.category,
        displayOrder: typeof b.display_order === "number" ? b.display_order : idx,
      }));
    } catch (err) {
      console.error("Error fetching partner brands:", err);
      return null;
    }
  });
}

export async function upsertPartnerBrandInDB(
  brand: PartnerBrand,
  order?: number
): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { data: existingRows, error: fetchErr } = await supabaseAdmin
      .from("partner_brands")
      .select("id, name, display_order");
    if (fetchErr) throw fetchErr;

    const existingList = existingRows || [];
    const usedIds = new Set<string>(existingList.map((r: any) => String(r.id)));

    const matchedExisting = existingList.find(
      (r: any) =>
        (brand.id && r.id === brand.id) ||
        (!brand.id &&
          String(r.name || "").toLowerCase().trim() ===
            String(brand.name || "").toLowerCase().trim())
    );

    const recordId =
      brand.id ||
      matchedExisting?.id ||
      generateCollisionFreeId("brand", usedIds);

    let resolvedOrder: number;
    if (typeof order === "number" && Number.isFinite(order)) {
      resolvedOrder = order;
    } else if (typeof brand.displayOrder === "number" && Number.isFinite(brand.displayOrder)) {
      resolvedOrder = brand.displayOrder;
    } else if (matchedExisting && typeof matchedExisting.display_order === "number") {
      resolvedOrder = matchedExisting.display_order;
    } else {
      const maxOrder = existingList.reduce(
        (max: number, r: any) =>
          typeof r.display_order === "number" && r.display_order > max ? r.display_order : max,
        -1
      );
      resolvedOrder = maxOrder + 1;
    }

    const row = {
      id: recordId,
      name: brand.name,
      category: brand.category,
      display_order: resolvedOrder,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin
      .from("partner_brands")
      .upsert(row, { onConflict: "id" });
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error upserting partner brand in DB:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to save partner brand in database.") };
  }
}

export async function deletePartnerBrandFromDB(idOrName: string): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const cleanTarget = (idOrName || "").trim();
    if (!cleanTarget) {
      return { ok: false, error: "Partner brand identifier is required for deletion." };
    }

    const { data: existingRows, error: fetchErr } = await supabaseAdmin
      .from("partner_brands")
      .select("id, name");
    if (fetchErr) throw fetchErr;

    const match = (existingRows || []).find(
      (r: any) =>
        r.id === cleanTarget ||
        String(r.name || "").toLowerCase().trim() === cleanTarget.toLowerCase()
    );

    if (!match) {
      return { ok: true };
    }

    const { error: delErr } = await supabaseAdmin
      .from("partner_brands")
      .delete()
      .eq("id", match.id);
    if (delErr) throw delErr;
    return { ok: true };
  } catch (err) {
    console.error("Error deleting partner brand from DB:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to delete partner brand from database.") };
  }
}

export async function saveAllPartnerBrandsInDB(
  brands: PartnerBrand[],
  options?: { allowEmptyDelete?: boolean }
): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    if (!Array.isArray(brands)) {
      return { ok: false, error: "Invalid partner brands collection provided." };
    }

    const { data: existingRows, error: fetchErr } = await supabaseAdmin
      .from("partner_brands")
      .select("id, name, display_order");
    if (fetchErr) throw fetchErr;

    const existingList = existingRows || [];
    const existingIds = existingList.map((r: any) => String(r.id));

    if (brands.length === 0) {
      if (options?.allowEmptyDelete && existingIds.length > 0) {
        const { error: delErr } = await supabaseAdmin
          .from("partner_brands")
          .delete()
          .in("id", existingIds);
        if (delErr) throw delErr;
      }
      return { ok: true };
    }

    const usedIds = new Set<string>(existingIds);
    const batchIds = new Set<string>();
    const existingByName = new Map<string, string>();
    for (const r of existingList) {
      const nameKey = String(r.name || "").toLowerCase().trim();
      if (nameKey && !existingByName.has(nameKey)) {
        existingByName.set(nameKey, String(r.id));
      }
    }

    const nowIso = new Date().toISOString();
    const rows = brands.map((b, idx) => {
      const nameKey = String(b.name || "").toLowerCase().trim();
      let candidateId = (b.id || "").trim() || existingByName.get(nameKey) || "";
      if (!candidateId || batchIds.has(candidateId)) {
        candidateId = generateCollisionFreeId("brand", usedIds);
      }
      batchIds.add(candidateId);
      usedIds.add(candidateId);

      return {
        id: candidateId,
        name: b.name,
        category: b.category,
        display_order: typeof b.displayOrder === "number" ? b.displayOrder : idx,
        updated_at: nowIso,
      };
    });

    // 1. Upsert first — never delete existing records before upsert succeeds
    const { error: upsertErr } = await supabaseAdmin
      .from("partner_brands")
      .upsert(rows, { onConflict: "id" });
    if (upsertErr) throw upsertErr;

    // 2. Prune genuinely stale IDs only after upsert succeeded
    const staleIds = existingIds.filter((id) => !batchIds.has(id));
    if (staleIds.length > 0) {
      const { error: pruneErr } = await supabaseAdmin
        .from("partner_brands")
        .delete()
        .in("id", staleIds);
      if (pruneErr) throw pruneErr;
    }

    return { ok: true };
  } catch (err) {
    console.error("Error saving partner brands:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to save partner brands in database.") };
  }
}

// -------------------------------------------------------------
// 7. SITE SETTINGS (ABOUT, CONTACT DETAILS & TOP CREATORS)
// -------------------------------------------------------------
export async function getSiteSettingsFromDB(): Promise<{
  contact: ContactDetailsData | null;
  about: AboutPageData | null;
  topCreatorIds?: string[] | null;
} | null> {
  return withCache("site_settings", async () => {
    try {
      const { data, error } = await supabasePublic
        .from("site_settings")
        .select("*")
        .eq("id", "primary")
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        // Valid empty/missing row (not a network or query error)
        return { contact: null, about: null, topCreatorIds: null };
      }
      return {
        contact: data.contact_data || null,
        about: data.about_data || null,
        topCreatorIds: Array.isArray(data.top_creator_ids) ? data.top_creator_ids : null,
      };
    } catch (err) {
      console.error("Error fetching site settings:", err);
      return null;
    }
  });
}

export async function updateContactDetailsInDB(contact: ContactDetailsData): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { error } = await supabaseAdmin
      .from("site_settings")
      .update({
        contact_data: contact,
        updated_at: new Date().toISOString(),
      })
      .eq("id", "primary");
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error updating contact details:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to update contact details in database.") };
  }
}

export async function updateAboutContentInDB(about: AboutPageData): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { error } = await supabaseAdmin
      .from("site_settings")
      .update({
        about_data: about,
        updated_at: new Date().toISOString(),
      })
      .eq("id", "primary");
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error updating about content:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to update About page content in database.") };
  }
}

export async function updateTopCreatorsInDB(topCreatorIds: string[]): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { error } = await supabaseAdmin
      .from("site_settings")
      .update({
        top_creator_ids: topCreatorIds.slice(0, 5),
        updated_at: new Date().toISOString(),
      })
      .eq("id", "primary");
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error updating top creators:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to update Top Creators in database.") };
  }
}

export async function getAdminEmailFromDB(): Promise<string | null> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return null;

  try {
    const { data: authRow, error: authErr } = await supabaseAdmin
      .from("admin_auth")
      .select("email")
      .eq("id", "primary")
      .maybeSingle();

    if (!authErr && typeof authRow?.email === "string" && authRow.email.trim()) {
      return authRow.email.trim();
    }

    return null;
  } catch (err) {
    console.error("Error fetching admin email:", err);
    return null;
  }
}

export async function updateAdminEmailInDB(rawEmail: string): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  if (
    !email ||
    email.length < 5 ||
    email.length > 254 ||
    SINGLE_LINE_CONTROL_RE.test(email) ||
    !EMAIL_FORMAT_RE.test(email)
  ) {
    return { ok: false, error: "Please provide a valid admin email address." };
  }

  try {
    const nowIso = new Date().toISOString();
    const { data: updatedRow, error: authErr } = await supabaseAdmin
      .from("admin_auth")
      .update({ email, updated_at: nowIso })
      .eq("id", "primary")
      .select("email")
      .single();

    if (authErr || !updatedRow || typeof updatedRow.email !== "string") {
      return {
        ok: false,
        error: authErr
          ? formatSupabaseError(authErr, "Failed to save admin email in database.")
          : "Primary admin account record not found in database.",
      };
    }

    return { ok: true };
  } catch (err) {
    console.error("Error updating admin email:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to save admin email in database.") };
  }
}

// -------------------------------------------------------------
// 8. INQUIRIES & FINANCES
// -------------------------------------------------------------
export async function getInquiriesFromDB(): Promise<any[] | null> {
  try {
    const { data, error } = await supabaseAdmin
      .from("inquiries")
      .select("*")
      .order("created_at", { ascending: false });
    if (error || !data) throw error;
    return data.map((r: any) => ({
      id: r.id,
      name: r.name || "Unknown",
      phone: r.phone || "Not provided",
      email: r.email || "",
      service: r.service || "General Inquiry",
      budget: r.budget || "Not specified",
      message: r.message || "",
      location: r.location || "Assam / Online",
      status: r.status || "NEW",
      date:
        r.date ||
        (r.created_at
          ? new Date(r.created_at).toLocaleString("en-IN", {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })
          : "Recent"),
    }));
  } catch (err) {
    console.error("Error fetching inquiries:", err);
    return null;
  }
}

export interface PublicInquirySubmissionInput {
  name: string;
  email: string;
  phone?: string;
  service: string;
  budget?: string;
  message: string;
  location?: string;
}

export interface ValidatedPublicInquiryRecord {
  id: string;
  name: string;
  phone: string | null;
  email: string;
  service: string;
  budget: string | null;
  message: string;
  location: string | null;
  status: "NEW";
}

export interface PublicInquiryValidationResult {
  ok: boolean;
  error?: string;
  record?: ValidatedPublicInquiryRecord;
}

const MAX_PUBLIC_INQUIRY_PAYLOAD_BYTES = 16384; // 16 KB hard payload ceiling
const ALLOWED_PUBLIC_INQUIRY_KEYS = new Set([
  "name",
  "email",
  "phone",
  "service",
  "budget",
  "message",
  "location",
]);

const ALLOWED_CONTACT_SERVICES = new Set([
  "Branding & Creative",
  "Digital & Marketing",
  "Design & Architecture",
  "Build & Construction",
  "Stay & Property",
]);

const SINGLE_LINE_CONTROL_RE = /[\u0000-\u001F\u007F]/;
const MULTI_LINE_UNSAFE_CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const EMAIL_FORMAT_RE = /^[^\s@<>()[\]\\.,;:"']+(?:\.[^\s@<>()[\]\\.,;:"']+)*@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/;
const PHONE_FORMAT_RE = /^[+\d][\d\s().-]{5,29}$/;

function generateServerInquiryId(): string {
  const bytes = new Uint8Array(6);
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `inq_${Date.now()}_${hex}`;
}

function isAllowedInquiryService(service: string): boolean {
  if (ALLOWED_CONTACT_SERVICES.has(service)) return true;
  if (service.startsWith("Creator Registration • ") && service.length > "Creator Registration • ".length) {
    return true;
  }
  if (service.startsWith("Creator Campaign • ") && service.length > "Creator Campaign • ".length) {
    return true;
  }
  return false;
}

/**
 * Pure server-side inquiry input validator (`SEC-3.3-01`).
 * Never silently truncates oversized values; rejects malformed, oversized,
 * or unexpected/client-controlled fields (`id`, `status`, `created_at`, `date`).
 */
export function validatePublicInquiryInput(rawInput: unknown): PublicInquiryValidationResult {
  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
    return { ok: false, error: "Invalid inquiry submission payload." };
  }

  let serializedBytes = 0;
  try {
    const serialized = JSON.stringify(rawInput);
    serializedBytes = new TextEncoder().encode(serialized).length;
  } catch {
    return { ok: false, error: "Invalid inquiry submission payload." };
  }

  if (serializedBytes > MAX_PUBLIC_INQUIRY_PAYLOAD_BYTES) {
    return { ok: false, error: "Inquiry submission payload exceeds the maximum allowed size." };
  }

  const recordObj = rawInput as Record<string, unknown>;
  const keys = Object.keys(recordObj);

  for (const key of keys) {
    if (!ALLOWED_PUBLIC_INQUIRY_KEYS.has(key)) {
      return { ok: false, error: `Unexpected or restricted field in inquiry submission: ${key}.` };
    }
    const val = recordObj[key];
    if (val !== undefined && val !== null && typeof val !== "string") {
      return { ok: false, error: `Invalid type for inquiry field: ${key}.` };
    }
  }

  const rawName = typeof recordObj.name === "string" ? recordObj.name.trim() : "";
  const rawEmail = typeof recordObj.email === "string" ? recordObj.email.trim() : "";
  const rawPhone = typeof recordObj.phone === "string" ? recordObj.phone.trim() : "";
  const rawService = typeof recordObj.service === "string" ? recordObj.service.trim() : "";
  const rawBudget = typeof recordObj.budget === "string" ? recordObj.budget.trim() : "";
  const rawMessage = typeof recordObj.message === "string" ? recordObj.message.trim() : "";
  const rawLocation = typeof recordObj.location === "string" ? recordObj.location.trim() : "";

  // 1. Validate `name` (required, 2..160 chars, single-line)
  if (!rawName || rawName.length < 2) {
    return { ok: false, error: "Please provide a valid name (at least 2 characters)." };
  }
  if (rawName.length > 160) {
    return { ok: false, error: "Name cannot exceed 160 characters." };
  }
  if (SINGLE_LINE_CONTROL_RE.test(rawName)) {
    return { ok: false, error: "Name contains invalid control or newline characters." };
  }

  // 2. Validate `email` (required, 5..254 chars, single-line, strict email syntax)
  if (!rawEmail || rawEmail.length < 5) {
    return { ok: false, error: "Please provide a valid email address." };
  }
  if (rawEmail.length > 254) {
    return { ok: false, error: "Email address cannot exceed 254 characters." };
  }
  if (SINGLE_LINE_CONTROL_RE.test(rawEmail) || !EMAIL_FORMAT_RE.test(rawEmail)) {
    return { ok: false, error: "Please enter a valid email address." };
  }

  // 3. Validate `phone` (optional on Contact page; when provided and not "Not provided", 7..30 chars, 7..15 digits)
  let normalizedPhone: string | null = null;
  if (rawPhone && rawPhone.toLowerCase() !== "not provided") {
    if (rawPhone.length < 7 || rawPhone.length > 30) {
      return { ok: false, error: "Phone number must be between 7 and 30 characters." };
    }
    if (SINGLE_LINE_CONTROL_RE.test(rawPhone) || !PHONE_FORMAT_RE.test(rawPhone)) {
      return { ok: false, error: "Please provide a valid phone or WhatsApp number." };
    }
    const digitCount = (rawPhone.match(/\d/g) || []).length;
    if (digitCount < 7 || digitCount > 15) {
      return { ok: false, error: "Phone number must contain between 7 and 15 digits." };
    }
    normalizedPhone = rawPhone;
  }

  // 4. Validate `service` (required, 2..120 chars, single-line, allowed category/prefix)
  if (!rawService || rawService.length < 2) {
    return { ok: false, error: "Please select a valid service or inquiry category." };
  }
  if (rawService.length > 120) {
    return { ok: false, error: "Service category cannot exceed 120 characters." };
  }
  if (SINGLE_LINE_CONTROL_RE.test(rawService) || !isAllowedInquiryService(rawService)) {
    return { ok: false, error: "Selected service category is invalid." };
  }

  // 5. Validate `budget` (optional, max 160 chars, single-line)
  let normalizedBudget: string | null = "Not specified";
  if (rawBudget) {
    if (rawBudget.length > 160) {
      return { ok: false, error: "Budget details cannot exceed 160 characters." };
    }
    if (SINGLE_LINE_CONTROL_RE.test(rawBudget)) {
      return { ok: false, error: "Budget field contains invalid characters." };
    }
    normalizedBudget = rawBudget;
  }

  // 6. Validate `location` (optional, max 160 chars, single-line)
  let normalizedLocation: string | null = "Assam / Online";
  if (rawLocation) {
    if (rawLocation.length > 160) {
      return { ok: false, error: "Location cannot exceed 160 characters." };
    }
    if (SINGLE_LINE_CONTROL_RE.test(rawLocation)) {
      return { ok: false, error: "Location field contains invalid characters." };
    }
    normalizedLocation = rawLocation;
  }

  // 7. Validate `message` (required, 2..3000 chars, no unsafe control chars)
  if (!rawMessage || rawMessage.length < 2) {
    return { ok: false, error: "Please provide project details or a message (at least 2 characters)." };
  }
  if (rawMessage.length > 3000) {
    return { ok: false, error: "Message cannot exceed 3,000 characters." };
  }
  if (MULTI_LINE_UNSAFE_CONTROL_RE.test(rawMessage)) {
    return { ok: false, error: "Message contains invalid control characters." };
  }

  return {
    ok: true,
    record: {
      id: generateServerInquiryId(),
      name: rawName,
      phone: normalizedPhone,
      email: rawEmail.toLowerCase(),
      service: rawService,
      budget: normalizedBudget,
      message: rawMessage,
      location: normalizedLocation,
      status: "NEW",
    },
  };
}

function isValidIpv4Address(ip: string): boolean {
  const parts = ip.split(".");
  if (parts.length !== 4) return false;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return false;
    if (part.length > 1 && part.startsWith("0")) return false;
    const num = Number(part);
    if (num < 0 || num > 255) return false;
  }
  return true;
}

function isValidIpv6Address(ip: string): boolean {
  if (!ip.includes(":")) return false;
  if (!/^[0-9a-f:]+$/i.test(ip)) return false;
  const doubleColonParts = ip.split("::");
  if (doubleColonParts.length > 2) return false;
  const groups = ip.split(":").filter((g) => g.length > 0);
  if (doubleColonParts.length === 1 && groups.length !== 8) return false;
  if (doubleColonParts.length === 2 && groups.length > 7) return false;
  return groups.every((g) => /^[0-9a-f]{1,4}$/i.test(g));
}

export function normalizeInquiryClientIp(rawIp: string | null | undefined): string | null {
  if (!rawIp || typeof rawIp !== "string") return null;
  let candidate = rawIp.trim().toLowerCase();
  if (!candidate || candidate.length > 100) return null;

  // Strip IPv6 zone index if present (e.g. fe80::1%eth0)
  const zoneIdx = candidate.indexOf("%");
  if (zoneIdx !== -1) {
    candidate = candidate.slice(0, zoneIdx);
  }

  // Strip bracketed IPv6 with optional port: [::1]:3000
  if (candidate.startsWith("[")) {
    const closeBracket = candidate.indexOf("]");
    if (closeBracket === -1) return null;
    candidate = candidate.slice(1, closeBracket);
  }

  // Normalize IPv4-mapped IPv6 prefix
  if (candidate.startsWith("::ffff:")) {
    const mappedV4 = candidate.slice("::ffff:".length);
    if (isValidIpv4Address(mappedV4)) {
      candidate = mappedV4;
    }
  }

  // Strip IPv4:port if present
  if (candidate.includes(".") && candidate.includes(":")) {
    const lastColon = candidate.lastIndexOf(":");
    const maybeIp = candidate.slice(0, lastColon);
    const maybePort = candidate.slice(lastColon + 1);
    if (/^\d{1,5}$/.test(maybePort) && isValidIpv4Address(maybeIp)) {
      candidate = maybeIp;
    }
  }

  if (candidate === "::1" || candidate === "0:0:0:0:0:0:0:1") {
    return "127.0.0.1";
  }

  if (isValidIpv4Address(candidate) || isValidIpv6Address(candidate)) {
    return candidate;
  }

  return null;
}

/**
 * Extracts and normalizes the client IP from trusted platform headers.
 * Never trusts client-spoofed leftmost `X-Forwarded-For` values.
 * Returns `null` if no verifiable IP can be established (caller fails closed).
 */
export function extractTrustedInquiryClientIp(hdrs: { get(name: string): string | null }): string | null {
  // 1. Trusted Vercel edge header (`x-vercel-forwarded-for`), taking the rightmost platform-appended hop
  const vercelForwarded = hdrs.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    const hops = vercelForwarded
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (let i = hops.length - 1; i >= 0; i--) {
      const normalized = normalizeInquiryClientIp(hops[i]);
      if (normalized) return normalized;
    }
  }

  // 2. Trusted single-value platform IP header (`x-real-ip`)
  const realIp = normalizeInquiryClientIp(hdrs.get("x-real-ip"));
  if (realIp) return realIp;

  // 3. In non-production local development only, check rightmost `x-forwarded-for` hop
  if (process.env.NODE_ENV !== "production") {
    const forwardedFor = hdrs.get("x-forwarded-for");
    if (forwardedFor) {
      const hops = forwardedFor
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (hops.length > 0) {
        const rightmost = normalizeInquiryClientIp(hops[hops.length - 1]);
        if (rightmost) return rightmost;
      }
    }
  }

  return null;
}

/**
 * Computes a 64-character lowercase hexadecimal HMAC-SHA256 digest of the normalized
 * client IP using the dedicated `INQUIRY_RATE_LIMIT_SECRET` (minimum 32 chars).
 * Never reuses `JWT_SECRET` and never falls back to a hardcoded secret.
 */
export async function hashInquiryClientIp(
  normalizedIp: string | null | undefined,
  explicitSecret?: string
): Promise<string | null> {
  const ip = normalizeInquiryClientIp(normalizedIp);
  if (!ip) return null;

  const rawSecret = explicitSecret !== undefined ? explicitSecret : process.env.INQUIRY_RATE_LIMIT_SECRET;
  if (!rawSecret || typeof rawSecret !== "string") {
    return null;
  }
  const secret = rawSecret.trim();
  if (secret.length < 32) {
    return null;
  }

  if (typeof globalThis.crypto === "undefined" || !globalThis.crypto.subtle) {
    return null;
  }

  try {
    const encoder = new TextEncoder();
    const cryptoKey = await globalThis.crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sigBuffer = await globalThis.crypto.subtle.sign(
      "HMAC",
      cryptoKey,
      encoder.encode(`public_inquiry_ip_v1:${ip}`)
    );
    const bytes = new Uint8Array(sigBuffer);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

export interface PublicInquiryRateLimitResult {
  allowed: boolean;
  currentCount: number;
  remainingSubmissions: number;
  retryAfterSeconds: number;
  serviceError?: boolean;
}

/**
 * Atomically reserves a public inquiry submission slot in PostgreSQL via
 * `public.reserve_public_inquiry_submission`.
 * Fails closed (`allowed: false, serviceError: true`) if the RPC is missing or errors.
 * No in-memory or instance-local fallback is permitted.
 */
export async function reservePublicInquirySubmissionInDB(
  clientKeyHash: string,
  maxSubmissions = 5,
  windowSeconds = 900
): Promise<PublicInquiryRateLimitResult> {
  if (!clientKeyHash || !/^[0-9a-f]{64}$/.test(clientKeyHash)) {
    return {
      allowed: false,
      currentCount: 0,
      remainingSubmissions: 0,
      retryAfterSeconds: 900,
      serviceError: true,
    };
  }

  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) {
    return {
      allowed: false,
      currentCount: 0,
      remainingSubmissions: 0,
      retryAfterSeconds: 900,
      serviceError: true,
    };
  }

  try {
    const { data, error } = await supabaseAdmin.rpc("reserve_public_inquiry_submission", {
      p_client_key_hash: clientKeyHash,
      p_max_submissions: maxSubmissions,
      p_window_seconds: windowSeconds,
    });

    if (error || !data) {
      console.error("[Inquiry Security] Rate-limit RPC failed:", error?.code || "UNKNOWN");
      return {
        allowed: false,
        currentCount: 0,
        remainingSubmissions: 0,
        retryAfterSeconds: 900,
        serviceError: true,
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row || typeof row.submission_allowed !== "boolean") {
      return {
        allowed: false,
        currentCount: 0,
        remainingSubmissions: 0,
        retryAfterSeconds: 900,
        serviceError: true,
      };
    }

    return {
      allowed: row.submission_allowed,
      currentCount: Number(row.current_count ?? 0),
      remainingSubmissions: Number(row.remaining_submissions ?? 0),
      retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
    };
  } catch {
    return {
      allowed: false,
      currentCount: 0,
      remainingSubmissions: 0,
      retryAfterSeconds: 900,
      serviceError: true,
    };
  }
}

/**
 * Inserts a server-validated inquiry record using the privileged server-only
 * `supabaseAdmin` client. Never exposes raw database or PostgREST internals.
 */
export async function insertVerifiedInquiryInDB(record: ValidatedPublicInquiryRecord): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) {
    return {
      ok: false,
      error: "Inquiry service is temporarily unavailable. Please try again later.",
    };
  }

  try {
    const { error } = await supabaseAdmin.from("inquiries").insert({
      id: record.id,
      name: record.name,
      phone: record.phone,
      email: record.email,
      service: record.service,
      budget: record.budget,
      message: record.message,
      location: record.location,
      status: "NEW",
    });

    if (error) {
      console.error("[Inquiry Security] Database insertion failed:", error.code || "DB_ERROR");
      return {
        ok: false,
        error: "Unable to submit your inquiry right now. Please try again shortly.",
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Unable to submit your inquiry right now. Please try again shortly.",
    };
  }
}

export async function updateInquiryStatusInDB(id: string, status: string): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { error } = await supabaseAdmin.from("inquiries").update({ status }).eq("id", id);
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error updating inquiry status:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to update inquiry status in database.") };
  }
}

export async function deleteInquiryFromDB(id: string): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  try {
    const { error } = await supabaseAdmin.from("inquiries").delete().eq("id", id);
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Error deleting inquiry:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to delete inquiry from database.") };
  }
}

export async function getFinancesFromDB(): Promise<{
  records: IncomeRecord[];
  logs: IncomeAuditLog[];
} | null> {
  try {
    const [recordsRes, logsRes] = await Promise.all([
      supabaseAdmin.from("financial_records").select("*").order("created_at", { ascending: false }),
      supabaseAdmin.from("financial_logs").select("*").order("iso_date", { ascending: false }),
    ]);

    // FIN-01: Never treat a failed Supabase query as an empty database; return null so callers preserve existing state.
    if (recordsRes.error || logsRes.error) {
      throw recordsRes.error || logsRes.error;
    }

    const records: IncomeRecord[] = (recordsRes.data || []).map((r: any) => ({
      id: r.id,
      amount: Number(r.amount),
      totalAmount: Number(r.total_amount),
      pendingAmount: Number(r.pending_amount),
      paymentStatus: r.payment_status,
      dueDate: r.due_date || undefined,
      category: r.category,
      clientName: r.client_name,
      clientPhone: r.client_phone || undefined,
      projectDetails: r.project_details,
      date: r.date,
      paymentMethod: r.payment_method,
      createdAt: r.created_at,
    }));

    const logs: IncomeAuditLog[] = (logsRes.data || []).map((l: any) => ({
      id: l.id,
      action: l.action,
      description: l.description,
      timestamp: l.timestamp,
      isoDate: l.iso_date,
    }));

    return { records, logs };
  } catch (err) {
    console.error("Error fetching finances:", err);
    return null;
  }
}

const ALLOWED_FINANCIAL_RECORD_KEYS = new Set([
  "id",
  "amount",
  "totalAmount",
  "pendingAmount",
  "paymentStatus",
  "dueDate",
  "category",
  "clientName",
  "clientPhone",
  "projectDetails",
  "date",
  "paymentMethod",
  "createdAt",
]);

const ALLOWED_FINANCIAL_LOG_KEYS = new Set([
  "id",
  "action",
  "description",
  "timestamp",
  "isoDate",
]);

const ALLOWED_FINANCIAL_CATEGORIES = new Set([
  "Web & Digital Development",
  "Design & Architecture",
  "Build & Construction",
  "Branding & Creative",
  "Creator Campaigns",
  "Stay & Property",
  "Other Services",
]);

const ALLOWED_PAYMENT_STATUSES = new Set(["PAID", "PARTIAL", "PENDING"]);
const ALLOWED_AUDIT_ACTIONS = new Set(["ADDED", "EDITED", "DELETED"]);
const YMD_DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MAX_FINANCIAL_AMOUNT = 1_000_000_000; // 100 Crore upper sanity bound

export interface ValidatedFinancialRecordResult {
  ok: boolean;
  error?: string;
  record?: IncomeRecord;
}

export interface ValidatedFinancialLogResult {
  ok: boolean;
  error?: string;
  log?: IncomeAuditLog;
}

/**
 * Pure server-side financial record validator & normalizer (`Step 3.4 Task 1`).
 * - Rejects unexpected fields, non-finite/negative/excessive amounts, invalid categories,
 *   malformed dates, control characters, and inconsistent payment statuses.
 * - Normalizes `totalAmount`, `pendingAmount`, and `paymentStatus` server-side so existing
 *   financial calculations and business rules are strictly preserved.
 */
export function validateFinancialRecordInput(rawRecord: unknown): ValidatedFinancialRecordResult {
  if (!rawRecord || typeof rawRecord !== "object" || Array.isArray(rawRecord)) {
    return { ok: false, error: "Invalid financial transaction payload." };
  }

  const obj = rawRecord as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!ALLOWED_FINANCIAL_RECORD_KEYS.has(key)) {
      return { ok: false, error: `Unexpected field in financial transaction: ${key}.` };
    }
  }

  const id = typeof obj.id === "string" ? obj.id.trim() : "";
  if (!id || id.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return { ok: false, error: "Invalid transaction ID format." };
  }

  const amount = typeof obj.amount === "number" ? obj.amount : Number(obj.amount);
  if (!Number.isFinite(amount) || amount < 0 || amount > MAX_FINANCIAL_AMOUNT) {
    return { ok: false, error: "Received amount must be a valid non-negative number." };
  }

  const rawTotal =
    obj.totalAmount !== undefined && obj.totalAmount !== null && obj.totalAmount !== ""
      ? typeof obj.totalAmount === "number"
        ? obj.totalAmount
        : Number(obj.totalAmount)
      : amount;
  if (!Number.isFinite(rawTotal) || rawTotal < 0 || rawTotal > MAX_FINANCIAL_AMOUNT) {
    return { ok: false, error: "Total deal value must be a valid non-negative number." };
  }
  if (rawTotal < amount) {
    return { ok: false, error: "Total deal value cannot be lower than the received amount." };
  }

  const totalAmount = rawTotal;
  const pendingAmount = Math.max(0, totalAmount - amount);

  let expectedStatus: "PAID" | "PARTIAL" | "PENDING" = "PAID";
  if (pendingAmount === 0) {
    expectedStatus = "PAID";
  } else if (amount > 0) {
    expectedStatus = "PARTIAL";
  } else {
    expectedStatus = "PENDING";
  }

  if (
    obj.paymentStatus !== undefined &&
    (typeof obj.paymentStatus !== "string" || !ALLOWED_PAYMENT_STATUSES.has(obj.paymentStatus))
  ) {
    return { ok: false, error: "Invalid payment status value." };
  }

  const category = typeof obj.category === "string" ? obj.category.trim() : "";
  if (!category || !ALLOWED_FINANCIAL_CATEGORIES.has(category)) {
    return { ok: false, error: "Invalid financial category." };
  }

  const clientName = typeof obj.clientName === "string" ? obj.clientName.trim() : "";
  if (!clientName || clientName.length < 1 || clientName.length > 160 || SINGLE_LINE_CONTROL_RE.test(clientName)) {
    return { ok: false, error: "Client name is required (1 to 160 characters, single line)." };
  }

  let clientPhone = "";
  if (obj.clientPhone !== undefined && obj.clientPhone !== null) {
    if (typeof obj.clientPhone !== "string") {
      return { ok: false, error: "Invalid client phone format." };
    }
    clientPhone = obj.clientPhone.trim();
    if (clientPhone.length > 40 || SINGLE_LINE_CONTROL_RE.test(clientPhone)) {
      return { ok: false, error: "Client phone cannot exceed 40 characters or contain control characters." };
    }
  }

  let projectDetails = "";
  if (obj.projectDetails !== undefined && obj.projectDetails !== null) {
    if (typeof obj.projectDetails !== "string") {
      return { ok: false, error: "Invalid project details format." };
    }
    projectDetails = obj.projectDetails.trim();
    if (projectDetails.length > 2000 || MULTI_LINE_UNSAFE_CONTROL_RE.test(projectDetails)) {
      return { ok: false, error: "Project details cannot exceed 2,000 characters." };
    }
  }

  const date = typeof obj.date === "string" ? obj.date.trim() : "";
  if (!date || !YMD_DATE_RE.test(date)) {
    return { ok: false, error: "Transaction date must be in YYYY-MM-DD format." };
  }

  let dueDate: string | undefined = undefined;
  if (obj.dueDate !== undefined && obj.dueDate !== null && obj.dueDate !== "") {
    if (typeof obj.dueDate !== "string") {
      return { ok: false, error: "Invalid due date format." };
    }
    const trimmedDue = obj.dueDate.trim();
    if (trimmedDue) {
      if (!YMD_DATE_RE.test(trimmedDue)) {
        return { ok: false, error: "Due date must be in YYYY-MM-DD format." };
      }
      dueDate = trimmedDue;
    }
  }

  const paymentMethod =
    typeof obj.paymentMethod === "string" && obj.paymentMethod.trim().length > 0
      ? obj.paymentMethod.trim()
      : "Bank Transfer";
  if (paymentMethod.length > 80 || SINGLE_LINE_CONTROL_RE.test(paymentMethod)) {
    return { ok: false, error: "Invalid payment method." };
  }

  let createdAt = new Date().toISOString();
  if (obj.createdAt !== undefined && obj.createdAt !== null && obj.createdAt !== "") {
    if (typeof obj.createdAt !== "string" || obj.createdAt.length > 64 || SINGLE_LINE_CONTROL_RE.test(obj.createdAt)) {
      return { ok: false, error: "Invalid createdAt timestamp." };
    }
    createdAt = obj.createdAt.trim();
  }

  return {
    ok: true,
    record: {
      id,
      amount,
      totalAmount,
      pendingAmount,
      paymentStatus: expectedStatus,
      dueDate,
      category,
      clientName,
      clientPhone,
      projectDetails,
      date,
      paymentMethod,
      createdAt,
    },
  };
}

/**
 * Pure server-side financial audit log validator (`Step 3.4 Task 1`).
 */
export function validateFinancialAuditLogInput(
  rawLog: unknown,
  expectedAction?: "ADDED" | "EDITED" | "DELETED"
): ValidatedFinancialLogResult {
  if (!rawLog || typeof rawLog !== "object" || Array.isArray(rawLog)) {
    return { ok: false, error: "Invalid financial audit log payload." };
  }

  const obj = rawLog as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!ALLOWED_FINANCIAL_LOG_KEYS.has(key)) {
      return { ok: false, error: `Unexpected field in financial audit log: ${key}.` };
    }
  }

  const id = typeof obj.id === "string" ? obj.id.trim() : "";
  if (!id || id.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return { ok: false, error: "Invalid audit log ID format." };
  }

  const action = typeof obj.action === "string" ? obj.action.trim() : "";
  if (!ALLOWED_AUDIT_ACTIONS.has(action)) {
    return { ok: false, error: "Invalid audit log action." };
  }
  if (expectedAction && action !== expectedAction) {
    return { ok: false, error: `Audit log action must be ${expectedAction}.` };
  }

  const description = typeof obj.description === "string" ? obj.description.trim() : "";
  if (!description || description.length < 2 || description.length > 500 || SINGLE_LINE_CONTROL_RE.test(description)) {
    return { ok: false, error: "Invalid audit log description." };
  }

  const timestamp =
    typeof obj.timestamp === "string" && obj.timestamp.trim().length > 0
      ? obj.timestamp.trim()
      : new Date().toLocaleString("en-US");
  if (timestamp.length > 80 || SINGLE_LINE_CONTROL_RE.test(timestamp)) {
    return { ok: false, error: "Invalid audit log timestamp." };
  }

  let isoDate = new Date().toISOString();
  if (obj.isoDate !== undefined && obj.isoDate !== null && obj.isoDate !== "") {
    if (typeof obj.isoDate !== "string" || obj.isoDate.length > 64 || SINGLE_LINE_CONTROL_RE.test(obj.isoDate)) {
      return { ok: false, error: "Invalid audit log ISO date." };
    }
    isoDate = obj.isoDate.trim();
  }

  return {
    ok: true,
    log: {
      id,
      action: action as "ADDED" | "EDITED" | "DELETED",
      description,
      timestamp,
      isoDate,
    },
  };
}

export async function upsertFinancialRecordInDB(record: IncomeRecord, log: IncomeAuditLog): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  const validatedRecord = validateFinancialRecordInput(record);
  if (!validatedRecord.ok || !validatedRecord.record) {
    return { ok: false, error: validatedRecord.error || "Invalid financial transaction data." };
  }

  const validatedLog = validateFinancialAuditLogInput(log);
  if (!validatedLog.ok || !validatedLog.log || validatedLog.log.action === "DELETED") {
    return {
      ok: false,
      error:
        validatedLog.log?.action === "DELETED"
          ? "Audit log action for upsert must be ADDED or EDITED."
          : validatedLog.error || "Financial audit log is required.",
    };
  }

  const r = validatedRecord.record;
  const cleanLog = validatedLog.log;

  try {
    const { error } = await supabaseAdmin.rpc("upsert_financial_record_with_log", {
      p_id: r.id,
      p_amount: r.amount,
      p_total_amount: r.totalAmount,
      p_pending_amount: r.pendingAmount,
      p_payment_status: r.paymentStatus,
      p_due_date: r.dueDate || null,
      p_category: r.category,
      p_client_name: r.clientName,
      p_client_phone: r.clientPhone || null,
      p_project_details: r.projectDetails,
      p_date: r.date,
      p_payment_method: r.paymentMethod,
      p_log_id: cleanLog.id,
      p_log_action: cleanLog.action,
      p_log_description: cleanLog.description,
      p_log_timestamp: cleanLog.timestamp,
      p_log_iso_date: cleanLog.isoDate || new Date().toISOString(),
    });

    if (error) {
      if (error.code === "PGRST202") {
        return {
          ok: false,
          error:
            "Atomic financial mutation RPC (upsert_financial_record_with_log) is unavailable. Apply Step 4 migration 20261127_step4_atomic_financial_mutations_REVISED.sql.",
        };
      }
      throw error;
    }

    return { ok: true };
  } catch (err) {
    console.error("Error upserting financial record:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to save financial transaction in database.") };
  }
}

export async function deleteFinancialRecordInDB(id: string, log: IncomeAuditLog): Promise<MutationResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  const cleanId = typeof id === "string" ? id.trim() : "";
  if (!cleanId || cleanId.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(cleanId)) {
    return { ok: false, error: "Invalid transaction ID for deletion." };
  }

  const validatedLog = validateFinancialAuditLogInput(log, "DELETED");
  if (!validatedLog.ok || !validatedLog.log) {
    return { ok: false, error: validatedLog.error || "Deletion audit log is required." };
  }
  const cleanLog = validatedLog.log;

  try {
    const { data, error } = await supabaseAdmin.rpc("delete_financial_record_with_log", {
      p_record_id: cleanId,
      p_log_id: cleanLog.id,
      p_log_action: cleanLog.action,
      p_log_description: cleanLog.description,
      p_log_timestamp: cleanLog.timestamp,
      p_log_iso_date: cleanLog.isoDate || new Date().toISOString(),
    });

    if (error) {
      if (error.code === "PGRST202") {
        return {
          ok: false,
          error:
            "Atomic financial deletion RPC (delete_financial_record_with_log) is unavailable. Apply Step 4 migration 20261127_step4_atomic_financial_mutations_REVISED.sql.",
        };
      }
      throw error;
    }

    if (data !== true) {
      return {
        ok: false,
        error: "Transaction record was not found in database.",
      };
    }

    return { ok: true };
  } catch (err) {
    console.error("Error deleting financial record:", err);
    return { ok: false, error: formatSupabaseError(err, "Failed to delete financial transaction from database.") };
  }
}

// -------------------------------------------------------------
// 9. FULL DATABASE BACKUP RESTORATION (Validated Upsert-First Sync)
// -------------------------------------------------------------
export interface FullBackupPayload {
  projects?: ProjectItem[];
  creators?: Creator[];
  topCreatorIds?: string[];
  testimonials?: TestimonialItem[];
  partnerBrands?: PartnerBrand[];
  rentals?: RentalProperty[];
  hotels?: StayProperty[];
  inquiries?: any[];
  incomeRecords?: IncomeRecord[];
  incomeAuditLogs?: IncomeAuditLog[];
  studioServices?: StudioServiceDetail[];
  buildServices?: BuildServiceDetail[];
  materials?: MaterialCategory[];
  aboutData?: AboutPageData;
  contactData?: ContactDetailsData;
  settings?: Record<string, any>;
  systemPreferences?: Record<string, any>;
  exportedAt?: string;
  version?: string;
}

export interface RestoreBackupResult extends MutationResult {
  restoredTables?: string[];
  failedTables?: { table: string; error: string }[];
}

async function syncTableUpsertFirst(
  table: string,
  rows: Record<string, any>[],
  allowEmptyDelete: boolean
): Promise<void> {
  const { data: existingData, error: fetchErr } = await supabaseAdmin
    .from(table)
    .select("id");
  if (fetchErr) throw fetchErr;

  const existingIds = (existingData || []).map((r: any) => String(r.id));

  if (rows.length === 0) {
    if (allowEmptyDelete && existingIds.length > 0) {
      const { error: delErr } = await supabaseAdmin
        .from(table)
        .delete()
        .in("id", existingIds);
      if (delErr) throw delErr;
    }
    return;
  }

  // 1. Upsert all target rows first — if this fails, zero existing records are deleted
  const { error: upsertErr } = await supabaseAdmin
    .from(table)
    .upsert(rows, { onConflict: "id" });
  if (upsertErr) throw upsertErr;

  // 2. Only after upsert succeeds, prune stale IDs not present in the backup snapshot
  const keepIds = new Set(rows.map((r) => String(r.id)));
  const staleIds = existingIds.filter((id) => !keepIds.has(id));
  if (staleIds.length > 0) {
    const { error: pruneErr } = await supabaseAdmin
      .from(table)
      .delete()
      .in("id", staleIds);
    if (pruneErr) throw pruneErr;
  }
}

export async function restoreFullBackupInDB(
  payload: FullBackupPayload
): Promise<RestoreBackupResult> {
  const keyCheck = checkServiceRoleConfigured();
  if (keyCheck) return keyCheck;

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return {
      ok: false,
      error: "Invalid backup payload: expected a JSON backup object.",
    };
  }

  const arrayCollections: (keyof FullBackupPayload)[] = [
    "projects",
    "creators",
    "topCreatorIds",
    "testimonials",
    "partnerBrands",
    "rentals",
    "hotels",
    "inquiries",
    "incomeRecords",
    "incomeAuditLogs",
    "studioServices",
    "buildServices",
    "materials",
  ];

  // 1. Pre-flight validation before ANY database write occurs
  let hasAnyRecognizedField = false;
  for (const key of arrayCollections) {
    if (payload[key] !== undefined) {
      hasAnyRecognizedField = true;
      if (!Array.isArray(payload[key])) {
        return {
          ok: false,
          error: `Invalid backup structure: "${String(key)}" must be an array.`,
        };
      }
    }
  }
  if (payload.aboutData !== undefined) {
    hasAnyRecognizedField = true;
    if (!payload.aboutData || typeof payload.aboutData !== "object" || Array.isArray(payload.aboutData)) {
      return { ok: false, error: 'Invalid backup structure: "aboutData" must be an object.' };
    }
  }
  if (payload.contactData !== undefined) {
    hasAnyRecognizedField = true;
    if (!payload.contactData || typeof payload.contactData !== "object" || Array.isArray(payload.contactData)) {
      return { ok: false, error: 'Invalid backup structure: "contactData" must be an object.' };
    }
  }

  if (!hasAnyRecognizedField) {
    return {
      ok: false,
      error: "Backup file does not contain any recognized Design Nayan collections.",
    };
  }

  // Validate required record fields across provided collections before writing
  if (Array.isArray(payload.projects)) {
    for (const p of payload.projects) {
      if (!p || typeof p !== "object" || !p.id || !p.title || !p.slug) {
        return { ok: false, error: "Invalid project record in backup (missing id, title, or slug)." };
      }
    }
  }
  if (Array.isArray(payload.creators)) {
    for (const c of payload.creators) {
      if (!c || typeof c !== "object" || !c.id || !c.name) {
        return { ok: false, error: "Invalid creator record in backup (missing id or name)." };
      }
    }
  }
  if (Array.isArray(payload.studioServices)) {
    for (const s of payload.studioServices) {
      if (!s || typeof s !== "object" || !s.id || !s.title) {
        return { ok: false, error: "Invalid studio service record in backup (missing id or title)." };
      }
    }
  }
  if (Array.isArray(payload.buildServices)) {
    for (const b of payload.buildServices) {
      if (!b || typeof b !== "object" || !b.id || !b.title) {
        return { ok: false, error: "Invalid build service record in backup (missing id or title)." };
      }
    }
  }
  if (Array.isArray(payload.rentals)) {
    for (const r of payload.rentals) {
      if (!r || typeof r !== "object" || !r.id || !r.title) {
        return { ok: false, error: "Invalid rental property record in backup (missing id or title)." };
      }
    }
  }
  if (Array.isArray(payload.hotels)) {
    for (const h of payload.hotels) {
      if (!h || typeof h !== "object" || !h.id || !h.title) {
        return { ok: false, error: "Invalid hotel property record in backup (missing id or title)." };
      }
    }
  }
  if (Array.isArray(payload.testimonials)) {
    for (const t of payload.testimonials) {
      if (!t || typeof t !== "object" || !t.id || !t.name || !t.quote) {
        return { ok: false, error: "Invalid testimonial record in backup (missing id, name, or quote)." };
      }
    }
  }

  // Step 3 Part A Final Correction (Backup Restore Integrity):
  // Until a transactional bulk financial restore RPC exists alongside Step 4 protections,
  // safely reject any backup containing financial records or financial audit logs BEFORE
  // touching any table, and never prune or overwrite existing financial_records or financial_logs.
  const hasFinancialRecords = Array.isArray(payload.incomeRecords) && payload.incomeRecords.length > 0;
  const hasFinancialAuditLogs = Array.isArray(payload.incomeAuditLogs) && payload.incomeAuditLogs.length > 0;
  if (hasFinancialRecords || hasFinancialAuditLogs) {
    return {
      ok: false,
      error:
        "Financial backup restoration is temporarily unavailable until transactional financial restore support is enabled. Remove financial records and financial audit logs from the backup file to restore non-financial content safely.",
    };
  }

  const isExplicitFullBackup = Boolean(payload.version || payload.exportedAt);
  const nowIso = new Date().toISOString();
  const restoredTables: string[] = [];
  const failedTables: { table: string; error: string }[] = [];

  const runTableStep = async (tableLabel: string, fn: () => Promise<void>) => {
    try {
      await fn();
      restoredTables.push(tableLabel);
    } catch (err) {
      console.error(`Error restoring ${tableLabel}:`, err);
      failedTables.push({
        table: tableLabel,
        error: formatSupabaseError(err, `Failed to restore ${tableLabel}.`),
      });
    }
  };

  // 1. Projects
  if (Array.isArray(payload.projects)) {
    await runTableStep("projects", async () => {
      const rows = payload.projects!.map((project) => ({
        id: project.id,
        slug: project.slug,
        title: project.title,
        location: project.location,
        category_tag: project.categoryTag,
        image: project.image,
        href: project.href || `/portfolio/${project.slug}`,
        year: project.year,
        area: project.area,
        client: project.client,
        overview: project.overview || "",
        highlights: project.highlights || [],
        gallery: project.gallery || [],
        updated_at: nowIso,
      }));
      await syncTableUpsertFirst("projects", rows, isExplicitFullBackup);
    });
  }

  // 2. Creators
  if (Array.isArray(payload.creators)) {
    await runTableStep("creators", async () => {
      const rows = payload.creators!.map((creator) => ({
        id: creator.id,
        name: creator.name,
        handle: creator.handle,
        role: creator.role,
        category: creator.category,
        formats: creator.formats || [],
        tier: creator.tier,
        location: creator.location,
        avatar: creator.avatar,
        featured_image: creator.featuredImage,
        secondary_image: creator.secondaryImage || creator.avatar,
        verified: creator.verified ?? true,
        engagement_rate: creator.engagementRate,
        followers_count: creator.followersCount,
        avg_views: creator.avgViews,
        starting_rate: creator.startingRate,
        turnaround_days: creator.turnaroundDays,
        bio: creator.bio || "",
        past_brands: creator.pastBrands || [],
        tags: creator.tags || [],
        demographics: creator.demographics || { topLocations: [], ageGroup: "", genderSplit: "" },
        case_studies: creator.caseStudies || [],
        packages: creator.packages || [],
        video_preview_url: creator.videoPreviewUrl || null,
        featured_in_hero: creator.featuredInHero || false,
        updated_at: nowIso,
      }));
      await syncTableUpsertFirst("creators", rows, isExplicitFullBackup);
    });
  }

  // 3. Studio Services (preserving displayOrder / array index)
  if (Array.isArray(payload.studioServices)) {
    await runTableStep("studio_services", async () => {
      const rows = payload.studioServices!.map((service, idx) => ({
        id: service.id,
        title: service.title,
        category: service.category,
        badge: service.badge || "",
        description: service.description,
        icon_name: service.iconName,
        deliverables: service.deliverables || [],
        specs: service.specs || [],
        price_guide: service.priceGuide,
        turnaround: service.turnaround,
        popular: service.popular || false,
        display_order: typeof service.displayOrder === "number" ? service.displayOrder : idx,
        updated_at: nowIso,
      }));
      await syncTableUpsertFirst("studio_services", rows, isExplicitFullBackup);
    });
  }

  // 4. Build Services (preserving displayOrder / array index)
  if (Array.isArray(payload.buildServices)) {
    await runTableStep("build_services", async () => {
      const rows = payload.buildServices!.map((service, idx) => ({
        id: service.id,
        title: service.title,
        badge: service.badge || "",
        description: service.description,
        icon_name: service.iconName,
        deliverables: service.deliverables || [],
        specs: service.specs || [],
        price_guide: service.priceGuide,
        turnaround: service.turnaround,
        popular: service.popular || false,
        display_order: typeof service.displayOrder === "number" ? service.displayOrder : idx,
        updated_at: nowIso,
      }));
      await syncTableUpsertFirst("build_services", rows, isExplicitFullBackup);
    });
  }

  // 5. Building Materials
  if (Array.isArray(payload.materials)) {
    await runTableStep("building_materials", async () => {
      const res = await saveAllMaterialsInDB(payload.materials!, {
        allowEmptyDelete: isExplicitFullBackup,
      });
      if (!res.ok) throw new Error(res.error || "Failed to restore building_materials.");
    });
  }

  // 6. Testimonials
  if (Array.isArray(payload.testimonials)) {
    await runTableStep("testimonials", async () => {
      const rows = payload.testimonials!.map((t) => ({
        id: t.id,
        quote: t.quote,
        name: t.name,
        role: t.role,
        rating: t.rating || 5,
        avatar: t.avatar,
        updated_at: nowIso,
      }));
      await syncTableUpsertFirst("testimonials", rows, isExplicitFullBackup);
    });
  }

  // 7. Partner Brands
  if (Array.isArray(payload.partnerBrands)) {
    await runTableStep("partner_brands", async () => {
      const res = await saveAllPartnerBrandsInDB(payload.partnerBrands!, {
        allowEmptyDelete: isExplicitFullBackup,
      });
      if (!res.ok) throw new Error(res.error || "Failed to restore partner_brands.");
    });
  }

  // 8. Stay Rentals
  if (Array.isArray(payload.rentals)) {
    await runTableStep("stay_rentals", async () => {
      const rows = payload.rentals!.map((rental) => ({
        id: rental.id,
        slug: rental.slug,
        title: rental.title,
        locality: rental.locality,
        city: rental.city,
        property_type: rental.propertyType,
        monthly_rent: rental.monthlyRent,
        security_deposit: rental.securityDeposit,
        carpet_area_sqft: rental.carpetAreaSqFt,
        bedrooms: rental.bedrooms,
        bathrooms: rental.bathrooms,
        furnishing: rental.furnishing,
        image: rental.image,
        amenities: rental.amenities || [],
        description: rental.description || "",
        updated_at: nowIso,
      }));
      await syncTableUpsertFirst("stay_rentals", rows, isExplicitFullBackup);
    });
  }

  // 9. Stay Hotels
  if (Array.isArray(payload.hotels)) {
    await runTableStep("stay_hotels", async () => {
      const rows = payload.hotels!.map((hotel) => ({
        id: hotel.id,
        slug: hotel.slug,
        title: hotel.title,
        location: hotel.location,
        city: hotel.city,
        category: hotel.category,
        price_per_night: hotel.pricePerNight,
        rating: hotel.rating,
        reviews_count: hotel.reviewsCount,
        image: hotel.image,
        tag: hotel.tag || "",
        guests: hotel.guests,
        bedrooms: hotel.bedrooms,
        bathrooms: hotel.bathrooms,
        amenities: hotel.amenities || [],
        description: hotel.description || "",
        updated_at: nowIso,
      }));
      await syncTableUpsertFirst("stay_hotels", rows, isExplicitFullBackup);
    });
  }

  // 10. Inquiries
  if (Array.isArray(payload.inquiries)) {
    await runTableStep("inquiries", async () => {
      const rows = payload.inquiries!
        .filter((inq) => inq && typeof inq === "object" && inq.id)
        .map((inq) => ({
          id: String(inq.id),
          name: inq.name || "Unknown",
          phone: inq.phone || null,
          email: inq.email || null,
          service: inq.service || "General Inquiry",
          budget: inq.budget || null,
          message: inq.message || null,
          location: inq.location || null,
          status: inq.status || "NEW",
        }));
      await syncTableUpsertFirst("inquiries", rows, isExplicitFullBackup);
    });
  }

  // 11 & 12. Financial Records & Financial Audit Logs are intentionally NOT mutated during
  // backup restore until a transactional bulk financial restore RPC is available.
  // Existing financial_records and permanent financial_logs history are preserved untouched.

  // 13. Site Settings (aboutData, contactData, topCreatorIds)
  if (
    payload.aboutData !== undefined ||
    payload.contactData !== undefined ||
    Array.isArray(payload.topCreatorIds)
  ) {
    await runTableStep("site_settings", async () => {
      const updatePatch: Record<string, any> = { updated_at: nowIso };
      if (payload.aboutData !== undefined) {
        updatePatch.about_data = payload.aboutData;
      }
      if (payload.contactData !== undefined) {
        updatePatch.contact_data = payload.contactData;
      }
      if (Array.isArray(payload.topCreatorIds)) {
        updatePatch.top_creator_ids = payload.topCreatorIds.slice(0, 5);
      }

      const { error } = await supabaseAdmin
        .from("site_settings")
        .update(updatePatch)
        .eq("id", "primary");
      if (error) throw error;
    });
  }

  if (failedTables.length > 0) {
    const failedSummary = failedTables
      .map((f) => `${f.table} (${f.error})`)
      .join("; ");
    return {
      ok: false,
      error: `Backup restore failed on ${failedTables.length} table(s): ${failedSummary}`,
      restoredTables,
      failedTables,
    };
  }

  return {
    ok: true,
    restoredTables,
    failedTables: [],
  };
}
