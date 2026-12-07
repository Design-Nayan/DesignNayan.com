import type { Metadata } from "next";
import { TestimonialsCatalogView } from "@/modules/testimonials";
import { getTestimonialsFromDB } from "@/lib/db-service";
import { createServerHydratedList } from "@/lib/catalog-state";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Client Testimonials & Reviews",
  description:
    "Read verified client testimonials and project feedback across Design Nayan's architecture, construction, interior design, branding, and property services.",
};

export default async function TestimonialsPage() {
  const dbTestimonials = await getTestimonialsFromDB();
  if (dbTestimonials === null) {
    throw new Error("TESTIMONIALS_CATALOG_UNAVAILABLE");
  }

  return (
    <TestimonialsCatalogView
      initialTestimonials={createServerHydratedList(dbTestimonials)}
    />
  );
}
