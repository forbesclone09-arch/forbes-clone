import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

import { allArticles, slugifyCategory } from "@/data/content";
import { supabase } from "@/lib/supabase";

// Redirect legacy /article/$slug URLs to /:category/:slug
export const Route = createFileRoute("/article/$slug")({
  staticData: { sitemap: false },
  loader: async ({ params }) => {
    const { data: row } = await supabase
      .from("articles")
      .select("slug, category, deleted_at")
      .eq("slug", params.slug)
      .maybeSingle();

    if (row && !row.deleted_at) {
      throw redirect({
        to: "/$category/$slug",
        params: {
          category: slugifyCategory(row.category),
          slug: row.slug,
        },
        statusCode: 301,
      });
    }

    const staticArticle = allArticles.find((a) => a.slug === params.slug);
    if (staticArticle) {
      throw redirect({
        to: "/$category/$slug",
        params: {
          category: slugifyCategory(staticArticle.category),
          slug: staticArticle.slug,
        },
        statusCode: 301,
      });
    }

    throw notFound();
  },
  component: () => null,
});
