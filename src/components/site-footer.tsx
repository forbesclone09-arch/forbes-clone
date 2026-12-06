import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";

import { siteName, type CategoryName } from "@/data/content";
import logoWhite from "@/assets/forbes-logo-white.png";

type FooterLink =
  | { label: string; to: "/signup" | "/" }
  | { label: string; category: CategoryName };

const columns: { title: string; links: FooterLink[] }[] = [
  {
    title: "Sections",
    links: [
      { label: "News", to: "/" },
      { label: "Cover Feature", category: "Cover Feature" },
      { label: "Business", category: "Business" },
      { label: "Tech", category: "Tech" },
      { label: "Startups", category: "Startups" },
    ],
  },
  {
    title: "Explore",
    links: [
      { label: "Founders", category: "Startups" },
      { label: "Markets", category: "Business" },
      { label: "Innovation", category: "Tech" },
    ],
  },
];

const linkClass = "link-underline inline-block pb-0.5 text-[0.92rem] text-background/85 transition-colors hover:text-brand";

function FooterNavLink({ link }: { link: FooterLink }) {
  if ("category" in link) {
    return (
      <Link to="/category/$category" params={{ category: link.category.toLowerCase().replace(/\s+/g, "-") }} className={linkClass}>
        {link.label}
      </Link>
    );
  }
  return (
    <Link to={link.to} className={linkClass}>
      {link.label}
    </Link>
  );
}

export function SiteFooter() {
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    Sections: true,
    Explore: false,
  });

  const toggleSection = (title: string) => {
    setOpenSections((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  return (
    <footer className="mt-20 bg-foreground text-background">
      <div className="mx-auto w-full max-w-[1240px] px-5 pt-14 pb-8 sm:px-8">
        <div className="grid gap-10 md:grid-cols-12 md:gap-12">
          <div className="md:col-span-4">
            <Link to="/" className="group inline-block" aria-label={`${siteName} home`}>
              <img
                src={logoWhite}
                alt={siteName}
                className="h-10 w-auto object-contain transition-opacity group-hover:opacity-90"
              />
            </Link>
          </div>

          <nav aria-label="Footer" className="md:col-span-8">
            {/* Mobile accordion: Sections & Explore */}
            <div className="border-t border-background/20 md:hidden">
              {columns.map((col) => {
                const isOpen = !!openSections[col.title];
                return (
                  <div key={col.title} className="border-b border-background/20">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleSection(col.title)}
                      className="flex w-full items-center justify-between py-4 text-left cursor-pointer"
                    >
                      <span className="font-display text-lg font-medium text-background">
                        {col.title}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-background/75 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <ul className="space-y-2.5 pb-5">
                        {col.links.map((link) => (
                          <li key={link.label}>
                            <FooterNavLink link={link} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop columns: Sections & Explore */}
            <div className="hidden md:grid md:grid-cols-2 md:gap-12">
              {columns.map((col) => (
                <div key={col.title}>
                  <h2 className="font-display text-lg font-medium">{col.title}</h2>
                  <ul className="mt-4 space-y-2">
                    {col.links.map((link) => (
                      <li key={link.label}>
                        <FooterNavLink link={link} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </nav>
        </div>

        <div className="mt-14 border-t border-background/25 pt-5 text-xs text-background/70">
          <p>&copy; {new Date().getFullYear()} {siteName} Media Group. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
