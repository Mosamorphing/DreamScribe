import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { dreamCategories } from "@shared/dreamConfig";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Dream } from "../lib/data";

type SubmitDreamModalProps = {
  onClose: () => void;
};

type DreamFormState = {
  title: string;
  category: string;
  content: string;
  collaborators: string;
  submitterName: string;
  submitterEmail: string;
};

const initialFormState: DreamFormState = {
  title: "",
  category: dreamCategories[0],
  content: "",
  collaborators: "",
  submitterName: "",
  submitterEmail: "",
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

  return "Could not submit your dream right now.";
};

const SubmitDreamModal = ({
  onClose,
}: SubmitDreamModalProps) => {
  const [formState, setFormState] = useState<DreamFormState>(initialFormState);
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

    const payload = {
      title: formState.title.trim(),
      category: formState.category,
      content: formState.content.trim(),
      collaborators: formState.collaborators
        .split(",")
        .map((collaborator) => collaborator.trim())
        .filter(Boolean),
      submitterName: formState.submitterName.trim() || undefined,
      submitterEmail: formState.submitterEmail.trim() || undefined,
    };

    try {
      const response = await fetch("/api/dreams", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as unknown;
        throw new Error(formatServerError(errorPayload));
      }

      await response.json() as Dream;
      setFormState(initialFormState);
      toast({
        title: "Your dream has been submitted",
        duration: 4000,
      });
      onClose();
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Could not submit your dream right now.",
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
        className="w-full max-w-2xl rounded-2xl bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-gray-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-hedvig text-xl text-gray-900 sm:text-2xl">Share your dream</h2>
            <p className="mt-1 text-sm text-gray-600">
              Add your idea directly to Dreamville. We will review it before it goes live.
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
            <Label htmlFor="title">Dream title</Label>
            <Input
              id="title"
              name="title"
              value={formState.title}
              onChange={handleFieldChange}
              placeholder="Give your dream a memorable title"
              required
              minLength={3}
              maxLength={120}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <select
              id="category"
              name="category"
              value={formState.category}
              onChange={handleFieldChange}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
            >
              {dreamCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="content">Dream details</Label>
            <Textarea
              id="content"
              name="content"
              value={formState.content}
              onChange={handleFieldChange}
              placeholder="What happened in the dream, and what felt worth building?"
              required
              minLength={20}
              maxLength={5000}
              className="min-h-[180px]"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="collaborators">Collaborators</Label>
            <Input
              id="collaborators"
              name="collaborators"
              value={formState.collaborators}
              onChange={handleFieldChange}
              placeholder="Separate roles with commas, e.g. Design, Engineering, Research"
            />
            <p className="text-xs text-gray-500">
              Add the kinds of people you want to build this dream with.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="submitterName">Your name</Label>
              <Input
                id="submitterName"
                name="submitterName"
                value={formState.submitterName}
                onChange={handleFieldChange}
                placeholder="Optional"
                maxLength={80}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="submitterEmail">Your email</Label>
              <Input
                id="submitterEmail"
                name="submitterEmail"
                type="email"
                value={formState.submitterEmail}
                onChange={handleFieldChange}
                placeholder="Optional"
                maxLength={120}
              />
            </div>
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
              {isSubmitting ? "Submitting..." : "Submit dream"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SubmitDreamModal;
