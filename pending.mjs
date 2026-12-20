// Persist only inventory data and the account identifier. Never serialize a session.
export const prefix = "prep-v8-pending:";
export const stateKey = (owner) => prefix + owner;
export const projected = ({ r, patch }) => (patch.to ? r.q - patch.q : patch.q);
export const stale = (item, rows) =>
  !rows.some((r) => r.id === item.r.id && r.revision === item.patch.revision);
export function payload(owner, id, basket, cancel) {
  return {
    p_actor: owner,
    p_operation: id,
    changes: [...basket.values()].map((item) => item.patch),
    p_cancel: cancel,
  };
}
// Serialise writers across tabs and fail closed if the displayed draft changed.
export async function save(owner, expected, value) {
  if (!navigator.locks)
    throw Error("Offline changes require a secure browser with Web Locks");
  return navigator.locks.request(stateKey(owner), () => {
    const key = stateKey(owner);
    const previous = JSON.parse(localStorage.getItem(key));
    if ((previous?.tag ?? null) !== expected)
      throw Error("Basket changed in another tab. Reload before editing.");
    const tag = crypto.randomUUID();
    localStorage.setItem(key, JSON.stringify({ ...value, tag }));
    return tag;
  });
}

// Validate the whole selection before writing a single offline basket snapshot.
export function transferSelection(rows, basket, selection, source, to, locations) {
  if (!source || !to || source === to ||
      !Object.hasOwn(locations, source) || !Object.hasOwn(locations, to))
    throw Error("Choose two different locations.");
  if (!selection.length) throw Error("Select at least one batch.");
  const current = new Map(rows.map((r) => [r.id, r]));
  const next = new Map(basket);
  for (const selected of selection) {
    const r = current.get(selected.id);
    if (!r || r.loc !== source || r.revision !== selected.revision ||
        r.q !== selected.q || !Number.isFinite(r.q) || r.q <= 0)
      throw Error("Stock changed or needs counting. Reopen the location and check quantities.");
    if (next.has(r.id)) throw Error("A selected batch is already in the basket.");
    next.set(r.id, { r, patch: { id: r.id, revision: r.revision, q: r.q, to } });
  }
  if (next.size > 500) throw Error("Select fewer batches. The basket holds 500 lines.");
  return next;
}
