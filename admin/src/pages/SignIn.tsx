import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Button, Field, Logo, Wordmark } from "@blesser/ui";
import { ClimbScene, PasswordInput } from "@blesser/ui/controls";
import { useMutation } from "@tanstack/react-query";
import * as api from "../lib/api";
import { useAuth } from "../lib/auth";
import { MutationError } from "../components/shared";

export default function SignIn() {
  const { user, ready } = useAuth();
  const location = useLocation();
  const state: unknown = location.state;
  const destination =
    typeof state === "object" &&
    state !== null &&
    "from" in state &&
    typeof state.from === "string" &&
    state.from.startsWith("/") &&
    !state.from.startsWith("//") &&
    !state.from.startsWith("/sign-in")
      ? state.from
      : "/review";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const signIn = useMutation({ mutationFn: () => api.login(email, password) });
  if (!ready)
    return (
      <p className="loading" role="status">
        Restoring your session…
      </p>
    );
  if (user) return <Navigate to={destination} replace />;
  return (
    <div className="signin">
      <span className="wordmark">
        <Logo title="" />
        <Wordmark />
        <span className="wordmark-tag">Admin</span>
      </span>
      <aside>
        <ClimbScene className="w-full" />
      </aside>
      <main>
        <h1>Sign in</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            signIn.mutate();
          }}
        >
          <Field
            label="Email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Field label="Password">
            <PasswordInput
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <MutationError error={signIn.error} />
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={signIn.isPending}
          >
            {signIn.isPending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </main>
    </div>
  );
}
