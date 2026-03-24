import { useEffect, useState } from "react";
import { toDownloadURL } from "@/lib/storage";

type Props = React.ImgHTMLAttributes<HTMLImageElement> & {
  path?: string | null; // ruta de Storage, gs:// o URL v0
};

export default function ImageFromStorage({ path, ...imgProps }: Props) {
  const [url, setUrl] = useState<string>("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const u = await toDownloadURL(path ?? "");
        if (alive) setUrl(u);
      } catch {
        if (alive) setUrl("");
      }
    })();
    return () => { alive = false; };
  }, [path]);

  if (!url) return null; // ← no renderiza <img src=""> ni dispara GET vacíos
  return <img src={url} {...imgProps} />;
}