import React, { useEffect, useState } from "react";
import { db } from "@/firebase/firebase";
import { collection, addDoc, getDocs, deleteDoc, doc } from "firebase/firestore";

export default function NoticiasPage() {
  const [mensaje, setMensaje] = useState("");
  const [noticias, setNoticias] = useState([]);

  const cargarNoticias = async () => {
    const snapshot = await getDocs(collection(db, "noticias"));
    setNoticias(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
  };

  const agregarNoticia = async () => {
    if (!mensaje.trim()) return;
    await addDoc(collection(db, "noticias"), { mensaje });
    setMensaje("");
    cargarNoticias();
  };

  const eliminarNoticia = async (id) => {
    await deleteDoc(doc(db, "noticias", id));
    cargarNoticias();
  };

  useEffect(() => {
    cargarNoticias();
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Noticias</h1>
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={mensaje}
          onChange={(e) => setMensaje(e.target.value)}
          placeholder="Escribe la alerta..."
          className="border rounded px-3 py-2 flex-1"
        />
        <button onClick={agregarNoticia} className="bg-emerald-600 text-white px-4 py-2 rounded">
          Agregar
        </button>
      </div>
      <ul className="space-y-2">
        {noticias.map((n) => (
          <li key={n.id} className="flex justify-between items-center border p-2 rounded">
            {n.mensaje}
            <button
              onClick={() => eliminarNoticia(n.id)}
              className="text-red-600 hover:underline"
            >
              Eliminar
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}