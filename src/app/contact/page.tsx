"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { initialContactData } from "@/modules/contact/data/contact.data";
import { ContactDetailsData } from "@/modules/contact/types/contact.types";
import { serverSubmitPublicInquiry } from "@/lib/admin-actions";
import { getSiteSettingsFromDB } from "@/lib/db-service";
import { formatWhatsAppUrl } from "@/lib/whatsapp";
import { Phone, Mail, MapPin, Send, CheckCircle2, AlertCircle, MessageSquare, Clock, Globe, ArrowUpRight } from "lucide-react";

function normalizeExternalSocialUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

const CANONICAL_CONTACT_SERVICES = [
  "Branding & Creative",
  "Digital & Marketing",
  "Design & Architecture",
  "Build & Construction",
  "Stay & Property",
] as const;

type CanonicalContactService = (typeof CANONICAL_CONTACT_SERVICES)[number];

function sanitizeContactQueryValue(value: string | null | undefined, maxLen = 160): string {
  if (!value || typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function resolveContactQueryParams(
  rawService?: string | null,
  rawProject?: string | null,
  rawProperty?: string | null
): {
  category: CanonicalContactService;
  prefillContext: string;
} {
  const cleanService = sanitizeContactQueryValue(rawService, 120);
  const cleanProject = sanitizeContactQueryValue(rawProject, 160);
  const cleanProperty = sanitizeContactQueryValue(rawProperty, 160);

  let category: CanonicalContactService = "Branding & Creative";
  let isExactCanonicalCategory = false;

  if (cleanService) {
    const lower = cleanService.toLowerCase();
    const exactMatch = CANONICAL_CONTACT_SERVICES.find(
      (canonical) => canonical.toLowerCase() === lower
    );

    if (exactMatch) {
      category = exactMatch;
      isExactCanonicalCategory = true;
    } else if (
      /\b(stay|hotel|hotels|rental|rentals|property|properties|villa|homestay|resort|flat|apartment|bhk|accommodation)\b/i.test(
        lower
      )
    ) {
      category = "Stay & Property";
    } else if (
      /\b(build|construction|constructions|civil|material|materials|estimation|boq|project management|structural|rcc|tmt|cement|turnkey|contractor)\b/i.test(
        lower
      )
    ) {
      category = "Build & Construction";
    } else if (
      /\b(digital|marketing|web|website|social media|ads|advertising|seo|ui|ux|development|software|ecommerce|app|influencer|creator)\b/i.test(
        lower
      )
    ) {
      category = "Digital & Marketing";
    } else if (
      /\b(design|designing|architecture|architectural|3d|render|rendering|floor|plan|planning|interior|exterior|elevation|blueprint|vastu|commercial|spatial)\b/i.test(
        lower
      )
    ) {
      category = "Design & Architecture";
    } else if (
      /\b(brand|branding|graphic|graphics|video|editing|content|campaign|campaigns|logo|creative|packaging|identity)\b/i.test(
        lower
      )
    ) {
      category = "Branding & Creative";
    }
  } else if (cleanProperty) {
    category = "Stay & Property";
  }

  const contextParts: string[] = [];
  if (cleanService && !isExactCanonicalCategory) {
    contextParts.push(`Requested Service: ${cleanService}`);
  }
  if (cleanProject) {
    contextParts.push(`Project Reference: ${cleanProject}`);
  }
  if (cleanProperty) {
    contextParts.push(`Property Reference: ${cleanProperty}`);
  }

  return {
    category,
    prefillContext: contextParts.join("\n"),
  };
}

function ContactPageContent() {
  const searchParams = useSearchParams();
  const serviceParam = searchParams.get("service");
  const projectParam = searchParams.get("project");
  const propertyParam = searchParams.get("property");

  const [contactInfo, setContactInfo] = useState<ContactDetailsData>(initialContactData);

  useEffect(() => {
    const loadContact = () => {
      try {
        const saved = localStorage.getItem("dn_contact_details");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed === "object") {
            setContactInfo((prev) => ({ ...prev, ...parsed }));
          }
        }
      } catch {}
    };

    loadContact();

    getSiteSettingsFromDB().then((settings) => {
      if (settings?.contact) {
        setContactInfo((prev) => ({ ...prev, ...settings.contact }));
        try {
          localStorage.setItem("dn_contact_details", JSON.stringify(settings.contact));
        } catch {}
      }
    });

    window.addEventListener("storage", loadContact);
    return () => window.removeEventListener("storage", loadContact);
  }, []);

  const initialResolved = resolveContactQueryParams(serviceParam, projectParam, propertyParam);
  const initialPrefillMessage = initialResolved.prefillContext
    ? `${initialResolved.prefillContext}\n\n`
    : "";

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    serviceCategory: initialResolved.category as string,
    budget: "",
    message: initialPrefillMessage,
  });

  const hasUserEditedMessageRef = useRef(false);
  const hasUserSelectedCategoryRef = useRef(false);
  const lastAutoPrefillMessageRef = useRef(initialPrefillMessage);

  useEffect(() => {
    const resolved = resolveContactQueryParams(serviceParam, projectParam, propertyParam);
    const nextPrefillMessage = resolved.prefillContext ? `${resolved.prefillContext}\n\n` : "";

    setFormData((prev) => {
      const nextCategory = hasUserSelectedCategoryRef.current
        ? prev.serviceCategory
        : resolved.category;

      const canApplyMessagePrefill =
        !hasUserEditedMessageRef.current &&
        (prev.message.trim() === "" || prev.message === lastAutoPrefillMessageRef.current);

      const nextMessage = canApplyMessagePrefill ? nextPrefillMessage : prev.message;
      if (canApplyMessagePrefill) {
        lastAutoPrefillMessageRef.current = nextPrefillMessage;
      }

      if (prev.serviceCategory === nextCategory && prev.message === nextMessage) {
        return prev;
      }

      return {
        ...prev,
        serviceCategory: nextCategory,
        message: nextMessage,
      };
    });
  }, [serviceParam, projectParam, propertyParam]);

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await serverSubmitPublicInquiry({
        name: formData.name,
        email: formData.email,
        phone: formData.phone || "Not provided",
        service: formData.serviceCategory,
        budget: formData.budget,
        message: formData.message,
        location: "Assam / Online",
      });

      if (!res.ok) {
        setErrorMsg(res.error || "Unable to submit your inquiry right now. Please try again.");
        return;
      }

      setSubmitted(true);
    } catch {
      setErrorMsg("Unable to submit your inquiry right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-20 px-6 max-w-7xl mx-auto space-y-16 bg-white">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <span className="text-[11px] font-bold tracking-[0.2em] text-rose-600 uppercase">
          CONTACT DESIGN NAYAN
        </span>
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-neutral-950 tracking-tight">
          Let&apos;s Start Your Project
        </h1>
        <p className="text-neutral-600 text-base sm:text-lg leading-relaxed">
          Reach out to discuss your architectural design, Nayan Constructions, branding, or property listing requirements.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Contact Info Sidebar */}
        <div className="lg:col-span-5 bg-neutral-950 text-white p-8 sm:p-10 rounded-3xl space-y-8 shadow-xl">
          <div>
            <h2 className="text-2xl font-bold mb-2">Office Information</h2>
            <p className="text-neutral-400 text-sm leading-relaxed">
              {contactInfo.regionSubtext}
            </p>
          </div>

          <div className="space-y-6 pt-4 border-t border-neutral-800">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-rose-500 shrink-0">
                <Phone className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                  Call / WhatsApp
                </div>
                <a
                  href={formatWhatsAppUrl(contactInfo.whatsapp || contactInfo.phone)}
                  className="text-base font-bold text-white hover:text-rose-400 transition-colors"
                >
                  {contactInfo.phoneDisplay || contactInfo.phone}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-rose-500 shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                  Email
                </div>
                <a
                  href={`mailto:${contactInfo.email}`}
                  className="text-base font-bold text-white hover:text-rose-400 transition-colors"
                >
                  {contactInfo.email}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-rose-500 shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                  Office Location
                </div>
                <div className="text-base font-bold text-white">
                  {contactInfo.address}
                </div>
              </div>
            </div>

            {contactInfo.workingHours && contactInfo.workingHours.trim() && (
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-rose-500 shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                    Working Hours
                  </div>
                  <div className="text-base font-bold text-white">
                    {contactInfo.workingHours.trim()}
                  </div>
                </div>
              </div>
            )}
          </div>

          {(() => {
            const socialItems = [
              {
                label: "Instagram",
                href: normalizeExternalSocialUrl(contactInfo.instagram),
              },
              {
                label: "Facebook",
                href: normalizeExternalSocialUrl(contactInfo.facebook),
              },
              {
                label: "LinkedIn",
                href: normalizeExternalSocialUrl(contactInfo.linkedin),
              },
            ].filter((item): item is { label: string; href: string } => Boolean(item.href));

            if (socialItems.length === 0) return null;

            return (
              <div className="pt-6 border-t border-neutral-800 space-y-3">
                <div className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                  Official Social Channels
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {socialItems.map((item) => (
                    <a
                      key={item.label}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 hover:border-rose-500/50 text-xs font-semibold text-neutral-200 hover:text-white transition-all"
                    >
                      <Globe className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      <span>{item.label}</span>
                      <ArrowUpRight className="w-3 h-3 text-neutral-500" />
                    </a>
                  ))}
                </div>
              </div>
            );
          })()}

          <div className="pt-6 border-t border-neutral-800">
            <a
              href={formatWhatsAppUrl(contactInfo.whatsapp || contactInfo.phone)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shadow-md"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Chat on WhatsApp</span>
            </a>
          </div>
        </div>

        {/* Contact Form */}
        <div className="lg:col-span-7 p-8 sm:p-10 rounded-3xl bg-neutral-50 border border-neutral-200 shadow-lg">
          {submitted ? (
            <div className="py-16 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-bold text-neutral-950">Thank You!</h3>
              <p className="text-neutral-600 text-sm max-w-md mx-auto">
                Your project inquiry has been sent to Design Nayan. Our team will contact you within 24 hours.
              </p>
              <button
                onClick={() => {
                  setSubmitted(false);
                  const resolved = resolveContactQueryParams(serviceParam, projectParam, propertyParam);
                  const nextPrefillMessage = resolved.prefillContext
                    ? `${resolved.prefillContext}\n\n`
                    : "";
                  hasUserEditedMessageRef.current = false;
                  hasUserSelectedCategoryRef.current = false;
                  lastAutoPrefillMessageRef.current = nextPrefillMessage;
                  setFormData({
                    name: "",
                    email: "",
                    phone: "",
                    serviceCategory: resolved.category,
                    budget: "",
                    message: nextPrefillMessage,
                  });
                }}
                className="px-6 py-2.5 rounded-lg bg-neutral-900 text-white text-xs font-bold uppercase tracking-wider"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {errorMsg && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-2">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full px-4 py-3 rounded-xl bg-white border border-neutral-300 focus:border-rose-600 focus:outline-none text-neutral-900 text-sm shadow-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-2">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="rahul@example.com"
                    className="w-full px-4 py-3 rounded-xl bg-white border border-neutral-300 focus:border-rose-600 focus:outline-none text-neutral-900 text-sm shadow-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-2">
                    Phone / WhatsApp Number
                  </label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full px-4 py-3 rounded-xl bg-white border border-neutral-300 focus:border-rose-600 focus:outline-none text-neutral-900 text-sm shadow-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-2">
                    Domain / Service Needed
                  </label>
                  <select
                    value={formData.serviceCategory}
                    onChange={(e) => {
                      hasUserSelectedCategoryRef.current = true;
                      setFormData({ ...formData, serviceCategory: e.target.value });
                    }}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-neutral-300 focus:border-rose-600 focus:outline-none text-neutral-900 text-sm shadow-sm"
                  >
                    <option value="Branding & Creative">Branding & Creative (Logo, Graphics, Video)</option>
                    <option value="Digital & Marketing">Digital & Marketing (Web, UI/UX, Ads)</option>
                    <option value="Design & Architecture">Design & Architecture (3D, Floor Plan, Interior)</option>
                    <option value="Build & Construction">Build & Construction (Nayan Constructions & Materials)</option>
                    <option value="Stay & Property">Stay & Property Listings</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-2">
                  Project Details / Message *
                </label>
                <textarea
                  rows={4}
                  required
                  value={formData.message}
                  onChange={(e) => {
                    hasUserEditedMessageRef.current = true;
                    setFormData({ ...formData, message: e.target.value });
                  }}
                  placeholder="Describe your plot size, building type, location, or creative requirements..."
                  className="w-full px-4 py-3 rounded-xl bg-white border border-neutral-300 focus:border-rose-600 focus:outline-none text-neutral-900 text-sm shadow-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-md shadow-rose-600/20 active:scale-95 disabled:opacity-50"
              >
                {loading ? (
                  <span>Sending inquiry...</span>
                ) : (
                  <>
                    <span>SUBMIT PROJECT INQUIRY</span>
                    <Send className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ContactPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <ContactPageContent />
    </Suspense>
  );
}
