"use client";

import { FiTrash2 } from "react-icons/fi";
import { borrarProducto } from "@/app/admin/acciones-productos";

export default function BorrarIcono({ id, nombre }) {
  return (
    <form
      action={borrarProducto}
      onSubmit={(e) => {
        if (!confirm(`¿Borrar "${nombre}" para siempre? No se puede deshacer.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        aria-label={"Borrar " + nombre}
        title="Borrar"
        className="rounded-full border border-neutral-200 p-1.5 text-neutral-400 hover:border-red-300 hover:bg-red-50 hover:text-red-600 transition-colors"
      >
        <FiTrash2 className="h-3.5 w-3.5" />
      </button>
    </form>
  );
}
