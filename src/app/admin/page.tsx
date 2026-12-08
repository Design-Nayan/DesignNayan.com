import React from "react";
import { notFound } from "next/navigation";
import AdminDashboardClient from "./AdminDashboardClient";
import { serverGetAdminBootstrap, type AdminBootstrapPayload } from "@/lib/admin-actions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminDashboardPage() {
  let initialBootstrap: AdminBootstrapPayload | null = null;
  try {
    initialBootstrap = await serverGetAdminBootstrap();
  } catch (err: any) {
    if (String(err?.message || "").toLowerCase().includes("unauthorized")) {
      notFound();
    }
    initialBootstrap = null;
  }

  return <AdminDashboardClient initialBootstrap={initialBootstrap} />;
}
