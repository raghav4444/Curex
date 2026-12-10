"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInAsGuest, signOutSession, type SessionSummaryUser } from "@/lib/guestAuth";
import { UserCheck, LogOut } from "lucide-react";

export function GuestHeaderControls({
  initialUser,
  redirectOnGuestSignIn,
}: {
  initialUser: SessionSummaryUser | null;
  redirectOnGuestSignIn?: string;
}) {
  const router = useRouter();
  const [user, setUser] = useState<SessionSummaryUser | null>(initialUser);
  const [busy, setBusy] = useState(false);

  async function handleGuest() {
    setBusy(true);
    try {
      const nextUser = await signInAsGuest();
      setUser(nextUser);
      if (redirectOnGuestSignIn) {
        router.push(redirectOnGuestSignIn);
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    try {
      await signOutSession();
      setUser(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (user) {
    return (
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-[12.5px] font-medium border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] whitespace-nowrap">
          <UserCheck className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
          {user.name}
        </span>
        <button
          type="button"
          disabled={busy}
          onClick={handleLogout}
          aria-label="Sign out"
          className="inline-flex h-9 items-center gap-1 px-2.5 sm:px-3 rounded-full text-[12px] sm:text-[12.5px] font-medium border border-[var(--border-hairline)] bg-[var(--bg-sheet)] hover:bg-[var(--bg-subtle)] whitespace-nowrap cursor-pointer disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Sign out</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        disabled={busy}
        onClick={handleGuest}
        className="inline-flex h-9 items-center px-2.5 sm:px-3 rounded-full text-[12px] sm:text-[12.5px] font-medium whitespace-nowrap border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:border-[#0E7967] cursor-pointer transition-colors disabled:opacity-60"
      >
        {busy ? (
          "Signing in..."
        ) : (
          <>
            <span>Guest</span>
            <span className="hidden sm:inline">&nbsp;sign in</span>
          </>
        )}
      </button>
      <Link
        href="/login"
        className="hidden sm:inline-flex h-9 items-center px-3.5 rounded-full text-[13px] font-medium whitespace-nowrap border border-[var(--border-hairline)] bg-[var(--bg-sheet)] hover:bg-[var(--bg-subtle)] transition-colors"
      >
        Sign in
      </Link>
    </div>
  );
}
