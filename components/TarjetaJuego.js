import Link from "next/link";
import { optimizar } from "@/lib/imagen";

export default function TarjetaJuego({ j }) {
  const precio = Number(j.precio);
  const tienePrecio = Number.isFinite(precio) && precio > 0;
  const inicial = String(j.nombre || "?").trim().charAt(0).toUpperCase();
  const n = Number(j.paquetes) || 0;

  return (
    <Link
      href={`/juego/${encodeURIComponent(j.id)}`}
      aria-label={`Ver paquetes de ${j.nombre}`}
      className="cefe-product-card group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1"
    >
      <div className="cefe-product-media flex aspect-square w-full items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-white to-blue-50">
        {j.imagen ? (
          <img
            src={optimizar(j.imagen, 480)}
            alt={j.nombre}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-contain p-4 transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <span className="text-6xl font-black text-cyan-200/70">
            {inicial}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3">
        <span className="cefe-product-tag mb-1.5 inline-flex w-fit rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-intenso">
          {j.categoria === "gift_card"
            ? "Tarjeta de regalo"
            : "Recarga de juego"}
        </span>

        <p className="line-clamp-2 min-h-[36px] text-sm font-bold leading-5 text-slate-900 transition-colors group-hover:text-blue-700">
          {j.nombre}
        </p>

        <div className="mt-auto border-t border-slate-700/80 pt-2.5">
          <p className="text-[11px] font-medium text-slate-400">
            {n} {n === 1 ? "paquete disponible" : "paquetes disponibles"}
          </p>

          <p className="mt-1 whitespace-nowrap text-xl font-black tracking-tight text-slate-900">
            {tienePrecio
              ? `Desde Bs ${precio.toFixed(2)}`
              : "Consultar precio"}
          </p>

          <p className="mt-2.5 text-xs font-bold text-blue-700 transition-colors group-hover:text-blue-900">
            Ver paquetes →
          </p>
        </div>
      </div>
    </Link>
  );
}
