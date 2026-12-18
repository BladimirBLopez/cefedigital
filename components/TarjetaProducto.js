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
    <article className="cefe-product-card group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1">
      <Link
        href={`/producto/${p.slug}`}
        aria-label={`Ver ${nombre}`}
        className="cefe-product-media block aspect-square w-full overflow-hidden bg-gradient-to-br from-slate-50 via-white to-blue-50"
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
            <Icono className="h-14 w-14 text-cyan-300/70" />
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-3">
        <span className="cefe-product-tag mb-1.5 inline-flex w-fit max-w-full truncate rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-intenso">
          {p.categoria || "Producto digital"}
        </span>

        <Link
          href={`/producto/${p.slug}`}
          className="line-clamp-2 min-h-[36px] text-sm font-bold leading-5 text-slate-900 transition-colors group-hover:text-blue-700"
        >
          {nombre}
        </Link>

        <div className="mt-auto pt-3">
          <div className="mb-2">
            {p.con_planes && (
              <p className="text-[11px] font-medium text-neutral-400">
                Desde
              </p>
            )}

            {tienePrecio ? (
              <p className="whitespace-nowrap text-xl font-black tracking-tight text-slate-900">
                Bs {precio.toFixed(2)}
              </p>
            ) : (
              <p className="text-sm font-bold text-emerald-700">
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
