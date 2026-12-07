import React from "react";
import { HeroSection } from "./components/HeroSection";
import { ServicesGrid } from "./components/ServicesGrid";
import { EcosystemSection } from "./components/EcosystemSection";
import { RecentWorkCarousel } from "@/modules/projects";
import { ProcessFlow } from "./components/ProcessFlow";
import { TestimonialsSection } from "@/modules/testimonials";
import { BrandLogosMarquee } from "@/modules/brands";
import { ContactCTASplit } from "./components/ContactCTASplit";
import type { ServerHydratedList } from "@/lib/catalog-state";
import type { ProjectItem } from "@/modules/projects/types/projects.types";
import type { TestimonialItem } from "@/modules/testimonials/types/testimonials.types";
import type { PartnerBrand } from "@/modules/brands/types/brands.types";
import type { StudioServiceDetail } from "@/modules/studio/types/studio.types";
import type { BuildServiceDetail } from "@/modules/build/types/build.types";

interface HomeViewProps {
  processSteps?: unknown;
  initialProjects?: ServerHydratedList<ProjectItem>;
  initialTestimonials?: ServerHydratedList<TestimonialItem>;
  initialBrands?: ServerHydratedList<PartnerBrand>;
  initialStudioServices?: ServerHydratedList<StudioServiceDetail>;
  initialBuildServices?: ServerHydratedList<BuildServiceDetail>;
}

export function HomeView({
  processSteps,
  initialProjects,
  initialTestimonials,
  initialBrands,
  initialStudioServices,
  initialBuildServices,
}: HomeViewProps = {}) {
  return (
    <div className="flex flex-col bg-white text-neutral-900">
      <HeroSection />
      <ServicesGrid
        initialStudioServices={initialStudioServices}
        initialBuildServices={initialBuildServices}
      />
      <EcosystemSection />
      <RecentWorkCarousel initialProjects={initialProjects} />
      <ProcessFlow steps={processSteps} />
      <TestimonialsSection initialTestimonials={initialTestimonials} />
      <BrandLogosMarquee initialBrands={initialBrands} />
      <ContactCTASplit />
    </div>
  );
}
