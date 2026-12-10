import React from "react";
import { notFound } from "next/navigation";
import { resolvePublicStorefrontBySlug } from "@/lib/tenant";
import { StorefrontLicencesView } from "@/components/storefront/StorefrontViews";
import { getServerAuthContext } from "@/lib/http";

export const dynamic = "force-dynamic";

export default async function StorefrontLicencesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const authCtx = await getServerAuthContext();
  const bundle =
    (await resolvePublicStorefrontBySlug(slug)) ??
    (authCtx ? await resolvePublicStorefrontBySlug(slug, { allowDraftPreview: true }) : null);
  if (!bundle) notFound();

  return <StorefrontLicencesView bundle={bundle} />;
}
