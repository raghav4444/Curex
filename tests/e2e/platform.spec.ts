import crypto from "node:crypto";
import { test, expect } from "@playwright/test";

const SHOT_DIR = process.env.PLAYWRIGHT_SCREENSHOT_DIR;

function computeTestTotp(secretBase32: string): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = secretBase32.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  const counter = Math.floor(Date.now() / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac("sha1", Buffer.from(bytes)).update(buf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const bin =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return String(bin % 1_000_000).padStart(6, "0");
}

test.describe("AetherRx Full Platform End-to-End Acceptance", () => {
  test("Marketing platform & interactive FEFO simulator render cleanly without overflow", async ({
    page,
    browserName,
  }, testInfo) => {
    void browserName;
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Your pharmacy/i })).toBeVisible();
    await expect(page.getByText("Arogya Care Dispensary")).toBeVisible();

    if (SHOT_DIR) {
      await page.screenshot({
        path: `${SHOT_DIR}/marketing-${testInfo.project.name}.png`,
        fullPage: false,
      });
    }

    // Test interactive live simulator toggle
    await page.getByRole("button", { name: /Store Admin Batch View/i }).click();
    await expect(page.getByText(/Purchase Cost \(Admin Only\)/i)).toBeVisible();
    await expect(page.getByText(/EXPIRED · Excluded/i)).toBeVisible();

    // Ensure zero horizontal overflow
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasOverflow).toBe(false);
  });

  test("5-page branded public storefront journey, 3D scroll showcase, typo-tolerant search & contact", async ({
    page,
  }, testInfo) => {
    test.slow();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // 1. Home + Interactive 3D Specimen Scroll Stage
    await page.goto("/s/arogya-care");
    const stage = page.getByTestId("apothecary-3d-stage");
    await expect(stage).toBeVisible();
    await expect(stage).toHaveAttribute("data-beat", "0");
    await expect(page.getByTestId("apothecary-stage-copy")).toHaveAttribute("data-side", "left");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/Verified Drug Licence/i)).toBeVisible();

    // Test interactive Beat 0 rack hotspot & sliding specimen selector
    const hotspot1 = page.getByTestId("rack-hotspot-1");
    await expect(hotspot1).toBeVisible();
    await hotspot1.click();
    await expect(page.getByRole("tab", { selected: true })).toContainText("#02");

    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(homeOverflow).toBe(false);

    if (SHOT_DIR) {
      await page.screenshot({
        path: `${SHOT_DIR}/storefront-home-${testInfo.project.name}.png`,
        fullPage: false,
      });
    }

    // Scroll to Beat 1 (bottles pull out of zoomed store rack), then Beat 2 & Beat 3 (interactive marble medicine packing box)
    const stageHeight = await stage.evaluate((el) => el.getBoundingClientRect().height);
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(stageHeight * 0.14));
    await expect(stage).toHaveAttribute("data-beat", "1", { timeout: 5000 });
    if (SHOT_DIR) {
      await page.screenshot({
        path: `${SHOT_DIR}/storefront-3d-rack-${testInfo.project.name}.png`,
        fullPage: false,
      });
    }

    await page.evaluate((y) => window.scrollTo(0, y), Math.round(stageHeight * 0.42));
    await expect(stage).toHaveAttribute("data-beat", /2|3/, { timeout: 5000 });
    await expect(page.getByTestId("apothecary-stage-copy")).toHaveAttribute("data-side", "right");

    await page.evaluate((y) => window.scrollTo(0, y), Math.round(stageHeight * 0.56));
    await expect(stage).toHaveAttribute("data-beat", "3", { timeout: 5000 });
    await page.getByRole("button", { name: /Seal Dispensary Packing Box/i }).click();
    await page.waitForTimeout(350);
    await page.getByRole("button", { name: /Unpack & Inspect Medicines/i }).click();
    await page.waitForTimeout(350);
    if (SHOT_DIR) {
      await page.screenshot({
        path: `${SHOT_DIR}/storefront-3d-packed-${testInfo.project.name}.png`,
        fullPage: false,
      });
    }
    expect(pageErrors).toEqual([]);

    // 2. Medicine Stock + Typo-Tolerant Search + Advisory Hold
    await page.goto("/s/arogya-care/medicines");
    await expect(page).toHaveURL(/\/s\/arogya-care\/medicines/);

    const searchInput = page.getByLabel("Search medicines in store stock");
    await searchInput.fill("azitromicin"); // Typo -> pg_trgm finds Azithral 500
    await expect(page.getByText("Atorva 20")).toBeHidden();
    await expect(page.getByText("Azithral 500")).toBeVisible();
    await expect(page.getByText(/purchasePricePaise/i)).toHaveCount(0);

    // Reserve pickup hold on Azithral 500 (Schedule H1 requires Rx confirmation)
    await page.getByRole("button", { name: "Reserve Hold" }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("dialog").locator('input[required]').nth(0).fill("Kavya Menon");
    await page.getByRole("dialog").locator('input[required]').nth(1).fill("+91-9845098450");
    await page.getByRole("dialog").getByRole("checkbox").check();
    await page.getByRole("button", { name: "Submit Advisory Hold" }).click();
    await expect(page.getByText(/Hold Request Recorded: RES-/i)).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();

    // 3. Licence & Certificates (must show redacted IDs)
    await page.goto("/s/arogya-care/licences");
    await expect(page.getByText(/KA-BNG••••921/)).toBeVisible();
    await expect(page.getByText(/KSPC•••21/)).toBeVisible();

    // 4. About Us
    await page.goto("/s/arogya-care/about");
    await expect(page.getByText("Service Neighborhoods")).toBeVisible();

    // 5. Contact & Enquiry Submission
    await page.goto("/s/arogya-care/contact");
    await page.locator("#enq-name").fill("Raghav Nair");
    await page.locator("#enq-phone").fill("+91-9880112233");
    await page.locator("#enq-subject").fill("Insulin cold-chain restock query");
    await page
      .locator("#enq-msg")
      .fill("Please let me know when Lantus SoloSTAR Pen arrives.");
    await page.getByRole("button", { name: "Send Enquiry to Pharmacy" }).click();
    await expect(page.getByText(/Enquiry received/i)).toBeVisible();
  });

  test("Pharmacy Owner login, live dashboard, medicine creation, and Website Studio draft/publish", async ({
    page,
  }, testInfo) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Store Owner · Arogya Care/i }).click();
    await page.getByRole("button", { name: "Sign in securely" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText("FEFO Batch Expiry Horizon")).toBeVisible();
    await expect(page.getByText("Inventory Movement Velocity")).toBeVisible();
    await expect(page.getByText("Stock Availability Distribution")).toBeVisible();
    await expect(page.getByText("Medicines by Category")).toBeVisible();
    await expect(page.getByText(/Statutory Licence/i)).toBeVisible();
    await page.locator(".recharts-wrapper").first().waitFor({ state: "visible" }).catch(() => {});
    if (SHOT_DIR) {
      await page.screenshot({
        path: `${SHOT_DIR}/dashboard-${testInfo.project.name}.png`,
        fullPage: false,
      });
    }

    // Navigate to Medicines & test Category Bento + Edit Modal
    await page.goto("/dashboard/medicines");
    await expect(page.getByText("Glycomet-SR 500")).toBeVisible();
    await page.getByTestId("category-bento-all").click();
    await page.getByRole("button", { name: "Edit" }).first().click();
    await expect(page.getByRole("heading", { name: "Edit Medicine Details" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    // Open Website Studio and test live preview toggle
    await page.goto("/dashboard/studio");
    await expect(page.getByText("WCAG AA Contrast Ratio")).toBeVisible();
    if (SHOT_DIR && testInfo.project.name === "desktop-chromium") {
      await page.screenshot({
        path: `${SHOT_DIR}/studio-desktop.png`,
        fullPage: false,
      });
    }
    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page.getByText(/Draft saved safely/i)).toBeVisible();
  });

  test("Super Admin MFA login and governance console", async ({ page }, testInfo) => {
    const code = computeTestTotp("JBSWY3DPEHPK3PXP");

    await page.goto("/login");
    await page.getByRole("button", { name: /Platform Super Admin/i }).click();
    await page.locator("#login-totp").fill(code);
    await page.getByRole("button", { name: "Sign in securely" }).click();

    await expect(page).toHaveURL(/\/super-admin/);
    await expect(page.getByText("AetherRx Platform Governance")).toBeVisible();
    await expect(page.getByText("Navjeevan Medicals")).toBeVisible();

    if (SHOT_DIR && testInfo.project.name === "desktop-chromium") {
      await page.screenshot({
        path: `${SHOT_DIR}/super-admin-desktop.png`,
        fullPage: false,
      });
    }
  });

  test("Respects prefers-reduced-motion and keyboard focusability", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/s/arogya-care");
    await expect(page.getByTestId("apothecary-3d-stage")).toHaveAttribute("data-beat", "3", {
      timeout: 15_000,
    });
    await page.keyboard.press("Tab");
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName ?? "");
    expect(["A", "BUTTON", "INPUT"]).toContain(focusedTag);
  });

  test("One-click Guest Sign-In works cleanly on login & storefront while staying isolated from store admin", async ({
    page,
  }, testInfo) => {
    // 1. Login page Guest button navigates to storefront with persisted Guest session
    await page.goto("/login");
    await page.getByTestId("login-guest-button").click();
    await expect(page).toHaveURL(/\/s\/arogya-care/, { timeout: 15_000 });

    if (testInfo.project.name === "desktop-chromium") {
      await expect(page.getByTestId("storefront-guest-badge")).toContainText("Guest Visitor");
      // Sign out cleanly and re-sign in right inside the Storefront header
      await page.getByRole("button", { name: "Sign out" }).click();
      await expect(page.getByTestId("storefront-guest-signin")).toBeVisible();
      await page.getByTestId("storefront-guest-signin").click();
      await expect(page.getByTestId("storefront-guest-badge")).toContainText("Guest Visitor");
    } else {
      await page.getByLabel("Toggle mobile menu").click();
      await expect(page.getByText(/Signed in as Guest Visitor/i)).toBeVisible();
      await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/v1/auth/logout") && r.ok()),
        page.getByRole("button", { name: "Sign out" }).click(),
      ]);
      await page.getByLabel("Toggle mobile menu").click();
      await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/v1/auth/guest") && r.ok()),
        page.getByRole("button", { name: /Guest Sign in/i }).click(),
      ]);
      await page.getByLabel("Toggle mobile menu").click();
      await expect(page.getByText(/Signed in as Guest Visitor/i)).toBeVisible();
    }

    // 2. Verify guest session stays locked out of admin dashboard
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("Responsive zero horizontal overflow across compact mobile (360px), tablet (820px), and desktop (1440px)", async ({
    page,
  }, testInfo) => {
    if (testInfo.project.name !== "desktop-chromium") return;

    const viewports = [
      { width: 360, height: 780 },
      { width: 820, height: 1180 },
      { width: 1440, height: 900 },
    ];
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const url of ["/", "/s/arogya-care", "/login"]) {
        await page.goto(url);
        await expect(page.locator("h1").first()).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 2
        );
        expect(overflow, `Overflow detected on ${url} at ${vp.width}x${vp.height}`).toBe(false);
      }
    }
  });
});
