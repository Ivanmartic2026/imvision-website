"use client";

import { useEffect, useState } from "react";

/**
 * Right-edge section navigator for the long home page (~14 viewports).
 *
 * Why: the page has no way to tell where you are or how much is left. This is a
 * quiet vertical rail with one tick per section; the active tick elongates and
 * shows its label. It is hidden on small screens (touch users scroll naturally)
 * and on short pages, and it never traps focus.
 *
 * Accessibility: it is a <nav> with a labelled list of anchor links, so it is
 * usable by keyboard and screen readers, and it degrades to plain anchors if
 * JavaScript never loads. Respects prefers-reduced-motion (instant scroll).
 */

export interface SectionNavItem {
  id: string;
  label: string;
}

export function SectionNav({ items, locale = "en" }: { items: SectionNavItem[]; locale?: "en" | "sv" }) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? "");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const targets = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (targets.length === 0) return;

    // Show the rail only once the hero has scrolled away.
    const onScroll = () => setVisible(window.scrollY > window.innerHeight * 0.6);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    // Track the section occupying the upper third of the viewport.
    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntry = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visibleEntry?.target.id) setActiveId(visibleEntry.target.id);
      },
      { rootMargin: "-20% 0px -55% 0px", threshold: [0, 0.15, 0.5] }
    );
    targets.forEach((target) => observer.observe(target));

    return () => {
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, [items]);

  if (items.length === 0) return null;

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    // Keep the URL honest without a full jump.
    history.replaceState(null, "", `#${id}`);
    setActiveId(id);
  };

  return (
    <nav
      aria-label={locale === "sv" ? "Sektionsnavigering" : "Section navigation"}
      className={`pointer-events-none fixed right-6 top-1/2 z-40 hidden -translate-y-1/2 transition-opacity duration-500 lg:block ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <ul className="pointer-events-auto flex flex-col items-end gap-3">
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                onClick={(event) => handleClick(event, item.id)}
                aria-current={isActive ? "true" : undefined}
                className="group flex items-center gap-3 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span
                  className={`whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.14em] transition-all duration-300 ${
                    isActive
                      ? "translate-x-0 text-text-primary opacity-100"
                      : "translate-x-2 text-text-muted opacity-0 group-hover:translate-x-0 group-hover:opacity-100"
                  }`}
                >
                  {item.label}
                </span>
                <span
                  aria-hidden="true"
                  className={`block h-px rounded-full transition-all duration-300 ${
                    isActive ? "w-7 bg-accent" : "w-3.5 bg-border-strong group-hover:w-5 group-hover:bg-text-muted"
                  }`}
                />
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
