import { router } from "expo-router";
import { Page, Action, Copy, Field } from "../components/ui";
export default function Account({ create = false }: { create?: boolean }) {
  return (
    <Page back>
      <Copy title>{create ? "Create an account" : "Welcome back"}</Copy>
      <Copy>
        Owner preview only. Sign-in is offline. Use sample details only.
      </Copy>
      <Field
        label="Email"
        keyboardType="email-address"
        autoComplete="off"
        placeholder="name@example.com"
      />
      <Field label="Password" secureTextEntry autoComplete="off" />
      <Action label={create ? "Create account" : "Sign in"} />
      <Action
        secondary
        label={create ? "Go to sign in" : "Create an account"}
        onPress={() => router.replace(create ? "/login" : "/register")}
      />
    </Page>
  );
}
