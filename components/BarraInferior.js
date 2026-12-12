"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiHome, FiShoppingBag, FiPackage, FiUsers, FiMoreHorizontal } from "react-icons/fi";
import { useState, useEffect } from "react";

const TABS = [
  { href: "/admin", texto: "Inicio", icono: FiHome, exacto: true },
  { href: "/admin/pedidos", texto: "Pedidos", icono: FiShoppingBag },
  { href: "/admin/productos", texto: "Productos", icono: FiPackage },
  { href: "/admin/clientes", texto: "Clientes", icono: FiUsers },
];

const MAS = [
  { href: "/admin/vencimientos", texto: "Vencimientos" },
  { href: "/admin/proveedores/streamzone", texto: "StreamZone" },
  { href: "/admin/proveedores/central-one", texto: "Central One" },
  { href: "/admin/diagnostico", texto: "Diagnóstico" },
  { href: "/admin/ajustes", texto: "Ajustes" },
  { href: "/admin/registro", texto: "Registro" },
];

export default function BarraInferior() {
  const ruta = usePathname();
  const [masAbierto, setMasAbierto] = useState(false);

  useEffect(() => { setMasAbierto(false); }, [ruta]);

  const esActivo = (t) => t.exacto ? ruta === t.href : ruta.startsWith(t.href);
  const enMas = MAS.some((m) => ruta.startsWith(m.href));

  return (
    <>
      {masAbierto && (
        <div className="fixed inset-0 z-40 bg-black/30" onClick={() => setMasAbierto(false)} />
      )}
      {masAbierto && (
        <div className="fixed bottom-16 right-3 z-50 w-52 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
          {MAS.map((e) => (
            <Link
              key={e.href}
              href={e.href}
              className={
                "block rounded-xl px-3 py-2.5 text-sm " +
                (ruta.startsWith(e.href)
                  ? "bg-intenso/10 font-semibold text-intenso"
                  : "text-slate-700 hover:bg-slate-50")
              }
            >
              {e.texto}
            </Link>
          ))}
        </div>
      )}
      <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
        <div className="mx-auto flex max-w-lg">
          {TABS.map((t) => {
            const activo = esActivo(t);
            return (
              <Link
                key={t.href}
                href={t.href}
                className={
                  "flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors " +
                  (activo ? "text-intenso" : "text-slate-400")
                }
              >
                <t.icono className={"h-5 w-5" + (activo ? " stroke-[2.5]" : "")} />
                {t.texto}
              </Link>
            );
          })}
          <button
            onClick={() => setMasAbierto(!masAbierto)}
            className={
              "flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors " +
              (masAbierto || enMas ? "text-intenso" : "text-slate-400")
            }
          >
            <FiMoreHorizontal className={"h-5 w-5" + (masAbierto || enMas ? " stroke-[2.5]" : "")} />
            Más
          </button>
        </div>
      </nav>
    </>
  );
}
