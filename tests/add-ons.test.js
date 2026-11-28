import test from "node:test";
import assert from "node:assert/strict";
import {
  addOnItems,
  addOnLimit,
  priceIncludes,
  priceExcludes,
  allPriceGroups,
  defaultPriceList,
  legacyPriceList,
  legacyRentalGroups,
  validatePriceList,
  withPriceList,
} from "../src/price-list.js";
import { priceOrder } from "../src/order-pricing.js";
import { defaultContent, validateContent } from "../src/cms-model.js";
import { visitorLocks } from "../src/developer.js";

const names = (items) => items.map((item) => item.name.id);
const plain = (items) => structuredClone(items).map(({ id, ...item }) => item);
const day = { id: "/ hari", en: "/ day" };
const gear = defaultContent.shop.products;
// The diving price list of 2026 (revision 5).
const diving2026 = [
  "Discovery Dive, 1x selam",
  "Discovery Dive, 2x selam",
  "Discovery Dive, 3x selam",
  "Fun Dive Waigeo",
  "Fun Dive Kri, Mansuar & Arborek, 2x selam",
  "Fun Dive Kri, Mansuar & Arborek, 3x selam",
  "Fun Dive Piaynemo",
];
const prices2026 = [
  1800000, 2000000, 2500000, 2450000, 2700000, 3000000, 4000000,
];

test("diving lists the dives; the computer, cameras and documentation are add-ons", () => {
  assert.deepEqual(names(defaultPriceList.diving), diving2026);
  assert.deepEqual(names(defaultPriceList.extras), [
    "Pemandu selam",
    "Dokumentasi",
  ]);
  // The rental gear is in the Dive Shop, not in the price list.
  for (const group of legacyRentalGroups)
    assert.equal(defaultPriceList[group], undefined);
  assert.equal(
    gear.find((p) => p.id === "sewa-perlengkapan-scuba").name,
    "Perlengkapan scuba",
  );
  const addOns = addOnItems(defaultPriceList, "diving", gear);
  assert.deepEqual(
    addOns.map((item) => [item.group, item.name.id, item.price]),
    [
      ["rentalTools", "Dive computer D4i", 500000],
      ["rentalCamera", "Kamera bawah air TG-5", 650000],
      ["rentalCamera", "Kamera TG-5 + perlengkapan", 1500000],
      ["rentalCamera", "GoPro Hero 11 + housing", 500000],
      ["extras", "Dokumentasi", 500000],
    ],
  );
  assert.deepEqual(addOnItems(defaultPriceList, "snorkeling", gear), []);
  // Without the catalog only the services are left.
  assert.deepEqual(names(addOnItems(defaultPriceList, "diving")), [
    "Dokumentasi",
  ]);
  // Every item has its own id.
  const ids = allPriceGroups.flatMap((group) =>
    defaultPriceList[group].map((item) => item.id),
  );
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => /^[a-z0-9][a-z0-9-]*$/.test(id)));
  assert.deepEqual(validatePriceList(defaultPriceList, gear), defaultPriceList);
  // Rental gear that left the catalog drops out of the add-ons.
  assert.deepEqual(validatePriceList(defaultPriceList).addOns.diving, [
    "extras-dokumentasi",
  ]);
});

// The live site before add-ons: six diving items, rental lists without
// ids, no extras.
const before = () =>
  Object.fromEntries(
    [...allPriceGroups, ...legacyRentalGroups]
      .filter((group) => group !== "extras")
      .map((group) => [group, plain(legacyPriceList[group])]),
  );
const productNamed = (content, name) =>
  content.shop.products.filter((p) => p.name === name);

test("a diving list saved before add-ons moves its gear and documentation", () => {
  const saved = before();
  saved.rentalScuba = saved.rentalScuba.slice(1);
  saved.diving.push(
    {
      name: { id: "Perlengkapan scuba", en: "Scuba equipment" },
      info: { id: "Mask, fins, BCD, regulator, wetsuit", en: "" },
      price: 600000,
      unit: day,
    },
    {
      name: { id: "Tabung + isi ulang", en: "Tank + refill" },
      info: { id: "", en: "" },
      price: 100000,
      unit: { id: "/ tabung", en: "/ tank" },
    },
    {
      name: { id: "Dive computer D4i", en: "Dive computer D4i" },
      info: { id: "", en: "" },
      price: 500000,
      unit: day,
    },
    {
      name: { id: "Dokumentasi", en: "Documentation" },
      info: { id: "Foto & video", en: "" },
      price: 550000,
      unit: day,
    },
  );
  const content = withPriceList({ priceList: saved });
  const list = content.priceList;
  assert.deepEqual(names(list.diving), diving2026);
  // The guide moved to the extras; the owner's own price for
  // documentation is kept.
  assert.deepEqual(
    list.extras.map((item) => [item.id, item.price]),
    [
      ["diving-pemandu-selam", 750000],
      ["extras-dokumentasi", 550000],
    ],
  );
  // The gear became Dive Shop rental products, each once.
  assert.equal(productNamed(content, "Perlengkapan scuba").length, 1);
  assert.equal(productNamed(content, "Tabung + isi ulang").length, 1);
  assert.equal(content.shop.products.length, 18);
  assert.deepEqual(list.addOns, defaultPriceList.addOns);
  // Read again, nothing changes.
  assert.equal(withPriceList(content), content);
  assert.deepEqual(
    validatePriceList(list, content.shop.products).addOns,
    list.addOns,
  );
});

test("items the owner removed are not brought back as add-ons", () => {
  const saved = before();
  saved.rentalCamera = saved.rentalCamera.filter(
    (item) => item.name.id !== "GoPro Hero 11 + housing",
  );
  saved.rentalTank = [];
  saved.diving.push({
    name: { id: "Tabung + isi ulang", en: "" },
    info: { id: "", en: "" },
    price: 90000,
    unit: { id: "/ tabung", en: "" },
  });
  const content = withPriceList({ priceList: saved });
  const list = content.priceList;
  // No documentation in diving, so only the guide is in the extras.
  assert.deepEqual(names(list.extras), ["Pemandu selam"]);
  // The tank becomes rental gear with its own price.
  assert.deepEqual(
    productNamed(content, "Tabung + isi ulang").map((p) => p.rentalPrice),
    [90000],
  );
  assert.equal(productNamed(content, "GoPro Hero 11 + housing").length, 0);
  assert.deepEqual(names(addOnItems(list, "diving", content.shop.products)), [
    "Dive computer D4i",
    "Kamera bawah air TG-5",
    "Kamera TG-5 + perlengkapan",
  ]);
  // Content without any price list gets the defaults and their gear.
  const blank = withPriceList({});
  assert.deepEqual(blank.priceList, structuredClone(defaultPriceList));
  assert.deepEqual(blank.shop.products, gear);
});

test("add-ons are checked against the other lists when saved", () => {
  const list = structuredClone(defaultPriceList);
  // A new item without an id gets one from its list and name.
  list.extras.push({
    name: { id: "Antar jemput mobil", en: "Car pick-up" },
    info: { id: "", en: "" },
    price: 250000,
    unit: { id: "/ trip", en: "/ trip" },
  });
  list.addOns.diving = [
    "extras-antar-jemput-mobil",
    "trip-homestay",
    "diving-discovery-dive",
    "gone",
    "trip-homestay",
  ];
  const saved = validatePriceList(list);
  assert.equal(saved.extras[2].id, "extras-antar-jemput-mobil");
  // Its own packages, unknown ids and repeats drop out.
  assert.deepEqual(saved.addOns.diving, [
    "extras-antar-jemput-mobil",
    "trip-homestay",
  ]);
  list.addOns.trip = Array(addOnLimit + 1).fill("extras-dokumentasi");
  assert.throws(() => validatePriceList(list), /maksimal 16/);
  // Two items given the same id keep the first; the second gets a new one.
  const twins = structuredClone(defaultPriceList);
  twins.extras.push({ ...twins.extras[1] });
  const fixed = validatePriceList(twins);
  assert.deepEqual(
    fixed.extras.map((item) => item.id),
    ["diving-pemandu-selam", "extras-dokumentasi", "extras-dokumentasi-2"],
  );
  // Saving the whole site keeps the add-ons.
  const content = structuredClone(defaultContent);
  content.priceList = list;
  list.addOns.trip = [];
  assert.deepEqual(validateContent(content).priceList.addOns.diving, [
    "extras-antar-jemput-mobil",
    "trip-homestay",
  ]);
});

test("add-ons are paid with a main package, priced from the CMS", () => {
  const content = structuredClone(defaultContent);
  const window = { today: "2030-01-01", last: "2031-01-01" };
  const order = (lines) =>
    priceOrder(
      content,
      {
        activity: "diving",
        lines,
        participants: 2,
        date: "2030-01-05",
      },
      window,
      visitorLocks(null),
    );
  const paid = order([
    { item: 0, itemName: "Discovery Dive, 1x selam", quantity: 2 },
    // Rental gear is known by its id, whatever language the page is in.
    {
      addOn: "shop:sewa-kamera-bawah-air-tg-5",
      itemName: "Underwater camera TG-5",
      quantity: 1,
    },
    { addOn: "extras-dokumentasi", itemName: "Dokumentasi", quantity: 1 },
  ]);
  assert.equal(paid.amount, 2 * 1800000 + 650000 + 500000);
  assert.deepEqual(
    paid.lines.map((line) => [line.id, line.addOn, line.product, line.mode]),
    [
      ["diving-0", false, undefined, undefined],
      [
        "addon-shop-sewa-kamera-bawah-air-tg-5",
        true,
        "sewa-kamera-bawah-air-tg-5",
        "rental",
      ],
      ["addon-extras-dokumentasi", true, undefined, undefined],
    ],
  );
  // The camera is rented on the dive's day, and named in both languages.
  assert.deepEqual(
    [paid.startDate, paid.endDate],
    ["2030-01-05", "2030-01-05"],
  );
  assert.deepEqual(paid.lines[1].name, {
    id: "Kamera bawah air TG-5",
    en: "Underwater camera TG-5",
  });
  // Gear taken off the website is no longer an add-on.
  const camera = content.shop.products.find(
    (p) => p.id === "sewa-kamera-bawah-air-tg-5",
  );
  camera.enabled = false;
  assert.throws(
    () =>
      order([
        { item: 0, itemName: "Discovery Dive, 1x selam", quantity: 1 },
        { addOn: "shop:sewa-kamera-bawah-air-tg-5", itemName: "", quantity: 1 },
      ]),
    /Daftar harga baru saja diperbarui/,
  );
  camera.enabled = true;
  assert.throws(
    () =>
      order([
        { addOn: "extras-dokumentasi", itemName: "Dokumentasi", quantity: 1 },
      ]),
    /bersama minimal satu paket utama/,
  );
  for (const wrong of [
    { addOn: "extras-dokumentasi", itemName: "Foto", quantity: 1 },
    { addOn: "trip-homestay", itemName: "Homestay", quantity: 1 },
  ])
    assert.throws(
      () =>
        order([
          { item: 0, itemName: "Discovery Dive, 1x selam", quantity: 1 },
          wrong,
        ]),
      /Daftar harga baru saja diperbarui/,
    );
  assert.throws(
    () =>
      order([
        { item: 0, itemName: "Discovery Dive, 1x selam", quantity: 1 },
        { addOn: "extras-dokumentasi", itemName: "Dokumentasi", quantity: 1 },
        { addOn: "extras-dokumentasi", itemName: "Dokumentasi", quantity: 1 },
      ]),
    /Pilih minimal satu paket/,
  );
  assert.throws(
    () =>
      order([
        { item: 0, itemName: "Discovery Dive, 1x selam", quantity: 1 },
        { addOn: "extras-dokumentasi", itemName: "Dokumentasi", quantity: 31 },
      ]),
    /1–30/,
  );
});

// The diving list as it was saved before the fun dives: Discovery Dive and
// the dive guide, the guide not yet among the extras or the add-ons.
const oldDiscovery = {
  id: "diving-discovery-dive",
  name: { id: "Discovery Dive", en: "Discovery Dive" },
  info: { id: "2x selam + pemandu", en: "2 dives + guide" },
  price: 1200000,
  unit: { id: "/ orang", en: "/ person" },
};
const beforeFunDives = () => {
  const saved = structuredClone(defaultPriceList);
  delete saved.revision;
  const [guide, ...extras] = saved.extras;
  saved.diving = [structuredClone(oldDiscovery), guide];
  saved.extras = extras;
  saved.addOns.diving = saved.addOns.diving.filter((id) => id !== guide.id);
  return saved;
};

test("a list saved before the fun dives gets the 2026 packages, once", () => {
  const saved = beforeFunDives();
  saved.diving[1].price = 800000;
  saved.diving[1].image = "/assets/photos/diving-card.webp";
  const list = withPriceList({ priceList: saved }).priceList;
  assert.deepEqual(names(list.diving), diving2026);
  assert.deepEqual(
    list.diving.map((item) => item.price),
    prices2026,
  );
  assert.equal(list.diving[3].unit.en, "/ diver");
  // The guide becomes the first extra, with its price, but is not offered
  // beside the packages, which come with a divemaster.
  assert.deepEqual(
    list.extras.map((item) => [item.id, item.price]),
    [
      ["diving-pemandu-selam", 800000],
      ["extras-dokumentasi", 500000],
    ],
  );
  assert.equal(list.addOns.diving.includes("diving-pemandu-selam"), false);
  // An add-on shows no photo, so the package photo is left behind.
  assert.equal("image" in list.extras[0], false);
  assert.equal(list.revision, 5);
  // Saved from the admin, one deleted, it stays deleted.
  const edited = validatePriceList(
    { ...list, diving: list.diving.filter((item) => item.price !== 4000000) },
    gear,
  );
  assert.equal(edited.revision, 5);
  assert.equal(withPriceList({ priceList: edited }).priceList.diving.length, 6);
  // Put back among the diving packages by the owner, it stays there.
  const back = validatePriceList(
    {
      ...list,
      diving: [...list.diving, list.extras[0]],
      extras: list.extras.slice(1),
    },
    gear,
  );
  assert.deepEqual(
    names(withPriceList({ priceList: back }).priceList.diving).slice(-1),
    ["Pemandu selam"],
  );
  // A full list of the owner's own packages keeps only what fits after the
  // seven 2026 packages.
  const full = structuredClone(saved);
  full.diving = Array.from({ length: 7 }, (_, i) => ({
    ...oldDiscovery,
    id: `diving-paket-${i}`,
    name: { id: `Paket ${i}`, en: `Package ${i}` },
  }));
  assert.deepEqual(names(withPriceList({ priceList: full }).priceList.diving), [
    ...diving2026,
    "Paket 0",
  ]);
});

test("a list saved before 2026 gets the new prices and keeps the owner's own", () => {
  // Saved at revision 4: the four old packages, Discovery Dive with the
  // owner's photo, Piaynemo deleted, one package of the owner's own, and the
  // guide and gear offered beside the dives.
  const saved = structuredClone(defaultPriceList);
  saved.revision = 4;
  saved.diving = [
    {
      ...structuredClone(oldDiscovery),
      image: "/api/media/0b9c1a52-7d1e-4a7b-9b2f-3c4d5e6f7a8b",
    },
    {
      id: "diving-fun-dive-waigeo",
      name: { id: "Fun Dive Pesisir Waigeo", en: "Fun Dive Waigeo Coast" },
      info: { id: "1 hari, 2x selam", en: "1 day, 2 dives" },
      price: 2100000,
      unit: { id: "/ penyelam", en: "/ diver" },
      image: "/assets/photos/fan-coral.webp",
    },
    {
      id: "diving-fun-dive-dampier",
      name: {
        id: "Fun Dive Kri, Mansuar & Arborek",
        en: "Fun Dive Kri, Mansuar & Arborek",
      },
      info: { id: "Paket favorit tamu kami", en: "" },
      price: 2700000,
      unit: { id: "/ penyelam", en: "/ diver" },
    },
    {
      id: "diving-night-dive",
      name: { id: "Night Dive", en: "Night Dive" },
      info: { id: "1x selam malam", en: "1 night dive" },
      price: 900000,
      unit: { id: "/ penyelam", en: "/ diver" },
    },
  ];
  saved.addOns.diving = [
    "diving-pemandu-selam",
    "shop:sewa-perlengkapan-scuba",
    "shop:sewa-tabung-isi-ulang",
    ...saved.addOns.diving,
  ];
  const list = withPriceList({ priceList: saved }).priceList;
  assert.equal(list.revision, 5);
  assert.deepEqual(names(list.diving), [...diving2026, "Night Dive"]);
  assert.deepEqual(
    list.diving.map((item) => item.price),
    [...prices2026, 900000],
  );
  const byId = Object.fromEntries(list.diving.map((item) => [item.id, item]));
  // The owner's photo stays, a photo that shipped makes way for the new one.
  assert.equal(
    byId["diving-discovery-dive"].image,
    "/api/media/0b9c1a52-7d1e-4a7b-9b2f-3c4d5e6f7a8b",
  );
  assert.equal(
    byId["diving-fun-dive-waigeo"].image,
    defaultPriceList.diving[3].image,
  );
  assert.equal(
    byId["diving-fun-dive-dampier"].info.id,
    "Raja Ampat bagian tengah, min. 2 penyelam berlisensi",
  );
  assert.equal(byId["diving-night-dive"].price, 900000);
  // What every package includes is no longer offered beside it.
  assert.deepEqual(list.addOns.diving, defaultPriceList.addOns.diving);
  // Once is enough: a list saved since is left as the owner made it.
  const edited = validatePriceList(
    {
      ...list,
      diving: list.diving.map((item, i) =>
        i === 0 ? { ...item, price: 1900000 } : item,
      ),
    },
    gear,
  );
  assert.equal(
    withPriceList({ priceList: edited }).priceList.diving[0].price,
    1900000,
  );
});

test("each diving package shows a photo of the place, once", () => {
  // The defaults: a photo on every diving package, none elsewhere.
  assert.deepEqual(
    defaultPriceList.diving.map((item) => item.image),
    [
      "/assets/photos/gallery-dive.webp",
      "/assets/photos/gallery-dive.webp",
      "/assets/photos/fan-turtle.webp",
      "/assets/photos/fan-coral.webp",
      "/assets/photos/banner-penyu.webp",
      "/assets/photos/ocean-manta.webp",
      "/assets/photos/trip.webp",
    ],
  );
  assert.ok(defaultPriceList.snorkeling.every((item) => !item.image));
  // A list saved with the fun dives (revision 1), Discovery Dive with the
  // owner's own photo, keeps it.
  const saved = structuredClone(defaultPriceList);
  saved.revision = 1;
  saved.diving = [
    {
      ...structuredClone(oldDiscovery),
      image: "/api/media/0b9c1a52-7d1e-4a7b-9b2f-3c4d5e6f7a8b",
    },
  ];
  const list = withPriceList({ priceList: saved }).priceList;
  assert.equal(
    list.diving.find((item) => item.id === "diving-discovery-dive").image,
    "/api/media/0b9c1a52-7d1e-4a7b-9b2f-3c4d5e6f7a8b",
  );
  // A photo the owner removes and saves stays removed.
  const removed = validatePriceList(
    {
      ...list,
      diving: list.diving.map((item, i) =>
        i === 1 ? { ...item, image: "" } : item,
      ),
    },
    gear,
  );
  assert.equal("image" in removed.diving[1], false);
  assert.equal(
    "image" in withPriceList({ priceList: removed }).priceList.diving[1],
    false,
  );
  // Only photos the site can serve are kept.
  assert.throws(
    () =>
      validatePriceList(
        {
          ...list,
          diving: [{ ...list.diving[0], image: "javascript:alert(1)" }],
        },
        gear,
      ),
    /HTTPS atau aset/,
  );
});

test("a package lists what it includes and what it does not", () => {
  const waigeo = defaultPriceList.diving.find(
    (item) => item.id === "diving-fun-dive-waigeo",
  );
  assert.equal(
    waigeo.info.id,
    "2x selam pagi di Friwen Wall & Five Rocks, min. 4 penyelam berlisensi",
  );
  assert.deepEqual(priceIncludes(waigeo, "en"), [
    "Boat and crew",
    "Divemaster",
    "Full dive gear",
    "Coffee, tea, drinking water, snacks & fruit",
    "Dive site fees",
  ]);
  assert.deepEqual(priceExcludes(waigeo, "id"), [
    "Retribusi taman laut Raja Ampat",
    "Tip untuk divemaster dan kru",
    "Pengeluaran pribadi",
    "Asuransi",
  ]);
  // Without English lines, English visitors read the Indonesian ones.
  assert.deepEqual(
    priceIncludes({ includes: { id: ["Divemaster"], en: [] } }, "en"),
    ["Divemaster"],
  );
  assert.deepEqual(
    priceExcludes({ excludes: { id: ["Asuransi"], en: [] } }, "en"),
    ["Asuransi"],
  );
  assert.deepEqual(priceIncludes({}, "id"), []);
  assert.deepEqual(priceExcludes({}, "id"), []);
  const list = defaultPriceList;
  // Saved from the admin: blank lines go, empty lists are not kept, and
  // more than eight lines are refused.
  const kept = validatePriceList(
    {
      ...list,
      diving: list.diving.map((item, i) =>
        i === 0
          ? { ...item, includes: { id: ["  Pemandu ", "", "Foto"], en: [] } }
          : i === 1
            ? {
                ...item,
                includes: { id: [""], en: [""] },
                excludes: { id: [" Tip ", ""], en: [""] },
              }
            : i === 2
              ? { ...item, excludes: { id: [""], en: [] } }
              : item,
      ),
    },
    gear,
  );
  assert.deepEqual(kept.diving[0].includes, {
    id: ["Pemandu", "Foto"],
    en: [],
  });
  assert.equal("includes" in kept.diving[1], false);
  assert.deepEqual(kept.diving[1].excludes, { id: ["Tip"], en: [] });
  assert.equal("excludes" in kept.diving[2], false);
  assert.throws(
    () =>
      validatePriceList(
        {
          ...list,
          diving: [
            { ...list.diving[0], excludes: { id: Array(9).fill("x"), en: [] } },
          ],
        },
        gear,
      ),
    /maksimal 8 baris/,
  );
  assert.throws(
    () =>
      validatePriceList(
        {
          ...list,
          diving: [
            { ...list.diving[0], includes: { id: Array(9).fill("x"), en: [] } },
          ],
        },
        gear,
      ),
    /maksimal 8 baris/,
  );
});
