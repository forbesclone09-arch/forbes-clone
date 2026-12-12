import { supabase } from "@/lib/supabase";
import { extractTopicsFromArticle } from "@/lib/topics";

export type Status = "Published" | "In review" | "Draft";
export const statuses: Status[] = ["Published", "In review", "Draft"];

export interface ArticleRow {
  slug: string;
  title: string;
  deck: string;
  category: string;
  author: { name: string; title: string };
  author_id: string | null;
  author_email: string | null;
  published: string;
  published_at?: string;
  readTime: number;
  image: string;
  body: any[];
  topics?: string[];
  views: number;
  deleted_at?: string | null;
  aspect_ratio?: string;
  is_cover?: boolean;
}

export const TRASH_RETENTION_DAYS = 30;

export interface TrashRetentionInfo {
  deletedAt: Date;
  expiresAt: Date;
  daysPassed: number;
  daysRemaining: number;
  isExpired: boolean;
  percentRemaining: number;
}

export function getTrashRetentionInfo(deletedAtString?: string | null): TrashRetentionInfo | null {
  if (!deletedAtString) return null;
  const deletedAt = new Date(deletedAtString);
  if (isNaN(deletedAt.getTime())) return null;
  const now = new Date();
  const msPassed = Math.max(0, now.getTime() - deletedAt.getTime());
  const daysPassed = Math.floor(msPassed / (1000 * 60 * 60 * 24));
  const daysRemaining = Math.max(0, TRASH_RETENTION_DAYS - daysPassed);
  const expiresAt = new Date(deletedAt.getTime() + TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const isExpired = daysRemaining === 0;
  const percentRemaining = Math.max(0, Math.min(100, Math.round((daysRemaining / TRASH_RETENTION_DAYS) * 100)));

  return {
    deletedAt,
    expiresAt,
    daysPassed,
    daysRemaining,
    isExpired,
    percentRemaining,
  };
}

export function mapArticleRows(rows: any[]): ArticleRow[] {
  return rows.map((row: any) => ({
    slug: row.slug,
    title: row.title,
    deck: row.excerpt,
    category: row.category,
    author: { name: row.author, title: "Staff Writer" },
    author_id: row.author_id || null,
    author_email: row.author_email || null,
    published: new Date(row.published_at || Date.now()).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    }),
    published_at: row.published_at,
    readTime: parseInt(row.read_time) || 5,
    image: row.image_url,
    body: row.body,
    topics: extractTopicsFromArticle(row.body, row.topics),
    views: row.views || 0,
    deleted_at: row.deleted_at || null,
    aspect_ratio: row.aspect_ratio || (row.category === "Cover Feature" || row.is_cover ? "3:4" : undefined),
    is_cover: !!(row.is_cover || row.category === "Cover Feature"),
  }));
}

export function isStoryOwner(article: any, session: any, userFullName?: string): boolean {
  if (!session?.user) return false;
  const userId = session.user.id;
  const userEmail = (session.user.email || "").trim().toLowerCase();
  const emailPrefix = userEmail.split("@")[0].toLowerCase();
  const fullName = (userFullName || "").trim().toLowerCase();

  // 1. Direct author_id match
  if (article.author_id && article.author_id === userId) return true;

  // 2. Direct author_email match
  if (article.author_email && article.author_email.trim().toLowerCase() === userEmail) return true;

  // 3. String name or email prefix match
  const rawAuthor = (
    typeof article.author === "string"
      ? article.author
      : article.author?.name || ""
  ).trim().toLowerCase();

  if (rawAuthor) {
    if (rawAuthor === userEmail) return true;
    if (rawAuthor === emailPrefix) return true;
    if (fullName && rawAuthor === fullName) return true;
  }

  return false;
}

export async function getUserRoleAndApproval(userId: string, userEmail?: string) {
  const email = (userEmail || "").trim().toLowerCase();
  const isSuperAdmin = email === "forbesclone09@gmail.com";

  // 1. Fetch profile
  const { data: profileData } = await supabase
    .from("profiles")
    .select("role, is_approved, full_name, email")
    .eq("id", userId)
    .maybeSingle();

  // 2. Fetch role fallback from user_roles
  const { data: roleData } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();

  const userIsAdmin = isSuperAdmin || roleData?.role === "admin" || profileData?.role === "admin";
  const role = userIsAdmin ? "admin" : (profileData?.role || roleData?.role || "author");
  const isApproved = userIsAdmin ? true : (profileData?.is_approved ?? false);

  const fullName = profileData?.full_name || "";

  return {
    isAdmin: userIsAdmin,
    role,
    isApproved,
    fullName,
  };
}
