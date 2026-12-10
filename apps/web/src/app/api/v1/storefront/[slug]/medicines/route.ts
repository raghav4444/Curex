import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { queryPublicStoreMedicines, resolvePublicStorefrontBySlug } from "@/lib/tenant";

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const bundle = await resolvePublicStorefrontBySlug(slug);
  if (!bundle) {
    return apiError(404, "STORE_UNAVAILABLE", "Storefront not found or not published");
  }

  const url = new URL(req.url);
  const query = url.searchParams.get("q") ?? "";
  const categorySlug = url.searchParams.get("category") ?? "ALL";
  const form = url.searchParams.get("form") ?? "ALL";
  const rxOnly = url.searchParams.get("rxOnly") === "true";
  const page = Number(url.searchParams.get("page") ?? 1);
  const limit = Number(url.searchParams.get("limit") ?? 12);

  const results = await queryPublicStoreMedicines({
    storeId: bundle.store.id,
    query,
    categorySlug,
    form,
    rxOnly,
    page,
    limit,
  });

  return NextResponse.json({
    store: {
      slug: bundle.store.slug,
      name: bundle.store.name,
    },
    ...results,
  });
}
