"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { FiEdit2 } from "react-icons/fi";
import { cambiarNombrePaquete } from "@/app/admin/acciones-juego-ficha";

export default function NombrePaquete({ id, original, editado }) {
  const [base, setBase] = useState(editado || "");
  const [abierto, setAbierto] = useState(false);
  const [txt, setTxt] = useState(editado || original);
  const [pendiente, empezar] = useTransition();

  function guardar(restaurar) {
    const limpio = txt.trim();
    const fd = new FormData();
    fd.set("id", String(id));
    fd.set("nombre", restaurar || limpio === original ? "" : limpio);
    empezar(async () => {
      try {
        const r = await cambiarNombrePaquete(fd);
        if (!r?.ok) throw new Error("fallo");
        setBase(r.nombre_editado);
        setTxt(r.nombre_editado || original);
        setAbierto(false);
        toast.success(r.nombre_editado ? "Nombre guardado." : "Nombre original restaurado.", { id: "nombre_paquete" });
      } catch {
        toast.error("No se pudo guardar el nombre.", { id: "nombre_paquete" });
      }
    });
  }

  if (!abierto) {
    return (
      <div className="flex items-start gap-1.5">
        <p className="break-words text-xs font-semibold text-neutral-800">{base || original}</p>
        <button type="button" onClick={() => setAbierto(true)} aria-label="Editar nombre" className="mt-0.5 shrink-0 text-neutral-400 hover:text-marino">
          <FiEdit2 className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <input
        value={txt}
        onChange={(e) => setTxt(e.target.value)}
        maxLength={120}
        className="w-full rounded-lg border border-neutral-300 bg-neutral-100 px-2 py-1.5 text-xs text-neutral-900 outline-none focus:border-acento"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={pendiente || !txt.trim()} onClick={() => guardar(false)} className="rounded-lg bg-intenso px-2 py-1 text-xs font-semibold text-white disabled:opacity-60">
          {pendiente ? "..." : "Guardar"}
        </button>
        <button type="button" disabled={pendiente} onClick={() => { setTxt(base || original); setAbierto(false); }} className="rounded-lg border border-neutral-300 px-2 py-1 text-xs text-neutral-600">
          Cancelar
        </button>
        {base && (
          <button type="button" disabled={pendiente} onClick={() => guardar(true)} className="text-xs text-red-600 disabled:opacity-60">
            Restaurar
          </button>
        )}
      </div>
    </div>
  );
}
