import { getDownloadURL, ref } from "firebase/storage";
import { storage } from "@/firebase/firebase";

const fixHost = (u: string) =>
  u.replace(/\/v0\/b\/corazon-maria\.appspot\.com\//i,
            "/v0/b/corazon-maria.firebasestorage.app/");

const isFbUrl = (u: string) =>
  /^https?:\/\/firebasestorage\.googleapis\.com\/v0\/b\//i.test(u);

const objFromV0 = (u: string) => {
  const m = u.match(/\/o\/([^?]+)/);
  return m ? decodeURIComponent(m[1]) : null;
};

export async function toDownloadURL(p?: string | null): Promise<string> {
  const raw = String(p ?? "").trim();
  if (!raw) return "";

  // http(s)
  if (/^https?:\/\//i.test(raw)) {
    const norm = fixHost(raw);
    if (isFbUrl(norm)) {
      const obj = objFromV0(norm);
      if (obj) return await getDownloadURL(ref(storage, obj)); // ← con token
      return "";
    }
    return norm; // URL externa
  }

  // gs://... o ruta "carpeta/archivo.png"
  return await getDownloadURL(ref(storage, raw)); // ← con token
}