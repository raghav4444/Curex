"use client";

import { apiFetch } from "./clientApi";

export interface SessionSummaryUser {
  name: string;
  email: string;
  isGuest: boolean;
}

export async function signInAsGuest(): Promise<SessionSummaryUser> {
  const data = await apiFetch<{
    authenticated: boolean;
    isGuest: boolean;
    user: { id: string; name: string; email: string };
  }>("/api/v1/auth/guest", { method: "POST" });

  const user: SessionSummaryUser = {
    name: data.user.name,
    email: data.user.email,
    isGuest: data.isGuest,
  };
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("aetherrx:session", { detail: user }));
  }
  return user;
}

export async function signOutSession(): Promise<void> {
  await apiFetch("/api/v1/auth/logout", { method: "POST" });
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("aetherrx:session", { detail: null }));
  }
}
