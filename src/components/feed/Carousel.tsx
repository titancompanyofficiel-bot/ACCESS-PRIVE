"use client";

import { useRef } from "react";
import type { ReactNode } from "react";

interface Props {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
}

export function Carousel({ title, icon, children }: Props) {
  const scroller = useRef<HTMLDivElement>(null);

  const nudge = (dir: 1 | -1) => {
    scroller.current?.scrollBy({ left: dir * Math.min(640, scroller.current.clientWidth * 0.8), behavior: "smooth" });
  };

  return (
    <section className="relative">
      <div className="mb-3 flex items-center justify-between px-5 sm:px-8">
        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-white sm:text-xl">
          {icon ? <span className="text-accent">{icon}</span> : null}
          {title}
        </h2>
        <div className="hidden gap-2 sm:flex">
          <button
            type="button"
            onClick={() => nudge(-1)}
            aria-label="Précédent"
            className="grid h-9 w-9 place-items-center rounded-full glass text-white/80 transition hover:bg-white/15 focus-ring"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => nudge(1)}
            aria-label="Suivant"
            className="grid h-9 w-9 place-items-center rounded-full glass text-white/80 transition hover:bg-white/15 focus-ring"
          >
            ›
          </button>
        </div>
      </div>
      <div
        ref={scroller}
        className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:px-8"
      >
        {children}
      </div>
    </section>
  );
}
