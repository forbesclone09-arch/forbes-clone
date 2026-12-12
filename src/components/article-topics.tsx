import { cn } from "@/lib/utils";

export function ArticleTopics({
  topics,
  className,
}: {
  topics?: string[];
  className?: string;
}) {
  if (!topics || topics.length === 0) return null;

  return (
    <div
      className={cn(
        "border-y border-brand py-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.95rem]">
        <span className="font-medium text-brand">Topics:</span>
        {topics.map((topic) => (
          <span key={topic} className="text-ink-soft">
            {topic}
          </span>
        ))}
      </div>
    </div>
  );
}
