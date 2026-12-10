import React from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import {
  resolveSlugFromHostname,
  resolvePublicStorefrontBySlug,
  queryPublicStoreMedicines,
} from "@/lib/tenant";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { getServerAuthContext } from "@/lib/http";
import { GUEST_CUSTOMER_EMAIL } from "@aetherrx/auth";
import {
  StorefrontHomeView,
  StorefrontMedicinesView,
  StorefrontLicencesView,
  StorefrontAboutView,
  StorefrontContactView,
} from "@/components/storefront/StorefrontViews";

export const dynamic = "force-dynamic";

export default async function CustomDomainResolvePage({
  params,
}: {
  params: Promise<{ rest?: string[] }>;
}) {
  const { rest } = await params;
  const h = await headers();
  const host = h.get("x-aetherrx-tenant-host") ?? h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const slug = await resolveSlugFromHostname(host);
  if (!slug) notFound();

  const bundle = await resolvePublicStorefrontBySlug(slug);
  if (!bundle) notFound();

  const subRoute = rest?.[0] ?? "";

  let content: React.ReactNode;
  if (subRoute === "medicines") {
    const initialCatalog = await queryPublicStoreMedicines({
      storeId: bundle.store.id,
      limit: 12,
    });
    content = <StorefrontMedicinesView bundle={bundle} initialItems={initialCatalog.items} />;
  } else if (subRoute === "licences") {
    content = <StorefrontLicencesView bundle={bundle} />;
  } else if (subRoute === "about") {
    content = <StorefrontAboutView bundle={bundle} />;
  } else if (subRoute === "contact") {
    content = <StorefrontContactView bundle={bundle} />;
  } else {
    const initialCatalog = await queryPublicStoreMedicines({
      storeId: bundle.store.id,
      limit: 6,
    });
    content = (
      <StorefrontHomeView
        bundle={bundle}
        basePath=""
        featuredItems={initialCatalog.items}
      />
    );
  }

  const authCtx = await getServerAuthContext();
  const initialSessionUser = authCtx
    ? {
        name: authCtx.user.name,
        email: authCtx.user.email,
        isGuest: authCtx.user.email === GUEST_CUSTOMER_EMAIL,
      }
    : null;

  return (
    <StorefrontShell bundle={bundle} basePath="" initialSessionUser={initialSessionUser}>
      {content}
    </StorefrontShell>
  );
}
