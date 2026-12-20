let db;
async function connect() {
  const { createClient } =
    await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  db = createClient(
    "https://gumwdeihovltmcfjaacg.supabase.co",
    "sb_publishable_BGAd6K8bQG76Q_uHkEjmcg_sa3H2O4D",
  );
  db.auth.onAuthStateChange((event, s) => {
    if (
      event === "INITIAL_SESSION" ||
      event === "SIGNED_IN" ||
      event === "SIGNED_OUT"
    )
      setTimeout(() => session(s), 0);
  });
}
const $ = (id) => document.getElementById(id),
  defaults = {
    S1: "Breakfast",
    S2: "Baby food",
    S3: "Dry goods",
    S4: "Tins & jars",
    S5: "Milk & meat",
    T1: "Kitchen",
    T2: "Bulk food",
    T3: "Electrical",
    T4: "Personal care",
    T5: "Cleaning",
    T6: "Baby supplies",
    T7: "Camping",
    T8: "Spare",
    A1: "Above totes",
    O1: "Ottoman",
    Other: "Other / pending",
    Kitchen: "Kitchen in use",
    Bathroom: "Bathroom in use",
    Trailer: "Off site",
  };
let locations = Object.assign(Object.create(null), defaults);
const custom = (k) => /^(home|away):/.test(k);
function label(k) {
  if (!k || !locations[k] || locations[k] === k) return k || "";
  if (custom(k)) return locations[k] + (k.startsWith("away:") ? " · Off site" : "");
  return k + " · " + locations[k];
}
function configureLocations(data, labels = {}) {
  locations = Object.assign(Object.create(null), defaults, labels);
  for (const r of data) locations[r.loc] ??= r.loc;
  if (loc !== "All" && !Object.hasOwn(locations, loc)) loc = "All";
  const select = $("lc"), old = select.value;
  select.replaceChildren();
  for (const k of Object.keys(locations)) el("option", label(k), select).value = k;
  if (Object.hasOwn(locations, old)) select.value = old;
}
let targets = [],
  names = {};
let rows = [],
  loc = "All",
  editing = null,
  busy = false,
  allowed = false,
  epoch = 0;

const reserve = () => rows.filter((r) => usable(r, day()));
const has = (pattern) => reserve().some((r) => pattern.test(r.name));
function insight(p, title, body) {
  let a = el("div", "", p);
  a.className = "insight";
  el("strong", title, a);
  el("p", body, a);
}
$("ready").onclick = () => {
  let p = $("readyList");
  p.replaceChildren();
  let water = nutrients("litres");
  insight(
    p,
    "Drinking water: " + water + " L recorded",
    "Illustrative 3 L per person per day for drinking and basic food preparation: " +
      Math.floor(water / 9) +
      " days for three people, before dogs, hygiene or additional cooking needs. Adjust for actual needs.",
  );
  for (let [title, re, advice] of [
    [
      "Shelf-stable protein",
      /tuna|beans|lentils|mackerel|corned beef/i,
      "Include a variety of protein sources.",
    ],
    [
      "Manual tin opener",
      /tin opener|can opener/i,
      "Check that tins can be opened without electricity.",
    ],
    [
      "Lighting",
      /torch|camping lights|lantern/i,
      "Check batteries, charge and working condition.",
    ],
    [
      "Power bank",
      /power bank|power station/i,
      "Check charging options and capacity.",
    ],
    ["First aid kit", /first aid/i, "Check supplies and expiry dates."],
    ["Battery radio", /radio/i, "Consider a battery-powered or wind-up radio."],
    [
      "Dog food",
      /dog food|dog kibble/i,
      "Set a separate reserve for both dogs.",
    ],
    [
      "Baby supplies",
      /nappies/i,
      "Check nappies, wipes and age-appropriate food.",
    ],
    [
      "Cooking equipment",
      /camping cooker/i,
      "Outdoor camping cookers must not be used indoors. Check safe fuel storage and outdoor cooking options.",
    ],
    [
      "Water treatment",
      /water filter|purification/i,
      "Check suitable treatment options and instructions.",
    ],
  ])
    insight(
      p,
      title + " · " + (has(re) ? "Recorded" : "Check / consider"),
      advice,
    );
  insight(
    p,
    "Power outage",
    "Electric heaters and irons require electricity. Never use outdoor gas heaters or cookers indoors. Check smoke and carbon monoxide alarms, warmth, communications and medication needs.",
  );
  $("readyDlg").showModal();
};
$("readyClose").onclick = () => $("readyDlg").close();
$("meals").onclick = () => {
  let p = $("mealList");
  p.replaceChildren();
  for (let [title, ingredients, method] of [
    [
      "Tuna tomato pasta",
      [
        [/tuna/i, "Tuna"],
        [/^Pasta$/i, "Pasta"],
        [/chopped tomatoes|onion garlic sauce/i, "Tomato sauce"],
      ],
      "Requires cooking water and heat.",
    ],
    [
      "Lentil tomato stew",
      [
        [/red lentils/i, "Red lentils"],
        [/chopped tomatoes/i, "Tomatoes"],
        [/basmati rice/i, "Rice"],
      ],
      "Cook lentils and rice thoroughly with safe water.",
    ],
    [
      "Beans on flatbread",
      [
        [/baked beans/i, "Baked beans"],
        [/plain flour|bread flour/i, "Flour"],
        [/vegetable oil|olive oil/i, "Oil"],
      ],
      "Flatbread needs water and a suitable hot pan.",
    ],
    [
      "Mackerel and sweetcorn rice",
      [
        [/mackerel/i, "Mackerel"],
        [/sweetcorn/i, "Sweetcorn"],
        [/basmati rice/i, "Rice"],
      ],
      "Cook rice with safe water; serve with tinned ingredients.",
    ],
    [
      "No-cook tuna and bean bowl",
      [
        [/tuna/i, "Tuna"],
        [
          /red kidney beans|mixed beans in tomato/i,
          "Tinned ready-to-eat beans",
        ],
        [/sweetcorn/i, "Sweetcorn"],
      ],
      "Use only ready-to-eat canned ingredients; check labels.",
    ],
    [
      "Porridge with dried fruit",
      [
        [/porridge/i, "Porridge"],
        [/dried mango|cranberries|sultanas/i, "Dried fruit"],
        [/UHT milk/i, "Milk"],
      ],
      "Prepare according to packet instructions.",
    ],
  ]) {
    let first = reserve()
      .filter((r) => ingredients.some(([re]) => re.test(r.name)))
      .sort(order)[0];
    const mealName = title;
    if (first) title += " · use first: " + describe(first);
    let missing = ingredients.filter(([re]) => !has(re)).map((x) => x[1]);
    insight(
      p,
      title,
      (missing.length
        ? "Not recorded: " + missing.join(", ")
        : "All core ingredients recorded") +
        ". " +
        method,
    );
    btn(p, "Plan this meal", () => {
      const date = prompt("Serve on (YYYY-MM-DD)", day());
      if (!date) return;
      if (date.length !== 10 || !end(date)) return alert("Enter a valid date");
      $("mealDlg").close();
      savePlan(
        {
          ...settings,
          meals: [...(settings.meals || []), { name: mealName, date }],
        },
        version,
      );
    });
  }
  $("mealDlg").showModal();
};
$("mealClose").onclick = () => $("mealDlg").close();

function el(tag, t, p) {
  let e = document.createElement(tag);
  e.textContent = t;
  p.append(e);
  return e;
}
function btn(p, t, f) {
  let b = el("button", t, p);
  b.onclick = f;
  return b;
}
function status(t) {
  $("status").textContent = t;
}
function check(r) {
  if (r.error) throw Error(r.error.message);
  return r.data;
}
function choose(l) {
  view = "";
  $("search").value = "";
  loc = l;
  render();
}
function render() {
  for (let [id, keys] of [
    ["shelves", ["S1", "S2", "S3", "S4", "S5"]],
    ["totes", ["T1", "T3", "T6", "T2", "T4", "T7", "T5", "T8"]],
    ["other", Object.keys(locations).filter((k) => !/^(S[1-5]|T[1-8])$/.test(k))],
  ]) {
    let p = $(id);
    p.replaceChildren();
    for (let k of keys) {
      let b = btn(p, "", () => {
        choose(k);
        focusResults();
      });
      if (id === "other") {
        b.textContent = label(k);
      } else {
        el("span", k, b).className = "loccode";
        el("span", locations[k], b).className = "locname";
        el(
          "span",
          rows.filter((r) => r.loc === k && (r.q === null || r.q > 0)).length +
            " batches",
          b,
        ).className = "loccount";
      }
      b.setAttribute("aria-pressed", String(k === loc));
      if (k === loc) b.className = "active";
      if (id === "totes") {
        let pos = {
          T1: [1, 2],
          T2: [1, 3],
          T3: [2, 1],
          T4: [2, 2],
          T5: [2, 3],
          T6: [3, 1],
          T7: [3, 2],
          T8: [3, 3],
        }[k];
        b.style.gridColumn = pos[0];
        b.style.gridRow = pos[1];
      }
    }
  }
  draw();
}
async function session(s) {
  if (!navigator.onLine) return;
  if (s && s.user.id === account && allowed && !snapshot) return;
  if (account !== s?.user.id) {
    if (account) {
      localStorage.removeItem(cacheKey);
      localStorage.removeItem(cacheKey + ":owner");
    }
    settings = {};
    targets = [];
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    account = s?.user.id;
  }
  snapshot = false;
  document.body.classList.remove("disconnected");
  $("offlineView").hidden = true;
  let e = ++epoch;
  allowed = false;
  rows = [];
  $("app").hidden = true;
  $("login").hidden = !!s;
  if (!s) {
    status("Sign in to your household inventory.");
    return;
  }
  try {
    let m = check(
      await db
        .from("household_members")
        .select("user_id")
        .eq("user_id", s.user.id)
        .maybeSingle(),
    );
    if (e !== epoch) return;
    if (!m) throw Error("This account is not authorised.");
    restore(account);
    allowed = true;
    await load();
    if (e === epoch && navigator.onLine) {
      $("app").hidden = false;
      if (operation) await submit(cancelling);
    }
  } catch (err) {
    if (e !== epoch) return;
    allowed = false;

    status(err.message);
    $("login").hidden = false;
  }
}
async function action(fn) {
  if (!navigator.onLine) {
    alert("This action requires a connection.");
    return;
  }
  if (busy || saving || !allowed)
    return alert("Wait for the current operation to finish and retry.");
  busy = true;
  try {
    await fn();
    await load();
  } catch (e) {
    try {
      await load();
    } catch {}
    alert("Change not confirmed. Refresh before retrying. " + e.message);
    status("Change not confirmed: " + e.message);
  } finally {
    busy = false;
    render();
  }
}
let moving = null;
function customAdjust(r, earlier) {
  let v = prompt(
    "Enter signed quantity, e.g. -6 to remove or 6 to add to this expiry batch",
  );
  if (v === null) return;
  let n = Number(v);
  if (!Number.isFinite(n) || !n) {
    status("Invalid quantity");
    return;
  }
  adjust(r, n, earlier);
}
function move(r) {
  moving = r;
  $("moveName").textContent =
    r.name + " · " + label(r.loc) + " · " + r.q + " " + r.unit;
  $("moveQty").value = 1;
  $("moveQty").max = r.q;
  $("moveLoc").replaceChildren();
  for (let k in locations)
    if (k !== r.loc) {
      let o = el("option", label(k), $("moveLoc"));
      o.value = k;
    }
  $("moveDlg").showModal();
}
$("moveCancel").onclick = () => $("moveDlg").close();
$("moveForm").onsubmit = (e) => {
  e.preventDefault();
  let r = moving,
    q = Number($("moveQty").value),
    l = $("moveLoc").value;
  $("moveDlg").close();
  if (basket.has(r.id))
    return alert("Remove the existing basket line before staging a transfer.");
  if (q > r.q || q <= 0 || !l) return alert("Invalid transfer");
  if (
    rows.some((x) => key(x) === key(r) && x.q > 0 && order(x, r) < 0) &&
    !confirm("An earlier batch exists. Transfer this actual batch?")
  )
    return;
  stage(r, { id: r.id, revision: r.revision, q, to: l });
};
async function planner() {
  targets = await readAll("stock_targets", "name");
  let p = $("planList");
  p.replaceChildren();
  for (let t of targets) {
    let total = rows
      .filter((r) => key(r) === key(t) && usable(r, day()))
      .reduce((a, r) => a + Number(r.q || 0), 0);
    let a = el("article", "", p);
    el("strong", t.name, a);
    el(
      "p",
      `${total} ${t.unit} · ${Math.floor(total / t.daily)} days remaining · ${t.days} day target`,
      a,
    );
    el(
      "p",
      "Shopping list: " +
        Math.max(0, Math.ceil(t.daily * t.days - total)) +
        " " +
        t.unit,
      a,
    );
    btn(a, "Remove target", async () => {
      try {
        check(
          await db
            .from("stock_targets")
            .delete()
            .eq("name", t.name)
            .eq("unit", t.unit),
        );
        await planner();
        await load();
      } catch (e) {
        status(e.message);
      }
    });
  }
}
$("plan").onclick = async () => {
  try {
    let p = $("planProduct");
    p.replaceChildren();
    for (let key of [
      ...new Set(rows.map((r) => JSON.stringify([r.name, r.unit]))),
    ].sort()) {
      let [n, u] = JSON.parse(key);
      let o = el("option", n + " · " + u, p);
      o.value = key;
    }
    await planner();
    $("planDlg").showModal();
  } catch (e) {
    status(e.message);
  }
};
$("planClose").onclick = () => $("planDlg").close();
$("planForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    let [name, unit] = JSON.parse($("planProduct").value);
    check(
      await db.from("stock_targets").upsert({
        name,
        unit,
        daily: Number($("daily").value),
        days: Number($("days").value),
      }),
    );
    await planner();
    await load();
  } catch (e) {
    status(e.message);
  }
};
const photoKey = "prep-room-product-photos-v6";
let photos = {};
try {
  photos = JSON.parse(localStorage.getItem(photoKey) || "{}");
} catch {}
let photoEditing = false;
function productVisual(a, r) {
  if (photos[r.name]) {
    let v = el("span", "", a);
    v.className = "productvisual";
    let im = document.createElement("img");
    im.src = photos[r.name];
    im.alt = r.name;
    im.onerror = () => v.remove();
    v.append(im);
  }
  if (!photoEditing) return;
  let b = btn(a, "Photo", () => {
    let f = document.createElement("input");
    f.type = "file";
    f.accept = "image/*";
    f.onchange = () => {
      let file = f.files[0];
      if (!file) return;
      let reader = new FileReader();
      reader.onload = () => {
        let im = new Image();
        im.onload = () => {
          let c = document.createElement("canvas");
          let scale = Math.min(1, 240 / Math.max(im.width, im.height));
          c.width = Math.max(1, im.width * scale);
          c.height = Math.max(1, im.height * scale);
          c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
          let next = { ...photos, [r.name]: c.toDataURL("image/jpeg", 0.75) };
          try {
            localStorage.setItem(photoKey, JSON.stringify(next));
            photos = next;
            render();
          } catch {
            status("Photo storage full");
          }
        };
        im.src = reader.result;
      };
      reader.readAsDataURL(file);
    };
    f.click();
  });
  b.style.float = "right";
  b.title = "Add your own product photo (this device only)";
}
$("visualToggle").onclick = () => {
  photoEditing = !photoEditing;
  $("visualToggle").textContent =
    "Photo editing: " + (photoEditing ? "on" : "off");
  render();
};
const familyDefaults = [
  ["Charles", "👨🏾", "Adult"],
  ["Victoria", "🤰🏻", "Expectant mother"],
  ["Aurora", "👧🏽", "Toddler"],
  ["Baby", "👶", "Expected — not counted yet"],
  ["Shredder", "🐕", "Male dog · 5 years"],
  ["Youngest dog", "🐕", "Female dog · 18 months"],
];
$("familyOpen").onclick = () => {
  let values = {};
  try {
    values = JSON.parse(localStorage.getItem("prep-family-v6") || "{}");
  } catch {}
  let grid = $("familyGrid");
  grid.replaceChildren();
  function total() {
    let known = familyDefaults
      .filter((_, i) => i !== 3)
      .map(([n]) => values[n])
      .filter((v) => v !== undefined && v !== "" && Number(v) >= 0);
    $("familyTotal").textContent =
      known.length === 5
        ? "Recorded daily drinking water: " +
          known.reduce((a, v) => a + Number(v), 0) +
          " L (excludes cooking and hygiene)"
        : "Complete the five current household members’ water amounts to calculate total.";
  }
  for (let [n, emoji, desc] of familyDefaults) {
    let card = el("div", "", grid);
    card.className = "familycard";
    el("span", emoji, card).className = "avatar";
    el("strong", n, card);
    el("p", desc, card);
    let l = el("label", "Daily drinking water (L)", card);
    let inp = document.createElement("input");
    inp.type = "number";
    inp.min = 0;
    inp.step = "any";
    inp.value = values[n] ?? "";
    l.append(inp);
    inp.oninput = () => {
      values[n] = inp.value;
      try {
        localStorage.setItem("prep-family-v6", JSON.stringify(values));
      } catch {}
      total();
    };
  }
  total();
  $("familyDlg").showModal();
};
$("familyClose").onclick = () => $("familyDlg").close();
function power6() {
  let [b, s, h, l] = ["bat6", "solar6", "sun6", "load6"].map((id) =>
    Number($(id).value),
  );
  let usable = b * 0.85,
    gen = s * h * 0.75;
  $("powerResult").textContent = [b, s, h, l].some(
    (v) => !Number.isFinite(v) || v < 0,
  )
    ? "Enter valid amounts"
    : `Usable: ${usable.toFixed(0)} Wh · Solar/day: ${gen.toFixed(0)} Wh · Without solar: ${l ? (usable / l).toFixed(1) + " days" : "no load"} · With solar: ${l > gen ? (usable / (l - gen)).toFixed(1) + " days" : "potentially balanced (not guaranteed)"}`;
}
$("powerOpen").onclick = () => {
  power6();
  $("powerDlg").showModal();
};
$("powerClose").onclick = () => $("powerDlg").close();
for (let id of ["bat6", "solar6", "sun6", "load6"]) $(id).oninput = power6;
$("loginForm").onsubmit = async (e) => {
  e.preventDefault();
  status("Signing in…");
  let r = await db.auth.signInWithPassword({
    email: $("email").value,
    password: $("password").value,
  });
  $("password").value = "";
  if (r.error) status(r.error.message);
};
$("logout").onclick = async () => {
  localStorage.removeItem(cacheKey);
  localStorage.removeItem(cacheKey + ":owner");
  try {
    await navigator.locks.request(stateKey(account), () => {
      const key = stateKey(account),
        stored = JSON.parse(localStorage.getItem(key));
      if (!stored?.items.length) localStorage.removeItem(key);
      else
        localStorage.setItem(
          key,
          JSON.stringify({ ...stored, rows: [], locationLabels: undefined, tag: crypto.randomUUID() }),
        );
    });
  } catch (e) {
    alert(
      "Could not clear inventory cache. Pending changes remain on this device. " +
        e.message,
    );
  }
  await db.auth.signOut();
};
$("refresh").onclick = () => action(async () => {});
$("search").oninput = render;
$("all").onclick = () => choose("All");
$("add").onclick = () => edit();
$("cancel").onclick = () => $("dlg").close();
$("closeHist").onclick = () => $("hist").close();
$("history").onclick = async () => {
  try {
    let people = check(await db.rpc("member_names"));
    names = Object.fromEntries(people.map((x) => [x.user_id, x.display_name]));
    let h = check(
      await db
        .from("stock_history")
        .select("*")
        .order("id", { ascending: false })
        .limit(50),
    );
    let p = $("histList");
    p.replaceChildren();
    for (let r of h)
      el(
        "p",
        `${new Date(r.changed_at).toLocaleString()} · ${names[r.actor] || r.actor || "System"} · ${r.operation} · ${(r.after_row || r.before_row)?.name || ""} · ${r.before_row?.q ?? "—"} → ${r.after_row?.q ?? "—"}`,
        p,
      );
    if (!h.length) el("p", "No changes yet.", p);
    $("hist").showModal();
  } catch (e) {
    status(e.message);
  }
};
$("export").onclick = () => {
  let a = document.createElement("a");
  let u = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          {
            version: 8,
            stamp: new Date(),
            rows,
            targets,
            settings,
            photos,
            waterNotes: localStorage.getItem("prep-family-v6"),
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
  );
  a.href = u;
  a.download = "prep-room-backup.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
};
setInterval(() => {
  if (
    allowed &&
    !busy &&
    !saving &&
    navigator.onLine &&
    !counting &&
    !document.activeElement.closest("#list") &&
    !document.querySelector("dialog[open]") &&
    !$("moveDlg").open &&
    !$("planDlg").open &&
    !document.hidden
  )
    load().catch((e) => status(e.message));
}, 15000);

$("offlineSave").onclick = async () => {
  if (!allowed || busy || saving || !navigator.onLine) return;
  if (
    !confirm(
      "Save a readable private inventory copy on this device? Anyone with this browser profile can view and queue stock changes. Sign out to remove offline access. Pending lines remain locally.",
    )
  )
    return;
  try {
    await persist(new Map(basket), operation, cancelling);
    localStorage.setItem(cacheKey + ":owner", account);
    status("Offline inventory enabled on this device.");
  } catch (e) {
    status("Could not save offline copy: " + e.message);
  }
};
function waterCalc() {
  let w = Number($("waterStock").value),
    d = Number($("waterDaily").value),
    t = Number($("resDays").value);
  $("waterResult").textContent =
    d > 0 && w >= 0
      ? `${(w / d).toFixed(1)} days of water · ${Math.max(0, t * d - w).toFixed(1)} L additional for target`
      : "Enter valid quantities";
}
import {
  key,
  norm,
  qty,
  day,
  end,
  due,
  active,
  order,
  groups,
  change,
  same,
  total,
  dashboard,
  usable,
  locationUpdate,
} from "./model.mjs";
let account,
  settings = {},
  version,
  view = "",
  counting = false,
  sequence = 0;
const basket = new Map(),
  expanded = new Set();
const describe = (r) =>
  [
    r.name,
    (r.q ?? "?") + " " + r.unit,
    label(r.loc),
    r.date
      ? (r.details?.kind || "Unspecified") +
        " " +
        r.date +
        (r.date.length === 7 ? " (through " + end(r.date) + ")" : "")
      : "Undated",
  ].join(" · ");
const horizon = () => day(Number(settings.warning ?? 90));
async function readAll(table, column) {
  const out = [];
  for (;;) {
    const page = check(
      await db
        .from(table)
        .select("*")
        .order(column)
        .range(out.length, out.length + 499),
    );
    if (!page.length) return out;
    out.push(...page);
  }
}
async function load() {
  const ticket = ++sequence,
    e = epoch;
  const [data, goals, plan] = await Promise.all([
    readAll("inventory", "id"),
    readAll("stock_targets", "name"),
    db.from("prep_plan").select("*").single().then(check),
  ]);
  if (ticket !== sequence || e !== epoch || !allowed) return;
  if (data.some((r) => r.revision == null))
    throw Error("V8 database migration required");
  configureLocations(data, plan.settings.locationLabels);
  settings = plan.settings;
  version = plan.revision;
  rows = data;
  stamp = new Date().toLocaleString();
  const saved = localStorage.getItem(cacheKey + ":owner") === account
    ? JSON.parse(localStorage.getItem(stateKey(account)) || "null") : null;
  if (
    localStorage.getItem(cacheKey + ":owner") === account &&
    !saving &&
    (JSON.stringify(saved?.rows) !== JSON.stringify(rows) ||
      JSON.stringify(saved?.locationLabels) !== JSON.stringify(settings.locationLabels))
  ) {
    try {
      await persist(new Map(basket), operation, cancelling);
    } catch (e) {
      syncMessage = e.message;
    }
  }
  targets = goals;
  $("guide").open ||= !version && !rows.length;
  render();
  status(
    "Online · " + rows.length + " records · " + new Date().toLocaleTimeString(),
  );
}
function panel(title) {
  $("title").textContent = title;
  $("body").replaceChildren();
  $("panel").showModal();
  return $("body");
}
$("dismiss").onclick = () => $("panel").close();
function jump(label) {
  view = label;
  loc = "All";
  $("search").value = "";
  render();
  focusResults();
}
function focusResults() {
  $("heading").focus({ preventScroll: true });
  $("heading").scrollIntoView({ block: "start" });
}
$("backOverview").onclick = () => {
  const previous = view;
  choose("All");
  const cards = [...$("overview").querySelectorAll("button")];
  const target = cards.find((b) => b.dataset.metric === previous) || cards[0];
  target?.focus({ preventScroll: true });
  $("overview").scrollIntoView({ block: "start" });
};
$("clearFilter").onclick = () => {
  choose("All");
  focusResults();
};
function metricInfo() {
  const days = Number(settings.warning ?? 90);
  const interval = days === 0 ? "today" : "within " + days + (days === 1 ? " day" : " days");
  return {
    "Total products": "All locations, including off-site stock. Batches with the same product name and unit count once.",
    "Reserve products": "Confirmed positive quantities in home reserves, including undated batches. Excludes past dates, unknown quantities, in-use and off-site stock.",
    "Undated batches": "These batches have no date recorded. Check the label and use Edit to add a date if applicable.",
    Expired: "Batches with dates before today. Check the date type on each label.",
    "Expiring soon": "Batches dated today through " + horizon() + " inclusive. Month-only dates count through the last day of the month.",
    "Low stock": "Products below their home reserve target, or at or below " + (settings.minimum ?? 1) + " units across locations when no target is set. Includes depleted products.",
    "Unknown quantities": "Enter the actual quantity for each batch, tap Stage count, then confirm in Review basket.",
    "Maintenance due": "Items overdue for service or due " + interval + ".",
    "All expiry alerts": "Past dates and batches due " + interval + ".",
  };
}
$("stars").onclick = () => jump("Favourites");
$("archive").onclick = () => jump("Archive");
$("expiry").onclick = () => jump("All expiry alerts");
$("count").onclick = () => {
  counting = !counting;
  render();
};
const stars = () => settings.stars || [];
function draw() {
  const stats = dashboard(
    rows,
    targets,
    day(),
    horizon(),
    Number(settings.minimum ?? 1),
  );
  $("overview").replaceChildren();
  for (const [label, set] of Object.entries(stats)) {
    const b = btn($("overview"), "", () => jump(label));
    b.className = "metric";
    b.dataset.metric = label;
    b.setAttribute("aria-pressed", String(view === label));
    el("strong", set.length, b);
    el("span", label, b);
    if (label === "Expiring soon" || label === "Maintenance due")
      el("small", (label === "Maintenance due" ? "Overdue or " : "") +
        "within " + (settings.warning ?? 90) + " days", b);
    el("small", "View details →", b).className = "metricLink";
  }
  $("manageLocations").disabled = !allowed || snapshot || !navigator.onLine;
  $("count").textContent = counting ? "Finish counting" : "Physical count";
  $("count").setAttribute("aria-pressed", counting);
  $("expiry").textContent =
    "Expiry alerts · " + (settings.warning ?? 90) + " days";
  feedback();
  const list = $("list");
  list.replaceChildren();
  const search = norm($("search").value);
  let result = stats[view]?.flat() ?? rows.filter(active);
  if (view === "Archive") result = rows.filter((r) => !active(r));
  if (view === "Favourites")
    result = result.filter((r) => stars().includes(key(r)));
  if (view === "All expiry alerts")
    result = [...stats.Expired, ...stats["Expiring soon"]];
  result = result.filter(
    (r) =>
      (loc === "All" || r.loc === loc) &&
      [r.name, r.details?.barcode].some((s) => norm(s).includes(search)),
  );
  $("heading").textContent =
    view || (loc === "All" ? "All stock" : label(loc));
  const help = metricInfo()[view];
  $("resultsInfo").hidden = !help;
  if (help) {
    const products = ["Total products", "Reserve products", "Low stock"].includes(view);
    const n = products ? groups(result).length : result.length;
    const unit = products ? (n === 1 ? "product" : "products") : (n === 1 ? "batch" : "batches");
    $("heading").textContent = view + " · " + n + " " + unit;
    $("criteria").textContent = help;
  }
  if (!result.length) el("p", search ? "No matches for this search." :
    help ? "No matching stock right now." : "No matching records.", list);
  const all = new Map(
    groups(rows.filter((r) => r.q > 0)).map((g) => [key(g[0]), g[0]]),
  );
  for (const g of groups(result)) {
    const r = g[0],
      id = key(r),
      first = all.get(id);
    const card = el("article", "", list),
      detail = el("details", "", card);
    detail.open = expanded.has(id) || counting || !!view;
    detail.ontoggle = () => {
      if (!detail.isConnected) return;
      if (detail.open) expanded.add(id);
      else expanded.delete(id);
    };
    const head = el("summary", "", detail);
    el("strong", r.name, head);
    el(
      "div",
      (g.every((x) => x.q === null)
        ? "Quantity unknown"
        : total(g) + " " + r.unit +
          (g.some((x) => x.q === null) ? " + unknown" : "")) +
        " · " +
        g.length +
        " batch" +
        (g.length === 1 ? "" : "es"),
      head,
    );
    if (first)
      el(
        "small",
        "First across stores · " +
          label(first.loc) +
          " · " +
          (first.date || "undated"),
        head,
      );
    productVisual(card, r);
    const actions = el("div", "", card);
    actions.className = "row";
    const fav = stars().includes(id);
    if (!snapshot)
      btn(actions, fav ? "★ Favourite" : "☆ Favourite", () =>
        savePlan(
          {
            ...settings,
            stars: fav ? stars().filter((x) => x !== id) : [...stars(), id],
          },
          version,
        ),
      ).setAttribute("aria-pressed", fav);
    if (first && g.includes(first) && !counting)
      btn(actions, "Use first −1", () => {
        const next = g.find(
          (x) => (basket.has(x.id) ? projected(basket.get(x.id)) : x.q) > 0,
        );
        if (!next) return alert("No units remain in this selection");
        const prior = rows.find(
          (x) =>
            key(x) === id &&
            (basket.has(x.id) ? projected(basket.get(x.id)) : x.q) > 0 &&
            order(x, next) < 0,
        );
        if (prior)
          return alert(
            "Earlier stock outside this view: " +
              describe(prior) +
              ". Expand to override.",
          );
        adjust(next, -1);
      });
    for (const x of g) {
      const line = el("section", "", detail);
      el("strong", "Confirmed · " + describe(x), line);
      if (basket.has(x.id))
        el(
          "p",
          "Pending · " + projected(basket.get(x.id)) + " " + x.unit,
          line,
        ).className = "warn";
      const m = x.details || {};
      el(
        "p",
        [
          x.note,
          "Pack × " + x.pack,
          m.barcode,
          m.opened && "Opened " + m.opened,
          m.service && "Service " + m.service,
          m.made && "Homemade " + m.made,
          m.energy && m.energy + " kcal/unit",
          m.protein && m.protein + " g protein/unit",
          m.litres && m.litres + " L/unit",
        ]
          .filter(Boolean)
          .join(" · "),
        line,
      );
      if (due(x) && due(x) < day())
        el(
          "p",
          m.kind === "Use by"
            ? "Past use-by · do not eat"
            : "Past date · check label",
          line,
        ).className = "warn";
      const earlier = first && order(first, x) < 0;
      if (earlier)
        el("p", "Earlier batch · " + describe(first), line).className = "warn";
      const c = el("div", "", line);
      c.className = "row";
      if (counting || x.q === null) {
        const input = el("input", "", c);
        input.type = "number";
        input.min = 0;
        input.step = "any";
        input.dataset.batch = String(x.id);
        input.placeholder = "Units counted";
        input.setAttribute("aria-label", "Count " + describe(x));
        btn(c, "Stage count", () =>
          adjust(x, input.valueAsNumber, false, true),
        );
      } else {
        for (const n of [-1, 1, ...(x.pack > 1 ? [-x.pack, +x.pack] : [])])
          btn(c, (n > 0 ? "+" : "") + n, () => adjust(x, n, earlier));
        btn(c, "Custom ±", () => customAdjust(x, earlier));
      }
      if (x.q > 0) btn(c, "Transfer", () => move(x));
      if (snapshot) continue;
      btn(c, "Edit", () => edit(x));
      btn(c, "Restock", () =>
        edit({
          ...x,
          id: null,
          q: 1,
          date: null,
          details: { ...m, opened: "", made: "", service: "" },
        }),
      );
    }
  }
}
import { stateKey, save, payload, projected, stale, transferSelection } from "./pending.mjs";
let tag = null,
  operation = null,
  cancelling = false,
  snapshot = false,
  stamp = "",
  syncMessage = "",
  saving = false;
function restore(owner) {
  const saved = JSON.parse(localStorage.getItem(stateKey(owner)));
  basket.clear();
  for (const item of saved?.items || []) basket.set(item.r.id, item);
  tag = saved?.tag ?? null;
  operation = saved?.operation ?? null;
  cancelling = !!saved?.cancelling;
  stamp = saved?.stamp || "";
  syncMessage = "";
  return saved;
}
async function persist(next, id = null, cancel = false) {
  const owner = account;
  const newTag = await save(owner, tag, {
    items: [...next.values()],
    operation: id,
    cancelling: cancel,
    stamp,
    locationLabels: settings.locationLabels,
    rows,
  });
  if (account !== owner)
    throw Error(
      "Account changed. Reopen the original account to check the saved basket.",
    );
  tag = newTag;
  operation = id;
  cancelling = cancel;
  basket.clear();
  for (const [k, v] of next) basket.set(k, v);
}
function feedback() {
  $("review").textContent = "Review basket (" + basket.size + ")";
  $("sync").textContent = [
    snapshot
      ? "Offline copy · " + stamp
      : allowed && navigator.onLine
        ? "Online"
        : "Disconnected",
    saving
      ? "Saving…"
      : busy
        ? "Working…"
        : operation
          ? cancelling
            ? "Cancellation pending"
            : "Awaiting receipt"
          : basket.size
            ? "Draft · review to sync"
            : "No pending changes",
    syncMessage,
  ]
    .filter(Boolean)
    .join(" · ");
  $("feedback").textContent = [...basket.values()]
    .map(
      (item) =>
        item.r.name +
        " " +
        label(item.r.loc) +
        " → " +
        projected(item) +
        (item.patch.to ? " · " + item.patch.q + " to " + label(item.patch.to) : ""),
    )
    .join(" / ");
}
function localMode() {
  const owner = localStorage.getItem(cacheKey + ":owner");
  if (!owner) return showOffline();
  const saved = restore(owner);
  if (!saved?.rows?.length && !saved?.items?.length && !saved?.locationLabels) return showOffline();
  account = owner;
  rows = saved.rows;
  allowed = false;
  snapshot = true;
  epoch++;
  settings = { locationLabels: saved.locationLabels };
  configureLocations(rows, saved.locationLabels);
  targets = [];
  $("offlineView").hidden = true;
  $("login").hidden = true;
  $("app").hidden = false;
  document.body.classList.add("disconnected");
  render();
  status(
    "Offline · last confirmed inventory " +
      stamp +
      ". Pending changes require online sign-in.",
  );
}
async function stage(r, patch) {
  if (busy || saving || operation)
    return alert("Finish or cancel the current submission before editing.");
  if (!account || (!snapshot && !allowed)) return;
  const next = new Map(basket);
  if (!patch || (!patch.to && patch.q === r.q)) next.delete(r.id);
  else next.set(r.id, { r, patch });
  return saveDraft(next, new Set([r.id]));
}
async function saveDraft(next, changedIds) {
  saving = true;
  feedback();
  try {
    if (next.size > 500)
      throw Error("Confirm the first 500 batches before adding more");
    await persist(next);
    localStorage.setItem(cacheKey + ":owner", account);
    syncMessage = "";
    const counts = new Map(
      [...$("list").querySelectorAll("input[data-batch]")].map((input) => [
        input.dataset.batch,
        input.value,
      ]),
    );
    render();
    const changed = new Set([...changedIds].map(String));
    for (const input of $("list").querySelectorAll("input[data-batch]")) {
      if (!changed.has(input.dataset.batch))
        input.value = counts.get(input.dataset.batch) ?? "";
    }
    saving = false;
    feedback();
    if ($("panel").open) $("review").click();
  } catch (e) {
    syncMessage = "Check saved basket · " + e.message;
    alert("Check the basket before continuing. " + e.message);
  } finally {
    saving = false;
    feedback();
  }
}
function adjust(r, n, earlier, count = false) {
  const old = basket.get(r.id);
  if (old?.patch.to)
    return alert("Remove the transfer before adjusting this batch.");
  if (old && stale(old, rows))
    return alert("Review the conflicting batch first.");
  try {
    const patch = change(r, n, count, old?.patch.q ?? r.q);
    if (
      !count &&
      n < 0 &&
      (earlier || (due(r) && due(r) < day())) &&
      !confirm(
        "Earlier or past-date stock. Record actual removal from " +
          describe(r) +
          "? Never eat past use-by.",
      )
    )
      return;
    return stage(r, patch);
  } catch (e) {
    alert(e.message);
  }
}
const apply = async (changes) => check(await db.rpc("prep_apply", { changes }));
async function submit(cancel = false) {
  if (saving || busy || !basket.size) return;
  const owner = account;
  busy = true;
  feedback();
  $("panel").close();
  try {
    // Freeze the exact payload before the first network request. A retry or
    // cancellation always reuses it, even if the live revisions now differ.
    if (!operation || cancel)
      await persist(new Map(basket), operation || crypto.randomUUID(), cancel);
    if (!snapshot) localStorage.setItem(cacheKey + ":owner", account);
    feedback();
    if (!navigator.onLine || !allowed || snapshot) {
      syncMessage = "Queued for reconnect";
      return;
    }
    const request = payload(owner, operation, basket, cancelling);
    const call = db.rpc("prep_submit", request);
    const result = check(
      await (call.abortSignal && AbortSignal.timeout
        ? call.abortSignal(AbortSignal.timeout(30000))
        : call),
    );
    if (owner !== account) return;
    if (!["applied", "cancelled"].includes(result))
      throw Error("Missing server receipt");
    if (result === "applied") {
      await persist(new Map());
      syncMessage =
        "Server confirmed" + (request.p_cancel ? " before cancellation" : "");
    } else {
      await persist(new Map(basket));
      syncMessage = "Submission cancelled · draft retained for review";
    }
    try {
      await load();
    } catch {
      syncMessage += " · refresh inventory before editing";
    }
  } catch (e) {
    if (owner !== account) return;
    syncMessage = "Unconfirmed · " + e.message;
    if (allowed && navigator.onLine) {
      try {
        await load();
      } catch {}
    }
  } finally {
    busy = false;
    feedback();
  }
}
$("review").onclick = () => {
  const p = panel("Review stock changes");
  el("p", $("sync").textContent, p);
  let conflict = false;
  for (const item of basket.values()) {
    const { r, patch } = item;
    const current = rows.find((x) => x.id === r.id);
    const changed = stale(item, rows);
    conflict ||= changed;
    el("p", "Original · " + describe(r), p);
    el(
      "strong",
      "Pending · " +
        projected(item) +
        " " +
        r.unit +
        " at " +
        label(r.loc) +
        (patch.to
          ? " · move " + patch.q + " to " + label(patch.to)
          : patch.q === 0
            ? " · archive"
            : ""),
      p,
    );
    if (changed)
      el(
        "p",
        "Revision changed · " +
          (current ? describe(current) : "Batch unavailable") +
          (operation
            ? " · Check receipt before editing."
            : " · Confirm a new physical total or remove this line."),
        p,
      ).className = "warn";
    if (operation) continue;
    if (current && patch.to && !changed) {
      btn(p, "Edit transfer", () => {
        const input = prompt("Units to transfer to " + label(patch.to), patch.q);
        if (!input?.trim()) return;
        const amount = Number(input);
        if (!(amount > 0 && amount <= current.q))
          return alert("Invalid transfer");
        stage(current, { ...patch, q: amount });
      });
    } else if (current) {
      btn(p, changed ? "Reconcile with server" : "Edit total", () => {
        const input = prompt(
          "Enter actual total at " +
            describe(current) +
            ". This replaces this line including any transfer.",
          changed ? "" : String(projected(item)),
        );
        if (!input?.trim()) return;
        try {
          const next = change(current, Number(input), true);
          if (
            confirm(
              "Replace pending line with " +
                next.q +
                " " +
                current.unit +
                " at " +
                label(current.loc) +
                "?",
            )
          )
            stage(current, next);
        } catch (e) {
          alert(e.message);
        }
      });
    }
    btn(p, "Remove", () => stage(r, null));
  }
  if (!basket.size)
    el("p", "Use the stock buttons or enter a physical count to begin.", p);
  else if (operation) {
    btn(p, "Retry safely", () => submit(cancelling)).disabled =
      snapshot || busy;
    if (!cancelling)
      btn(p, "Cancel submission and unlock draft", () => submit(true));
    el(
      "p",
      "Cancellation needs a server receipt. If the server already applied the changes, refresh and record a separate correction.",
      p,
    );
  } else {
    btn(p, "Confirm all changes", () => submit()).disabled =
      conflict || busy || saving;
    if (snapshot)
      el(
        "p",
        "Confirmation queues this basket for automatic submission when you sign in again.",
        p,
      );
  }
};
const fields = [
  "kind",
  "opened",
  "made",
  "service",
  "energy",
  "protein",
  "litres",
  "barcode",
];
function fill(r) {
  $("un").value = r?.unit || "unit";
  $("pk").value = r?.pack || 1;
  for (const k of fields)
    $(k).value =
      r?.details?.[k] ||
      (k === "kind" ? (r?.date ? "Unspecified" : "Best before") : "");
}
function edit(r) {
  editing = r?.id != null ? r : null;
  $("products").replaceChildren();
  for (const name of new Set(rows.map((x) => x.name)))
    el("option", name, $("products")).value = name;
  $("nm").value = r?.name || "";
  $("lc").value = r?.loc || (loc === "All" ? "Other" : loc);
  $("qt").value = r?.q ?? "";
  $("dt").value = r?.date || "";
  $("nt").value = r?.note || "";
  fill(r);
  $("dlg").showModal();
}
$("nm").onchange = () => {
  if (editing) return;
  const g = rows.filter((r) => norm(r.name) === norm($("nm").value));
  if (g.length && new Set(g.map(key)).size === 1) {
    const scanned = $("barcode").value;
    fill({
      ...g.at(-1),
      details: { ...g.at(-1).details, opened: "", made: "", service: "" },
    });
    if (scanned) $("barcode").value = scanned;
  }
};
$("editForm").onsubmit = (e) => {
  e.preventDefault();
  const old = editing,
    p = {
      name: $("nm").value.trim(),
      loc: $("lc").value,
      q: $("qt").value === "" ? null : Number($("qt").value),
      date: $("dt").value || null,
      pack: Number($("pk").value),
      unit: $("un").value.trim(),
      note: $("nt").value,
      details: { ...old?.details },
    };
  for (const k of fields) p.details[k] = $(k).value.trim();
  if (
    !p.name ||
    !p.loc ||
    !p.unit ||
    (p.date && !end(p.date)) ||
    (p.details.kind === "Use by" && !p.date)
  )
    return alert("Check product, unit, location and date");
  const known = rows.find((r) => key(r) === key(p));
  if (known && !old) {
    p.name = known.name;
    p.unit = known.unit;
  }
  const match = rows.find((r) => same(r, p) && r.q !== null && p.q !== null);
  const merge =
    !old &&
    p.q > 0 &&
    match &&
    confirm(
      "Add " +
        p.q +
        " units to " +
        describe(match) +
        "? Cancel creates a separate batch.",
    );
  $("dlg").close();
  action(async () => {
    if (merge) return apply([change(match, p.q)]);
    if (old)
      check(
        await db
          .from("inventory")
          .update(p)
          .eq("id", old.id)
          .eq("revision", old.revision)
          .select("id")
          .single(),
      );
    else check(await db.from("inventory").insert(p).select("id").single());
  });
};
function lookup(code) {
  if (!code?.trim()) return;
  const match = rows.find((r) => r.details?.barcode === code.trim());
  if (match) {
    choose("All");
    $("search").value = code.trim();
    render();
    if (!rows.some((r) => active(r) && r.details?.barcode === code.trim())) {
      view = "Archive";
      render();
    }
    $("heading").scrollIntoView();
  } else {
    edit();
    $("barcode").value = code.trim();
  }
}
$("scan").onclick = async () => {
  const manual = () => lookup(prompt("Enter barcode"));
  if (!window.BarcodeDetector || !navigator.mediaDevices) return manual();
  let stream;
  const d = $("camera"),
    v = d.querySelector("video");
  try {
    const detector = new BarcodeDetector();
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
    });
    v.srcObject = stream;
    d.showModal();
    $("stop").onclick = () => d.close();
    await v.play();
    const until = Date.now() + 15000;
    while (d.open && Date.now() < until) {
      const [hit] = await detector.detect(v);
      if (hit && d.open) {
        d.close();
        lookup(hit.rawValue);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    if (!d.open) return;
  } catch {
  } finally {
    d.close();
    stream?.getTracks().forEach((t) => t.stop());
    v.srcObject = null;
  }
  manual();
};
$("bulkMove").onclick = () => {
  const body = panel("Bulk transfer");
  const source = el("select", "", el("label", "From ", body));
  const to = el("select", "", el("label", "To ", body));
  source.id = "bulkFrom";
  to.id = "bulkTo";
  const keys = Object.keys(locations);
  const available = rows.filter(active);
  for (const k of keys) {
    const count = available.filter((r) => r.loc === k).length;
    el("option", label(k) + " (" + count + ")", source).value = k;
  }
  source.value = loc !== "All" ? loc : available[0]?.loc || keys[0];
  el("p", "Select whole batches. You can adjust individual quantities in the basket before confirming.", body);
  const buttons = el("div", "", body);
  buttons.className = "row";
  const list = el("div", "", body);
  const status = el("p", "", body);
  status.setAttribute("role", "status");
  let choices = [];
  const selected = () => choices.filter(([box]) => box.checked).map(([, r]) => r);
  const selectAll = btn(buttons, "Select all available", () => mark(true));
  const clear = btn(buttons, "Clear selection", () => mark(false));
  const stageButton = btn(body, "Add to basket", async () => {
    if (saving || busy || operation || !account || (!allowed && !snapshot)) {
      status.textContent = "Finish the current operation first.";
      return;
    }
    const picked = selected();
    let next;
    try {
      next = transferSelection(rows, basket, picked, source.value, to.value, locations);
    } catch (e) {
      status.textContent = e.message;
      return;
    }
    const ids = new Set(picked.map((r) => r.id));
    if (picked.some((r) => rows.some((x) => x.q > 0 && !ids.has(x.id) &&
        key(x) === key(r) && order(x, r) < 0)) &&
        !confirm("An earlier batch exists outside this selection. Transfer the selected batches anyway?"))
      return;
    $("panel").close();
    await saveDraft(next, ids);
  });
  function mark(checked) {
    for (const [box] of choices) box.checked = checked;
    update();
  }
  function update() {
    const count = selected().length;
    selectAll.disabled = choices.length === count;
    clear.disabled = !count;
    stageButton.disabled = !count || !to.value || !!operation;
    status.textContent = count + " selected" + (to.value ? " → " + label(to.value) : "");
  }
  function showContents() {
    to.replaceChildren();
    el("option", "Choose destination", to).value = "";
    for (const k of keys)
      if (k !== source.value) el("option", label(k), to).value = k;
    to.value = "";
    choices = [];
    list.replaceChildren();
    const batches = available.filter((r) => r.loc === source.value)
      .sort((a,b) => a.name.localeCompare(b.name) || order(a,b));
    if (!batches.length) el("p", "No active stock at this location.", list);
    for (const r of batches) {
      const row = el("label", "", list);
      row.className = "bulkBatch";
      const box = el("input", "", row);
      box.type = "checkbox";
      const reason = basket.has(r.id) ? "Already in basket" :
        r.q === null ? "Count first" : "";
      box.disabled = !!reason;
      if (!reason) choices.push([box, r]);
      box.onchange = update;
      el("span", [describe(r), r.note, reason].filter(Boolean).join(" · "), row);
    }
    update();
  }
  source.onchange = showContents;
  to.onchange = update;
  showContents();
};
$("manageLocations").onclick = () => {
  const expected = version;
  const body = panel("Manage locations");
  const form = el("form", "", body);
  const select = el("select", "", el("label", "Location ", form));
  el("option", "Add a new location", select).value = "";
  for (const k of Object.keys(locations)) el("option", label(k), select).value = k;
  const input = el("input", "", el("label", "Name ", form));
  input.required = true;
  input.maxLength = 48;
  input.placeholder = "e.g. Shed or Pantry";
  const kind = el("select", "", el("label", "Storage type ", form));
  el("option", "At home · count towards reserves", kind).value = "home";
  el("option", "Off site · exclude from reserves", kind).value = "away";
  const note = el("p", "", form);
  const error = el("p", "", form);
  error.setAttribute("role", "alert");
  const submit = el("button", "Add location", form);
  select.onchange = () => {
    const k = select.value;
    input.value = k ? locations[k] : "";
    kind.parentElement.hidden = !!k;
    note.textContent = k
      ? "Renaming keeps all stock and reserve rules in place. Use Transfer to move items."
      : "Saved for everyone in your household. Choose the storage type before saving.";
    submit.textContent = k ? "Rename location" : "Add location";
    error.textContent = "";
  };
  select.onchange();
  form.onsubmit = (e) => {
    e.preventDefault();
    const update = locationUpdate(locations, select.value, input.value, kind.value);
    if (!update) {
      error.textContent = "Enter a unique location name.";
      return;
    }
    const { id, name } = update;
    const locationLabels = { ...settings.locationLabels, [id]: name };
    $("panel").close();
    savePlan({ ...settings, locationLabels }, expected);
  };
};
function savePlan(next, expected) {
  action(async () =>
    check(
      await db
        .from("prep_plan")
        .update({ settings: next })
        .eq("revision", expected)
        .select("revision")
        .single(),
    ),
  );
}
function nutrients(field) {
  return reserve().reduce(
    (sum, r) =>
      sum +
      r.q *
        Number(
          r.details?.[field] ||
            (field === "litres" && /^Water 2L$/i.test(r.name) ? 2 : 0),
        ),
    0,
  );
}
$("house").onclick = () => {
  const p = panel("Household plan"),
    draft = structuredClone(settings),
    expected = version;
  const form = el("form", "", p);
  function field(parent, obj, k, label, type = "text", initial = "") {
    const l = el("label", label, parent);
    const input = el(Array.isArray(type) ? "select" : "input", "", l);
    if (Array.isArray(type))
      for (const item of type) el("option", item, input).value = item;
    else input.type = type;
    if (k === "hours") input.max = 24;
    if (type === "number") {
      input.min = 0;
      input.step = "any";
      input.required = true;
    }
    obj[k] ??= initial;
    input.value = obj[k];
    input.oninput = () => {
      obj[k] = type === "number" ? input.valueAsNumber : input.value;
      report();
    };
    return input;
  }
  field(form, draft, "days", "Reserve days", [7, 14, 30, 60, 90], 30);
  const warning = field(
    form,
    draft,
    "warning",
    "Expiry and service alerts (days)",
    "number",
    90,
  );
  warning.step = 1;
  warning.max = 3650;
  field(
    form,
    draft,
    "minimum",
    "Low stock threshold in individual units",
    "number",
    1,
  );
  el(
    "p",
    "Daily planning values are household estimates. Include cooking and hygiene water as needed. Track pet food and formula as separate stock targets. Enter zero kcal for pets.",
    form,
  );
  const addItem = {};
  function collection(k, title, inputs) {
    el("h3", title, form);
    const area = el("div", "", form);
    const items = (draft[k] ??= []);
    function row(item) {
      const box = el("fieldset", "", area);
      for (const input of inputs) field(box, item, ...input).required = true;
      btn(box, "Remove", () => {
        items.splice(items.indexOf(item), 1);
        box.remove();
        report();
      }).type = "button";
    }
    items.forEach(row);
    addItem[k] = (item) => {
      items.push(item);
      row(item);
    };
    btn(form, "Add " + title.toLowerCase(), () => {
      const item = {};
      items.push(item);
      row(item);
      report();
    }).type = "button";
  }
  collection("members", "Member", [
    ["name", "Name"],
    ["type", "Profile", ["Adult", "Child", "Baby", "Pet"], "Adult"],
    ["water", "Daily water (L)", "number", 0],
    ["food", "Daily human energy (kcal)", "number", 0],
  ]);
  collection("equipment", "Power device", [
    ["name", "Equipment"],
    ["capacity", "Battery Wh (0 for load only)", "number", 0],
    ["watts", "Load watts", "number", 0],
    ["hours", "Hours used per day", "number", 0],
    ["check", "Next maintenance", "date"],
  ]);
  collection("meals", "Meal", [
    ["date", "Serve on", "date"],
    ["name", "Meal and ingredients"],
  ]);
  collection("shopping", "Shopping item", [
    ["name", "Product and quantity"],
    ["state", "Status", ["Needed", "Bought"], "Needed"],
  ]);
  const output = el("div", "", form);
  function report() {
    output.replaceChildren();
    const sum = (fn) =>
      draft.members.reduce((a, m) => a + Number(fn(m) || 0), 0);
    el("h3", "Coverage & shopping suggestions", output);
    el(
      "p",
      "Positive reserve units × label values. Excludes Kitchen, Bathroom, Other, Trailer and past dates. Undated items included. Water 2L defaults to two litres. Other missing values contribute zero. Check opened products manually.",
      output,
    );
    for (const [unit, k, need] of [
      ["L", "litres", sum((m) => m.water)],
      ["kcal", "energy", sum((m) => (m.type === "Pet" ? 0 : m.food))],
    ]) {
      const stock = nutrients(k);
      insight(
        output,
        stock.toFixed(1) + " " + unit + " ÷ " + need + " per day",
        need
          ? (stock / need).toFixed(1) +
              " days · add " +
              Math.ceil(Math.max(0, need * draft.days - stock)) +
              " " +
              unit +
              " for " +
              draft.days +
              " days"
          : "Set daily needs above",
      );
    }
    el(
      "p",
      nutrients("protein").toFixed(1) +
        " g recorded protein · " +
        reserve().filter((r) => !r.details?.energy && !r.details?.litres)
          .length +
        " reserve batches without energy or water data.",
      output,
    );
    for (const t of targets) {
      const stock = total(reserve().filter((r) => key(r) === key(t)));
      insight(
        output,
        t.name + " · " + stock + " " + t.unit + " ÷ " + t.daily + "/day",
        Math.floor(stock / t.daily) +
          " days · buy " +
          Math.max(0, Math.ceil(draft.days * t.daily - stock)) +
          " " +
          t.unit +
          " for this household horizon. Dashboard uses the individual Stock planner target (" +
          t.days +
          " days).",
      );
      const shortage = Math.ceil(qty(draft.days * t.daily - stock));
      if (shortage > 0) {
        const name = t.name + " × " + shortage + " " + t.unit;
        const add = btn(output, "Add to shopping list", () => {
          addItem.shopping({ name, state: "Needed" });
          report();
        });
        add.type = "button";
        add.disabled = draft.shopping.some(
          (x) => x.name === name && x.state === "Needed",
        );
      }
    }
    const wh = draft.equipment.reduce((a, x) => a + x.capacity * 0.85, 0),
      load = draft.equipment.reduce((a, x) => a + x.watts * x.hours, 0);
    insight(
      output,
      "Power · 85% usable, no recharging",
      wh.toFixed(1) +
        " Wh ÷ " +
        load.toFixed(1) +
        " Wh/day · " +
        (load ? (wh / load).toFixed(1) + " days" : "Enter a load") +
        ". Check inverter limits.",
    );
    for (const x of draft.equipment)
      if (x.check && x.check <= day(draft.warning))
        el("p", x.name + " · service " + x.check, output);
  }
  report();
  el("button", "Save household plan", form);
  form.onsubmit = (e) => {
    e.preventDefault();
    $("panel").close();
    savePlan(draft, expected);
  };
};
const legacyHistory = $("history").onclick;
$("history").onclick = async () => {
  await legacyHistory();
  if (!$("hist").open) return;
  try {
    const events = check(
      await db
        .from("prep_events")
        .select("*")
        .order("id", { ascending: false })
        .limit(50),
    );
    const list = $("histList");
    list.prepend(el("h3", "V7 stock history", list));
    for (const e of events.reverse()) {
      const a = e.previous,
        b = e.current_row;
      list.prepend(
        el(
          "p",
          [
            new Date(e.happened).toLocaleString(),
            names[e.actor] || e.actor,
            e.source,
            e.operation,
            (b || a)?.name,
            e.source === "inventory" &&
              [label(a?.loc), a?.q ?? "?", "→", label(b?.loc), b?.q ?? "?"].join(" "),
          ]
            .filter(Boolean)
            .join(" · "),
          list,
        ),
      );
    }
    list.prepend(el("h3", "Household activity", list));
  } catch (e) {
    status(e.message);
  }
};
$("resilience").onclick = () => {
  $("waterStock").value = nutrients("litres");
  $("waterDaily").value =
    settings.members?.reduce((a, m) => a + m.water, 0) || 15;
  $("resDays").value = settings.days || 30;
  waterCalc();
  $("resDlg").showModal();
};
for (const id of ["waterStock", "waterDaily", "resDays"])
  $(id).oninput = waterCalc;
$("resClose").onclick = () => $("resDlg").close();
$("printReport").onclick = () => printRows(rows.map((r) => ({ ...r, loc: label(r.loc) })), new Date().toLocaleString());
window.addEventListener("offline", () => {
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  if (allowed) {
    snapshot = true;
    allowed = false;
    epoch++;
    document.body.classList.add("disconnected");
    render();
    status("Disconnected · changes are pending");
  } else localMode();
});
$("reconnect").onclick = () => location.reload();
window.addEventListener("online", () => {
  const resume = () =>
    saving || busy ? setTimeout(resume, 150) : location.reload();
  resume();
});
window.addEventListener("storage", (e) => {
  if (
    account &&
    e.key === cacheKey + ":owner" &&
    e.newValue !== account &&
    snapshot
  )
    location.reload();
  if (
    account &&
    e.key === stateKey(account) &&
    JSON.parse(e.newValue)?.tag !== tag
  ) {
    syncMessage = "Basket changed in another tab. Reload before editing.";
    feedback();
  }
});
if (navigator.onLine)
  connect().catch(() => {
    localMode();
    status("Connection failed. Reload to retry.");
  });
else localMode();
