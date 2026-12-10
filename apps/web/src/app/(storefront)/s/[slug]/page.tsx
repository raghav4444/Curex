import React from "react";
import { notFound } from "next/navigation";
import { resolvePublicStorefrontBySlug, queryPublicStoreMedicines } from "@/lib/tenant";
import { StorefrontHomeView } from "@/components/storefront/StorefrontViews";
import { getServerAuthContext } from "@/lib/http";

export const dynamic = "force-dynamic";

export default async function StorefrontHomePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const authCtx = await getServerAuthContext();
  const allowDraft =
    sp.preview === "draft" && Boolean(authCtx?.memberships.some((m) => m.storeSlug === slug));

  const bundle =
    (await resolvePublicStorefrontBySlug(slug, { allowDraftPreview: allowDraft })) ??
    (authCtx
      ? await resolvePublicStorefrontBySlug(slug, { allowDraftPreview: true })
      : null);

  if (!bundle) notFound();

  const initialCatalog = await queryPublicStoreMedicines({
    storeId: bundle.store.id,
    limit: 6,
  });

  return (
    <StorefrontHomeView
      bundle={bundle}
      basePath={`/s/${bundle.store.slug}`}
      featuredItems={initialCatalog.items}
    />
  );
}
