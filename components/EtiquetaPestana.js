"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FiEdit2 } from "react-icons/fi";
import { cambiarEtiquetaPestana } from "@/app/admin/acciones-juego-ficha";

export default function EtiquetaPestana({ llave, rotulo, defecto, titulo, cuenta }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [txt, setTxt] = useState(rotulo);
  const [pendiente, empezar] = useTransition();

  useEffect(() => {
    setTxt(rotulo);
    setAbierto(false);
  }, [rotulo, llave]);

  function guardar(restaurar) {
    const fd = new FormData();
    fd.set("llave", llave);
    fd.set("rotulo", restaurar ? "" : txt.trim());
    empezar(async () => {
      try {
        const r = await cambiarEtiquetaPestana(fd);
        if (!r?.ok) throw new Error("fallo");
        setAbierto(false);
        toast.success(restaurar ? "Nombre original restaurado." : "Nombre guardado.", { id: "etiqueta_pestana" });
        router.refresh();
      } catch {
        toast.error("No se pudo guardar el nombre.", { id: "etiqueta_pestana" });
      }
    });
  }

  if (abierto) {
    return (
      <div className="mb-3 space-y-1.5">
        <input
          value={txt}
          onChange={(e) => setTxt(e.target.value)}
          maxLength={30}
          className="w-full rounded-lg border border-neutral-300 bg-neutral-100 px-2 py-1.5 text-xs text-neutral-900 outline-none focus:border-acento"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={pendiente || !txt.trim()} onClick={() => guardar(false)} className="rounded-lg bg-intenso px-2 py-1 text-xs font-semibold text-white disabled:opacity-60">
            {pendiente ? "..." : "Guardar"}
          </button>
          <button type="button" disabled={pendiente} onClick={() => { setTxt(rotulo); setAbierto(false); }} className="rounded-lg border border-neutral-300 px-2 py-1 text-xs text-neutral-600">
            Cancelar
          </button>
          {rotulo !== defecto && (
            <button type="button" disabled={pendiente} onClick={() => guardar(true)} className="text-xs text-red-600 disabled:opacity-60">
              Restaurar
            </button>
          )}
          <span className="text-[10px] text-neutral-400">Se aplica a todos los juegos</span>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-3 flex items-center gap-1.5">
      {titulo ? (
        <>
          <h3 className="text-sm font-semibold text-marino">{rotulo} ({cuenta})</h3>
          <button type="button" onClick={() => setAbierto(true)} aria-label={"Renombrar " + rotulo} className="text-neutral-400 hover:text-marino">
            <FiEdit2 className="h-3.5 w-3.5" />
          </button>
        </>
      ) : (
        <button type="button" onClick={() => setAbierto(true)} className="flex items-center gap-1 text-xs text-neutral-500 hover:text-marino">
          <FiEdit2 className="h-3 w-3" /> Renombrar "{rotulo}"
        </button>
      )}
    </div>
  );
}
