import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";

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
const inputClass =
  "mt-2 h-10 w-full border border-background/80 bg-transparent px-3 text-sm text-background outline-none focus:border-brand";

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
  const [done, setDone] = useState(false);
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setDone(true);
  };

  return (
    <footer className="mt-20 bg-foreground text-background">
      <div className="mx-auto w-full max-w-[1240px] px-5 pt-16 pb-8 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-2">
            <Link to="/" className="group inline-block" aria-label={`${siteName} home`}>
              <img
                src={logoWhite}
                alt={siteName}
                className="h-10 w-auto object-contain transition-opacity group-hover:opacity-90"
              />
            </Link>
          </div>

          <div id="newsletter" className="lg:col-span-4">
            <p className="text-[0.95rem] font-medium">The best of {siteName}, delivered to your inbox</p>
            {done ? (
              <p className="mt-6 border border-background/40 p-4 text-sm text-background/85">
                Thanks — this is a demo, so no email was saved or sent.
              </p>
            ) : (
              <form onSubmit={onSubmit} className="mt-5 max-w-sm space-y-4">
                <label className="block text-xs font-semibold">
                  Email*
                  <input type="email" required className={inputClass} />
                </label>
                <label className="block text-xs font-semibold">
                  First name*
                  <input required className={inputClass} />
                </label>
                <label className="block text-xs font-semibold">
                  Last name*
                  <input required className={inputClass} />
                </label>
                <label className="flex items-start gap-2 text-xs text-background/85">
                  <input type="checkbox" required className="mt-0.5 accent-brand" />
                  <span>I accept {siteName}&apos;s Privacy Policy</span>
                </label>
                <button
                  type="submit"
                  className="border border-background px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-background hover:text-foreground"
                >
                  Subscribe
                </button>
              </form>
            )}
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-10 lg:col-span-6">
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
          </nav>
        </div>

        <div className="mt-16 border-t border-background/25 pt-5 text-xs text-background/70">
          <p>&copy; {new Date().getFullYear()} {siteName} Media Group. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
