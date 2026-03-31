import { FormEvent, useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { toast } from "@/hooks/use-toast";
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

type AdminSession = {
  username: string;
};

const formatLoginError = (payload: unknown, fallback: string) => {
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

export default function AdminLoginPage() {
  const [, setLocation] = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const nextPath =
    new URLSearchParams(window.location.search).get("next") || "/review";

  useEffect(() => {
    let isMounted = true;

    const loadPageState = async () => {
      try {
        const sessionResponse = await fetch("/api/admin/session", {
          credentials: "include",
        });

        if (!isMounted) {
          return;
        }

        if (sessionResponse.ok) {
          const session = (await sessionResponse.json()) as AdminSession;
          toast({
            title: `Signed in as ${session.username}`,
            duration: 2500,
          });
          setLocation(nextPath);
          return;
        }
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setFormError(
          error instanceof Error
            ? error.message
            : "Could not load admin login details.",
        );
      } finally {
        if (isMounted) {
          setIsCheckingSession(false);
        }
      }
    };

    void loadPageState();

    return () => {
      isMounted = false;
    };
  }, [nextPath, setLocation]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    try {
      await apiRequest("POST", "/api/admin/login", {
        username: username.trim(),
        password,
      });

      toast({
        title: "Admin session started",
        duration: 2500,
      });
      setLocation(nextPath);
    } catch (error) {
      const message =
        error instanceof Error
          ? formatLoginError(
              (() => {
                try {
                  return JSON.parse(error.message.replace(/^\d+:\s*/, ""));
                } catch {
                  return null;
                }
              })(),
              "Could not sign you in.",
            )
          : "Could not sign you in.";

      setFormError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 px-4 py-10 text-stone-900 sm:px-8">
      <div className="mx-auto flex max-w-4xl justify-between">
        <Link href="/" className="font-dynapuff text-lg text-primary">
          Dreamville
        </Link>
      </div>

      <div className="mx-auto mt-10 max-w-md">
        <Card className="border-stone-200 shadow-sm">
          <CardHeader>
            <CardTitle className="font-hedvig text-3xl">Admin Login</CardTitle>
            <CardDescription>
              Sign in to review, edit, and publish submitted dreams.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {isCheckingSession ? (
              <p className="text-sm text-stone-600">Checking your admin session...</p>
            ) : (
              <form className="space-y-4" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="admin-username">Username</Label>
                  <Input
                    id="admin-username"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    autoComplete="username"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="admin-password">Password</Label>
                  <Input
                    id="admin-password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                  />
                </div>

                {formError ? (
                  <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {formError}
                  </p>
                ) : null}

                <Button type="submit" className="w-full font-dynapuff" disabled={isSubmitting}>
                  {isSubmitting ? "Signing in..." : "Sign in"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
