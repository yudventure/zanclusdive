import test from "node:test";
import assert from "node:assert/strict";
import {
  bookingMail,
  sampleBooking,
  invoiceNumber,
  invoiceLines,
  methodLabel,
  witDateTime,
  dueAt,
  phoneText,
} from "../src/booking-mail.js";
import {
  validatePayments,
  validateBilling,
  mailFor,
  overdue,
  midtransLocked,
  wiseFor,
} from "../src/payment-model.js";
import { midtransIncome } from "../src/finance-model.js";
import { defaultContent } from "../src/cms-model.js";

const base = "https://zanclusdivecenter.com";
const content = () => {
  const c = structuredClone(defaultContent);
  c.payments = validatePayments({
    accounts: [{ bank: "BCA", number: "123 456 7890", holder: "Zanclus" }],
    invoiceNote: { id: "Catatan Indonesia", en: "" },
  });
  return c;
};
const now = new Date("2026-10-14T01:30:00Z");

test("the order email gives the deadline in WIT and the way to pay", () => {
  const booking = sampleBooking("order", { now });
  booking.guestName = "Rina <script>";
  const mail = bookingMail("order", { booking, content: content(), base });
  assert.equal(
    mail.subject,
    "Menunggu pembayaran · Pesanan ZC-3F9A2C1B7E40 · Zanclus Dive Center",
  );
  assert.match(mail.html, /Selesaikan pembayaran dalam 24 jam/);
  assert.match(mail.html, /Kamis, 15 Oktober 2026 · 09\.30 WIT/);
  assert.ok(mail.html.includes(booking.payment.redirectUrl));
  assert.match(mail.html, /Bayar sekarang · Rp 3\.400\.000/);
  // Guest text is escaped; images come from the website.
  assert.ok(!mail.html.includes("<script>"));
  assert.match(mail.html, /Rina &lt;script&gt;/);
  assert.ok(mail.html.includes(base + "/assets/email/zanclus-logo.png"));
  assert.match(
    mail.text,
    /Batas pembayaran\n {2}Kamis, 15 Oktober 2026 · 09\.30 WIT/,
  );
  // By transfer: the accounts, the exact amount and the receipt on WhatsApp.
  const transfer = sampleBooking("order", {
    now,
    method: "transfer",
    lang: "en",
  });
  const t = bookingMail("order", {
    booking: transfer,
    content: content(),
    base,
  });
  assert.match(t.subject, /^Awaiting payment · Booking ZC-/);
  assert.match(t.html, /Please complete your payment within 24 hours/);
  assert.match(t.html, /Thursday, 15 October 2026 · 09:30 WIT/);
  assert.match(t.html, /123 456 7890/);
  assert.match(t.html, /https:\/\/wa\.me\/6285190969308\?text=Hi%20Zanclus/);
  assert.ok(!t.html.includes("Pay now"));
  transfer.payment.dueHours = 48;
  assert.match(
    bookingMail("order", { booking: transfer, content: content(), base }).html,
    /within 2 days/,
  );
});

test("the invoice carries its number, method, totals and the note", () => {
  const booking = sampleBooking("invoice", { now });
  const mail = bookingMail("invoice", { booking, content: content(), base });
  assert.equal(
    mail.subject,
    "Invoice INV-20261014-3F9A2C1B · Pembayaran diterima · Zanclus Dive Center",
  );
  assert.match(mail.html, />Lunas</);
  assert.match(mail.html, /QRIS/);
  assert.match(mail.html, /Sisa tagihan/);
  assert.match(mail.html, /Catatan Indonesia/);
  assert.match(mail.text, /Fun Dive 2x × 2\n {2}Rp 3\.000\.000/);
  // No colons in what the guest reads, apart from links and times.
  assert.ok(!/[:;—]/.test(mail.text.replace(/https?:\/\/\S+/g, "")), mail.text);
  // English guests get the Indonesian note when no English one is set.
  const en = sampleBooking("invoice", { now, lang: "en", method: "transfer" });
  const english = bookingMail("invoice", {
    booking: en,
    content: content(),
    base,
  });
  assert.match(english.html, /Payment received, thank you!/);
  assert.match(english.html, /Bank transfer/);
  assert.match(english.html, /Catatan Indonesia/);
  // No transaction number for a payment recorded by hand.
  assert.ok(!english.html.includes("Transaction no."));
});

test("the cancellation points back to the activity page", () => {
  const booking = sampleBooking("expired", { now });
  const mail = bookingMail("expired", { booking, content: content(), base });
  assert.equal(
    mail.subject,
    "Pesanan ZC-3F9A2C1B7E40 dibatalkan · batas pembayaran lewat",
  );
  assert.ok(mail.html.includes(base + "/id/diving"));
  assert.throws(() =>
    bookingMail("other", { booking, content: content(), base }),
  );
});

test("numbers, dates and lines", () => {
  // The invoice date is the day in Raja Ampat (WIT, UTC+9).
  assert.equal(
    invoiceNumber({ id: "3f9a2c1b-7e40" }, "2026-10-14T16:30:00Z"),
    "INV-20261015-3F9A2C1B",
  );
  assert.equal(
    witDateTime("2026-10-14T16:30:00Z"),
    "Kamis, 15 Oktober 2026 · 01.30 WIT",
  );
  assert.equal(
    dueAt("2026-10-14T00:00:00.000Z", 6),
    "2026-10-14T06:00:00.000Z",
  );
  assert.equal(phoneText("6285190969308"), "+62 851-9096-9308");
  assert.equal(
    methodLabel("bank_transfer", "en"),
    "Bank transfer (virtual account)",
  );
  assert.equal(methodLabel("cash"), "Tunai");
  assert.equal(methodLabel("new_wallet"), "new wallet");
  // A booking from WhatsApp has one line: the program and its guests.
  const lines = invoiceLines(
    {
      experience: "snorkeling",
      participants: 3,
      amount: 1500000,
      payment: { amount: 1500000 },
    },
    defaultContent,
    "en",
  );
  assert.deepEqual(lines, [
    {
      name: "Snorkeling · 3 guests",
      quantity: 1,
      price: 1500000,
      total: 1500000,
    },
  ]);
});

test("payment settings check accounts, deadline and the office copy", () => {
  const saved = validatePayments({
    enabled: true,
    dueHours: "5",
    accounts: [
      { bank: " BCA ", number: "123-456", holder: "Zanclus" },
      { bank: "", number: "", holder: "" },
    ],
  });
  assert.equal(saved.dueHours, 24);
  assert.deepEqual(saved.accounts, [
    { bank: "BCA", number: "123-456", holder: "Zanclus" },
  ]);
  assert.throws(
    () => validatePayments({ accounts: [{ bank: "BCA", number: "123456" }] }),
    { message: /Lengkapi/ },
  );
  assert.throws(
    () =>
      validatePayments({
        accounts: [{ bank: "BCA", number: "abc", holder: "Z" }],
      }),
    { message: /Nomor rekening/ },
  );
  assert.throws(() => validatePayments({ copyTo: "bukan" }), {
    message: /salinan/,
  });
  assert.throws(() => validatePayments({ invoiceNote: { id: "<b>x</b>" } }), {
    message: /< atau >/,
  });
  assert.throws(
    () =>
      validatePayments({
        accounts: Array(4).fill({ bank: "B", number: "12345", holder: "Z" }),
      }),
    { message: /Maksimal 3/ },
  );
});

test("billing choices, which email fits, and what finance adds", () => {
  assert.deepEqual(validateBilling(undefined), {
    action: "keep",
    notify: false,
  });
  assert.throws(() => validateBilling({ action: "free" }), {
    message: /tidak valid/,
  });
  assert.throws(
    () =>
      validateBilling({ action: "paid", paidOn: "2026-10-20" }, "2026-10-14"),
    { message: /setelah hari ini/ },
  );
  const paid = validateBilling(
    { action: "paid", method: "cash", notify: true },
    "2026-10-14",
  );
  assert.equal(paid.paidOn, "2026-10-14");
  assert.equal(paid.method, "cash");
  assert.equal(
    validateBilling({ action: "transfer", dueHours: 7 }).dueHours,
    null,
  );

  assert.equal(mailFor(null), null);
  assert.equal(mailFor({ status: "unpaid", dueAt: "x" }), "order");
  assert.equal(mailFor({ status: "pending" }), null);
  assert.equal(mailFor({ status: "paid" }), "invoice");
  assert.equal(mailFor({ status: "expired" }), "expired");
  assert.ok(overdue({ status: "unpaid", dueAt: "2026-10-14T00:00:00Z" }, now));
  assert.ok(!overdue({ status: "paid", dueAt: "2026-10-14T00:00:00Z" }, now));
  assert.ok(midtransLocked({ provider: "midtrans", status: "pending" }));
  assert.ok(!midtransLocked({ provider: "midtrans", status: "expired" }));
  assert.ok(!midtransLocked({ provider: "manual", status: "paid" }));
  // Cash and transfers are entered in the cashbook by hand; Midtrans is added.
  const income = midtransIncome([
    {
      id: "a",
      experience: "diving",
      payment: {
        status: "paid",
        amount: 1,
        orderId: "M",
        paidAt: "2026-10-14T01:00:00Z",
      },
    },
    {
      id: "b",
      experience: "diving",
      payment: {
        provider: "manual",
        status: "paid",
        amount: 2,
        paidAt: "2026-10-14T01:00:00Z",
      },
    },
  ]);
  assert.deepEqual(
    income.map((tx) => tx.id),
    ["tx:mt:a"],
  );
});

test("a SWIFT code goes with an account, for guests paying from abroad", async () => {
  const saved = validatePayments({
    accounts: [
      {
        bank: "Mandiri",
        number: "160 000 347 4455",
        holder: "Zanclus",
        swift: " bmri idja ",
        address: " Jl. Raya Waisai, Raja Ampat ",
      },
      { bank: "BCA", number: "123 456 7890", holder: "Zanclus", swift: "" },
    ],
  });
  assert.equal(saved.accounts[0].swift, "BMRIIDJA");
  assert.equal(saved.accounts[0].address, "Jl. Raya Waisai, Raja Ampat");
  assert.equal("address" in saved.accounts[1], false);
  assert.equal("swift" in saved.accounts[1], false);
  assert.equal(
    validatePayments({
      accounts: [
        { bank: "B", number: "12345", holder: "Z", swift: "CENAIDJA123" },
      ],
    }).accounts[0].swift,
    "CENAIDJA123",
  );
  for (const swift of ["BMRI", "BMRI1DJA", "BMRIIDJA12"])
    assert.throws(
      () =>
        validatePayments({
          accounts: [{ bank: "B", number: "12345", holder: "Z", swift }],
        }),
      { message: /Kode SWIFT/ },
    );
  // In the transfer email, in both its parts, and on the transfer page.
  const c = structuredClone(defaultContent);
  c.payments = saved;
  for (const [lang, words] of [
    [
      "id",
      /Kode SWIFT <strong[^>]*>BMRIIDJA<\/strong> untuk transfer dari luar negeri/,
    ],
    [
      "en",
      /SWIFT code <strong[^>]*>BMRIIDJA<\/strong> for international transfers/,
    ],
  ]) {
    const booking = sampleBooking("order", { now, method: "transfer", lang });
    const mail = bookingMail("order", { booking, content: c, base });
    assert.match(mail.html, words);
    assert.match(
      mail.text,
      /a\.n\. Zanclus, SWIFT BMRIIDJA, (Alamat bank|Bank address) Jl\. Raya Waisai, Raja Ampat\n/,
    );
    assert.match(mail.html, /Jl\. Raya Waisai, Raja Ampat<\/span><\/p>/);
    assert.doesNotMatch(mail.html, /123 456 7890[\s\S]{0,300}SWIFT/);
  }
  const { statusMarkup } = await import("../src/status-pages.js");
  const page = statusMarkup({
    kind: "transferPending",
    locale: "en",
    accounts: saved.accounts,
  });
  assert.match(page, /<dt>SWIFT code<\/dt><dd>BMRIIDJA<\/dd>/);
  assert.match(
    page,
    /<dt>Bank address<\/dt><dd>Jl\. Raya Waisai, Raja Ampat<\/dd>/,
  );
});

test("an account is complete with its branch and branch code", async () => {
  const saved = validatePayments({
    accounts: [
      {
        bank: "Mandiri",
        number: "160 000 347 4455",
        holder: "PT Zanclus Dive Center",
        branch: " KCP Waisai ",
        branchCode: " 154 02 ",
        swift: "bmriidja",
      },
      { bank: "BCA", number: "123 456 7890", holder: "Zanclus", branch: "" },
    ],
  });
  assert.equal(saved.accounts[0].branch, "KCP Waisai");
  assert.equal(saved.accounts[0].branchCode, "15402");
  assert.equal("branch" in saved.accounts[1], false);
  assert.equal("branchCode" in saved.accounts[1], false);
  for (const branchCode of ["1", "12345678901234", "15402/1"])
    assert.throws(
      () =>
        validatePayments({
          accounts: [{ bank: "B", number: "12345", holder: "Z", branchCode }],
        }),
      { message: /Kode cabang/ },
    );
  // A branch alone is not an account.
  assert.throws(() => validatePayments({ accounts: [{ branch: "Waisai" }] }), {
    message: /Lengkapi nama bank/,
  });
  const c = structuredClone(defaultContent);
  c.payments = saved;
  for (const [lang, html, text] of [
    [
      "id",
      /Cabang <strong[^>]*>KCP Waisai<\/strong> · Kode cabang <strong[^>]*>15402<\/strong>/,
      /a\.n\. PT Zanclus Dive Center, Cabang KCP Waisai, Kode cabang 15402, SWIFT BMRIIDJA\n/,
    ],
    [
      "en",
      /Branch <strong[^>]*>KCP Waisai<\/strong> · Branch code <strong[^>]*>15402<\/strong>/,
      /a\.n\. PT Zanclus Dive Center, Branch KCP Waisai, Branch code 15402, SWIFT BMRIIDJA\n/,
    ],
  ]) {
    const booking = sampleBooking("order", { now, method: "transfer", lang });
    const mail = bookingMail("order", { booking, content: c, base });
    assert.match(mail.html, html);
    assert.match(mail.text, text);
  }
  const { statusMarkup } = await import("../src/status-pages.js");
  const page = statusMarkup({
    kind: "transferPending",
    locale: "id",
    accounts: saved.accounts,
  });
  assert.match(
    page,
    /<strong>160 000 347 4455<\/strong><dl><div><dt>Atas nama<\/dt><dd>PT Zanclus Dive Center<\/dd><\/div><div><dt>Cabang<\/dt><dd>KCP Waisai<\/dd><\/div><div><dt>Kode cabang<\/dt><dd>15402<\/dd><\/div><div><dt>Kode SWIFT<\/dt><dd>BMRIIDJA<\/dd><\/div>/,
  );
  assert.match(
    page,
    /<dt>Negara dan mata uang<\/dt><dd>Indonesia, rupiah \(IDR\)<\/dd>/,
  );
  // The BCA account has no branch, so no empty row.
  assert.doesNotMatch(page, /<dd><\/dd>/);
});

test("guests paying by transfer are pointed to Wise, unless it is off", async () => {
  // Settings saved before Wise was added show it with the default link.
  assert.equal(wiseFor({ transfer: true }), "https://wise.com/send-money/");
  assert.equal(validatePayments({}).wise.enabled, true);
  assert.equal(
    validatePayments({
      wise: { link: " https://wise.com/invite/dic/zanclus " },
    }).wise.link,
    "https://wise.com/invite/dic/zanclus",
  );
  assert.equal(
    validatePayments({ wise: { link: "" } }).wise.link,
    "https://wise.com/send-money/",
  );
  for (const link of [
    "http://wise.com/",
    "https://wise.com.example.org/",
    "https://example.com/?wise.com",
    "javascript:alert(1)",
  ])
    assert.throws(() => validatePayments({ wise: { link } }), {
      message: /Tautan Wise/,
    });
  const off = validatePayments({ wise: { enabled: false } });
  assert.equal(wiseFor(off), null);

  const c = structuredClone(defaultContent);
  c.payments = validatePayments({
    transfer: true,
    accounts: [{ bank: "BCA", number: "123 456 7890", holder: "Zanclus" }],
  });
  for (const [lang, title, amount] of [
    [
      "id",
      "Dari luar negeri? Transfer lewat Wise",
      /tepat Rp\s?[\d.]+, supaya/,
    ],
    ["en", "Paying from abroad? Use Wise", /exactly Rp\s?[\d.]+, so no/],
  ]) {
    const booking = sampleBooking("order", { now, method: "transfer", lang });
    const mail = bookingMail("order", { booking, content: c, base });
    assert.match(mail.html, new RegExp(title.replace("?", "\\?")));
    assert.match(mail.html, amount);
    assert.match(mail.html, /href="https:\/\/wise\.com\/send-money\/"/);
    assert.match(
      mail.text,
      /\n1\. [^\n]+\n2\. [^\n]+\n3\. [^\n]+\n4\. [^\n]+\n/,
    );
    assert.match(mail.text, /https:\/\/wise\.com\/send-money\//);
    // A Midtrans bill has nothing to transfer.
    const online = bookingMail("order", {
      booking: sampleBooking("order", { now, method: "midtrans", lang }),
      content: c,
      base,
    });
    assert.doesNotMatch(online.html, /wise\.com/);
    // Turned off in the admin.
    const quiet = structuredClone(c);
    quiet.payments.wise.enabled = false;
    assert.doesNotMatch(
      bookingMail("order", { booking, content: quiet, base }).html,
      /wise\.com/,
    );
  }
  const { statusMarkup } = await import("../src/status-pages.js");
  const page = statusMarkup({
    kind: "transferPending",
    locale: "en",
    accounts: c.payments.accounts,
    wise: { link: "https://wise.com/send-money/", amount: "IDR 3,600,000" },
  });
  assert.match(page, /Paying from abroad\? Use Wise/);
  assert.match(page, /recipient gets to exactly IDR 3,600,000/);
  assert.match(
    page,
    /<a class="zs-btn" href="https:\/\/wise\.com\/send-money\/"/,
  );
  assert.doesNotMatch(
    statusMarkup({ kind: "transferPending", locale: "en", accounts: [] }),
    /class="zs-wise"/,
  );
});
