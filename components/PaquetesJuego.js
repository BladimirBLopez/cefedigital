"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Interruptor from "@/components/Interruptor";
import EstrellaDestacado from "@/components/EstrellaDestacado";
import PrecioPaquete from "@/components/PrecioPaquete";
import NombrePaquete from "@/components/NombrePaquete";
import EtiquetaPestana from "@/components/EtiquetaPestana";

const ORDEN = ["recargas", "membresias", "pases", "tarjetas", "otros"];
const DEFECTO = {
  recargas: "Recargas",
  membresias: "Membresías",
  pases: "Pases",
  tarjetas: "Tarjetas de regalo",
  otros: "Otros",
};
const REGLAS = [
  ["membresias", /member|membres|subscri|suscrip|weekly|monthly|semanal|mensual/i],
  ["pases", /pass|pase/i],
];

function tabDe(x) {
  if (x.seccion === "gift_card") return "tarjetas";
  for (const [t, re] of REGLAS) if (re.test(x.nombre)) return t;
  return x.seccion === "gaming_topup" ? "recargas" : "otros";
}

const norm = (s) =>
  String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

function limpiar(nombre, juego) {
  const i = nombre.indexOf(" · ");
  if (i < 1) return nombre;
  const pre = nombre.slice(0, i).trim();
  const resto = nombre.slice(i + 3).trim();
  if (!resto || /^\d/.test(pre)) return nombre;
  const p = norm(pre.replace(/\(.*?\)/g, ""));
  const j = norm(juego);
  const w = norm(String(juego || "").split(/\s+/)[0]);
  if ((j && p.startsWith(j)) || (w.length >= 4 && p.startsWith(w))) return resto;
  return nombre;
}

const chip = (on) =>
  "shrink-0 rounded-full border px-3 py-1.5 text-xs " +
  (on ? "border-marino bg-marino text-white" : "border-neutral-300 bg-white text-neutral-600");
const entrada = "w-full rounded-xl bg-neutral-100 border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-acento";

export default function PaquetesJuego({ paquetes, juego, etiquetas = {} }) {
  const router = useRouter();
  const [tab, setTab] = useState("");
  const [reg, setReg] = useState("");
  const [mas, setMas] = useState(24);

  const rot = (k) => etiquetas[k] || DEFECTO[k];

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
  const lista = enTab.filter((x) => !regVal || x.region === regVal);
  const vista = lista.slice(0, mas);

  return (
    <div>
      {tabs.length > 1 && (
        <div className="-mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1">
          {tabs.map(([t, n]) => (
            <button key={t} type="button" onClick={() => { setTab(t); setMas(24); setReg(""); }} className={chip(t === actual)}>
              {rot(t)} ({n})
            </button>
          ))}
        </div>
      )}

      {actual && (
        <EtiquetaPestana llave={actual} rotulo={rot(actual)} defecto={DEFECTO[actual]} titulo={tabs.length === 1} cuenta={enTab.length} />
      )}

      {largo && regiones.length > 1 && (
        <div className="mb-3">
          <select value={regVal} onChange={(e) => { setReg(e.target.value); setMas(24); }} className={entrada}>
            <option value="">Todas las regiones</option>
            {regiones.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>
      )}

      {vista.length === 0 && <p className="py-4 text-center text-sm text-neutral-500">No hay paquetes con ese filtro.</p>}

      <div className="space-y-2">
        {vista.map((x) => (
          <div key={x.id} className={"rounded-xl border border-neutral-200 p-3 " + (x.activo ? "bg-white" : "bg-neutral-50")}>
            <div className="flex items-start justify-between gap-3">
              <div className={"min-w-0 " + (x.activo ? "" : "opacity-60")}>
                <NombrePaquete id={x.id} original={limpiar(x.nombre, juego)} editado={x.nombre_editado || ""} />
                {regiones.length > 1 && !regVal && <p className="text-[10px] uppercase text-neutral-400">{x.region}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {x.destacado && <EstrellaDestacado id={x.id} destacado={x.destacado} />}
                <Interruptor id={x.id} activo={x.activo} onCambio={() => router.refresh()} />
              </div>
            </div>
            <PrecioPaquete id={x.id} precio={x.precio} costo={x.costo || 0} sugerido={x.sugerido || 0} sinStock={!x.proveedor_disponible} />
          </div>
        ))}
      </div>

      {lista.length > mas && (
        <button type="button" onClick={() => setMas(mas + 24)} className="mt-3 w-full rounded-xl border border-neutral-300 py-2.5 text-sm font-semibold text-marino">
          Ver más ({lista.length - mas})
        </button>
      )}
    </div>
  );
}
