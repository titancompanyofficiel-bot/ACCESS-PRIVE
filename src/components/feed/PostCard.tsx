"use client";

import { motion } from "framer-motion";
import { MediaPreview } from "@/components/ui/MediaPreview";
import { CommentIcon, HeartIcon } from "@/components/ui/icons";
import type { Post } from "@/lib/types";

interface Props {
  post: Post;
  likeCount: number;
  commentCount: number;
  liked: boolean;
  onOpen: () => void;
}

export function PostCard({ post, likeCount, commentCount, liked, onOpen }: Props) {
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileHover={{ y: -8, scale: 1.03 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: "spring", stiffness: 380, damping: 26 }}
      className="group relative w-[230px] shrink-0 snap-start text-left focus-ring rounded-[26px] sm:w-[268px]"
    >
      <div className="relative aspect-[3/4] overflow-hidden rounded-[26px] border border-white/10 shadow-glass">
        <MediaPreview url={post.media_url} type={post.media_type} title={post.title} variant="card" className="transition-transform duration-700 group-hover:scale-110" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />

        <div className="absolute inset-x-0 bottom-0 p-4">
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-tight text-white drop-shadow">
            {post.title}
          </h3>
          <div className="mt-2 flex items-center gap-4 text-[12px] text-white/85">
            <span className="flex items-center gap-1.5">
              <HeartIcon filled={liked} className={`h-3.5 w-3.5 ${liked ? "text-accent-pink" : ""}`} />
              {likeCount}
            </span>
            <span className="flex items-center gap-1.5">
              <CommentIcon className="h-3.5 w-3.5" />
              {commentCount}
            </span>
          </div>
        </div>
      </div>
    </motion.button>
  );
}
