"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Interruptor from "@/components/Interruptor";
import EstrellaDestacado from "@/components/EstrellaDestacado";
import PrecioPaquete from "@/components/PrecioPaquete";

const ORDEN = ["Recargas", "Membresías", "Pases", "Tarjetas de regalo", "Otros"];
const REGLAS = [
  ["Membresías", /member|membres|subscri|suscrip|weekly|monthly|semanal|mensual/i],
  ["Pases", /pass|pase/i],
];

function tabDe(x) {
  if (x.seccion === "gift_card") return "Tarjetas de regalo";
  for (const [t, re] of REGLAS) if (re.test(x.nombre)) return t;
  return x.seccion === "gaming_topup" ? "Recargas" : "Otros";
}

const chip = (on) =>
  "shrink-0 rounded-full border px-3 py-1.5 text-xs " +
  (on ? "border-marino bg-marino text-white" : "border-neutral-300 bg-white text-neutral-600");
const entrada = "w-full rounded-xl bg-neutral-100 border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-acento";

export default function PaquetesJuego({ paquetes }) {
  const router = useRouter();
  const [tab, setTab] = useState("");
  const [q, setQ] = useState("");
  const [reg, setReg] = useState("");
  const [venta, setVenta] = useState(false);
  const [mas, setMas] = useState(24);
  const [sel, setSel] = useState(null);

  const items = useMemo(() => paquetes.map((x) => ({ ...x, tab: tabDe(x) })), [paquetes]);
  const tabs = useMemo(() => {
    const m = new Map();
    for (const x of items) m.set(x.tab, (m.get(x.tab) || 0) + 1);
    return [...m].sort((a, b) => ORDEN.indexOf(a[0]) - ORDEN.indexOf(b[0]));
  }, [items]);

  const actual = tabs.some(([t]) => t === tab) ? tab : tabs[0]?.[0] || "";
  const enTab = items.filter((x) => x.tab === actual);
  const regiones = [...new Set(enTab.map((x) => x.region))];
  const regVal = regiones.includes(reg) ? reg : "";
  const largo = enTab.length > 12;
  const qq = q.trim().toLowerCase();
  const lista = enTab.filter(
    (x) =>
      (!regVal || x.region === regVal) &&
      (!qq || String(x.nombre).toLowerCase().includes(qq)) &&
      (!venta || x.activo)
  );
  const vista = lista.slice(0, mas);

  function cerrar() {
    setSel(null);
    router.refresh();
  }

  return (
    <div>
      {tabs.length > 1 && (
        <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1">
          {tabs.map(([t, n]) => (
            <button key={t} type="button" onClick={() => { setTab(t); setMas(24); setReg(""); }} className={chip(t === actual)}>
              {t} ({n})
            </button>
          ))}
        </div>
      )}

      {largo && (
        <div className="mb-3 space-y-2">
          <input value={q} onChange={(e) => { setQ(e.target.value); setMas(24); }} placeholder="Buscar paquete" className={entrada} />
          <div className="flex items-center gap-2">
            {regiones.length > 1 && (
              <select value={regVal} onChange={(e) => { setReg(e.target.value); setMas(24); }} className={entrada}>
                <option value="">Todas las regiones</option>
                {regiones.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            )}
            <button type="button" onClick={() => { setVenta(!venta); setMas(24); }} className={chip(venta)}>Solo a la venta</button>
          </div>
        </div>
      )}

      {largo && (
        <p className="mb-2 text-xs text-neutral-500">
          {lista.length} paquetes · {lista.filter((x) => x.activo).length} a la venta
        </p>
      )}
      {vista.length === 0 && <p className="py-4 text-center text-sm text-neutral-500">No hay paquetes con ese filtro.</p>}

      <div className="grid grid-cols-2 gap-2">
        {vista.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => setSel(x)}
            className={"rounded-2xl border border-neutral-200 p-3 text-left " + (x.activo ? "bg-white" : "bg-neutral-50 opacity-60")}
          >
            <p className="break-words text-xs font-semibold text-neutral-800">{x.nombre}</p>
            {regiones.length > 1 && <p className="text-[10px] uppercase text-neutral-400">{x.region}</p>}
            <div className="mt-2 flex items-center justify-between">
              <span className="text-sm font-bold text-marino">Bs {Number(x.precio).toFixed(2)}</span>
              <span className="flex items-center gap-1 text-[10px]">
                {x.destacado && <span className="text-amber-500">★</span>}
                {x.activo ? <span className="h-2 w-2 rounded-full bg-emerald-500" /> : <span className="text-neutral-500">Oculto</span>}
              </span>
            </div>
          </button>
        ))}
      </div>

      {lista.length > mas && (
        <button type="button" onClick={() => setMas(mas + 24)} className="mt-3 w-full rounded-xl border border-neutral-300 py-2.5 text-sm font-semibold text-marino">
          Ver más ({lista.length - mas})
        </button>
      )}

      {sel && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50" onClick={cerrar}>
          <div className="w-full rounded-t-3xl bg-white p-4 pb-8" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold">{sel.nombre}</p>
                <p className="text-[11px] text-neutral-500">{sel.tab} · {sel.region}</p>
              </div>
              <button type="button" onClick={cerrar} className="shrink-0 rounded-full border border-neutral-300 px-3 py-1 text-xs text-neutral-600">Cerrar</button>
            </div>
            <PrecioPaquete key={sel.id} id={sel.id} precio={sel.precio} costo={sel.costo || 0} sugerido={sel.sugerido || 0} sinStock={!sel.proveedor_disponible} />
            <div className="mt-3 flex items-center justify-between border-t border-neutral-100 pt-3">
              <span className="text-xs text-neutral-600">A la venta y destacado</span>
              <div className="flex items-center gap-3">
                <EstrellaDestacado id={sel.id} destacado={sel.destacado} />
                <Interruptor id={sel.id} activo={sel.activo} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
