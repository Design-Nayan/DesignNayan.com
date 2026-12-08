"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { isAuthenticatedAdmin, getAdmin2FAStatusFromDB } from "./server-auth";
import {
  MutationResult,
  SignedUploadUrlResult,
  createSignedMediaUploadUrlInDB,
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
  upsertCreatorInDB,
  deleteCreatorFromDB,
  upsertProjectInDB,
  deleteProjectFromDB,
  upsertStayRentalInDB,
  deleteStayRentalFromDB,
  upsertStayHotelInDB,
  deleteStayHotelFromDB,
  upsertStudioServiceInDB,
  deleteStudioServiceFromDB,
  upsertBuildServiceInDB,
  deleteBuildServiceFromDB,
  upsertMaterialInDB,
  deleteMaterialFromDB,
  saveAllMaterialsInDB,
  upsertTestimonialInDB,
  deleteTestimonialFromDB,
  upsertPartnerBrandInDB,
  deletePartnerBrandFromDB,
  saveAllPartnerBrandsInDB,
  updateContactDetailsInDB,
  updateAboutContentInDB,
  updateTopCreatorsInDB,
  getAdminEmailFromDB,
  updateAdminEmailInDB,
  getInquiriesFromDB,
  getFinancesFromDB,
  upsertFinancialRecordInDB,
  deleteFinancialRecordInDB,
  updateInquiryStatusInDB,
  deleteInquiryFromDB,
  PublicInquirySubmissionInput,
  validatePublicInquiryInput,
  extractTrustedInquiryClientIp,
  hashInquiryClientIp,
  reservePublicInquirySubmissionInDB,
  insertVerifiedInquiryInDB,
  FullBackupPayload,
  RestoreBackupResult,
  restoreFullBackupInDB,
} from "./db-service";
import { Creator } from "@/modules/creators/creators.types";
import { ProjectItem } from "@/modules/projects/types/projects.types";
import { RentalProperty, StayProperty } from "@/modules/stay/types/stay.types";
import { StudioServiceDetail } from "@/modules/studio/types/studio.types";
import { BuildServiceDetail, MaterialCategory } from "@/modules/build/types/build.types";
import { TestimonialItem } from "@/modules/testimonials/types/testimonials.types";
import { PartnerBrand } from "@/modules/brands/types/brands.types";
import { AboutPageData } from "@/modules/about/types/about.types";
import { ContactDetailsData } from "@/modules/contact/types/contact.types";
import { IncomeRecord, IncomeAuditLog } from "@/app/admin/finances-shared";

async function verifyAuth() {
  const isAuth = await isAuthenticatedAdmin();
  if (!isAuth) {
    throw new Error("Unauthorized admin access. Please sign in again.");
  }
}

function safeRevalidate(paths: string[], revalidateRootLayout = false) {
  try {
    if (revalidateRootLayout) {
      revalidatePath("/", "layout");
    }
    for (const p of paths) {
      if (p.includes("[")) {
        revalidatePath(p, "page");
      } else {
        revalidatePath(p);
      }
    }
  } catch (err) {
    console.warn("revalidatePath skipped or failed:", err);
  }
}

// 0. Signed Media Upload URL (Supabase Storage Direct Upload)
export async function serverCreateSignedUploadUrl(params: {
  fileName: string;
  contentType: string;
  fileSize: number;
  folder: string;
}): Promise<SignedUploadUrlResult> {
  try {
    await verifyAuth();
    return await createSignedMediaUploadUrlInDB(params);
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || "Unauthorized or failed to generate signed upload URL.",
    };
  }
}

// 1. Creators
export async function serverUpsertCreator(creator: Creator): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await upsertCreatorInDB(creator);
    if (res.ok) {
      safeRevalidate(["/", "/creators", "/creators/search"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to save creator." };
  }
}

export async function serverDeleteCreator(id: string): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await deleteCreatorFromDB(id);
    if (res.ok) {
      safeRevalidate(["/", "/creators", "/creators/search"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to delete creator." };
  }
}

// 2. Projects
export async function serverUpsertProject(
  project: ProjectItem,
  previousSlug?: string
): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await upsertProjectInDB(project);
    if (res.ok) {
      const resolvedSlug = res.slug || project.slug;
      const paths = ["/", "/portfolio", "/portfolio/[slug]"];
      if (resolvedSlug) {
        paths.push(`/portfolio/${resolvedSlug}`);
      }
      if (previousSlug && previousSlug !== resolvedSlug) {
        paths.push(`/portfolio/${previousSlug}`);
      }
      safeRevalidate(paths);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to save portfolio project." };
  }
}

export async function serverDeleteProject(id: string, slug?: string): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await deleteProjectFromDB(id);
    if (res.ok) {
      const deletedSlug = res.slug || slug;
      const paths = ["/", "/portfolio", "/portfolio/[slug]"];
      if (deletedSlug) {
        paths.push(`/portfolio/${deletedSlug}`);
      }
      safeRevalidate(paths);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to delete portfolio project." };
  }
}

// 3. Stays
export async function serverUpsertStayRental(rental: RentalProperty): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await upsertStayRentalInDB(rental);
    if (res.ok) {
      safeRevalidate(["/", "/stay", "/stay/rentals"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to save rental listing." };
  }
}

export async function serverDeleteStayRental(id: string): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await deleteStayRentalFromDB(id);
    if (res.ok) {
      safeRevalidate(["/", "/stay", "/stay/rentals"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to delete rental listing." };
  }
}

export async function serverUpsertStayHotel(hotel: StayProperty): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await upsertStayHotelInDB(hotel);
    if (res.ok) {
      safeRevalidate(["/", "/stay", "/stay/hotels"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to save hotel/villa listing." };
  }
}

export async function serverDeleteStayHotel(id: string): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await deleteStayHotelFromDB(id);
    if (res.ok) {
      safeRevalidate(["/", "/stay", "/stay/hotels"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to delete hotel/villa listing." };
  }
}

// 4. Studio & Build Services
export async function serverUpsertStudioService(
  service: StudioServiceDetail,
  order?: number
): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await upsertStudioServiceInDB(service, order);
    if (res.ok) {
      safeRevalidate(["/", "/studio"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to save studio service." };
  }
}

export async function serverDeleteStudioService(id: string): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await deleteStudioServiceFromDB(id);
    if (res.ok) {
      safeRevalidate(["/", "/studio"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to delete studio service." };
  }
}

export async function serverUpsertBuildService(
  service: BuildServiceDetail,
  order?: number
): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await upsertBuildServiceInDB(service, order);
    if (res.ok) {
      safeRevalidate(["/", "/build"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to save build service." };
  }
}

export async function serverDeleteBuildService(id: string): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await deleteBuildServiceFromDB(id);
    if (res.ok) {
      safeRevalidate(["/", "/build"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to delete build service." };
  }
}

// 5. Materials
export async function serverUpsertMaterial(
  material: MaterialCategory,
  order?: number
): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await upsertMaterialInDB(material, order);
    if (res.ok) {
      safeRevalidate(["/", "/build"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to save building material." };
  }
}

export async function serverDeleteMaterial(idOrCategory: string): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await deleteMaterialFromDB(idOrCategory);
    if (res.ok) {
      safeRevalidate(["/", "/build"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to delete building material." };
  }
}

export async function serverSaveAllMaterials(materials: MaterialCategory[]): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await saveAllMaterialsInDB(materials);
    if (res.ok) {
      safeRevalidate(["/", "/build"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to save building materials." };
  }
}

// 6. Testimonials & Brands
export async function serverUpsertTestimonial(testimonial: TestimonialItem): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await upsertTestimonialInDB(testimonial);
    if (res.ok) {
      safeRevalidate(["/", "/testimonials", "/about"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to save testimonial." };
  }
}

export async function serverDeleteTestimonial(id: string): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await deleteTestimonialFromDB(id);
    if (res.ok) {
      safeRevalidate(["/", "/testimonials", "/about"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to delete testimonial." };
  }
}

export async function serverUpsertPartnerBrand(
  brand: PartnerBrand,
  order?: number
): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await upsertPartnerBrandInDB(brand, order);
    if (res.ok) {
      safeRevalidate(["/", "/about", "/testimonials"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to save partner brand." };
  }
}

export async function serverDeletePartnerBrand(idOrName: string): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await deletePartnerBrandFromDB(idOrName);
    if (res.ok) {
      safeRevalidate(["/", "/about", "/testimonials"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to delete partner brand." };
  }
}

export async function serverSaveAllPartnerBrands(brands: PartnerBrand[]): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await saveAllPartnerBrandsInDB(brands);
    if (res.ok) {
      safeRevalidate(["/", "/about", "/testimonials"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to save partner brands." };
  }
}

// 7. Site Settings
export async function serverUpdateContactDetails(contact: ContactDetailsData): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await updateContactDetailsInDB(contact);
    if (res.ok) {
      safeRevalidate(["/", "/contact", "/about", "/studio", "/build", "/stay", "/creators", "/portfolio"], true);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to update contact details." };
  }
}

export async function serverUpdateAboutContent(about: AboutPageData): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await updateAboutContentInDB(about);
    if (res.ok) {
      safeRevalidate(["/", "/about"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to update About page content." };
  }
}

export async function serverUpdateTopCreators(ids: string[]): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await updateTopCreatorsInDB(ids);
    if (res.ok) {
      safeRevalidate(["/", "/creators", "/creators/search"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to update Top Creators." };
  }
}

export async function serverGetAdminEmail(): Promise<{ ok: boolean; email: string | null; error?: string }> {
  try {
    await verifyAuth();
    const email = await getAdminEmailFromDB();
    return { ok: true, email };
  } catch (err: any) {
    return { ok: false, email: null, error: err?.message || "Failed to load admin email." };
  }
}

export async function serverUpdateAdminEmail(email: string): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await updateAdminEmailInDB(email);
    if (res.ok) {
      safeRevalidate(["/admin"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to update admin email." };
  }
}

// 8. Inquiries & Finances
export async function serverSubmitPublicInquiry(
  input: PublicInquirySubmissionInput
): Promise<MutationResult> {
  try {
    // 1. Strict server-side schema, type, length, format, and allowed-field validation
    const validation = validatePublicInquiryInput(input);
    if (!validation.ok || !validation.record) {
      return {
        ok: false,
        error: validation.error || "Invalid inquiry submission details.",
      };
    }

    // 2. Trusted client IP identification and privacy-preserving HMAC-SHA256 hashing
    //    Fails closed if client IP cannot be verified or INQUIRY_RATE_LIMIT_SECRET is missing.
    const hdrs = await headers();
    const clientIp = extractTrustedInquiryClientIp(hdrs);
    const clientKeyHash = await hashInquiryClientIp(clientIp);
    if (!clientKeyHash) {
      return {
        ok: false,
        error: "Inquiry submission service is temporarily unavailable. Please try again later.",
      };
    }

    // 3. Atomic database rate-limit check (5 submissions per 15-minute window per IP hash)
    //    Fails closed if the database RPC is unavailable or errors.
    const rateLimit = await reservePublicInquirySubmissionInDB(clientKeyHash, 5, 900);
    if (rateLimit.serviceError) {
      return {
        ok: false,
        error: "Inquiry submission service is temporarily unavailable. Please try again later.",
      };
    }
    if (!rateLimit.allowed) {
      return {
        ok: false,
        error: "Too many inquiry submissions. Please wait a few minutes before trying again.",
      };
    }

    // 4. Privileged server-only insertion with server-controlled id, status='NEW', and DB timestamp
    const insertRes = await insertVerifiedInquiryInDB(validation.record);
    if (!insertRes.ok) {
      return {
        ok: false,
        error: insertRes.error || "Unable to submit your inquiry right now. Please try again shortly.",
      };
    }

    safeRevalidate(["/admin"]);
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Unable to submit your inquiry right now. Please try again shortly.",
    };
  }
}

export async function serverGetInquiries(): Promise<any[] | null> {
  await verifyAuth();
  return await getInquiriesFromDB();
}

export async function serverUpdateInquiryStatus(id: string, status: string): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await updateInquiryStatusInDB(id, status);
    if (res.ok) {
      safeRevalidate(["/admin"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to update inquiry status." };
  }
}

export async function serverDeleteInquiry(id: string): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await deleteInquiryFromDB(id);
    if (res.ok) {
      safeRevalidate(["/admin"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to delete inquiry." };
  }
}

export async function serverGetFinances(): Promise<{
  records: IncomeRecord[];
  logs: IncomeAuditLog[];
} | null> {
  await verifyAuth();
  return await getFinancesFromDB();
}

export async function serverUpsertFinancialRecord(record: IncomeRecord, log: IncomeAuditLog): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await upsertFinancialRecordInDB(record, log);
    if (res.ok) {
      safeRevalidate(["/admin", "/admin/transactions", "/admin/history"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to save financial transaction." };
  }
}

export async function serverDeleteFinancialRecord(id: string, log: IncomeAuditLog): Promise<MutationResult> {
  try {
    await verifyAuth();
    const res = await deleteFinancialRecordInDB(id, log);
    if (res.ok) {
      safeRevalidate(["/admin", "/admin/transactions", "/admin/history"]);
    }
    return res;
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to delete financial transaction." };
  }
}

// 8B. Consolidated Authenticated Admin Dashboard Bootstrap (replaces 4 serialized Server Actions on initial load & retry)
export interface AdminBootstrapPayload {
  creators: Creator[] | null;
  projects: ProjectItem[] | null;
  rentals: RentalProperty[] | null;
  hotels: StayProperty[] | null;
  studioServices: StudioServiceDetail[] | null;
  buildServices: BuildServiceDetail[] | null;
  materials: MaterialCategory[] | null;
  testimonials: TestimonialItem[] | null;
  partnerBrands: PartnerBrand[] | null;
  siteSettings: Awaited<ReturnType<typeof getSiteSettingsFromDB>>;
  inquiries: Awaited<ReturnType<typeof getInquiriesFromDB>>;
  finances: { records: IncomeRecord[]; logs: IncomeAuditLog[] } | null;
  twoFactorStatus: {
    ok: boolean;
    enabled?: boolean;
    recoveryCodesRemaining?: number;
  } | null;
  adminEmail: { ok: boolean; email?: string | null } | null;
}

export async function serverGetAdminBootstrap(): Promise<AdminBootstrapPayload> {
  await verifyAuth();

  const [
    creators,
    projects,
    rentals,
    hotels,
    studioServices,
    buildServices,
    materials,
    testimonials,
    partnerBrands,
    siteSettings,
    inquiries,
    finances,
    twoFaRes,
    emailRes,
  ] = await Promise.all([
    getCreatorsFromDB().catch(() => null),
    getProjectsFromDB().catch(() => null),
    getStayRentalsFromDB().catch(() => null),
    getStayHotelsFromDB().catch(() => null),
    getStudioServicesFromDB().catch(() => null),
    getBuildServicesFromDB().catch(() => null),
    getMaterialsFromDB().catch(() => null),
    getTestimonialsFromDB().catch(() => null),
    getPartnerBrandsFromDB().catch(() => null),
    getSiteSettingsFromDB().catch(() => null),
    getInquiriesFromDB().catch(() => null),
    getFinancesFromDB().catch(() => null),
    getAdmin2FAStatusFromDB().catch(() => null),
    getAdminEmailFromDB().catch(() => null),
  ]);

  return {
    creators,
    projects,
    rentals,
    hotels,
    studioServices,
    buildServices,
    materials,
    testimonials,
    partnerBrands,
    siteSettings,
    inquiries,
    finances,
    twoFactorStatus: twoFaRes
      ? {
          ok: true,
          enabled: Boolean(twoFaRes.enabled),
          recoveryCodesRemaining: Number(twoFaRes.recoveryCodesRemaining ?? 0),
        }
      : null,
    adminEmail:
      typeof emailRes === "string" && emailRes
        ? { ok: true, email: emailRes }
        : { ok: false, email: null },
  };
}

// 9. Full Database Backup Restore
export async function serverRestoreFullBackup(
  payload: FullBackupPayload
): Promise<RestoreBackupResult> {
  try {
    await verifyAuth();
    const res = await restoreFullBackupInDB(payload);
    if (res.ok) {
      safeRevalidate(
        [
          "/",
          "/portfolio",
          "/portfolio/[slug]",
          "/studio",
          "/build",
          "/stay",
          "/stay/rentals",
          "/stay/hotels",
          "/creators",
          "/creators/search",
          "/testimonials",
          "/about",
          "/contact",
          "/admin",
          "/admin/transactions",
          "/admin/history",
        ],
        true
      );
    }
    return res;
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || "Failed to restore database backup.",
    };
  }
}
