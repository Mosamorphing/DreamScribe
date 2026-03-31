export interface Dream {
  id: number;
  title: string;
  category: string;
  content: string;
  collaborators: string[];
  submitterName?: string | null;
  submitterEmail?: string | null;
  status?: string;
  createdAt?: string;
}

export interface FeedbackEntry {
  id: number;
  kind: string;
  message: string;
  email?: string | null;
  createdAt?: string;
}
