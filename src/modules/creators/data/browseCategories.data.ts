import { CREATOR_CATEGORIES, type Creator, type CreatorCategory, type BrowseCategoryConfig } from "../creators.types";

/**
 * BROWSE CATEGORIES CONFIGURATION
 *
 * Synchronized with the canonical CREATOR_CATEGORIES list so every category
 * available in the Admin Panel is supported in Public Discovery.
 */
const CATEGORY_DESCRIPTIONS: Record<string, { id: string; description: string }> = {
  "High Fashion & Luxury": {
    id: "fashion-luxury",
    description: "Couture, runway aesthetics, high-jewelry, and cinematic fashion narratives.",
  },
  "Tech & Gadgets": {
    id: "tech-gadgets",
    description: "Precision hardware reviews, product industrial design, and high-tech storytelling.",
  },
  "Viral UGC & Short-Form": {
    id: "viral-ugc",
    description: "High-retention hooks, direct-response video, and native TikTok/Reels pacing.",
  },
  "3D & CGI Motion": {
    id: "cgi-motion",
    description: "Hyper-real 3D product simulation, faux-OOH viral stunts, and visual effects.",
  },
  "Architecture & Spaces": {
    id: "architecture-spaces",
    description: "Luxury real estate walkthroughs, spatial cinematography, and interior design showcases.",
  },
  "Lifestyle & Travel": {
    id: "lifestyle-travel",
    description: "Boutique hospitality, destination storytelling, and aspirational daily narratives.",
  },
  "Fitness & Performance": {
    id: "fitness-performance",
    description: "Athletic performance, wellness aesthetics, and high-energy movement cinematography.",
  },
};

export const BROWSE_CATEGORIES_CONFIG: BrowseCategoryConfig[] = CREATOR_CATEGORIES.map((category) => ({
  id:
    CATEGORY_DESCRIPTIONS[category]?.id ||
    category.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
  category,
  title: category,
  maxDisplayCount: 10,
  description: CATEGORY_DESCRIPTIONS[category]?.description || `${category} creators and visual storytellers.`,
}));

/**
 * Helper to group creators according to canonical & dynamic categories.
 * - Includes all 7 canonical categories.
 * - Dynamically appends any unexpected/custom creator categories found in `allCreators`.
 * - Hides empty category rows when other categories have creators (preserving a clean UI),
 *   while keeping the default configured rows if `allCreators` is completely empty.
 */
export function getBrowseCategoriesWithCreators(allCreators: Creator[]) {
  const safeCreators = Array.isArray(allCreators) ? allCreators : [];
  const configuredSet = new Set<string>(BROWSE_CATEGORIES_CONFIG.map((c) => c.category));

  const rows = BROWSE_CATEGORIES_CONFIG.map((cfg) => {
    const matched = safeCreators.filter((c) => c.category === cfg.category);
    return {
      category: cfg.category,
      title: cfg.title,
      totalCount: matched.length,
      creators: matched.slice(0, cfg.maxDisplayCount),
      hasMore: matched.length > cfg.maxDisplayCount,
    };
  });

  // Dynamically append any unexpected or future categories present in the database
  const extraCategories = new Map<string, Creator[]>();
  for (const creator of safeCreators) {
    const cat = (creator.category || "").trim();
    if (cat && !configuredSet.has(cat)) {
      const list = extraCategories.get(cat) || [];
      list.push(creator);
      extraCategories.set(cat, list);
    }
  }

  for (const [cat, matched] of extraCategories.entries()) {
    rows.push({
      category: cat as CreatorCategory,
      title: cat,
      totalCount: matched.length,
      creators: matched.slice(0, 10),
      hasMore: matched.length > 10,
    });
  }

  const nonEmptyRows = rows.filter((r) => r.totalCount > 0);
  return nonEmptyRows.length > 0 ? nonEmptyRows : rows.slice(0, 3);
}
