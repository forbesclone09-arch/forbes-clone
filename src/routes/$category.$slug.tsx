import { useEffect, useState } from "react";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Clock, Facebook, Linkedin, Twitter } from "lucide-react";

import { ArticleCard, CategoryKicker } from "@/components/article-card";
import { allArticles, siteName, slugifyCategory, type Author } from "@/data/content";
import { getBody } from "@/data/article-body";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/$category/$slug")({
  staticData: { sitemap: true },
  loader: async ({ params }) => {
    // 1. Check Supabase first
    const { data: row } = await supabase
      .from("articles")
      .select("*")
      .eq("slug", params.slug)
      .maybeSingle();

    if (row && !row.deleted_at) {
      const expectedCategory = slugifyCategory(row.category);
      if (params.category.toLowerCase() !== expectedCategory) {
        throw redirect({
          to: "/$category/$slug",
          params: { category: expectedCategory, slug: row.slug },
          statusCode: 301,
        });
      }

      let avatarUrl: string | undefined;
      if (row.author_id) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("avatar_url")
          .eq("id", row.author_id)
          .maybeSingle();
        avatarUrl = profile?.avatar_url || undefined;
      }

      const article = {
        slug: row.slug,
        title: row.title,
        deck: row.excerpt,
        category: row.category,
        author: { name: row.author, title: "Staff Writer", avatar: avatarUrl },
        published: new Date(row.published_at).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
        readTime: parseInt(row.read_time) || 5,
        image: row.image_url,
        body: row.body, // Array of paragraphs from DB
        aspect_ratio:
          row.aspect_ratio ||
          (row.category === "Cover Feature" || row.is_cover ? "3:4" : undefined),
        is_cover: !!(row.is_cover || row.category === "Cover Feature"),
      };
      return { article };
    }

    // 2. Graceful fallback for built-in template articles
    const staticArticle = allArticles.find((a) => a.slug === params.slug);
    if (staticArticle) {
      const expectedCategory = slugifyCategory(staticArticle.category);
      if (params.category.toLowerCase() !== expectedCategory) {
        throw redirect({
          to: "/$category/$slug",
          params: { category: expectedCategory, slug: staticArticle.slug },
          statusCode: 301,
        });
      }

      const fallback = getBody(staticArticle.category);
      const article = {
        slug: staticArticle.slug,
        title: staticArticle.title,
        deck: staticArticle.deck,
        category: staticArticle.category,
        author: staticArticle.author,
        published: staticArticle.published,
        readTime: staticArticle.readTime,
        image: staticArticle.image,
        aspect_ratio:
          staticArticle.aspect_ratio ||
          (staticArticle.category === "Cover Feature" || staticArticle.is_cover
            ? "3:4"
            : undefined),
        is_cover: !!(
          staticArticle.is_cover || staticArticle.category === "Cover Feature"
        ),
        body: fallback?.paragraphs
          ? fallback.paragraphs.map((content) => ({ type: "paragraph", content }))
          : [{ type: "paragraph", content: staticArticle.deck }],
      };
      return { article };
    }

    throw notFound();
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: `Story unavailable — ${siteName}` },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const { article } = loaderData;
    return {
      meta: [
        { title: `${article.title} — ${siteName}` },
        { name: "description", content: article.deck },
        { property: "og:title", content: article.title },
        { property: "og:description", content: article.deck },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: ArticlePage,
});

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");
}

function AuthorBadge({ author }: { author: Author & { avatar?: string } }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 text-[0.84rem] text-ink-soft">
      {author.avatar ? (
        <img
          src={author.avatar}
          alt={author.name}
          className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-rule"
        />
      ) : (
        <span
          aria-hidden="true"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-foreground font-sans text-[0.65rem] font-semibold tracking-wider text-background"
        >
          {initials(author.name)}
        </span>
      )}
      <span className="truncate">
        By <span className="font-medium text-foreground">{author.name}</span>
      </span>
    </div>
  );
}

function ArticlePage() {
  const { article } = Route.useLoaderData();
  const bodyBlocks = article.body || [];
  const [shareUrl, setShareUrl] = useState(
    `https://premium-publish-pro.vercel.app/${slugifyCategory(article.category)}/${article.slug}`,
  );

  useEffect(() => {
    setShareUrl(window.location.href);
  }, [article.slug]);

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(article.title);

  const isExplicitCover =
    article.aspect_ratio === "3:4" ||
    article.is_cover ||
    article.category === "Cover Feature" ||
    article.category?.toLowerCase() === "magazine cover";

  const [isPortrait, setIsPortrait] = useState<boolean>(isExplicitCover);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (naturalHeight > naturalWidth * 1.12) {
      setIsPortrait(true);
    }
  };

  const isCoverStyle = isExplicitCover || isPortrait;

  // To avoid loading another query just for related, we can just omit them or load them simply
  const related: any[] = [];

  return (
    <article className="mx-auto w-full max-w-[1240px] px-5 pb-4 sm:px-8">
      <div className="pt-8">
        <Link
          to="/"
          className="group inline-flex items-center gap-2 text-[0.72rem] font-semibold tracking-[0.1em] text-ink-soft uppercase transition-colors hover:text-brand"
        >
          <ArrowLeft
            className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-1"
            aria-hidden="true"
          />
          <span className="link-underline">Back to front page</span>
        </Link>
      </div>

      <header className="mt-6 max-w-3xl">
        <div className="flex items-center gap-2">
          <CategoryKicker category={article.category as any} />
          {isCoverStyle && article.category !== "Cover Feature" && (
            <span className="inline-flex items-center gap-1 bg-red-600 px-2.5 py-0.5 text-[0.68rem] font-bold uppercase tracking-wider text-white shadow-sm">
              <BookOpen className="size-3" /> Magazine Cover Feature
            </span>
          )}
        </div>
        <h1 className="headline mt-3 text-[2.1rem] text-foreground sm:text-[2.85rem] lg:text-[3.3rem]">
          {article.title}
        </h1>

        <div className="mt-5">
          <AuthorBadge author={article.author} />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-5 text-[0.82rem] text-ink-soft">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <time dateTime={article.published}>{article.published}</time>
            <span aria-hidden="true">&middot;</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {article.readTime} min read
            </span>
          </div>

          <div className="flex items-center gap-3.5">
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
              target="_blank"
              rel="noreferrer"
              aria-label="Share this story on Facebook"
              className="inline-flex text-foreground/75 transition-all duration-200 hover:-translate-y-0.5 hover:text-brand"
            >
              <Facebook className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
              target="_blank"
              rel="noreferrer"
              aria-label="Share this story on LinkedIn"
              className="inline-flex text-foreground/75 transition-all duration-200 hover:-translate-y-0.5 hover:text-brand"
            >
              <Linkedin className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              href={`https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`}
              target="_blank"
              rel="noreferrer"
              aria-label="Share this story on X"
              className="inline-flex text-foreground/75 transition-all duration-200 hover:-translate-y-0.5 hover:text-brand"
            >
              <Twitter className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        {article.deck && (
          <p className="mt-6 max-w-2xl font-display text-[1.08rem] leading-[1.6] text-foreground/90">
            {article.deck}
          </p>
        )}
      </header>

      {isCoverStyle ? (
        <figure className="mt-10 flex flex-col items-center">
          <div className="relative mx-auto w-full max-w-[500px] overflow-hidden rounded-sm bg-neutral-900/5 p-2 sm:p-3 shadow-2xl ring-1 ring-black/10 dark:ring-white/10">
            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-sm bg-neutral-950/5">
              <img
                src={article.image}
                alt={article.title}
                fetchPriority="high"
                onLoad={handleImageLoad}
                className="h-full w-full object-contain"
              />
            </div>
          </div>
          <figcaption className="mt-4 w-full text-center border-b border-rule pb-5 text-[0.78rem] text-ink-soft">
            <span className="font-semibold text-foreground">
              {siteName} Magazine Cover Feature
            </span>{" "}
            &middot; {article.published}
          </figcaption>
        </figure>
      ) : (
        <figure className="mt-8">
          <img
            src={article.image}
            alt={article.title}
            fetchPriority="high"
            onLoad={handleImageLoad}
            className="aspect-[16/9] w-full object-cover sm:aspect-[21/9]"
          />
          <figcaption className="mt-3 border-b border-rule pb-5 text-[0.75rem] text-ink-soft">
            Photographed for {siteName}. {article.published}.
          </figcaption>
        </figure>
      )}

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="mt-6 space-y-6">
            {bodyBlocks.map((block: any, idx: number) => {
              const content =
                typeof block === "string" ? block : block?.content || "";
              if (!content) return null;
              const isHtmlBlock =
                block.type === "html" ||
                /<(div|h[1-6]|blockquote|pre|table|ul|ol|figure|iframe|p|section|article|code)/i.test(
                  content,
                );

              if (isHtmlBlock) {
                return (
                  <div
                    key={idx}
                    className="article-prose"
                    dangerouslySetInnerHTML={{ __html: content }}
                  />
                );
              }
              return (
                <p
                  key={idx}
                  className="text-[1.05rem] leading-[1.75] text-foreground/90"
                  dangerouslySetInnerHTML={{ __html: content }}
                />
              );
            })}
          </div>
        </div>

        <aside className="lg:col-span-4">
          <div className="border-t-2 border-foreground pt-4">
            <h2 className="headline text-[1.2rem] text-foreground">
              More in {article.category}
            </h2>
            <div className="mt-6 space-y-8">
              {related.map((item) => (
                <ArticleCard key={item.slug} article={item} />
              ))}
            </div>
          </div>
        </aside>
      </div>
    </article>
  );
}
