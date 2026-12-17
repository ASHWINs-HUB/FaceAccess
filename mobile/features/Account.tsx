import { router } from "expo-router";
import { useState } from "react";
import axios from "axios";
import { configured, authenticate, ownerPreview } from "../services/session";
import { Page, Action, Copy, Field } from "../components/ui";
export default function Account({ create = false }: { create?: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const valid =
    configured &&
    !busy &&
    /^[^@\s]+@[^@\s]+$/.test(email.trim()) &&
    password.length >= 12 &&
    !!password.trim();
  async function submit() {
    setBusy(true);
    setError("");
    try {
      await authenticate(create, email, password);
    } catch (e) {
      const status = axios.isAxiosError(e) ? e.response?.status : 0;
      setError(
        status === 429
          ? "Too many attempts. Wait a minute."
          : status === 401
            ? "Check your email and password."
            : status === 409
              ? "Account unavailable. Try signing in."
              : status === 400
                ? "Check your email and password format."
                : "Could not confirm your session. Check the connection and try signing in.",
      );
      setPassword("");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page back>
      <Copy title>{create ? "Create an account" : "Welcome back"}</Copy>
      <Copy>
        {configured
          ? "Use your email and a password of 12 to 128 characters."
          : "Owner sign-in requires the native app and a configured API."}
      </Copy>
      {ownerPreview && (
        <Copy>
          {busy
            ? "Connecting to the server. This can take up to two minutes after inactivity."
            : "Use the test email assigned to this deployment."}
        </Copy>
      )}
      <Field
        label="Email"
        keyboardType="email-address"
        autoComplete="email"
        placeholder="name@example.com"
        value={email}
        onChangeText={setEmail}
        maxLength={254}
        editable={configured && !busy}
      />
      <Field
        label="Password"
        secureTextEntry
        autoComplete={create ? "new-password" : "current-password"}
        value={password}
        onChangeText={setPassword}
        maxLength={128}
        editable={configured && !busy}
      />
      {!!error && <Copy>{error}</Copy>}
      <Action
        label={busy ? "Please wait…" : create ? "Create account" : "Sign in"}
        onPress={valid ? submit : undefined}
      />
      <Action
        secondary
        label={create ? "Go to sign in" : "Create an account"}
        onPress={
          busy
            ? undefined
            : () => router.replace(create ? "/login" : "/register")
        }
      />
    </Page>
  );
}
