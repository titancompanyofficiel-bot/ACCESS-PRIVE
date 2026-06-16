"use client";

import { PdfIcon, PlayIcon } from "@/components/ui/icons";
import type { MediaType } from "@/lib/types";

interface Props {
  url: string | null;
  type: MediaType | null;
  title: string;
  variant?: "card" | "full";
  className?: string;
}

/** Renders the post media as an image, looping video or PDF preview tile. */
export function MediaPreview({ url, type, title, variant = "card", className = "" }: Props) {
  const rounded = variant === "card" ? "rounded-3xl" : "rounded-2xl";

  if (!url) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-white/10 to-white/[0.02] ${rounded} ${className}`}>
        <span className="text-4xl opacity-30">✦</span>
      </div>
    );
  }

  if (type === "image") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={title} className={`h-full w-full object-cover ${rounded} ${className}`} loading="lazy" />;
  }

  if (type === "video") {
    if (variant === "full") {
      return <video src={url} controls playsInline className={`h-full w-full object-contain bg-black ${rounded} ${className}`} />;
    }
    return (
      <div className={`relative h-full w-full overflow-hidden ${rounded} ${className}`}>
        <video src={url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
        <div className="absolute inset-0 flex items-center justify-center bg-black/25">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-white/20 backdrop-blur-md">
            <PlayIcon className="h-5 w-5 translate-x-[1px] text-white" />
          </span>
        </div>
      </div>
    );
  }

  if (type === "pdf") {
    if (variant === "full") {
      return <iframe src={url} title={title} className={`h-full w-full bg-white ${rounded} ${className}`} />;
    }
    return (
      <div className={`relative flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#ff2d55]/30 to-[#bf5af2]/20 ${rounded} ${className}`}>
        <PdfIcon className="h-10 w-10 text-white" />
        <span className="text-xs font-medium uppercase tracking-widest text-white/80">PDF</span>
      </div>
    );
  }

  return (
    <div className={`flex items-center justify-center bg-white/5 ${rounded} ${className}`}>
      <span className="text-sm text-white/50">Fichier</span>
    </div>
  );
}
