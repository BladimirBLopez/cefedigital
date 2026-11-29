"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { alternarJuego } from "@/app/admin/acciones-juego-ficha";

export default function InterruptorJuego({ familia, publicados, publicables, total, nombre }) {
  const router = useRouter();
  const [c, setC] = useState({ pub: publicados, pubs: publicables });
  const [hoja, setHoja] = useState(false);
  const [pendiente, empezar] = useTransition();

  useEffect(() => {
    setC({ pub: publicados, pubs: publicables });
  }, [publicados, publicables]);

  const estado = c.pub === 0 ? "off" : c.pubs > 0 ? "parcial" : "on";

  function correr(publicar) {
    setHoja(false);
    const fd = new FormData();
    fd.set("familia_id", String(familia));
    fd.set("publicar", publicar ? "1" : "0");
    if (publicar) fd.set("confirmo", "on");
    empezar(async () => {
      try {
        const r = await alternarJuego(fd);
        if (!r?.ok) throw new Error("fallo");
        setC({ pub: r.publicados, pubs: r.publicables });
        const msg = publicar
          ? `Publicó ${r.cambiados}` + (r.saltados ? `, saltó ${r.saltados} sin stock o precio.` : ".")
          : `Ocultó ${r.cambiados}.`;
        toast.success(msg, { id: "juego_estado" });
        router.refresh();
      } catch {
        toast.error("No se pudo cambiar el juego.", { id: "juego_estado" });
      }
    });
  }

  function tocar() {
    if (estado === "parcial") {
      setHoja(true);
      return;
    }
    if (estado === "off") {
      if (c.pubs === 0) {
        toast.error("No hay paquetes para publicar (sin precio o sin stock).", { id: "juego_estado" });
        return;
      }
      if (!window.confirm(`¿Publicar ${c.pubs} paquetes de ${nombre}? Revisa que los precios estén bien.`)) return;
      correr(true);
      return;
    }
    if (!window.confirm(`¿Ocultar los ${c.pub} paquetes publicados de ${nombre}?`)) return;
    correr(false);
  }

  const fondo = estado === "on" ? "bg-esmeralda" : estado === "parcial" ? "bg-amber-400" : "bg-neutral-300";
  const pos = estado === "on" ? "translate-x-6" : estado === "parcial" ? "translate-x-3.5" : "translate-x-1";

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        role="switch"
        aria-checked={estado === "on" ? true : estado === "parcial" ? "mixed" : false}
        aria-label={estado === "on" ? "Juego a la venta" : estado === "parcial" ? "Juego a la venta en parte" : "Juego oculto"}
        onClick={tocar}
        disabled={pendiente}
        className={"relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors " + fondo + (pendiente ? " opacity-60" : "")}
      >
        <span className={"inline-block h-5 w-5 rounded-full bg-white shadow transition-transform " + pos} />
      </button>
      <p className="mt-1 text-[10px] text-neutral-500">
        {total ? `${c.pub} de ${total}` : `${c.pub} a la venta`}
      </p>

      {hoja && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50" onClick={() => setHoja(false)}>
          <div className="w-full space-y-2 rounded-t-3xl bg-white p-4 pb-8" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm font-semibold">{nombre}</p>
            <p className="text-xs text-neutral-500">{c.pub} a la venta · {c.pubs} publicables más</p>
            <button type="button" onClick={() => correr(true)} className="w-full rounded-xl bg-intenso py-3 text-sm font-semibold text-white">
              Publicar los {c.pubs} restantes
            </button>
            <button type="button" onClick={() => correr(false)} className="w-full rounded-xl border border-neutral-300 py-3 text-sm font-semibold text-red-600">
              Ocultar los {c.pub}
            </button>
            <button type="button" onClick={() => setHoja(false)} className="w-full py-2 text-xs text-neutral-500">
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
