export type MediaType = "image" | "video" | "pdf";

export interface Post {
  id: string;
  created_at: string;
  title: string;
  description: string | null;
  media_url: string | null;
  media_type: MediaType | null;
  likes_count: number;
}

export interface Comment {
  id: string;
  created_at: string;
  post_id: string | null;
  session_id: string | null;
  content: string | null;
}

export interface Like {
  id: string;
  created_at: string;
  post_id: string | null;
  session_id: string | null;
}

export interface ChatMessage {
  id: string;
  created_at: string;
  session_id: string | null;
  message: string | null;
  file_url: string | null;
  file_type: string | null;
}

export interface SessionRow {
  id: string;
  created_at: string;
  ip: string | null;
  user_agent: string | null;
}

export type NewPost = {
  title: string;
  description?: string | null;
  media_url?: string | null;
  media_type?: MediaType | null;
};
