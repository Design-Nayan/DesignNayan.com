import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Contact Design Nayan in Guwahati, Assam to discuss your architectural design, Nayan Constructions, branding, digital marketing, or property listing requirements.",
};

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
