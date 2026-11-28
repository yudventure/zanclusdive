// The reservation calendar's day panel: everyone out on the day picked by
// activity, the rental gear and who rents it, a booking noted from the
// panel, and the header menus closing on a tap anywhere else. Run against
// a demo server started with CMS_DEMO_LOGIN=true CMS_COOKIE_SECURE=false.
import assert from "node:assert/strict";
import { choose } from "./pick.mjs";
import { chromium } from "playwright";
import { demoAccount } from "../src/demo-data.js";

const base = process.env.BASE_URL || "http://127.0.0.1:3210";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const shots = process.env.SHOT_DIR;
const today = new Date().toLocaleDateString("en-CA", {
  timeZone: "Asia/Jayapura",
});
const plus = (n) =>
  new Date(Date.parse(today + "T00:00:00Z") + n * 864e5)
    .toISOString()
    .slice(0, 10);
// A day about three months ahead, clear of the demo's sample bookings,
// and how many months the calendar moves to show it.
const day = plus(95);
const monthsAhead =
  (Number(day.slice(0, 4)) - Number(today.slice(0, 4))) * 12 +
  Number(day.slice(5, 7)) -
  Number(today.slice(5, 7));
const toMonth = async () => {
  for (let n = 0; n < monthsAhead; n++)
    await page.getByRole("button", { name: "Bulan berikut" }).click();
};
const browser = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium",
  args: ["--no-sandbox"],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const api = (path, method = "GET", data) =>
  context.request.fetch(base + path, {
    method,
    headers: { Origin: base },
    ...(data ? { data } : {}),
  });
const book = (patch) =>
  api("/api/admin/bookings", "POST", {
    status: "confirmed",
    source: "whatsapp",
    phone: "",
    amount: 0,
    notes: "",
    email: "",
    lang: "id",
    startDate: day,
    endDate: day,
    participants: 1,
    ...patch,
  });

try {
  assert.equal(
    (await api("/api/admin/login", "POST", demoAccount)).status(),
    200,
  );
  for (const patch of [
    {
      experience: "diving",
      guestName: "Grup Jakarta",
      participants: 12,
      startDate: plus(94),
      endDate: plus(97),
      phone: "0812 3456 7890",
    },
    { experience: "snorkeling", guestName: "Keluarga Budi", participants: 4 },
    {
      experience: "shop",
      guestName: "Tamu Datang",
      gear: [{ product: "sewa-masker", quantity: 2 }],
    },
    {
      experience: "trip",
      guestName: "Rombongan Sorong",
      status: "pending",
      participants: 9,
    },
    { experience: "diving", guestName: "Batal", status: "cancelled" },
  ])
    assert.equal((await book(patch)).status(), 201);

  // The header menus close on a tap anywhere else, or on Escape.
  await page.goto(base + "/admin/calendar", { waitUntil: "networkidle" });
  const popover = page.locator(".admin-popover");
  await page.getByRole("button", { name: "Akun" }).click();
  assert.equal(await popover.count(), 1);
  await page.mouse.click(720, 640);
  assert.equal(await popover.count(), 0);
  await page.getByRole("button", { name: "Notifikasi reservasi" }).click();
  assert.match(await popover.textContent(), /Perlu konfirmasi/);
  // Opening the other one closes it.
  await page.getByRole("button", { name: "Akun" }).click();
  assert.equal(await popover.count(), 1);
  assert.match(await popover.textContent(), /Keluar dari admin/);
  await page.keyboard.press("Escape");
  assert.equal(await popover.count(), 0);

  // The calendar's refresh button shows before any agent calendar is
  // linked, and says what to do.
  await page
    .getByRole("button", { name: "Perbarui kalender agen & OTA" })
    .click();
  await page
    .locator(".admin-success", {
      hasText: "Belum ada kalender agen atau OTA yang tersambung.",
    })
    .waitFor();

  // The panel opens on today; a tap on another day opens that one. The
  // full form waits until it is asked for.
  const side = page.locator(".admin-day-side");
  const form = page.locator("#booking-editor");
  assert.equal(await form.count(), 0, "no full form under the calendar");
  assert.match(await side.textContent(), /^Agenda/);
  await toMonth();
  const cell = page.locator(`.admin-month-day[data-date="${day}"]`);
  assert.equal(
    await cell.locator(".admin-month-people").getAttribute("title"),
    "26 orang",
  );
  await cell.click({ position: { x: 40, y: 90 } });
  assert.match(await side.locator("h2").textContent(), /\d{4}$/);
  assert.equal(
    await side.locator(".admin-day-head .admin-subtle").textContent(),
    "4 reservasi, 26 orang",
  );
  const group = (name) => side.getByRole("region", { name });
  assert.deepEqual(
    await side.locator(".admin-day-group h3").allTextContents(),
    [
      "Diving1 reservasi, 12 orang",
      "Snorkeling1 reservasi, 4 orang",
      "Trip laut1 reservasi, 9 orang",
      "Sewa alat1 reservasi, 1 orang",
      "Alat yang disewa1 penyewa",
    ],
  );
  assert.match(
    await group("Diving").textContent(),
    /Grup Jakarta.*Dikonfirmasi.*12 orang, hari 2 dari 4, WhatsApp/,
  );
  assert.equal(
    await group("Diving")
      .getByRole("link", { name: "WhatsApp Grup Jakarta" })
      .getAttribute("href"),
    "https://wa.me/6281234567890",
  );
  assert.match(
    await group("Trip laut").textContent(),
    /Rombongan Sorong.*Belum dikonfirmasi/,
  );
  assert.match(
    await group("Alat yang disewa").textContent(),
    /Tamu Datang.*Masker × 2/,
  );
  assert.doesNotMatch(await side.textContent(), /Batal/);
  shots &&
    (await page
      .locator(".admin-calendar-layout")
      .screenshot({ path: `${shots}/92-kalender-agenda.png` }));

  // A booking noted from the panel.
  await side
    .getByRole("button", { name: "+ Catat booking tanggal ini" })
    .click();
  await side.getByLabel("Nama tamu atau grup").fill("Pak Andi");
  assert.equal(await side.getByLabel("Kegiatan").inputValue(), "diving");
  await side.getByLabel("Jumlah orang").fill("3");
  await side.getByLabel("Sampai tanggal").fill(plus(96));
  await side.getByLabel("WhatsApp (opsional)").fill("081299998888");
  await side.getByLabel("Catatan (opsional)").fill("Dari telepon");
  shots && (await side.screenshot({ path: `${shots}/93-catat-booking.png` }));
  await side.getByRole("button", { name: "Simpan booking" }).click();
  await page
    .locator(".admin-success", { hasText: "Booking Pak Andi tersimpan." })
    .waitFor();
  assert.match(
    await group("Diving").textContent(),
    /Diving2 reservasi, 15 orang.*Pak Andi/,
  );
  const saved = (await (await api("/api/admin/state")).json()).bookings.find(
    (b) => b.guestName === "Pak Andi",
  );
  assert.deepEqual(
    [
      saved.experience,
      saved.status,
      saved.source,
      saved.startDate,
      saved.endDate,
      saved.participants,
      saved.phone,
      saved.notes,
    ],
    [
      "diving",
      "confirmed",
      "whatsapp",
      day,
      plus(96),
      3,
      "081299998888",
      "Dari telepon",
    ],
  );
  // The full form takes over what was typed, and closes again.
  await side
    .getByRole("button", { name: "+ Catat booking tanggal ini" })
    .click();
  await side.getByLabel("Nama tamu atau grup").fill("Bu Rina");
  await side.getByLabel("Kegiatan").selectOption("snorkeling");
  await side.getByLabel("Jumlah orang").fill("2");
  await side.getByLabel("WhatsApp (opsional)").fill("081255554444");
  await side.getByRole("button", { name: "Formulir lengkap" }).click();
  assert.equal(await side.locator(".admin-quick-booking").count(), 0);
  assert.equal(
    await form.locator("h2").textContent(),
    "Tambah reservasi / tutup tanggal",
  );
  assert.deepEqual(
    [
      await form.getByLabel("Pengalaman").inputValue(),
      await form.getByLabel("Status").inputValue(),
      await form.getByLabel("Tanggal mulai").inputValue(),
      await form.getByLabel("Jumlah peserta").inputValue(),
      await form.getByLabel("Nama tamu").inputValue(),
      await form.getByLabel("Telepon / WhatsApp").inputValue(),
    ],
    ["snorkeling", "confirmed", day, "2", "Bu Rina", "081255554444"],
  );
  shots &&
    (await form.screenshot({ path: `${shots}/95-formulir-lengkap.png` }));
  await form.getByRole("button", { name: "Tutup", exact: true }).click();
  assert.equal(await form.count(), 0);
  // Closing a date opens the form with the status Ditutup.
  await side.getByRole("button", { name: "Tutup tanggal ini" }).click();
  assert.equal(await form.getByLabel("Status").inputValue(), "closed");
  await form.getByRole("button", { name: "Tutup", exact: true }).click();
  assert.equal(await form.count(), 0);

  // A tap on a person opens the reservation in the full form.
  await group("Snorkeling")
    .getByRole("button", { name: "Keluarga Budi" })
    .click();
  assert.equal(
    await form.locator("h2").textContent(),
    "Ubah reservasi Keluarga Budi",
  );
  assert.equal(await form.getByLabel("Jumlah peserta").inputValue(), "4");
  assert.deepEqual(await form.locator("legend").allTextContents(), [
    "Kegiatan dan tanggal",
    "Tamu",
    "Nilai dan catatan",
    "Pembayaran & email tamu",
  ]);
  // Saving closes it.
  await form.getByLabel("Jumlah peserta").fill("5");
  await form.getByRole("button", { name: "Simpan perubahan" }).click();
  await page
    .locator(".admin-success", { hasText: "Reservasi tersimpan." })
    .waitFor();
  assert.equal(await form.count(), 0);
  assert.match(
    await group("Snorkeling").textContent(),
    /Keluarga Budi.*5 orang/,
  );

  // The list of every reservation sits under the calendar; Edit opens the
  // same full form, and the bell opens a reservation waiting for an answer.
  const list = page.locator("#daftar-reservasi");
  await list.getByLabel("Cari reservasi").fill("Rombongan Sorong");
  await list.getByLabel("Filter status").selectOption("pending");
  assert.equal(await list.locator("tbody tr").count(), 1);
  await list.getByRole("button", { name: "Edit" }).click();
  assert.equal(
    await form.locator("h2").textContent(),
    "Ubah reservasi Rombongan Sorong",
  );
  await form.getByRole("button", { name: "Tutup", exact: true }).click();
  // The bell shows a short notice with one button to confirm, on any page,
  // not the full form.
  await page.goto(base + "/admin/customers", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Notifikasi reservasi" }).click();
  // Each booking waiting is a tile of its own: the date, then the guest
  // and what they booked.
  const tile = page
    .locator(".admin-bell-item")
    .filter({ hasText: "Rombongan Sorong" });
  assert.equal(
    await tile.locator(".admin-bell-date b").textContent(),
    String(Number(day.slice(8))),
  );
  assert.match(await tile.locator(".admin-bell-body").textContent(), /9 orang/);
  shots &&
    (await page
      .locator(".admin-bell-popover")
      .screenshot({ path: shots + "/98-lonceng.png" }));
  await page
    .locator(".admin-popover")
    .getByRole("link", { name: /Rombongan Sorong/ })
    .click();
  const notice = page.locator(".admin-notice");
  await notice.waitFor();
  assert.match(page.url(), /\/admin\/customers$/);
  assert.equal(await page.locator("#booking-editor").count(), 0);
  assert.equal(await notice.locator("h2").textContent(), "Rombongan Sorong");
  assert.equal(
    await notice.locator(".admin-notice-eyebrow").textContent(),
    "Booking baru, perlu konfirmasi",
  );
  assert.match(
    await notice.locator(".admin-notice-rows").textContent(),
    /^Kegiatan[\s\S]*Tanggal[\s\S]*Peserta[\s\S]*Pembayaran/,
  );
  assert.doesNotMatch(await notice.textContent(), /[:;—]/);
  shots && (await notice.screenshot({ path: `${shots}/97-konfirmasi.png` }));
  // "Lihat di kalender" goes to the reservation calendar on the booking's
  // month, its day picked and the booking lit in the agenda.
  const monthLabel = new Date(day + "T12:00:00").toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });
  const shownInCalendar = async () => {
    await page.waitForURL(/\/admin\/calendar$/);
    await page
      .locator(".admin-day-person.is-focus", { hasText: "Rombongan Sorong" })
      .waitFor();
    assert.match(
      await page.locator(".admin-month-card").textContent(),
      new RegExp(monthLabel, "i"),
    );
    assert.equal(await page.locator(".admin-month-day.is-selected").count(), 1);
  };
  await notice.getByRole("button", { name: "Lihat di kalender" }).click();
  await shownInCalendar();
  assert.equal(await notice.count(), 0);
  shots &&
    (await page
      .locator(".admin-calendar-layout")
      .screenshot({ path: `${shots}/99-lihat-kalender.png` }));
  // Back on another page, the bell still has it waiting for an answer.
  await page.goto(base + "/admin/customers", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Notifikasi reservasi" }).click();
  await page
    .locator(".admin-popover")
    .getByRole("link", { name: /Rombongan Sorong/ })
    .click();
  await notice.waitFor();
  await notice.getByRole("button", { name: "Konfirmasi booking" }).click();
  await page
    .locator(".admin-success", {
      hasText: "Booking Rombongan Sorong dikonfirmasi.",
    })
    .waitFor();
  assert.equal(await notice.count(), 0);
  const sorong = (await (await api("/api/admin/state")).json()).bookings.find(
    (b) => b.guestName === "Rombongan Sorong",
  );
  assert.equal(sorong.status, "confirmed");
  // The team's email opens the same notice; a confirmed booking only shows.
  await page.goto(base + `/admin/calendar?booking=${sorong.id}`, {
    waitUntil: "networkidle",
  });
  await notice.waitFor();
  assert.equal(
    await notice.locator(".admin-notice-eyebrow").textContent(),
    "Sudah dikonfirmasi",
  );
  assert.equal(
    await notice.getByRole("button", { name: /Konfirmasi/ }).count(),
    0,
  );
  // On the calendar itself, opened on this month, the button moves the
  // calendar to the booking's month at once.
  await notice.getByRole("button", { name: "Lihat di kalender" }).click();
  await shownInCalendar();
  await page.goto(base + `/admin/calendar?booking=${sorong.id}`, {
    waitUntil: "networkidle",
  });
  await notice.waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await notice.count(), 0);
  assert.ok(
    !(await page
      .locator(".admin-sidebar")
      .getByRole("link", { name: "Reservasi", exact: true })
      .count()),
    "no Reservasi menu",
  );

  // The value from the website's prices: 12 divers for 4 days.
  await list.getByLabel("Cari reservasi").fill("Grup Jakarta");
  await list.getByLabel("Filter status").selectOption("all");
  await list.getByRole("button", { name: "Edit" }).click();
  const pick = form.getByLabel("Paket dari daftar harga");
  await pick.click();
  assert.equal(
    await form.locator(".admin-search-group").first().textContent(),
    "Diving",
    "a diving reservation lists the diving prices first",
  );
  await choose(pick, "Discovery Dive, 2x selam");
  await choose(pick, "Pemandu selam");
  assert.equal(
    await form.getByLabel("Jumlah Discovery Dive, 2x selam").inputValue(),
    "12",
  );
  assert.equal(await form.getByLabel("Jumlah Pemandu selam").inputValue(), "4");
  const amount = form.getByLabel("Nilai reservasi (Rp)");
  assert.equal(await amount.inputValue(), "27.000.000");
  assert.equal(await amount.getAttribute("readonly"), "");
  await form.getByLabel("Jumlah Pemandu selam").fill("3");
  assert.equal(await amount.inputValue(), "26.250.000");
  // A discount typed by hand, as written in a chat.
  await form.getByLabel("Hitung dari paket").uncheck();
  await amount.fill("Rp 25.000.000");
  assert.equal(await amount.inputValue(), "25.000.000");
  shots &&
    (await form
      .locator("fieldset", { hasText: "Nilai dan catatan" })
      .screenshot({ path: `${shots}/96-nilai-dari-paket.png` }));
  const jakarta = async () =>
    (await (await api("/api/admin/state")).json()).bookings.find(
      (b) => b.guestName === "Grup Jakarta",
    );
  await form.getByRole("button", { name: "Simpan perubahan" }).click();
  await form.waitFor({ state: "detached" });
  let group12 = await jakarta();
  assert.deepEqual(
    [
      group12.amount,
      group12.amountManual,
      group12.packages.map((p) => [p.key, p.price, p.quantity]),
    ],
    [
      25000000,
      true,
      [
        ["price:diving-discovery-dive", 2000000, 12],
        ["price:diving-pemandu-selam", 750000, 3],
      ],
    ],
  );
  // Opened again, the lines are there; back to the package total.
  await list.getByRole("button", { name: "Edit" }).click();
  assert.equal(await amount.inputValue(), "25.000.000");
  await form.getByLabel("Hitung dari paket").check();
  assert.equal(await amount.inputValue(), "26.250.000");
  await form.getByRole("button", { name: "Hapus Pemandu selam" }).click();
  assert.equal(await amount.inputValue(), "24.000.000");
  await form.getByRole("button", { name: "Simpan perubahan" }).click();
  await form.waitFor({ state: "detached" });
  group12 = await jakarta();
  assert.deepEqual(
    [group12.amount, group12.amountManual, group12.packages.length],
    [24000000, undefined, 1],
  );
  // A value typed with dots, without any package.
  await list.getByLabel("Cari reservasi").fill("Rombongan Sorong");
  await list.getByRole("button", { name: "Edit" }).click();
  assert.equal(await form.getByLabel("Hitung dari paket").count(), 0);
  await amount.fill("2.500.000");
  await form.getByRole("button", { name: "Simpan perubahan" }).click();
  await form.waitFor({ state: "detached" });
  assert.equal(
    (await (await api("/api/admin/state")).json()).bookings.find(
      (b) => b.guestName === "Rombongan Sorong",
    ).amount,
    2500000,
  );

  // Phones: the panel sits under the month and comes into view.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/admin/calendar", { waitUntil: "networkidle" });
  await toMonth();
  await cell.locator(".admin-month-date").click();
  await page.waitForTimeout(900);
  const box = await side.boundingBox();
  assert.ok(box.y < 844 && box.y > -40, "the panel comes into view");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  shots && (await page.screenshot({ path: `${shots}/94-agenda-hp.png` }));
  assert.deepEqual(errors, []);
  console.log("The calendar's day panel and quick booking verified.");
} finally {
  await browser.close();
}
