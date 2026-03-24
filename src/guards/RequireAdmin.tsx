import React, { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/firebase/firebase";

/**
 * Envuelve rutas del Backoffice.
 * Permite acceso a usuarios con role === "admin" o "observer".
 */
export default function RequireAdmin({
  children,
}: {
  children: React.ReactNode;
}) {
  const location = useLocation();
  const [checking, setChecking] = useState(true);
  const [canAccess, setCanAccess] = useState<boolean>(false);

  useEffect(() => {
    if (!auth) {
      setCanAccess(false);
      setChecking(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (u) => {
      try {
        if (!u) {
          setCanAccess(false);
          return;
        }

        const snap = await getDoc(doc(db, "users", u.uid));
        if (!snap.exists()) {
          setCanAccess(false);
          return;
        }

        const role = String((snap.data() as any).role || "")
          .trim()
          .toLowerCase();

        setCanAccess(role === "admin" || role === "observer");
      } catch {
        setCanAccess(false);
      } finally {
        setChecking(false);
      }
    });

    return () => {
      if (unsub) unsub();
    };
  }, []);

  if (checking) {
    return (
      <div className="min-h-[50vh] grid place-items-center text-sm text-gray-500">
        Verificando acceso…
      </div>
    );
  }

  if (!canAccess) {
    return (
      <Navigate
        to="/"
        replace
        state={{ from: location, reason: "forbidden" }}
      />
    );
  }

  return <>{children}</>;
}