import React from "react";
import { Metadata } from "next";
import { AboutView } from "@/modules/about/components/AboutView";
import { getSiteSettingsFromDB } from "@/lib/db-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "About Us",
  description: "Learn more about Design Nayan, our holistic Design, Build & Stay ecosystem in Guwahati, Assam.",
};

export default async function AboutPage() {
  const settings = await getSiteSettingsFromDB();
  return (
    <AboutView
      initialData={settings?.about ?? null}
      initialFetchFailed={settings === null}
    />
  );
}

