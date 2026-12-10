import React from "react";
import { notFound } from "next/navigation";
import { resolvePublicStorefrontBySlug, queryPublicStoreMedicines } from "@/lib/tenant";
import { StorefrontMedicinesView } from "@/components/storefront/StorefrontViews";
import { getServerAuthContext } from "@/lib/http";

export const dynamic = "force-dynamic";

export default async function StorefrontMedicinesPage({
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

  const initialCatalog = await queryPublicStoreMedicines({
    storeId: bundle.store.id,
    limit: 12,
  });

  return <StorefrontMedicinesView bundle={bundle} initialItems={initialCatalog.items} />;
}
