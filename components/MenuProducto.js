"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { FiMoreHorizontal, FiEdit2, FiStar, FiTrash2, FiDollarSign, FiList, FiX } from "react-icons/fi";
import { cambiarDestacado } from "@/app/admin/actions";
import { borrarProducto } from "@/app/admin/acciones-productos";
import PrecioPaquete from "@/components/PrecioPaquete";

const item =
  "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-neutral-800 hover:bg-neutral-50 active:bg-neutral-100";

export default function MenuProducto({ id, nombre, destacado, tienePlanes, precio, costo, sugerido, sinStock }) {
  const [abierto, setAbierto] = useState(false);
  const [vista, setVista] = useState("menu");
  const [dest, setDest] = useState(!!destacado);
  const [pendiente, empezar] = useTransition();

  function cerrar() {
    setAbierto(false);
    setVista("menu");
  }

  function alternarDestacado() {
    const anterior = dest;
    setDest(!anterior);
    const fd = new FormData();
    fd.set("id", String(id));
    empezar(async () => {
      try {
        const r = await cambiarDestacado(fd);
        if (!r?.ok) throw new Error("fallo");
        setDest(r.destacado);
        toast.success(r.destacado ? "Agregado a Destacados." : "Quitado de Destacados.", { id: "producto_destacado" });
        cerrar();
      } catch {
        setDest(anterior);
        toast.error("No se pudo cambiar Destacado.");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={"Más acciones de " + nombre}
        className="flex h-11 w-11 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 active:bg-neutral-200"
      >
        <FiMoreHorizontal className="h-5 w-5" />
      </button>

      {abierto && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40" onClick={cerrar}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={"Acciones de " + nombre}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl bg-white p-4 pb-8 shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between gap-3 px-1">
              <p className="truncate text-sm font-semibold text-neutral-900">{nombre}</p>
              <button type="button" onClick={cerrar} aria-label="Cerrar" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100">
                <FiX className="h-5 w-5" />
              </button>
            </div>

            {vista === "menu" ? (
              <div className="space-y-1">
                <Link href={"/admin/productos/" + id} className={item}>
                  <FiEdit2 className="h-5 w-5 text-neutral-500" /> Editar producto
                </Link>

                {tienePlanes ? (
                  <Link href={"/admin/productos/" + id + "/planes"} className={item}>
                    <FiList className="h-5 w-5 text-neutral-500" /> Editar planes y precios
                  </Link>
                ) : (
                  <button type="button" onClick={() => setVista("precio")} className={item}>
                    <FiDollarSign className="h-5 w-5 text-neutral-500" /> Cambiar precio
                  </button>
                )}

                <button type="button" onClick={alternarDestacado} disabled={pendiente} className={item + (pendiente ? " opacity-60" : "")}>
                  <FiStar className={"h-5 w-5 " + (dest ? "text-amber-500" : "text-neutral-500")} fill={dest ? "currentColor" : "none"} />
                  {dest ? "Quitar de destacados" : "Marcar como destacado"}
                </button>

                <div className="my-2 border-t border-neutral-100" />

                <form
                  action={borrarProducto}
                  onSubmit={(e) => {
                    if (!window.confirm(`¿Borrar "${nombre}" para siempre? No se puede deshacer.`)) e.preventDefault();
                  }}
                >
                  <input type="hidden" name="id" value={id} />
                  <button type="submit" className={item + " text-red-600 hover:bg-red-50"}>
                    <FiTrash2 className="h-5 w-5" /> Borrar producto
                  </button>
                </form>
              </div>
            ) : (
              <div className="px-1">
                <PrecioPaquete id={id} precio={precio} costo={costo} sugerido={sugerido} sinStock={sinStock} />
                <button type="button" onClick={() => setVista("menu")} className="mt-4 text-sm font-medium text-marino">
                  ← Volver
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
