import React, { useState } from "react";

type Props = {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
  decoding?: "sync" | "async" | "auto";
  loading?: "lazy" | "eager";
  fit?: "cover" | "contain";
  onClick?: () => void;
};

/** Imagen con fade-in suave al cargar */
export default function FadeImg({
  src,
  alt,
  className = "",
  sizes,
  decoding = "async",
  loading = "lazy",
  fit = "cover",
  onClick,
}: Props) {
  const [loaded, setLoaded] = useState(false);

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      sizes={sizes}
      onClick={onClick}
      onLoad={() => setLoaded(true)}
      className={[
        "w-full h-full",
        fit === "cover" ? "object-cover" : "object-contain",
        // fade-in suave
        "transition-opacity duration-700 ease-out",
        loaded ? "opacity-100" : "opacity-0",
        className,
      ].join(" ")}
    />
  );
}