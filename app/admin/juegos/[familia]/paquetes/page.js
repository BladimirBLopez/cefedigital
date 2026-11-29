import { notFound } from "next/navigation";
import Link from "next/link";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { asegurarEsquema } from "@/lib/esquema";
import AdminNav from "@/components/AdminNav";
import Interruptor from "@/components/Interruptor";
import EstrellaDestacado from "@/components/EstrellaDestacado";
import PrecioPaquete from "@/components/PrecioPaquete";

export const dynamic = "force-dynamic";

const NOMBRES = { gaming_topup: "Recargas", gift_card: "Tarjetas de regalo", otro: "Otro" };
const POR = 25;

export default async function PaquetesJuego({ params, searchParams }) {
  await requireAdmin();
  await asegurarEsquema();
  const { familia } = await params;
  const sp = await searchParams;
  let id = familia;
  try {
    id = decodeURIComponent(familia);
  } catch {}

  const todos = await sql`
    select id, nombre, activo, destacado, proveedor_disponible,
           coalesce(central_one_category, 'otro') as seccion,
           coalesce(central_one_region, 'General') as region,
           central_one_family_name as juego,
           precio::float as precio,
           costo_proveedor_bs_central_one::float as costo,
           precio_sugerido::float as sugerido
    from productos
    where proveedor = 'central_one' and central_one_family_id = ${id}
    order by precio, id
    limit 2000`;
  if (!todos.length) notFound();

  const secciones = [...new Set(todos.map((x) => x.seccion))];
  const regiones = [...new Set(todos.map((x) => x.region))];
  const s = secciones.includes(String(sp?.s || "")) ? String(sp.s) : "";
  const r = regiones.includes(String(sp?.r || "")) ? String(sp.r) : "";
  const q = String(sp?.q || "").trim().toLowerCase();
  const soloVenta = sp?.e === "venta";
  const pg = Math.max(1, Number.parseInt(sp?.pag, 10) || 1);

  const filtrados = todos.filter(
    (x) =>
      (!s || x.seccion === s) &&
      (!r || x.region === r) &&
      (!q || String(x.nombre).toLowerCase().includes(q)) &&
      (!soloVenta || x.activo)
  );
  const pagina = filtrados.slice((pg - 1) * POR, pg * POR);
  const hayMas = filtrados.length > pg * POR;
  const total = Math.max(1, Math.ceil(filtrados.length / POR));

  const ruta = "/admin/juegos/" + encodeURIComponent(id) + "/paquetes";
  const enlace = (o) => {
    const v = { s, r, q, e: soloVenta ? "venta" : "", pag: 1, ...o };
    const u = new URLSearchParams();
    if (v.s) u.set("s", v.s);
    if (v.r) u.set("r", v.r);
    if (v.q) u.set("q", v.q);
    if (v.e) u.set("e", v.e);
    if (v.pag > 1) u.set("pag", String(v.pag));
    const t = u.toString();
    return ruta + (t ? "?" + t : "");
  };
  const chip = (activo) =>
    "rounded-full border px-3 py-1 text-xs " +
    (activo ? "border-marino bg-marino text-white" : "border-neutral-300 bg-white text-neutral-600");
  const entrada = "w-full rounded-xl bg-neutral-100 border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-acento";

  return (
    <>
      <AdminNav />
      <main className="mx-auto max-w-2xl px-4 py-6">
        <Link href={"/admin/juegos/" + encodeURIComponent(id)} className="text-xs text-marino hover:underline">
          ← {todos[0].juego}
        </Link>
        <h1 className="mb-3 mt-2 text-base font-semibold">Paquetes</h1>

        <div className="mb-3 flex flex-wrap gap-2">
          {secciones.length > 1 && (
            <>
              <Link href={enlace({ s: "" })} className={chip(!s)}>Todas ({todos.length})</Link>
              {secciones.map((x) => (
                <Link key={x} href={enlace({ s: x })} className={chip(s === x)}>
                  {NOMBRES[x] || x} ({todos.filter((y) => y.seccion === x).length})
                </Link>
              ))}
            </>
          )}
          <Link href={enlace({ e: soloVenta ? "" : "venta" })} className={chip(soloVenta)}>Solo a la venta</Link>
        </div>

        <form method="get" action={ruta} className="mb-3 space-y-2">
          {s && <input type="hidden" name="s" value={s} />}
          {soloVenta && <input type="hidden" name="e" value="venta" />}
          <input name="q" defaultValue={q} placeholder="Buscar paquete" className={entrada} />
          {regiones.length > 1 && (
            <select name="r" defaultValue={r} className={entrada}>
              <option value="">Todas las regiones</option>
              {regiones.map((x) => (
                <option key={x} value={x}>{x}</option>
              ))}
            </select>
          )}
          <button className="w-full rounded-xl bg-marino px-4 py-2 text-sm font-semibold text-white">Filtrar</button>
        </form>

        <section className="rounded-2xl border border-neutral-200 bg-white p-4">
          <p className="mb-2 text-xs text-neutral-500">
            {filtrados.length} paquetes · {filtrados.filter((x) => x.activo).length} a la venta
          </p>
          {pagina.length === 0 && <p className="py-4 text-center text-sm text-neutral-500">No hay paquetes con ese filtro.</p>}
          {pagina.map((x) => (
            <div key={x.id} className="border-b border-neutral-100 py-2">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-marino">{x.nombre}</p>
                  {regiones.length > 1 && <span className="text-[10px] uppercase text-neutral-400">{x.region}</span>}
                </div>
                <EstrellaDestacado id={x.id} destacado={x.destacado} />
                <Interruptor id={x.id} activo={x.activo} />
              </div>
              <PrecioPaquete id={x.id} precio={x.precio} costo={x.costo || 0} sugerido={x.sugerido || 0} sinStock={!x.proveedor_disponible} />
            </div>
          ))}
          {(pg > 1 || hayMas) && (
            <div className="mt-3 flex items-center justify-between text-sm">
              {pg > 1 ? <Link href={enlace({ pag: pg - 1 })} className="text-marino hover:underline">← Anterior</Link> : <span />}
              <span className="text-xs text-neutral-500">Página {pg} de {total}</span>
              {hayMas ? <Link href={enlace({ pag: pg + 1 })} className="text-marino hover:underline">Siguiente →</Link> : <span />}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
