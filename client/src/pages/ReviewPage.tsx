import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { dreamCategories } from "@shared/dreamConfig";
import { apiRequest } from "@/lib/queryClient";
import { toast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { Dream, FeedbackEntry } from "../lib/data";

type ReviewDraft = {
  title: string;
  category: string;
  content: string;
  collaborators: string;
  submitterName: string;
  submitterEmail: string;
};

const formatDreamDraft = (dream: Dream): ReviewDraft => ({
  title: dream.title,
  category: dream.category,
  content: dream.content,
  collaborators: dream.collaborators.join(", "),
  submitterName: dream.submitterName ?? "",
  submitterEmail: dream.submitterEmail ?? "",
});

const formatReviewError = (payload: unknown, fallback: string) => {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "message" in payload &&
    typeof payload.message === "string"
  ) {
    return payload.message;
  }

  return fallback;
};

type AdminSession = {
  username: string;
};

const formatFeedbackDate = (value?: string) => {
  if (!value) {
    return "Just now";
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Just now";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsedDate);
};

export default function ReviewPage() {
  const [, setLocation] = useLocation();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [dreams, setDreams] = useState<Dream[]>([]);
  const [feedbackEntries, setFeedbackEntries] = useState<FeedbackEntry[]>([]);
  const [selectedDreamId, setSelectedDreamId] = useState<number | null>(null);
  const [draft, setDraft] = useState<ReviewDraft | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingFeedback, setIsLoadingFeedback] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const loadDreams = async () => {
    setIsLoading(true);
    setReviewError(null);

    try {
      const response = await fetch("/api/review/dreams", {
        credentials: "include",
      });

      if (response.status === 401) {
        setLocation("/admin/login?next=/review");
        return;
      }

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as unknown;
        throw new Error(
          formatReviewError(
            errorPayload,
            "Could not load the review queue.",
          ),
        );
      }

      const queue = (await response.json()) as Dream[];
      setDreams(queue);

      if (queue.length === 0) {
        setSelectedDreamId(null);
        setDraft(null);
        return;
      }

      const selectedDream =
        queue.find((dream) => dream.id === selectedDreamId) ?? queue[0];

      setSelectedDreamId(selectedDream.id);
      setDraft(formatDreamDraft(selectedDream));
    } catch (error) {
      setReviewError(
        error instanceof Error
          ? error.message
          : "Could not load the review queue.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const loadFeedback = async () => {
    setIsLoadingFeedback(true);
    setFeedbackError(null);

    try {
      const response = await fetch("/api/review/feedback", {
        credentials: "include",
      });

      if (response.status === 401) {
        setLocation("/admin/login?next=/review");
        return;
      }

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as unknown;
        throw new Error(
          formatReviewError(
            errorPayload,
            "Could not load feedback right now.",
          ),
        );
      }

      const feedback = (await response.json()) as FeedbackEntry[];
      setFeedbackEntries(feedback);
    } catch (error) {
      setFeedbackError(
        error instanceof Error
          ? error.message
          : "Could not load feedback right now.",
      );
    } finally {
      setIsLoadingFeedback(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const loadSession = async () => {
      try {
        const response = await fetch("/api/admin/session", {
          credentials: "include",
        });

        if (!isMounted) {
          return;
        }

        if (response.status === 401) {
          setLocation("/admin/login?next=/review");
          return;
        }

        if (!response.ok) {
          const errorPayload = (await response.json().catch(() => null)) as unknown;
          throw new Error(
            formatReviewError(
              errorPayload,
              "Could not verify your admin session.",
            ),
          );
        }

        const currentSession = (await response.json()) as AdminSession;
        setSession(currentSession);
      } catch (error) {
        setReviewError(
          error instanceof Error
            ? error.message
            : "Could not verify your admin session.",
        );
      } finally {
        if (isMounted) {
          setIsCheckingSession(false);
        }
      }
    };

    void loadSession();

    return () => {
      isMounted = false;
    };
  }, [setLocation]);

  useEffect(() => {
    if (!session) {
      return;
    }

    void loadDreams();
    void loadFeedback();
  }, [session]);

  const selectedDream =
    dreams.find((dream) => dream.id === selectedDreamId) ?? null;

  const selectDream = (dream: Dream) => {
    setSelectedDreamId(dream.id);
    setDraft(formatDreamDraft(dream));
  };

  const handleDraftChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = event.target;

    setDraft((currentDraft) =>
      currentDraft
        ? {
            ...currentDraft,
            [name]: value,
          }
        : currentDraft,
    );
  };

  const saveDraft = async () => {
    if (!selectedDream || !draft) {
      return;
    }

    setIsSaving(true);
    setReviewError(null);

    try {
      const response = await fetch(`/api/review/dreams/${selectedDream.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: draft.title.trim(),
          category: draft.category,
          content: draft.content.trim(),
          collaborators: draft.collaborators
            .split(",")
            .map((collaborator) => collaborator.trim())
            .filter(Boolean),
          submitterName: draft.submitterName.trim() || null,
          submitterEmail: draft.submitterEmail.trim() || null,
        }),
      });

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as unknown;
        throw new Error(
          formatReviewError(
            errorPayload,
            "Could not save this dream.",
          ),
        );
      }

      const updatedDream = (await response.json()) as Dream;

      setDreams((currentDreams) =>
        currentDreams.map((dream) =>
          dream.id === updatedDream.id ? updatedDream : dream,
        ),
      );
      setDraft(formatDreamDraft(updatedDream));
      toast({
        title: "Dream updated",
        duration: 3000,
      });
    } catch (error) {
      setReviewError(
        error instanceof Error
          ? error.message
          : "Could not save this dream.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const publishDream = async () => {
    if (!selectedDream) {
      return;
    }

    setIsPublishing(true);
    setReviewError(null);

    try {
      const response = await fetch(
        `/api/review/dreams/${selectedDream.id}/publish`,
        {
          method: "POST",
          credentials: "include",
        },
      );

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as unknown;
        throw new Error(
          formatReviewError(
            errorPayload,
            "Could not publish this dream.",
          ),
        );
      }

      const publishedDream = (await response.json()) as Dream;

      setDreams((currentDreams) =>
        currentDreams.filter((dream) => dream.id !== publishedDream.id),
      );
      setSelectedDreamId((currentId) =>
        currentId === publishedDream.id ? null : currentId,
      );
      setDraft((currentDraft) =>
        selectedDream.id === publishedDream.id ? null : currentDraft,
      );
      toast({
        title: "Dream published",
        description: "The edited dream is now visible on the homepage.",
        duration: 3000,
      });

      await loadDreams();
    } catch (error) {
      setReviewError(
        error instanceof Error
          ? error.message
          : "Could not publish this dream.",
      );
    } finally {
      setIsPublishing(false);
    }
  };

  const logout = async () => {
    try {
      await apiRequest("POST", "/api/admin/logout");
      toast({
        title: "Signed out",
        duration: 2500,
      });
      setLocation("/admin/login");
    } catch (error) {
      setReviewError(
        error instanceof Error ? error.message : "Could not sign you out.",
      );
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-dynapuff text-lg text-primary">Dreamville Review</div>
            <p className="text-sm text-stone-600">
              Clean up drafts, fix typos, and publish only when a dream is ready.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {session ? (
              <span className="text-sm text-stone-600">
                Signed in as <strong>{session.username}</strong>
              </span>
            ) : null}
            <Link href="/">
              <Button variant="ghost" className="font-dynapuff">
                Back to site
              </Button>
            </Link>
            <Button
              variant="outline"
              className="font-dynapuff"
              onClick={() => {
                void loadDreams();
                void loadFeedback();
              }}
              disabled={isLoading || isLoadingFeedback || isCheckingSession}
            >
              Refresh workspace
            </Button>
            <Button
              variant="outline"
              className="font-dynapuff"
              onClick={() => void logout()}
            >
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-8 lg:grid-cols-[320px_1fr]">
        <div className="lg:col-span-2">
          <Tabs defaultValue="dreams" className="space-y-4">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="dreams">
                Dreams
                {dreams.length > 0 ? ` (${dreams.length})` : ""}
              </TabsTrigger>
              <TabsTrigger value="feedback">
                Feedback
                {feedbackEntries.length > 0 ? ` (${feedbackEntries.length})` : ""}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="dreams">
              <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
                <Card className="border-stone-200">
                  <CardHeader>
                    <CardTitle className="font-hedvig text-2xl">Review Queue</CardTitle>
                    <CardDescription>
                      Submitted dreams wait here until you edit and publish them.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-stone-600">Queue</span>
                        <Badge variant="secondary">{dreams.length} pending</Badge>
                      </div>
                      {isCheckingSession ? (
                        <p className="text-sm text-stone-600">Checking your admin session...</p>
                      ) : isLoading ? (
                        <p className="text-sm text-stone-600">Loading review queue...</p>
                      ) : reviewError ? (
                        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                          {reviewError}
                        </p>
                      ) : dreams.length === 0 ? (
                        <p className="text-sm text-stone-600">No dreams are waiting for review.</p>
                      ) : (
                        <div className="space-y-2">
                          {dreams.map((dream) => {
                            const isActive = dream.id === selectedDreamId;

                            return (
                              <button
                                key={dream.id}
                                type="button"
                                onClick={() => selectDream(dream)}
                                className={`w-full rounded-xl border px-3 py-3 text-left transition-colors ${
                                  isActive
                                    ? "border-primary bg-primary/5"
                                    : "border-stone-200 bg-white hover:border-stone-300"
                                }`}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <p className="font-medium text-stone-900">{dream.title}</p>
                                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-stone-500">
                                      {dream.category}
                                    </p>
                                  </div>
                                  <Badge variant="outline">Submitted</Badge>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-stone-200">
                  <CardHeader>
                    <CardTitle className="font-hedvig text-2xl">Editorial Workspace</CardTitle>
                    <CardDescription>
                      Review the writing, tighten the copy, and publish only when you are happy with it.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {!selectedDream || !draft ? (
                      <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 px-6 py-10 text-center text-stone-600">
                        Pick a submitted dream from the queue to start editing.
                      </div>
                    ) : (
                      <>
                        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-start">
                          <div>
                            <p className="text-sm font-medium text-stone-500">Current submission</p>
                            <h2 className="mt-1 font-hedvig text-3xl text-stone-900">
                              {selectedDream.title}
                            </h2>
                            <p className="mt-2 text-sm text-stone-600">
                              Submitted by {selectedDream.submitterName || "Anonymous"}{" "}
                              {selectedDream.submitterEmail
                                ? `(${selectedDream.submitterEmail})`
                                : ""}
                            </p>
                          </div>
                          <Badge>Pending review</Badge>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="draft-title">Title</Label>
                            <Input
                              id="draft-title"
                              name="title"
                              value={draft.title}
                              onChange={handleDraftChange}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="draft-category">Category</Label>
                            <select
                              id="draft-category"
                              name="category"
                              value={draft.category}
                              onChange={handleDraftChange}
                              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                            >
                              {dreamCategories.map((category) => (
                                <option key={category} value={category}>
                                  {category}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="draft-content">Content</Label>
                          <Textarea
                            id="draft-content"
                            name="content"
                            value={draft.content}
                            onChange={handleDraftChange}
                            className="min-h-[260px]"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="draft-collaborators">Collaborators</Label>
                          <Input
                            id="draft-collaborators"
                            name="collaborators"
                            value={draft.collaborators}
                            onChange={handleDraftChange}
                          />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="draft-submitter-name">Submitter name</Label>
                            <Input
                              id="draft-submitter-name"
                              name="submitterName"
                              value={draft.submitterName}
                              onChange={handleDraftChange}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="draft-submitter-email">Submitter email</Label>
                            <Input
                              id="draft-submitter-email"
                              name="submitterEmail"
                              value={draft.submitterEmail}
                              onChange={handleDraftChange}
                            />
                          </div>
                        </div>

                        {reviewError ? (
                          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                            {reviewError}
                          </p>
                        ) : null}

                        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => void saveDraft()}
                            disabled={isSaving || isPublishing}
                          >
                            {isSaving ? "Saving..." : "Save edits"}
                          </Button>
                          <Button
                            type="button"
                            onClick={() => void publishDream()}
                            disabled={isSaving || isPublishing}
                          >
                            {isPublishing ? "Publishing..." : "Publish dream"}
                          </Button>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="feedback">
              <Card className="border-stone-200">
                <CardHeader>
                  <CardTitle className="font-hedvig text-2xl">Feedback Inbox</CardTitle>
                  <CardDescription>
                    Every feedback note submitted from the footer lands here for you to review.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {isCheckingSession ? (
                    <p className="text-sm text-stone-600">Checking your admin session...</p>
                  ) : isLoadingFeedback ? (
                    <p className="text-sm text-stone-600">Loading feedback...</p>
                  ) : feedbackError ? (
                    <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                      {feedbackError}
                    </p>
                  ) : feedbackEntries.length === 0 ? (
                    <p className="text-sm text-stone-600">No feedback has been submitted yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {feedbackEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className="rounded-xl border border-stone-200 bg-white px-4 py-4"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline">
                                  {entry.kind[0].toUpperCase() + entry.kind.slice(1)}
                                </Badge>
                                {entry.email ? (
                                  <span className="text-sm text-stone-600">{entry.email}</span>
                                ) : (
                                  <span className="text-sm text-stone-500">No email provided</span>
                                )}
                              </div>
                              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-stone-800">
                                {entry.message}
                              </p>
                            </div>
                            <span className="text-xs uppercase tracking-[0.18em] text-stone-500">
                              {formatFeedbackDate(entry.createdAt)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
