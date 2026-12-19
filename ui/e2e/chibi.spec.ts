import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });

async function login(page: Page, account: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(account + "@chibi.id");
  await page.getByLabel("Password", { exact: true }).fill(account.includes("admin") ? "ChibiAdmin2026" : "Chibi2026");
  await button(page, /Log In/).click();
  await expect(page).toHaveURL(account.includes("admin") ? /\/admin$/ : /\/home$/);
}

test("tamu, validasi dan sesi member pada layar kecil", async ({ page }) => {
  const failed: string[] = [];
  page.on("response", r => {
    const url = new URL(r.url());
    if (r.status() >= 400 && url.origin === new URL(page.url()).origin) failed.push(url.pathname);
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login\?next=/);
  await button(page, /Log In/).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await button(page, "Tampilkan password").click();
  await expect(page.locator("#password")).toHaveAttribute("type", "text");
  await login(page, "vincent");
  const title = page.getByRole("heading", { name: "Chibi Premium" });
  await expect(title).toBeVisible();
  const upgrade = page.getByRole("link", { name: "Upgrade", exact: true });
  await expect(upgrade).toBeVisible();
  expect(await title.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.reload();
  await expect(page.getByText(/Hello, Vincent/)).toBeVisible();
  await page.goto("/settings");
  await button(page, "Sign out").click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/home");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.goto("/profile/edit");
  await expect(page).toHaveURL(/\/login\?next=/);
  await expect(button(page, /Log In/)).toBeVisible();
  expect(failed).toEqual([]);
});

test("lokasi dan filter acara terbaca tanpa geser horizontal", async ({ page }) => {
  await login(page, "vincent");
  for (const [width, height] of [[320, 640], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/home");
    const venue = page.getByText(/Luma Coffee & Space/).first();
    await expect(venue).toBeVisible();
    expect(await venue.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.getByRole("navigation").getByRole("link", { name: "Events" }).click();
    for (const name of ["All Events", "My Events", "Saved", "Past Events", "Hobby"]) {
      await expect(button(page, name)).toBeInViewport({ ratio: 1 });
    }
    await button(page, "My Events").click();
    await expect(button(page, "My Events")).toHaveAttribute("aria-pressed", "true");
    await button(page, "All Events").click();
    await button(page, "Social").click();
    await expect(button(page, "Social")).toHaveAttribute("aria-pressed", "true");
    await button(page, "All").click();
    await expect(venue).toBeVisible();
  }
});

test("tombol Pesan membuka dialog dan Escape menutupnya", async ({ page }) => {
  await login(page, "michelle");
  await page.getByRole("link", { name: "Discover Members", exact: true }).click();
  await page.getByPlaceholder(/Search members/).fill("Vincent Tan");
  await expect(page.getByRole("link", { name: "Pesan", exact: true })).toHaveCount(1);
  await page.getByRole("link", { name: "Pesan", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeInViewport();
  await expect(page.getByLabel("Isi pesan")).toBeEditable();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("akun baru → RSVP → Premium disetujui admin → grup dan chat", async ({ page, browser }) => {
  const email = `uji-${Date.now()}@example.com`;
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(err.message));
  page.on("response", r => { if (r.url().includes("/api/") && r.status() >= 400) errors.push(r.url()); });
  await page.goto("/");
  await page.getByRole("link", { name: /Mulai Sekarang/ }).click();
  await page.locator('[name="displayName"]').fill("Penguji Chibi");
  await page.locator('[name="email"]').fill(email);
  await page.locator('[name="password"]').fill("UjiChibi2026");
  await page.getByRole("checkbox").check();
  await button(page, /Create Account/).click();
  await expect(page).toHaveURL(/\/signup\/profile$/);
  await page.getByPlaceholder("Jakarta Barat").fill("Jakarta");
  for (const interest of ["Bisnis", "Board Games", "Traveling"]) await button(page, interest).click();
  await button(page, "Lanjut").click();
  await button(page, "Selesai & masuk").click();
  await expect(page.getByText(/Hello, Penguji/)).toBeVisible();

  await page.getByRole("link", { name: /Saturday Cafe Meetup/ }).click();
  await button(page, "Daftar sekarang").click();
  await expect(page.getByRole("dialog")).toBeInViewport();
  await button(page, "Daftar").click();
  await expect(page.getByText(/Kamu terdaftar!/)).toBeVisible();
  await button(page, "Batalkan").click();
  await button(page, "Ya, batalkan").click();
  await expect(page.getByText("Pendaftaran dibatalkan.")).toBeVisible();

  await page.getByRole("link", { name: "Beranda" }).click();
  await page.getByRole("link", { name: "Upgrade", exact: true }).click();
  await button(page, "Upgrade to Premium").click();
  const confirm = button(page, "Confirm and pay");
  await expect(confirm).toBeDisabled();
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await confirm.click();
  await expect(page).toHaveURL(/\/orders\//);
  await page.locator('input[type=file]').setInputFiles("public/icons/icon-192.png");
  await page.getByPlaceholder("BCA").fill("BCA");
  await page.getByPlaceholder("Sesuai rekening").fill("Penguji Chibi");
  await button(page, "Kirim bukti transfer").click();
  await expect(page.getByText(/Bukti transfer sedang diverifikasi/)).toBeVisible();

  const admin = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  try {
    await login(admin, "admin");
    await admin.goto("/admin/payments");
    await admin.getByRole("button").filter({ hasText: email }).click();
    await expect(admin.getByAltText("Bukti transfer")).toHaveJSProperty("complete", true);
    await expect.poll(() => admin.getByAltText("Bukti transfer").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await button(admin, "Setujui & aktifkan").click();
    await expect(page.getByText(/Pembayaran diterima pada/)).toBeVisible({ timeout: 25_000 });
  } finally {
    await admin.close();
  }

  await page.getByRole("navigation").getByRole("link", { name: "Groups" }).click();
  await page.getByRole("link", { name: /Chindo Foodies/ }).first().click();
  await button(page, "Gabung grup").click();
  await page.getByRole("link", { name: "Chat grup" }).click();
  const message = "Salam komunitas " + Date.now();
  await page.getByPlaceholder(/Pesan sebagai/).fill(message);
  await button(page, "Kirim").click();
  await expect(page.getByText(message, { exact: true })).toHaveCount(1);
  await page.reload();
  await expect(page.getByText(message, { exact: true })).toBeVisible();

  await page.goto("/profile/edit");
  await page.locator('input[type=file]').first().setInputFiles("public/icons/icon-192.png");
  await expect(page.locator('main img[src*="/media/"]').first()).toBeVisible();
  await page.locator("textarea").fill("Suka acara komunitas.");
  await button(page, "Simpan perubahan").click();
  await expect(page.getByText("Suka acara komunitas.")).toBeVisible();
  await page.goto("/settings/messages");
  await button(page, /Tidak ada/).click();
  await expect(button(page, /Tidak ada/)).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(button(page, /Tidak ada/)).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("PWA menampilkan halaman offline lalu kembali online", async ({ page, context }) => {
  await page.goto("/login");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  try {
    await page.goto("/events");
    await expect(page.getByRole("heading", { name: "Anda sedang offline" })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
  await page.reload();
  await expect(page.getByRole("heading", { name: /Welcome Back/ })).toBeVisible();
});

test("tabel staf tetap di dalam layar ponsel", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await login(page, "superadmin");
  await page.goto("/admin/staff");
  await expect(page.getByText("matchmaker@chibi.id")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
