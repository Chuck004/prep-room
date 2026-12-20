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
