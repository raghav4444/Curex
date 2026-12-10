"use client";

import React, { useEffect, useState } from "react";
import { Button, StatusBadge } from "@aetherrx/ui";
import { STOREFRONT_THEME_PRESETS } from "@aetherrx/config";
import { computeContrastRatio } from "@aetherrx/validation";
import type { WebsiteSnapshot } from "@aetherrx/database";
import { apiFetch } from "@/lib/clientApi";
import {
  Palette,
  Monitor,
  Smartphone,
  Save,
  Rocket,
  History,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

interface VersionItem {
  id: string;
  versionNumber: number;
  note: string;
  createdAt: string;
}

export default function WebsiteStudioPage() {
  const [draft, setDraft] = useState<WebsiteSnapshot | null>(null);
  const [storeMeta, setStoreMeta] = useState<{
    slug: string;
    name: string;
    verificationStatus: string;
    websitePublished: boolean;
  } | null>(null);
  const [versions, setVersions] = useState<VersionItem[]>([]);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  async function loadStudio() {
    const res = await apiFetch<{
      store: typeof storeMeta;
      theme: { draftSnapshot: WebsiteSnapshot; publishedVersionNumber: number } | null;
      versions: VersionItem[];
    }>("/api/v1/website/draft");
    setStoreMeta(res.store);
    if (res.theme) setDraft(res.theme.draftSnapshot);
    setVersions(res.versions);
  }

  useEffect(() => {
    loadStudio().catch((e) => setFeedback({ tone: "err", text: (e as Error).message }));
  }, []);

  if (!draft || !storeMeta) {
    return <div className="py-10 text-[14px] text-[var(--ink-muted)]">Loading Website Studio...</div>;
  }

  const contrastRatio = computeContrastRatio(draft.inkColor, draft.surfaceColor);
  const contrastValid = contrastRatio >= 4.5;

  async function saveDraft() {
    if (!draft) return;
    setSaving(true);
    setFeedback(null);
    try {
      await apiFetch("/api/v1/website/draft", {
        method: "PATCH",
        body: JSON.stringify(draft),
      });
      setFeedback({ tone: "ok", text: "Draft saved safely. Changes appear in preview until published." });
    } catch (err) {
      setFeedback({ tone: "err", text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }

  async function publishLive(rollbackToVersionId?: string) {
    setPublishing(true);
    setFeedback(null);
    try {
      if (!rollbackToVersionId && draft) {
        await apiFetch("/api/v1/website/draft", {
          method: "PATCH",
          body: JSON.stringify(draft),
        });
      }
      await apiFetch("/api/v1/website/publish", {
        method: "POST",
        body: JSON.stringify({
          note: rollbackToVersionId ? "Rollback publish" : "Studio visual update",
          rollbackToVersionId,
        }),
      });
      setFeedback({
        tone: "ok",
        text: rollbackToVersionId
          ? "Storefront rolled back and published."
          : "Storefront published to live customer URL.",
      });
      loadStudio();
    } catch (err) {
      setFeedback({ tone: "err", text: (err as Error).message });
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-[var(--accent-emerald)]" />
            <h1 className="text-[22px] font-semibold tracking-tight">Live Website Studio</h1>
          </div>
          <p className="text-[13px] text-[var(--ink-muted)]">
            Customize colors, hero, typography, about story &amp; SEO with instant side-by-side
            preview.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-hairline)] p-0.5 bg-[var(--bg-frame)]">
            <button
              type="button"
              onClick={() => setPreviewDevice("desktop")}
              className={`px-2.5 py-1.5 rounded-lg text-[12px] inline-flex items-center gap-1 cursor-pointer ${
                previewDevice === "desktop" ? "bg-[var(--bg-sheet)] font-medium" : "text-[var(--ink-muted)]"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice("mobile")}
              className={`px-2.5 py-1.5 rounded-lg text-[12px] inline-flex items-center gap-1 cursor-pointer ${
                previewDevice === "mobile" ? "bg-[var(--bg-sheet)] font-medium" : "text-[var(--ink-muted)]"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Phone 390px
            </button>
          </div>

          <Button size="sm" variant="secondary" disabled={saving} onClick={saveDraft}>
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Draft"}
          </Button>
          <Button size="sm" variant="emerald" disabled={publishing} onClick={() => publishLive()}>
            <Rocket className="h-3.5 w-3.5" />
            {publishing ? "Publishing..." : "Publish Live"}
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-[13px] flex items-center gap-2 ${
            feedback.tone === "ok"
              ? "border-[#BBE5D7] bg-[#E3F5EF] text-[#071D1A]"
              : "border-[#F6C5C0] bg-[#FDECEB] text-[#9E261A]"
          }`}
        >
          {feedback.tone === "ok" ? (
            <CheckCircle2 className="h-4 w-4 text-[#0E7967]" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Side-by-Side Editor + Live Preview */}
      <div className="grid xl:grid-cols-12 gap-6 items-start">
        {/* Left Inspector */}
        <div className="xl:col-span-5 space-y-5 rounded-2xl border border-[var(--border-hairline)] p-5 bg-[var(--bg-frame)]/50 text-[13px]">
          <div className="space-y-2">
            <label className="font-semibold">Theme Preset</label>
            <div className="grid grid-cols-2 gap-2">
              {STOREFRONT_THEME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      themePresetId: preset.id,
                      primaryColor: preset.primaryColor,
                      secondaryColor: preset.secondaryColor,
                      accentColor: preset.accentColor,
                      surfaceColor: preset.surfaceColor,
                      inkColor: preset.inkColor,
                      typographyPreset: preset.typographyPreset,
                    })
                  }
                  className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    draft.themePresetId === preset.id
                      ? "border-[#0E7967] bg-[var(--bg-sheet)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-sheet)]/60"
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: preset.primaryColor }}
                    />
                    <span
                      className="h-3 w-3 rounded-full border border-black/15"
                      style={{ backgroundColor: preset.surfaceColor }}
                    />
                  </div>
                  <div className="font-medium text-[12.5px]">{preset.name}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[12px] text-[var(--ink-muted)] mb-1">Primary</label>
              <input
                type="color"
                value={draft.primaryColor}
                onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
                className="w-full h-9 rounded-lg cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-[12px] text-[var(--ink-muted)] mb-1">Surface</label>
              <input
                type="color"
                value={draft.surfaceColor}
                onChange={(e) => setDraft({ ...draft, surfaceColor: e.target.value })}
                className="w-full h-9 rounded-lg cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-[12px] text-[var(--ink-muted)] mb-1">Text Ink</label>
              <input
                type="color"
                value={draft.inkColor}
                onChange={(e) => setDraft({ ...draft, inkColor: e.target.value })}
                className="w-full h-9 rounded-lg cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-[var(--bg-sheet)] px-3 py-2 border border-[var(--border-hairline)]">
            <span className="text-[12px]">WCAG AA Contrast Ratio</span>
            <StatusBadge tone={contrastValid ? "emerald" : "danger"}>
              {contrastRatio}:1 {contrastValid ? "Pass" : "Fail (<4.5:1)"}
            </StatusBadge>
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold">Hero Headline</label>
            <input
              value={draft.heroHeadline}
              onChange={(e) => setDraft({ ...draft, heroHeadline: e.target.value })}
              className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-3"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold">Hero Subheadline</label>
            <textarea
              rows={3}
              value={draft.heroSubheadline}
              onChange={(e) => setDraft({ ...draft, heroSubheadline: e.target.value })}
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-2.5"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold">Announcement Banner</label>
            <div className="flex items-center gap-2 mb-1">
              <input
                type="checkbox"
                checked={draft.announcementBar.enabled}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    announcementBar: { ...draft.announcementBar, enabled: e.target.checked },
                  })
                }
              />
              <span className="text-[12.5px]">Show top announcement banner</span>
            </div>
            <input
              value={draft.announcementBar.text}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  announcementBar: { ...draft.announcementBar, text: e.target.value },
                })
              }
              className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-3"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold">About Us Story</label>
            <textarea
              rows={3}
              value={draft.aboutSection.story}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  aboutSection: { ...draft.aboutSection, story: e.target.value },
                })
              }
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] p-2.5"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold">SEO Title</label>
            <input
              value={draft.seo.title}
              onChange={(e) => setDraft({ ...draft, seo: { ...draft.seo, title: e.target.value } })}
              className="w-full h-9 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-3"
            />
          </div>

          {/* Revision History & Rollback */}
          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
            <div className="flex items-center gap-1.5 font-semibold">
              <History className="h-4 w-4 text-[var(--accent-emerald)]" />
              Published Revisions
            </div>
            {versions.length === 0 ? (
              <p className="text-[12px] text-[var(--ink-muted)]">Not published yet.</p>
            ) : (
              <div className="space-y-1.5">
                {versions.slice(0, 4).map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between rounded-xl bg-[var(--bg-sheet)] px-3 py-2 border border-[var(--border-hairline)]"
                  >
                    <div>
                      <div className="font-medium">v{v.versionNumber} · {v.note}</div>
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        {new Date(v.createdAt).toLocaleDateString("en-IN")}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => publishLive(v.id)}
                      title="Rollback to this version"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Rollback
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Live Responsive Preview Canvas */}
        <div className="xl:col-span-7 flex justify-center rounded-2xl border border-[var(--border-hairline)] bg-[#E2ECE7] dark:bg-[#05100E] p-4 sm:p-6">
          <div
            style={{
              backgroundColor: draft.surfaceColor,
              color: draft.inkColor,
            }}
            className={`rounded-[22px] border border-black/15 overflow-hidden transition-all duration-200 ${
              previewDevice === "mobile" ? "w-[390px]" : "w-full"
            }`}
          >
            {draft.announcementBar.enabled && (
              <div
                style={{
                  backgroundColor:
                    draft.announcementBar.tone === "citrus"
                      ? draft.accentColor
                      : draft.primaryColor,
                  color: draft.announcementBar.tone === "citrus" ? "#071D1A" : "#FFFFFF",
                }}
                className="px-4 py-1.5 text-center text-[12px] font-medium"
              >
                {draft.announcementBar.text}
              </div>
            )}

            <div className="px-5 py-3 border-b border-black/10 flex items-center justify-between text-[13px]">
              <span className="font-semibold">{storeMeta.name}</span>
              <div className="flex gap-3 opacity-80 text-[12px]">
                <span>Home</span>
                <span>Medicines</span>
                <span>Licences</span>
                <span>About</span>
                <span>Contact</span>
              </div>
            </div>

            <div className={`p-6 grid ${previewDevice === "mobile" ? "grid-cols-1" : "sm:grid-cols-2"} gap-5 items-center`}>
              <div className="space-y-3">
                <h2 className="text-[24px] font-semibold leading-tight">{draft.heroHeadline}</h2>
                <p className="text-[13px] opacity-80 leading-relaxed">{draft.heroSubheadline}</p>
                <div className="flex gap-2">
                  <span
                    className="px-4 py-2 rounded-full text-[12px] font-medium text-white"
                    style={{ backgroundColor: draft.primaryColor }}
                  >
                    Explore Medicines
                  </span>
                  <span className="px-4 py-2 rounded-full text-[12px] border border-current/25">
                    Contact Us
                  </span>
                </div>
              </div>
              <div className="rounded-2xl overflow-hidden aspect-[16/10] bg-black/5">
                <img
                  src={draft.heroImageUrl}
                  alt="Hero preview"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="px-6 pb-6 pt-2 border-t border-black/10 space-y-2">
              <div className="font-semibold text-[15px]">{draft.aboutSection.headline}</div>
              <p className="text-[12.5px] opacity-80">{draft.aboutSection.story}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
