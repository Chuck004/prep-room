export const norm = (s) =>
  String(s ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
export const key = (r) => JSON.stringify([norm(r.name), norm(r.unit)]);
export const active = (r) => r.q === null || Number(r.q) > 0;
export const qty = (n) => Number(Number(n).toFixed(9));
export const total = (rows) => qty(rows.reduce((a, r) => a + Number(r.q), 0));
export function day(offset = 0, now = new Date()) {
  return new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset),
  )
    .toISOString()
    .slice(0, 10);
}
export function end(s) {
  if (!/^[1-9]\d{3}-(0[1-9]|1[012])(-\d\d)?$/.test(s)) return "";
  const [y, m] = s.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return s.length === 7 ? last : s <= last && s.slice(-2) !== "00" ? s : "";
}
export const due = (r) => end(r.date);
export const order = (a, b) =>
  (due(a) || "9999-12-31").localeCompare(due(b) || "9999-12-31") ||
  Number(!!b.details?.opened) - Number(!!a.details?.opened);
export const reserveRow = (r) =>
  !String(r.loc).startsWith("away:") &&
  !["Kitchen", "Bathroom", "Other", "Trailer"].includes(r.loc);
export const usable = (r, today) =>
  reserveRow(r) && r.q > 0 && (!r.date || due(r) >= today);
export function groups(rows) {
  const map = new Map();
  for (const r of [...rows].sort(order)) {
    if (!map.has(key(r))) map.set(key(r), []);
    map.get(key(r)).push(r);
  }
  return [...map.values()];
}
export function dashboard(rows, targets, today, horizon, minimum) {
  const live = rows.filter(active);
  const low = groups(rows).filter((g) => {
    const goal = targets.find((t) => key(t) === key(g[0]));
    return goal
      ? total(g.filter((r) => usable(r, today))) < qty(goal.daily * goal.days)
      : !g.some((r) => r.q === null) && total(g) <= minimum;
  });
  return {
    "Total products": groups(live),
    "Reserve products": groups(live.filter((r) => usable(r, today))),
    "Undated batches": live.filter((r) => !r.date),
    Expired: live.filter((r) => due(r) && due(r) < today),
    "Expiring soon": live.filter((r) => due(r) >= today && due(r) <= horizon),
    "Low stock": low,
    "Unknown quantities": live.filter((r) => r.q === null),
    "Maintenance due": live.filter(
      (r) => r.details?.service && r.details.service <= horizon,
    ),
  };
}
export function change(r, value, count = false, prior = r.q) {
  if (!Number.isFinite(value) || (!count && prior === null))
    throw Error("Count unknown stock first");
  const q = count ? value : qty(Number(prior) + value);
  if (
    q < 0 ||
    !Number.isFinite(q) ||
    qty(q) !== q ||
    q > Number.MAX_SAFE_INTEGER ||
    (!count && q === prior)
  )
    throw Error("Check quantity and available units");
  return { id: r.id, revision: r.revision, q };
}
export function same(a, b) {
  return (
    key(a) === key(b) &&
    a.loc === b.loc &&
    Number(a.pack) === Number(b.pack) &&
    (a.date || "") === (b.date || "") &&
    (a.note || "") === (b.note || "") &&
    Object.keys({ ...a.details, ...b.details }).every((k) => {
      const value = (r) =>
        r.details?.[k] ??
        (k === "kind" ? (r.date ? "Unspecified" : "Best before") : "");
      return value(a) === value(b);
    })
  );
}

// Labels change independently of the keys used by batches and pending transfers.
export function locationUpdate(locations, existing, rawName, kind) {
  const name = rawName.trim().replace(/\s+/g, " ");
  if (existing && !Object.hasOwn(locations, existing)) return null;
  if (!["home", "away"].includes(kind)) return null;
  if (!name || name.length > 48 || norm(name) === "all") return null;
  for (const [code, title] of Object.entries(locations)) {
    if (code !== existing && [norm(code), norm(title)].includes(norm(name)))
      return null;
  }
  return { id: existing || kind + ":" + crypto.randomUUID(), name };
}
