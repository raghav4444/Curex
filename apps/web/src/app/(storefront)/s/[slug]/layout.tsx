import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { resolvePublicStorefrontBySlug } from "@/lib/tenant";
import { getServerAuthContext } from "@/lib/http";
import { GUEST_CUSTOMER_EMAIL } from "@aetherrx/auth";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const bundle = await resolvePublicStorefrontBySlug(slug);
  if (!bundle) return { title: "Pharmacy Storefront Unavailable · AetherRx" };
  return {
    title: bundle.theme.seo.title,
    description: bundle.theme.seo.description,
    openGraph: {
      title: bundle.theme.seo.title,
      description: bundle.theme.seo.description,
      images: [bundle.theme.seo.ogImageUrl],
    },
  };
}

export default async function StorefrontLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const authCtx = await getServerAuthContext();

  // Draft preview allowed ONLY for an authenticated member of this exact store
  let bundle = await resolvePublicStorefrontBySlug(slug, { allowDraftPreview: false });
  let isDraft = false;

  if (!bundle && authCtx) {
    const candidate = await resolvePublicStorefrontBySlug(slug, { allowDraftPreview: true });
    if (
      candidate &&
      (authCtx.user.platformRole === "SUPER_ADMIN" ||
        authCtx.memberships.some((m) => m.storeId === candidate.store.id))
    ) {
      bundle = candidate;
      isDraft = true;
    }
  }

  if (!bundle) {
    notFound();
  }

  const initialSessionUser = authCtx
    ? {
        name: authCtx.user.name,
        email: authCtx.user.email,
        isGuest: authCtx.user.email === GUEST_CUSTOMER_EMAIL,
      }
    : null;

  return (
    <StorefrontShell
      bundle={bundle}
      basePath={`/s/${bundle.store.slug}`}
      previewDraft={isDraft}
      initialSessionUser={initialSessionUser}
    >
      {children}
    </StorefrontShell>
  );
}
