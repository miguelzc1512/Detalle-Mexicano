// utils/firestore.ts
export function sanitize<T extends Record<string, any>>(obj: T): T {
  const out: any = Array.isArray(obj) ? [] : {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v === undefined) return;                 // ❌ borra undefined
    if (v && typeof v === "object" && !Array.isArray(v)) {
      out[k] = sanitize(v);                      // limpia anidados
    } else if (Array.isArray(v)) {
      out[k] = v.map((x) => (x === undefined ? null : x));
    } else {
      out[k] = v;
    }
  });
  return out as T;
}