import React from "react";
import { notFound } from "next/navigation";
import { resolvePublicStorefrontBySlug } from "@/lib/tenant";
import { StorefrontContactView } from "@/components/storefront/StorefrontViews";
import { getServerAuthContext } from "@/lib/http";

export const dynamic = "force-dynamic";

export default async function StorefrontContactPage({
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

  return <StorefrontContactView bundle={bundle} />;
}
