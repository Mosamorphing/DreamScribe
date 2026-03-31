import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { feedbackKinds } from "@shared/dreamConfig";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FeedbackEntry } from "../lib/data";

type SubmitFeedbackModalProps = {
  onClose: () => void;
};

type FeedbackFormState = {
  kind: string;
  message: string;
  email: string;
};

const initialFormState: FeedbackFormState = {
  kind: feedbackKinds[0],
  message: "",
  email: "",
};

const formatServerError = (payload: unknown) => {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "message" in payload &&
    typeof payload.message === "string"
  ) {
    const fieldErrors =
      "errors" in payload && typeof payload.errors === "object" && payload.errors !== null
        ? Object.values(payload.errors as Record<string, unknown>)
            .flat()
            .filter((value): value is string => typeof value === "string")
        : [];

    return fieldErrors.length > 0
      ? `${payload.message}: ${fieldErrors.join(" ")}`
      : payload.message;
  }

  return "Could not send your feedback right now.";
};

export default function SubmitFeedbackModal({
  onClose,
}: SubmitFeedbackModalProps) {
  const [formState, setFormState] = useState<FeedbackFormState>(initialFormState);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    document.body.classList.add("overflow-hidden");

    return () => {
      document.body.classList.remove("overflow-hidden");
    };
  }, []);

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && !isSubmitting) {
      onClose();
    }
  };

  const handleFieldChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = event.target;

    setFormState((currentState) => ({
      ...currentState,
      [name]: value,
    }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          kind: formState.kind,
          message: formState.message.trim(),
          email: formState.email.trim() || undefined,
        }),
      });

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as unknown;
        throw new Error(formatServerError(errorPayload));
      }

      await response.json() as FeedbackEntry;
      setFormState(initialFormState);
      toast({
        title: "Thanks for the feedback",
        duration: 4000,
      });
      onClose();
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Could not send your feedback right now.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
      onClick={handleBackdropClick}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-gray-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-hedvig text-xl text-gray-900 sm:text-2xl">Send feedback</h2>
            <p className="mt-1 text-sm text-gray-600">
              Share a bug, idea, or general note about Dreamville.
            </p>
          </div>
          <button
            type="button"
            className="text-gray-500 transition-colors hover:text-gray-700"
            onClick={onClose}
            disabled={isSubmitting}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form className="space-y-4 px-5 py-5 sm:px-6" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="feedback-kind">Feedback type</Label>
            <select
              id="feedback-kind"
              name="kind"
              value={formState.kind}
              onChange={handleFieldChange}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
            >
              {feedbackKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {kind[0].toUpperCase() + kind.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="feedback-message">Message</Label>
            <Textarea
              id="feedback-message"
              name="message"
              value={formState.message}
              onChange={handleFieldChange}
              placeholder="What stood out, what felt broken, or what would make this better?"
              required
              minLength={5}
              maxLength={2000}
              className="min-h-[180px]"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="feedback-email">Your email</Label>
            <Input
              id="feedback-email"
              name="email"
              type="email"
              value={formState.email}
              onChange={handleFieldChange}
              placeholder="Optional, if you want a follow-up"
              maxLength={120}
            />
          </div>

          {submitError ? (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {submitError}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Sending..." : "Send feedback"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
