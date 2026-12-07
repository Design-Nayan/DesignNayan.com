import { siteConfig } from "@/config/site";
import { getSiteSettingsFromDB } from "./db-service";

const DEFAULT_WHATSAPP_DIGITS = "918472934031";

/**
 * Normalizes a WhatsApp URL or phone number into a valid `https://wa.me/<digits>` URL
 * and safely encodes an optional pre-filled message without duplicating query strings.
 *
 * Supported input formats:
 * - Full URL: `https://wa.me/918472934031` or `https://api.whatsapp.com/send?phone=918472934031`
 * - Formatted international number: `+91 84729 34031`
 * - Country-code digits: `918472934031`
 * - Ten-digit Indian mobile number: `8472934031` (normalized to `918472934031`)
 */
export function formatWhatsAppUrl(
  rawWhatsappOrPhone?: string | null,
  message?: string
): string {
  const raw = (rawWhatsappOrPhone ?? "").trim();
  let extractedDigits = "";
  let existingTextParam: string | null = null;

  if (raw) {
    if (/^https?:\/\//i.test(raw)) {
      try {
        const parsed = new URL(raw);
        const phoneParam = parsed.searchParams.get("phone");
        const pathDigits = parsed.pathname.replace(/[^0-9]/g, "");
        extractedDigits = (phoneParam || pathDigits || "").replace(/[^0-9]/g, "");
        existingTextParam = parsed.searchParams.get("text");
      } catch {
        const beforeQuery = raw.split("?")[0] || "";
        extractedDigits = beforeQuery.replace(/[^0-9]/g, "");
      }
    } else {
      const beforeQuery = raw.split("?")[0] || "";
      extractedDigits = beforeQuery.replace(/[^0-9]/g, "");
    }
  }

  // Strip leading zeros if someone entered 08472934031
  if (extractedDigits.length === 11 && extractedDigits.startsWith("0")) {
    extractedDigits = extractedDigits.slice(1);
  }

  // Normalize 10-digit Indian mobile number to include 91 country code
  if (extractedDigits.length === 10) {
    extractedDigits = `91${extractedDigits}`;
  }

  // Validate plausible international digit length (10 to 15 digits)
  if (extractedDigits.length < 10 || extractedDigits.length > 15) {
    const fallbackDigits = (siteConfig.contact.whatsapp || "")
      .split("?")[0]
      .replace(/[^0-9]/g, "");
    extractedDigits =
      fallbackDigits.length >= 10 ? fallbackDigits : DEFAULT_WHATSAPP_DIGITS;
  }

  const baseUrl = `https://wa.me/${extractedDigits}`;

  if (typeof message === "string" && message.length > 0) {
    return `${baseUrl}?text=${encodeURIComponent(message)}`;
  }

  if (existingTextParam && existingTextParam.length > 0) {
    return `${baseUrl}?text=${encodeURIComponent(existingTextParam)}`;
  }

  return baseUrl;
}

/**
 * Client-side helper to synchronize a component's WhatsApp contact value with
 * `localStorage` ("dn_contact_details") and `getSiteSettingsFromDB()` (which is
 * deduplicated and cached for 60s in `db-service.ts`).
 */
export function subscribeToContactWhatsapp(
  onUpdate: (whatsappRaw: string) => void
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  let isMounted = true;

  const loadFromStorage = () => {
    try {
      const saved = localStorage.getItem("dn_contact_details");
      if (saved) {
        const parsed = JSON.parse(saved);
        const candidate = parsed?.whatsapp || parsed?.phone;
        if (candidate && typeof candidate === "string") {
          onUpdate(candidate);
        }
      }
    } catch {}
  };

  loadFromStorage();

  getSiteSettingsFromDB()
    .then((settings) => {
      if (!isMounted || !settings?.contact) return;
      const candidate = settings.contact.whatsapp || settings.contact.phone;
      if (candidate) {
        onUpdate(candidate);
      }
      try {
        localStorage.setItem("dn_contact_details", JSON.stringify(settings.contact));
      } catch {}
    })
    .catch(() => {});

  window.addEventListener("storage", loadFromStorage);
  return () => {
    isMounted = false;
    window.removeEventListener("storage", loadFromStorage);
  };
}
