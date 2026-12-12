import { useState, useRef } from "react";
import {
  Bold,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Plus,
  Edit2,
  Code,
  FileCode,
  Sparkles,
  Copy,
  AlertTriangle,
  Loader2,
  UploadCloud,
  Globe,
  FileText,
  Image as ImageIcon,
  PenLine,
  Eye,
  Check,
  X,
  Trash2,
  RotateCcw,
  Calendar,
  Tag,
} from "lucide-react";
import { ArticleTopics } from "@/components/article-topics";
import { navCategories, siteName } from "@/data/content";
import { supabase } from "@/lib/supabase";
import {
  attachTopicsToBody,
  extractTopicsFromArticle,
  mergeTopics,
  stripTopicsBlock,
} from "@/lib/topics";

function toDateInputValue(isoOrDate?: string | null): string {
  const parsed = isoOrDate ? new Date(isoOrDate) : new Date();
  const date = isNaN(parsed.getTime()) ? new Date() : parsed;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function Editor({ 
  initialArticle, 
  onClose, 
  session, 
  userFullName, 
  isAdmin, 
  isOwner 
}: { 
  initialArticle: any; 
  onClose: () => void; 
  session: any; 
  userFullName?: string; 
  isAdmin?: boolean; 
  isOwner?: (art: any) => boolean; 
}) {
  const [title, setTitle] = useState(initialArticle?.title || "");
  const [excerpt, setExcerpt] = useState(initialArticle?.deck || "");
  const [category, setCategory] = useState(initialArticle?.category || "Business");
  const initialPublishDate = toDateInputValue(initialArticle?.published_at);
  const [publishDate, setPublishDate] = useState<string>(initialPublishDate);
  const [topics, setTopics] = useState<string[]>(() =>
    extractTopicsFromArticle(initialArticle?.body, initialArticle?.topics),
  );
  const [topicInput, setTopicInput] = useState("");
  // Handle content body safely whether array, string, or undefined
  const cleanInitialBody = stripTopicsBlock(initialArticle?.body);
  const initialBodyText = initialArticle?.body 
    ? Array.isArray(initialArticle.body)
      ? cleanInitialBody.map((b: any) => (typeof b === "string" ? b : b?.content || "")).join("\n\n")
      : typeof initialArticle.body === "string"
      ? initialArticle.body
      : ""
    : "";
  const [content, setContent] = useState(initialBodyText);
  const [saved, setSaved] = useState("");

  const handleAddTopics = () => {
    if (!topicInput.trim()) return;
    setTopics((prev) => mergeTopics(prev, topicInput));
    setTopicInput("");
  };

  const handleRemoveTopic = (topicToRemove: string) => {
    setTopics((prev) => prev.filter((t) => t !== topicToRemove));
  };

  // Cover image states
  const [imageUrl, setImageUrl] = useState<string>(initialArticle?.image || "");
  const [aspectRatio, setAspectRatio] = useState<"4:3" | "3:4">(
    initialArticle?.aspect_ratio === "3:4" ||
    initialArticle?.is_cover ||
    initialArticle?.category === "Cover Feature"
      ? "3:4"
      : "4:3"
  );
  const [isCoverFeature, setIsCoverFeature] = useState<boolean>(
    initialArticle?.is_cover ||
    initialArticle?.category === "Cover Feature" ||
    initialArticle?.aspect_ratio === "3:4"
  );
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadMode, setUploadMode] = useState<"file" | "url">("file");
  const [urlInput, setUrlInput] = useState<string>("");
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const checkImageAspectRatio = (url: string) => {
    if (!url) return;
    const img = new Image();
    img.onload = () => {
      if (img.naturalHeight > img.naturalWidth * 1.12) {
        setAspectRatio("3:4");
        setIsCoverFeature(true);
      }
    };
    img.src = url;
  };

  // Inline body image modal states
  const [showInlineImageModal, setShowInlineImageModal] = useState<boolean>(false);
  const [inlineImageUrl, setInlineImageUrl] = useState<string>("");
  const [inlineImageAlt, setInlineImageAlt] = useState<string>("");
  const [inlineUploading, setInlineUploading] = useState<boolean>(false);

  // Code / HTML view & Custom HTML snippet states
  const [editorMode, setEditorMode] = useState<"visual" | "code" | "preview">("visual");
  const [showInsertHtmlModal, setShowInsertHtmlModal] = useState<boolean>(false);
  const [customHtmlSnippet, setCustomHtmlSnippet] = useState<string>("");
  const [copiedHtml, setCopiedHtml] = useState<boolean>(false);

  // Permission Guard
  const hasEditPermission = !initialArticle || isAdmin || (isOwner && isOwner(initialArticle));
  if (!hasEditPermission) {
    return (
      <div className="my-12 p-8 border border-red-200 bg-red-50 text-center max-w-xl mx-auto">
        <AlertTriangle className="h-10 w-10 text-red-600 mx-auto mb-3" />
        <h3 className="font-display text-[1.4rem] text-red-900">Access Restricted</h3>
        <p className="mt-2 text-[0.88rem] text-red-700 leading-relaxed">
          You do not have permission to edit this story because it was authored by another contributor. Only newsroom administrators or the original author can edit it.
        </p>
        <button
          onClick={onClose}
          className="mt-6 bg-foreground text-background px-5 py-2.5 text-[0.78rem] font-semibold uppercase hover:bg-brand"
        >
          Return to Stories
        </button>
      </div>
    );
  }

  // Core image upload helper (Supabase storage with Base64 fallback)
  const uploadImageFile = async (file: File): Promise<string> => {
    if (!file || !file.type.startsWith("image/")) {
      throw new Error("Please select a valid image file (JPEG, PNG, WebP, GIF).");
    }

    try {
      const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const cleanFileName = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
      const filePath = `articles/${cleanFileName}`;

      const { data, error } = await supabase.storage
        .from('article-images')
        .upload(filePath, file, { cacheControl: '3600', upsert: true });

      if (!error && data) {
        const { data: { publicUrl } } = supabase.storage
          .from('article-images')
          .getPublicUrl(filePath);
        return publicUrl;
      }
    } catch {
      // Fall through to Base64 data URL
    }

    // Fallback: Read as data URL so authors are never blocked even without bucket setup
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error("Failed to process image file."));
      reader.readAsDataURL(file);
    });
  };

  const handleCoverFile = async (file: File) => {
    setIsUploading(true);
    setUploadError("");
    try {
      const url = await uploadImageFile(file);
      setImageUrl(url);
      checkImageAspectRatio(url);
    } catch (err: any) {
      setUploadError(err.message || "Failed to upload image");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleCoverFile(e.dataTransfer.files[0]);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (trimmed) {
      setImageUrl(trimmed);
      checkImageAspectRatio(trimmed);
      setUrlInput("");
    }
  };

  // Text formatting insertion helper
  const insertFormatting = (before: string, after: string = "", placeholder: string = "") => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = content;
    const selected = text.substring(start, end) || placeholder;
    const replacement = `${before}${selected}${after}`;
    const newContent = text.substring(0, start) + replacement + text.substring(end);
    setContent(newContent);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + selected.length);
    }, 0);
  };

  const handleFormatHtml = () => {
    if (!content.trim()) return;
    try {
      let formatted = "";
      let indentLevel = 0;
      const indentStr = "  ";
      const normalized = content
        .replace(/>\s+</g, "><")
        .replace(/\r\n/g, "\n")
        .trim();

      const tokens = normalized.split(/(<\/?[a-zA-Z0-9]+[^>]*>)/g).filter(Boolean);

      tokens.forEach((token) => {
        const isCloseTag = /^<\/[a-zA-Z0-9]+>/.test(token);
        const isOpenTag = /^<[a-zA-Z0-9]+[^>]*[^\/]>$/.test(token) && !/^<(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)/i.test(token);
        const isInlineTag = /^<\/?(b|i|strong|em|a|span|code|small|sub|sup)[\s>]/i.test(token);

        if (isCloseTag && !isInlineTag) {
          indentLevel = Math.max(0, indentLevel - 1);
        }

        if (!isInlineTag && (isOpenTag || isCloseTag)) {
          formatted += (formatted ? "\n" : "") + indentStr.repeat(indentLevel) + token;
        } else {
          formatted += token;
        }

        if (isOpenTag && !isInlineTag) {
          indentLevel++;
        }
      });

      setContent(formatted || content);
    } catch {
      // Retain original if parsing edge case
    }
  };

  const handleLoadSampleHtml = () => {
    const sample = `<h2>The Rise of Sovereign Compute in Continental Europe</h2>
<p>Nations across the European Union are allocating tens of billions of euros toward localized AI infrastructure, aiming to reduce strategic dependence on external technology monopolies.</p>

<blockquote>
  "Digital sovereignty is not merely a commercial advantage — it is the foundational prerequisite of twenty-first century economic autonomy."
</blockquote>

<p>Industry analysts note three transformative pillars leading this historic pivot:</p>
<ul>
  <li><b>Domestic Data Clusters:</b> Tier-4 facilities constructed in Frankfurt and Paris.</li>
  <li><b>Hardware Independence:</b> Custom accelerator procurement partnerships.</li>
  <li><b>Regulatory Security:</b> Compliant open-weights foundation models.</li>
</ul>

<pre><code class="language-typescript">// Sovereign cluster allocation pipeline
export async function initializeComputeSovereignty(region: "eu-central") {
  return await dispatchClusterAllocation({ latency: "sub-5ms", localized: true });
}</code></pre>

<p>With major capital deployments continuing to accelerate through 2027, enterprise adoption is anticipated to exceed historical benchmarks by more than <b>35%</b>.</p>`;
    setContent(sample);
  };

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedHtml(true);
      setTimeout(() => setCopiedHtml(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleInsertCustomHtml = (snippetToInsert: string) => {
    const snippet = snippetToInsert.trim();
    if (!snippet) return;
    const textarea = textareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const text = content;
      const newContent = text.substring(0, start) + "\n\n" + snippet + "\n\n" + text.substring(end);
      setContent(newContent);
    } else {
      setContent((prev) => (prev ? prev + "\n\n" + snippet : snippet));
    }
    setShowInsertHtmlModal(false);
    setCustomHtmlSnippet("");
  };

  const handleToolClick = (toolName: string) => {
    switch (toolName) {
      case "Bold":
        insertFormatting("<b>", "</b>", "bold text");
        break;
      case "Italic":
        insertFormatting("<i>", "</i>", "italic text");
        break;
      case "Heading2":
        insertFormatting("\n\n<h2>", "</h2>\n\n", "Subheading");
        break;
      case "Quote":
        insertFormatting("\n\n<blockquote>", "</blockquote>\n\n", "Notable quote text");
        break;
      case "List":
        insertFormatting("\n\n<ul>\n  <li>", "</li>\n  <li>Second item</li>\n</ul>\n\n", "First item");
        break;
      case "ListOrdered":
        insertFormatting("\n\n<ol>\n  <li>", "</li>\n  <li>Second step</li>\n</ol>\n\n", "Step one");
        break;
      case "Code":
        insertFormatting("<code>", "</code>", "code");
        break;
      case "CodeBlock":
        insertFormatting("\n\n<pre><code class=\"language-javascript\">\n", "\n</code></pre>\n\n", "// write code here");
        break;
      case "Link2": {
        const url = prompt("Enter hyperlink URL (e.g. https://...):");
        if (url) {
          insertFormatting(`<a href="${url}" target="_blank" rel="noopener noreferrer">`, "</a>", "link text");
        }
        break;
      }
      case "ImagePlus":
        setShowInlineImageModal(true);
        break;
      case "InsertHtml":
        setShowInsertHtmlModal(true);
        break;
      default:
        break;
    }
  };

  const tools = [
    { name: "Bold", Icon: Bold, label: "Bold (<b>)" },
    { name: "Italic", Icon: Italic, label: "Italic (<i>)" },
    { name: "Heading2", Icon: Heading2, label: "Subheading (<h2>)" },
    { name: "Quote", Icon: Quote, label: "Quote block (<blockquote>)" },
    { name: "List", Icon: List, label: "Bulleted list (<ul>)" },
    { name: "ListOrdered", Icon: ListOrdered, label: "Numbered list (<ol>)" },
    { name: "Code", Icon: Code, label: "Inline code (<code>)" },
    { name: "CodeBlock", Icon: FileCode, label: "Code block (<pre>)" },
    { name: "Link2", Icon: Link2, label: "Insert link (<a>)" },
    { name: "ImagePlus", Icon: ImagePlus, label: "Insert image (<img>)" },
    { name: "InsertHtml", Icon: Code, label: "Insert custom HTML snippet" },
  ];

  const handleSave = async () => {
    if (initialArticle && !isAdmin && isOwner && !isOwner(initialArticle)) {
      alert("Permission denied: You cannot edit articles published by other journalists or administrators.");
      return;
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setSaved("Error: Please enter a headline for your story.");
      return;
    }

    setSaved("Saving story...");
    const baseSlug = trimmedTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "") || `story-${Date.now()}`;
    const slug = initialArticle?.slug || baseSlug;
    
    // Parse paragraphs and HTML blocks intelligently
    const isHtmlContent = /<(p|div|h[1-6]|blockquote|pre|ul|ol|table|figure|section|article)[\s>]/i.test(content);
    let paragraphs: any[] = [];

    if (isHtmlContent) {
      if (content.includes("\n\n")) {
        paragraphs = content
          .split("\n\n")
          .map((p) => p.trim())
          .filter(Boolean)
          .map((p) => ({
            type: /<(div|h[1-6]|blockquote|pre|table|ul|ol|figure|iframe|section|article)/i.test(p) ? "html" : "paragraph",
            content: p,
          }));
      } else {
        paragraphs = [{ type: "html", content: content.trim() }];
      }
    } else {
      paragraphs = content
        .split("\n\n")
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => ({ type: "paragraph", content: p }));
    }
    
    const wordCount = content.replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean).length;
    const readTimeCalc = `${Math.max(1, Math.round(wordCount / 200))} min read`;

    const isNew = !initialArticle;
    const authorName = initialArticle
      ? (typeof initialArticle.author === "string" ? initialArticle.author : initialArticle.author?.name || "Staff Writer")
      : (userFullName || session?.user?.user_metadata?.full_name || session?.user?.email?.split("@")[0] || "Staff Writer");

    const authorId = initialArticle?.author_id || (isNew ? session?.user?.id : null);
    const authorEmail = initialArticle?.author_email || (isNew ? session?.user?.email : null);

    const todayDate = toDateInputValue(null);
    let resolvedPublishedAt: string;
    if (!publishDate) {
      resolvedPublishedAt = initialArticle?.published_at || new Date().toISOString();
    } else if (!isNew && initialArticle?.published_at && publishDate === initialPublishDate) {
      resolvedPublishedAt = initialArticle.published_at;
    } else if (isNew && publishDate === todayDate) {
      resolvedPublishedAt = new Date().toISOString();
    } else {
      resolvedPublishedAt = `${publishDate}T12:00:00.000Z`;
    }

    const finalTopics = mergeTopics(topics, topicInput);
    if (topicInput.trim()) {
      setTopics(finalTopics);
      setTopicInput("");
    }
    const bodyWithTopics = attachTopicsToBody(paragraphs, finalTopics);

    const articleData: any = {
      slug,
      title: trimmedTitle,
      excerpt: excerpt.trim(),
      category: category || "Business",
      body: bodyWithTopics,
      image_url: imageUrl || initialArticle?.image || "https://images.unsplash.com/photo-1553729459-efe14ef6055d?auto=format&fit=crop&q=80",
      image_alt: trimmedTitle || "Article Image",
      author: authorName,
      read_time: readTimeCalc,
      published_at: resolvedPublishedAt,
      is_premium: false,
      author_id: authorId,
      author_email: authorEmail,
      aspect_ratio: aspectRatio,
      is_cover: isCoverFeature || aspectRatio === "3:4" || category === "Cover Feature",
    };

    let saveError: any = null;

    if (isNew) {
      // 1. Dedicated INSERT for new stories (avoids Postgres UPSERT RLS complications)
      const res = await supabase.from("articles").insert(articleData);
      saveError = res.error;

      // Schema fallback if optional columns are missing
      if (saveError && (saveError.message.includes("aspect_ratio") || saveError.message.includes("is_cover") || saveError.message.includes("author_id") || saveError.message.includes("author_email") || (saveError as any).code === "42703")) {
        const fallbackData = { ...articleData };
        delete fallbackData.aspect_ratio;
        delete fallbackData.is_cover;
        delete fallbackData.author_id;
        delete fallbackData.author_email;
        const retryRes = await supabase.from("articles").insert(fallbackData);
        saveError = retryRes.error;
      }
    } else {
      // 2. Dedicated UPDATE for existing stories
      const res = await supabase
        .from("articles")
        .update(articleData)
        .eq("slug", initialArticle.slug);
      saveError = res.error;

      if (saveError && (saveError.message.includes("aspect_ratio") || saveError.message.includes("is_cover") || saveError.message.includes("author_id") || saveError.message.includes("author_email") || (saveError as any).code === "42703")) {
        const fallbackData = { ...articleData };
        delete fallbackData.aspect_ratio;
        delete fallbackData.is_cover;
        delete fallbackData.author_id;
        delete fallbackData.author_email;
        const retryRes = await supabase
          .from("articles")
          .update(fallbackData)
          .eq("slug", initialArticle.slug);
        saveError = retryRes.error;
      }
    }
    
    if (saveError) {
      setSaved(`Error: ${saveError.message}`);
    } else {
      setSaved("Successfully saved story!");
      setTimeout(() => onClose(), 1200);
    }
  };

  const [categories, setCategories] = useState<string[]>(() => {
    const defaultCats = [...navCategories];
    if (initialArticle?.category && !defaultCats.includes(initialArticle.category)) {
      defaultCats.push(initialArticle.category);
    }
    return defaultCats;
  });
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    if (!categories.includes(trimmed)) {
      setCategories((prev) => [...prev, trimmed]);
    }
    setCategory(trimmed);
    setNewCategoryName("");
    setShowCategoryModal(false);
  };

  return (
    <section className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
      <div>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Headline"
          className="w-full border-b border-rule bg-transparent pb-3 font-display text-[2rem] leading-tight outline-none placeholder:text-ink-soft focus:border-foreground"
        />
        <input
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          placeholder="Standfirst — one or two sentences that sell the story"
          className="mt-4 w-full bg-transparent text-[1.05rem] text-ink-soft outline-none"
        />
        
        {/* Editor Mode Switcher & Code Actions Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between border border-b-0 border-rule bg-secondary/40 px-2 py-1.5">
          {/* Tabs */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setEditorMode("visual")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold tracking-wider uppercase transition-colors ${
                editorMode === "visual"
                  ? "bg-foreground text-background shadow-sm"
                  : "text-ink-soft hover:bg-secondary hover:text-foreground"
              }`}
            >
              <PenLine className="h-3.5 w-3.5" />
              Visual Editor
            </button>
            <button
              type="button"
              onClick={() => setEditorMode("code")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold tracking-wider uppercase transition-colors ${
                editorMode === "code"
                  ? "bg-foreground text-background shadow-sm"
                  : "text-ink-soft hover:bg-secondary hover:text-foreground"
              }`}
            >
              <Code className="h-3.5 w-3.5" />
              Code / HTML
            </button>
            <button
              type="button"
              onClick={() => setEditorMode("preview")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold tracking-wider uppercase transition-colors ${
                editorMode === "preview"
                  ? "bg-foreground text-background shadow-sm"
                  : "text-ink-soft hover:bg-secondary hover:text-foreground"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Live Preview
            </button>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-1.5 py-1">
            {editorMode === "code" && (
              <>
                <button
                  type="button"
                  onClick={handleFormatHtml}
                  title="Format and beautify HTML tags"
                  className="flex items-center gap-1 border border-rule bg-background px-2.5 py-1 text-[0.7rem] font-semibold uppercase tracking-wider text-ink-soft hover:border-foreground hover:text-foreground transition-colors"
                >
                  <Sparkles className="h-3 w-3 text-brand" />
                  Format HTML
                </button>
                <button
                  type="button"
                  onClick={handleLoadSampleHtml}
                  title="Load sample rich article HTML template"
                  className="flex items-center gap-1 border border-rule bg-background px-2.5 py-1 text-[0.7rem] font-semibold uppercase tracking-wider text-ink-soft hover:border-foreground hover:text-foreground transition-colors"
                >
                  <FileCode className="h-3 w-3" />
                  Sample Template
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowInsertHtmlModal(true)}
              title="Insert custom HTML embed or component"
              className="flex items-center gap-1 border border-rule bg-background px-2.5 py-1 text-[0.7rem] font-semibold uppercase tracking-wider text-ink-soft hover:border-foreground hover:text-foreground transition-colors"
            >
              <Plus className="h-3 w-3" />
              Insert HTML Snippet
            </button>
            <button
              type="button"
              onClick={handleCopyHtml}
              title="Copy current content or HTML to clipboard"
              className="flex items-center gap-1 border border-rule bg-background px-2.5 py-1 text-[0.7rem] font-semibold uppercase tracking-wider text-ink-soft hover:border-foreground hover:text-foreground transition-colors"
            >
              {copiedHtml ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600" />
                  <span className="text-emerald-600 font-bold">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy Code
                </>
              )}
            </button>
          </div>
        </div>

        {/* View: Visual Editor */}
        {editorMode === "visual" && (
          <div>
            {/* Formatting Toolbar */}
            <div className="flex flex-wrap border border-rule bg-secondary/20">
              {tools.map(({ name, Icon, label }) => (
                <button
                  key={name}
                  type="button"
                  title={label}
                  aria-label={label}
                  onClick={() => handleToolClick(name)}
                  className="grid h-10 w-10 place-items-center border-r border-rule text-ink-soft hover:bg-secondary hover:text-foreground transition-colors"
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>

            {/* Visual Text Area */}
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Start writing your story... (separate paragraphs by pressing Enter twice) Supports HTML formatting, embeds, and images."
              className="min-h-[460px] w-full resize-y border border-t-0 border-rule bg-transparent p-5 font-serif text-[1.05rem] leading-relaxed outline-none focus:border-foreground"
            />
            <div className="flex items-center justify-between border border-t-0 border-rule bg-secondary/10 px-4 py-2 text-xs text-ink-soft">
              <span>{content.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length} words · {content.length} characters</span>
              <span className="italic">Tip: Switch to <b>Code / HTML</b> to inspect or edit raw tags.</span>
            </div>
          </div>
        )}

        {/* View: Code / HTML View */}
        {editorMode === "code" && (
          <div>
            {/* Code Helper Bar */}
            <div className="flex flex-wrap items-center gap-1.5 border border-rule bg-[#1e1e24] px-3 py-2 text-xs">
              <span className="text-[0.7rem] uppercase tracking-wider text-gray-400 font-mono mr-2">Quick Tags:</span>
              {[
                { label: "<h2>", prefix: "<h2>", suffix: "</h2>", placeholder: "Section Heading" },
                { label: "<p>", prefix: "<p>", suffix: "</p>", placeholder: "Paragraph text" },
                { label: "<blockquote>", prefix: "<blockquote>\n  \"", suffix: "\"\n</blockquote>", placeholder: "Quote" },
                { label: "<code>", prefix: "<code>", suffix: "</code>", placeholder: "inline_code" },
                { label: "<pre>", prefix: "<pre><code class=\"language-typescript\">\n", suffix: "\n</code></pre>", placeholder: "// code block" },
                { label: "<ul>", prefix: "<ul>\n  <li>", suffix: "</li>\n  <li>Item 2</li>\n</ul>", placeholder: "Item 1" },
                { label: "<table>", prefix: "<table class=\"w-full\">\n  <thead>\n    <tr><th>Header 1</th><th>Header 2</th></tr>\n  </thead>\n  <tbody>\n    <tr><td>Value 1</td><td>Value 2</td></tr>\n  </tbody>\n</table>", suffix: "", placeholder: "" },
                { label: "<a>", prefix: "<a href=\"https://\" target=\"_blank\" rel=\"noopener noreferrer\">", suffix: "</a>", placeholder: "Link text" },
                { label: "<hr>", prefix: "<hr />\n", suffix: "", placeholder: "" },
              ].map((tag) => (
                <button
                  key={tag.label}
                  type="button"
                  onClick={() => insertFormatting(tag.prefix, tag.suffix, tag.placeholder)}
                  className="rounded bg-[#2a2a32] px-2 py-1 font-mono text-[0.72rem] text-gray-200 hover:bg-brand hover:text-white transition-colors"
                >
                  {tag.label}
                </button>
              ))}
            </div>

            {/* Dark Monospace Code Area */}
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              spellCheck={false}
              placeholder="<!-- Write or paste valid HTML markup here (e.g. <h2>, <p>, <blockquote>, <table>, <pre><code>, etc.) -->"
              className="min-h-[480px] w-full resize-y border border-t-0 border-rule bg-[#121217] p-5 font-mono text-[0.88rem] leading-relaxed text-[#f3f4f6] outline-none focus:border-brand selection:bg-brand/40"
            />

            <div className="flex flex-wrap items-center justify-between border border-t-0 border-rule bg-[#18181f] px-4 py-2 font-mono text-xs text-gray-400">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  HTML / Raw Markup Active
                </span>
                <span>·</span>
                <span>{content.split("\n").length} lines</span>
                <span>·</span>
                <span>{content.length} characters</span>
              </div>
              <div className="text-[0.75rem] text-gray-400">
                All valid HTML tags, tables, and scripts are supported.
              </div>
            </div>
          </div>
        )}

        {/* View: Live Preview */}
        {editorMode === "preview" && (
          <div className="border border-rule bg-background">
            <div className="flex items-center justify-between border-b border-rule bg-secondary/30 px-4 py-2 text-xs">
              <span className="font-semibold uppercase tracking-wider text-ink-soft">
                Live Article Formatting Preview
              </span>
              <span className="text-[0.75rem] text-ink-soft">
                Rendered with Forbes Germany Typography & Styles
              </span>
            </div>
            <div className="p-8 min-h-[480px] max-h-[750px] overflow-y-auto">
              {content.trim() ? (
                <>
                  <div
                    className="article-prose max-w-none"
                    dangerouslySetInnerHTML={{ __html: content }}
                  />
                  <ArticleTopics
                    topics={mergeTopics(topics, topicInput)}
                    className="mt-10"
                  />
                </>
              ) : (
                <div className="py-24 text-center text-ink-soft">
                  <FileCode className="mx-auto h-10 w-10 opacity-30 mb-3" />
                  <p className="italic">No content entered yet.</p>
                  <p className="text-xs mt-1">Switch to <b>Visual Editor</b> or <b>Code / HTML</b> to create or paste your formatted content.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <aside className="space-y-6">
        <div className="border-t-2 border-foreground pt-4">
          <p className="kicker">Publishing</p>
          <label className="mt-4 block text-[0.8rem] font-semibold">
            Category
            <select
              value={category}
              onChange={(e) => {
                if (e.target.value === "__NEW__") {
                  setShowCategoryModal(true);
                } else {
                  setCategory(e.target.value);
                }
              }}
              className="mt-2 w-full border border-rule bg-background px-3 py-2.5 font-normal outline-none"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="__NEW__" className="font-semibold text-brand">
                + Create a new category...
              </option>
            </select>
          </label>
          <label className="mt-4 block text-[0.8rem] font-semibold">
            <span className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-ink-soft" aria-hidden="true" />
                Publish Date
              </span>
              {publishDate !== toDateInputValue(null) && (
                <button
                  type="button"
                  onClick={() => setPublishDate(toDateInputValue(null))}
                  className="text-[0.7rem] font-semibold text-brand hover:underline cursor-pointer"
                >
                  Reset to today
                </button>
              )}
            </span>
            <input
              type="date"
              value={publishDate}
              onChange={(e) => setPublishDate(e.target.value)}
              className="mt-2 w-full border border-rule bg-background px-3 py-2.5 font-normal outline-none focus:border-foreground"
            />
            <span className="mt-1.5 block text-[0.72rem] font-normal text-ink-soft">
              Set a past date to backdate this story.
            </span>
          </label>
          <div className="mt-4">
            <label className="block text-[0.8rem] font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-ink-soft" aria-hidden="true" />
                Topics
              </span>
              <div className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      handleAddTopics();
                    }
                  }}
                  placeholder="e.g. Africa, Bill Gates, Elon Musk"
                  className="min-w-0 flex-1 border border-rule bg-background px-3 py-2 text-[0.85rem] font-normal outline-none focus:border-foreground"
                />
                <button
                  type="button"
                  onClick={handleAddTopics}
                  disabled={!topicInput.trim()}
                  className="shrink-0 border border-rule bg-secondary/50 px-3 py-2 text-[0.72rem] font-semibold uppercase tracking-wider hover:bg-foreground hover:text-background disabled:opacity-40 cursor-pointer"
                >
                  Add
                </button>
              </div>
            </label>
            {topics.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {topics.map((topic) => (
                  <span
                    key={topic}
                    className="inline-flex items-center gap-1 border border-rule bg-secondary/40 px-2 py-0.5 text-[0.75rem] text-foreground"
                  >
                    <span>{topic}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTopic(topic)}
                      aria-label={`Remove topic ${topic}`}
                      className="text-ink-soft hover:text-brand cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <p className="mt-1.5 text-[0.72rem] text-ink-soft">
              Press Enter or separate with commas. Shown in the Topics bar below the story.
            </p>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button
              onClick={handleSave}
              className="border border-foreground px-3 py-2.5 text-[0.75rem] font-semibold tracking-[0.06em] uppercase hover:bg-secondary"
            >
              Save
            </button>
            <button
              onClick={() => onClose()}
              className="bg-foreground px-3 py-2.5 text-[0.75rem] font-semibold tracking-[0.06em] text-background uppercase hover:bg-brand"
            >
              Cancel
            </button>
          </div>
          {saved && <p className={`mt-3 border-l-2 pl-3 text-[0.8rem] ${saved.includes('Error') ? 'border-red-500 text-red-500' : 'border-brand text-brand'}`}>{saved}</p>}

          {initialArticle && (isAdmin || (isOwner && isOwner(initialArticle))) && (
            <div className="mt-4 pt-4 border-t border-rule">
              {initialArticle.deleted_at ? (
                <div className="space-y-2">
                  <div className="rounded border border-amber-300 bg-amber-50 p-2 text-center text-xs text-amber-800">
                    This story is currently in Trash (30-day retention).
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const { error } = await supabase
                          .from("articles")
                          .update({ deleted_at: null })
                          .eq("slug", initialArticle.slug);
                        if (error) throw error;
                        alert("Story restored successfully to Newsroom!");
                        onClose();
                      } catch (err: any) {
                        alert(`Failed to restore: ${err.message || "Unknown error"}`);
                      }
                    }}
                    className="w-full flex items-center justify-center gap-1.5 border border-emerald-600 bg-emerald-600 hover:bg-emerald-500 text-white py-2 text-[0.75rem] font-semibold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Restore Story to Newsroom
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    const confirmed = window.confirm(
                      `Move to Trash?\n\n"${initialArticle.title}" will be safely kept in Trash for 30 days.\nYou can restore it at any time from the Restore tab.`
                    );
                    if (!confirmed) return;
                    try {
                      const { error } = await supabase
                        .from("articles")
                        .update({ deleted_at: new Date().toISOString() })
                        .eq("slug", initialArticle.slug);
                      if (error) {
                        if (error.code === "PGRST204" || error.message?.includes("deleted_at")) {
                          alert(
                            "Database Notice: 'deleted_at' column is missing in Supabase. Please run supabase-add-trash-and-restore.sql."
                          );
                          return;
                        }
                        throw error;
                      }
                      onClose();
                    } catch (err: any) {
                      alert(`Failed to move to trash: ${err.message || "Unknown error"}`);
                    }
                  }}
                  className="w-full flex items-center justify-center gap-1.5 border border-red-200 bg-red-50/70 hover:bg-red-50 text-red-600 hover:text-red-700 py-2 text-[0.75rem] font-semibold uppercase tracking-wider transition-colors cursor-pointer"
                  title="Move this article to Trash (30 Days)"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Move to Trash (30 Days)
                </button>
              )}
            </div>
          )}
        </div>

        {/* Modal for creating a new category */}
        {showCategoryModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md border border-rule bg-background p-6 shadow-xl">
              <h3 className="font-display text-[1.4rem] text-foreground">Create New Category</h3>
              <p className="mt-1 text-[0.85rem] text-ink-soft">Enter the name of the new category you want to add.</p>
              <form onSubmit={handleCreateCategory} className="mt-4">
                <input
                  type="text"
                  autoFocus
                  required
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g. Artificial Intelligence"
                  className="w-full border border-rule bg-background px-3 py-2 text-[0.9rem] outline-none focus:border-foreground"
                />
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCategoryModal(false);
                      setNewCategoryName("");
                    }}
                    className="border border-rule px-4 py-2 text-[0.75rem] font-semibold uppercase hover:bg-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-foreground px-4 py-2 text-[0.75rem] font-semibold uppercase text-background hover:bg-brand"
                  >
                    Save Category
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Cover Image Section */}
        <div className="border-t border-rule pt-4">
          <div className="flex items-center justify-between mb-2">
            <p className="kicker">Cover image</p>
            <div className="flex text-[0.7rem] font-semibold uppercase">
              <button
                type="button"
                onClick={() => setUploadMode("file")}
                className={`px-2 py-0.5 border border-r-0 ${uploadMode === "file" ? "bg-foreground text-background" : "border-rule text-ink-soft hover:bg-secondary"}`}
              >
                Upload
              </button>
              <button
                type="button"
                onClick={() => setUploadMode("url")}
                className={`px-2 py-0.5 border ${uploadMode === "url" ? "bg-foreground text-background" : "border-rule text-ink-soft hover:bg-secondary"}`}
              >
                URL
              </button>
            </div>
          </div>

          {/* Format & Aspect Ratio Selector */}
          <div className="mb-3 rounded border border-rule bg-secondary/40 p-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Format & Aspect Ratio
                </p>
                <p className="text-[0.7rem] text-ink-soft">
                  {aspectRatio === "3:4"
                    ? "📕 Magazine Cover (3:4) — Shows full uncropped cover on homepage & article."
                    : "🖼️ Standard Landscape (4:3 / 16:9)"}
                </p>
              </div>
              <div className="flex shrink-0 rounded border border-rule bg-background p-0.5 text-xs font-semibold self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => {
                    setAspectRatio("4:3");
                    setIsCoverFeature(false);
                  }}
                  className={`px-2.5 py-1 rounded-sm transition-colors ${
                    aspectRatio === "4:3"
                      ? "bg-foreground text-background shadow-xs"
                      : "text-ink-soft hover:text-foreground"
                  }`}
                >
                  Standard (4:3)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAspectRatio("3:4");
                    setIsCoverFeature(true);
                    if (category === "Business" || !category) {
                      setCategory("Cover Feature");
                    }
                  }}
                  className={`px-2.5 py-1 rounded-sm transition-colors ${
                    aspectRatio === "3:4"
                      ? "bg-red-600 text-white shadow-xs"
                      : "text-ink-soft hover:text-foreground"
                  }`}
                >
                  📕 Magazine (3:4)
                </button>
              </div>
            </div>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleCoverFile(e.target.files[0]);
              }
            }}
            accept="image/*"
            className="hidden"
          />

          {imageUrl ? (
            <div className={`relative group border border-rule overflow-hidden ${
              aspectRatio === "3:4"
                ? "aspect-[3/4] max-w-[280px] mx-auto rounded-sm shadow-md ring-1 ring-black/10 bg-zinc-950/5"
                : "aspect-[4/3] w-full"
            }`}>
              <img
                src={imageUrl}
                alt="Cover Preview"
                className={`w-full h-full ${
                  aspectRatio === "3:4" ? "object-contain" : "object-cover"
                }`}
              />
              {aspectRatio === "3:4" && (
                <div className="absolute top-2 left-2 pointer-events-none">
                  <span className="bg-red-600 text-white text-[0.62rem] font-bold uppercase tracking-wider px-2 py-0.5 shadow-sm">
                    Cover Feature
                  </span>
                </div>
              )}
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-white text-black px-3 py-1.5 text-xs font-semibold uppercase hover:bg-gray-100 transition-colors"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={() => setImageUrl("")}
                  className="bg-red-600 text-white px-3 py-1.5 text-xs font-semibold uppercase hover:bg-red-700 transition-colors"
                >
                  Remove
                </button>
              </div>
            </div>
          ) : uploadMode === "file" ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`mt-2 grid aspect-[4/3] cursor-pointer place-items-center border-2 border-dashed p-4 text-center transition-colors ${
                isDragging
                  ? "border-brand bg-brand/5"
                  : "border-rule text-ink-soft hover:border-foreground hover:bg-secondary/40"
              }`}
            >
              {isUploading ? (
                <div className="flex flex-col items-center gap-2 text-ink-soft">
                  <Loader2 className="h-6 w-6 animate-spin text-brand" />
                  <span className="text-xs font-medium">Uploading image...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="p-3 bg-secondary rounded-full">
                    <UploadCloud className="h-6 w-6 text-foreground" />
                  </div>
                  <span className="text-xs font-semibold text-foreground">
                    Click to upload or drag & drop
                  </span>
                  <span className="text-[0.7rem] text-ink-soft">
                    PNG, JPG, WebP, GIF up to 10MB
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-2 space-y-2">
              <input
                type="url"
                placeholder="https://images.unsplash.com/..."
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="w-full border border-rule bg-background px-3 py-2 text-[0.85rem] outline-none focus:border-foreground"
              />
              <button
                type="button"
                onClick={handleApplyUrl}
                disabled={!urlInput.trim()}
                className="w-full bg-foreground text-background py-1.5 text-xs font-semibold uppercase hover:bg-brand disabled:opacity-50"
              >
                Apply Image URL
              </button>
            </div>
          )}

          {uploadError && (
            <p className="mt-2 text-xs text-red-500">{uploadError}</p>
          )}
        </div>
      </aside>

      {/* Inline Image Modal */}
      {showInlineImageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md border border-rule bg-background p-6 shadow-xl">
            <h3 className="font-display text-[1.3rem] text-foreground">Insert Image into Article</h3>
            <p className="mt-1 text-[0.82rem] text-ink-soft">Upload an image file or paste an image link to embed in your text.</p>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-[0.75rem] font-semibold uppercase text-ink-soft">Upload Image File</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    if (e.target.files && e.target.files[0]) {
                      setInlineUploading(true);
                      try {
                        const url = await uploadImageFile(e.target.files[0]);
                        setInlineImageUrl(url);
                      } catch (err: any) {
                        alert(err.message);
                      } finally {
                        setInlineUploading(false);
                      }
                    }
                  }}
                  className="mt-1 w-full text-xs text-ink-soft file:mr-3 file:py-1.5 file:px-3 file:border file:border-rule file:text-xs file:font-semibold file:bg-secondary file:cursor-pointer hover:file:bg-foreground hover:file:text-background"
                />
              </div>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-rule"></div>
                <span className="flex-shrink mx-2 text-xs text-ink-soft uppercase font-semibold">Or Image URL</span>
                <div className="flex-grow border-t border-rule"></div>
              </div>

              <div>
                <input
                  type="url"
                  placeholder="https://example.com/image.jpg"
                  value={inlineImageUrl}
                  onChange={(e) => setInlineImageUrl(e.target.value)}
                  className="w-full border border-rule bg-background px-3 py-2 text-[0.85rem] outline-none focus:border-foreground"
                />
              </div>

              <div>
                <label className="block text-[0.75rem] font-semibold uppercase text-ink-soft">Caption / Alt Text (Optional)</label>
                <input
                  type="text"
                  placeholder="Photo description or credit"
                  value={inlineImageAlt}
                  onChange={(e) => setInlineImageAlt(e.target.value)}
                  className="mt-1 w-full border border-rule bg-background px-3 py-2 text-[0.85rem] outline-none focus:border-foreground"
                />
              </div>

              {inlineImageUrl && (
                <div className="border border-rule p-2 bg-secondary/30">
                  <img src={inlineImageUrl} alt="" className="max-h-36 mx-auto object-cover rounded" />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-rule">
                <button
                  type="button"
                  onClick={() => {
                    setShowInlineImageModal(false);
                    setInlineImageUrl("");
                    setInlineImageAlt("");
                  }}
                  className="border border-rule px-4 py-2 text-[0.75rem] font-semibold uppercase hover:bg-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!inlineImageUrl || inlineUploading}
                  onClick={() => {
                    const imgTag = `\n\n<figure class="my-6">\n  <img src="${inlineImageUrl}" alt="${inlineImageAlt}" class="w-full h-auto rounded" />\n  ${inlineImageAlt ? `<figcaption class="text-xs text-center text-gray-500 mt-2 italic">${inlineImageAlt}</figcaption>` : ''}\n</figure>\n\n`;
                    insertFormatting(imgTag, "", "");
                    setShowInlineImageModal(false);
                    setInlineImageUrl("");
                    setInlineImageAlt("");
                  }}
                  className="bg-foreground px-4 py-2 text-[0.75rem] font-semibold uppercase text-background hover:bg-brand disabled:opacity-50"
                >
                  {inlineUploading ? "Uploading..." : "Insert Image"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Insert Custom HTML Snippet Modal */}
      {showInsertHtmlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl border border-rule bg-background p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-rule pb-3">
              <div>
                <h3 className="font-display text-[1.3rem] text-foreground">Insert Custom HTML Snippet</h3>
                <p className="mt-0.5 text-[0.82rem] text-ink-soft">
                  Paste raw HTML or choose from pre-formatted executive editorial components.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowInsertHtmlModal(false);
                  setCustomHtmlSnippet("");
                }}
                className="text-ink-soft hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Preset Selector Buttons */}
            <div className="mt-4">
              <label className="block text-[0.72rem] font-semibold uppercase tracking-wider text-ink-soft mb-2">
                Quick Preset Templates
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCustomHtmlSnippet(
`<div style="background-color: rgba(200, 16, 46, 0.05); border-left: 4px solid #c8102e; padding: 1.25rem 1.5rem; margin: 2rem 0; border-radius: 2px;">
  <h4 style="margin: 0 0 0.5rem 0; color: #c8102e; font-weight: 700; text-transform: uppercase; font-size: 0.78rem; letter-spacing: 0.06em;">Key Executive Insight</h4>
  <p style="margin: 0; font-size: 1rem; line-height: 1.6; color: inherit;">Enter your key strategic takeaway, market finding, or executive summary here.</p>
</div>`
                    )
                  }
                  className="border border-rule bg-secondary/30 px-3 py-2 text-left text-xs font-semibold hover:border-foreground hover:bg-secondary transition-colors"
                >
                  📌 Callout Box
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setCustomHtmlSnippet(
`<table class="w-full">
  <thead>
    <tr>
      <th>Strategic Pillar</th>
      <th>2024 Actual</th>
      <th>2025 Target</th>
      <th>Growth</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Sovereign Cloud Deployments</td>
      <td>€12.4B</td>
      <td>€19.8B</td>
      <td>+59.6%</td>
    </tr>
    <tr>
      <td>Industrial Automation Nodes</td>
      <td>4,200</td>
      <td>7,850</td>
      <td>+86.9%</td>
    </tr>
    <tr>
      <td>Proprietary IP Filings</td>
      <td>312</td>
      <td>520</td>
      <td>+66.7%</td>
    </tr>
  </tbody>
</table>`
                    )
                  }
                  className="border border-rule bg-secondary/30 px-3 py-2 text-left text-xs font-semibold hover:border-foreground hover:bg-secondary transition-colors"
                >
                  📊 Data Table
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setCustomHtmlSnippet(
`<pre><code class="language-typescript">// Enterprise compute cluster configuration
export interface ClusterSovereigntyConfig {
  region: "eu-central-1" | "eu-west-3";
  compliance: "GDPR" | "EU-AI-Act-High";
  latencyTargetMs: number;
}</code></pre>`
                    )
                  }
                  className="border border-rule bg-secondary/30 px-3 py-2 text-left text-xs font-semibold hover:border-foreground hover:bg-secondary transition-colors"
                >
                  💻 Code Block
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setCustomHtmlSnippet(
`<blockquote class="my-6 border-l-4 border-foreground pl-4 italic text-lg leading-relaxed">
  "European digital sovereignty will ultimately be determined not by policy declarations, but by the physical compute and clean energy capacity built on the continent."
  <footer class="mt-2 text-xs not-italic font-sans uppercase tracking-wider text-ink-soft">
    — Managing Director, European Innovation Council
  </footer>
</blockquote>`
                    )
                  }
                  className="border border-rule bg-secondary/30 px-3 py-2 text-left text-xs font-semibold hover:border-foreground hover:bg-secondary transition-colors"
                >
                  💬 Pull Quote
                </button>
              </div>
            </div>

            {/* Custom HTML Textarea */}
            <div className="mt-4">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[0.72rem] font-semibold uppercase tracking-wider text-ink-soft">
                  HTML Code / Embed Markup
                </label>
                <span className="text-[0.7rem] text-ink-soft">Supports divs, tables, iframes, styles, and tags</span>
              </div>
              <textarea
                value={customHtmlSnippet}
                onChange={(e) => setCustomHtmlSnippet(e.target.value)}
                placeholder="Paste or write your HTML snippet here..."
                rows={8}
                spellCheck={false}
                className="w-full border border-rule bg-[#141419] p-3 font-mono text-xs text-[#f3f4f6] outline-none focus:border-brand"
              />
            </div>

            {/* Live snippet preview */}
            {customHtmlSnippet.trim() && (
              <div className="mt-3 max-h-36 overflow-y-auto border border-rule bg-background p-3 text-xs">
                <div className="text-[0.68rem] uppercase tracking-wider text-ink-soft font-semibold mb-1">Preview:</div>
                <div
                  className="article-prose text-xs"
                  dangerouslySetInnerHTML={{ __html: customHtmlSnippet }}
                />
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2 border-t border-rule pt-4">
              <button
                type="button"
                onClick={() => {
                  setShowInsertHtmlModal(false);
                  setCustomHtmlSnippet("");
                }}
                className="border border-rule px-4 py-2 text-[0.75rem] font-semibold uppercase hover:bg-secondary transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!customHtmlSnippet.trim()}
                onClick={() => handleInsertCustomHtml(customHtmlSnippet)}
                className="bg-foreground px-4 py-2 text-[0.75rem] font-semibold uppercase text-background hover:bg-brand disabled:opacity-50 transition-colors"
              >
                Insert Snippet
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}