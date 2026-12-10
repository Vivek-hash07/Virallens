import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    // SignInForm reads search params (?next=, ?error=), so it renders on the
    // client behind a Suspense boundary.
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
