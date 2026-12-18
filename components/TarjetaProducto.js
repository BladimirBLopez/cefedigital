import Link from "next/link";
import { optimizar } from "@/lib/imagen";
import { iconoCategoria } from "@/lib/iconosCategoria";
import AccionTarjeta from "./AccionTarjeta";
import { limpiarNombre } from "@/lib/nombre-producto";

export default function TarjetaProducto({ p }) {
  const Icono = iconoCategoria(p.categoria);
  const nombre = limpiarNombre(p.nombre);
  const precio = Number(p.precio);

  const tienePrecio =
    p.precio !== null &&
    p.precio !== undefined &&
    Number.isFinite(precio);

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-950/10">
      <Link
        href={`/producto/${p.slug}`}
        aria-label={`Ver ${nombre}`}
        className="block aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-slate-50 via-white to-blue-50"
      >
        {p.imagen_url ? (
          <img
            src={optimizar(p.imagen_url, 480)}
            alt={nombre}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-contain p-4 transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Icono className="h-14 w-14 text-intenso/50" />
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <span className="mb-2 inline-flex w-fit max-w-full truncate rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-intenso">
          {p.categoria || "Producto digital"}
        </span>

        <Link
          href={`/producto/${p.slug}`}
          className="line-clamp-2 min-h-[40px] text-sm font-bold leading-5 text-marino transition-colors group-hover:text-intenso"
        >
          {nombre}
        </Link>

        <div className="mt-auto pt-4">
          <div className="mb-3">
            {p.con_planes && (
              <p className="text-[11px] font-medium text-neutral-400">
                Desde
              </p>
            )}

            {tienePrecio ? (
              <p className="whitespace-nowrap text-xl font-black tracking-tight text-marino">
                Bs {precio.toFixed(2)}
              </p>
            ) : (
              <p className="text-sm font-bold text-intenso">
                Consultar precio
              </p>
            )}
          </div>

          <AccionTarjeta p={{ ...p, nombre }} />
        </div>
      </div>
    </article>
  );
}
