import { notFound } from "next/navigation";
import Link from "next/link";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { asegurarEsquema } from "@/lib/esquema";
import AdminNav from "@/components/AdminNav";
import SubirFoto from "@/components/SubirFoto";
import SelectorCategoria from "@/components/SelectorCategoria";
import Interruptor from "@/components/Interruptor";
import EstrellaDestacado from "@/components/EstrellaDestacado";
import PrecioPaquete from "@/components/PrecioPaquete";
import InterruptorJuego from "@/components/InterruptorJuego";
import { guardarFichaJuego } from "@/app/admin/acciones-juego-ficha";

export const dynamic = "force-dynamic";

const tarjeta = "rounded-2xl bg-white border border-neutral-200 p-4 space-y-3";
const titulo = "text-sm font-semibold text-marino";
const ERRORES = { foto: "No se pudo subir la foto (máx. 4 MB)" };

function Kpi({ t, v }) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-3 text-center">
      <p className="text-[11px] text-neutral-500">{t}</p>
      <p className="mt-0.5 text-sm font-semibold text-marino">{v}</p>
    </div>
  );
}

export default async function FichaJuego({ params, searchParams }) {
  await requireAdmin();
  await asegurarEsquema();
  const { familia } = await params;
  const sp = await searchParams;
  let id = familia;
  try {
    id = decodeURIComponent(familia);
  } catch {}

  const [g] = await sql`
    select max(central_one_family_name) as nombre,
           count(*)::int as total,
           count(*) filter (where activo)::int as publicados,
           count(*) filter (where not activo and precio > 0 and proveedor_disponible)::int as publicables,
           (min(precio) filter (where precio > 0))::float as desde,
           max(categoria) as categoria
    from productos
    where proveedor = 'central_one' and central_one_family_id = ${id}`;
  if (!g || !g.total) notFound();

  const logoFila = await sql`select imagen_url from juegos_imagen where familia_id = ${id}`;
  const logo = logoFila[0]?.imagen_url || "";

  const paquetes = await sql`
    select id, nombre, activo, destacado, proveedor_disponible,
           coalesce(central_one_region, 'General') as region,
           precio::float as precio,
           costo_proveedor_bs_central_one::float as costo,
           precio_sugerido::float as sugerido
    from productos
    where proveedor = 'central_one' and central_one_family_id = ${id}
    order by central_one_region nulls first, precio, id
    limit 2000`;
  const porRegion = {};
  for (const x of paquetes) (porRegion[x.region] ||= []).push(x);

  const cats = await sql`
    select categoria from (
      select nombre as categoria, orden from categorias
      union all
      select categoria, 9999 from productos where categoria is not null
    ) t group by categoria order by min(orden), categoria`;

  return (
    <>
      <AdminNav />
      <main className="mx-auto max-w-2xl px-4 py-6">
        <Link href="/admin/productos?prov=central_one" className="text-xs text-marino hover:underline">← Productos · Central One</Link>

        <div className="mb-4 mt-2 flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-neutral-100 text-[10px] text-neutral-400">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="h-full w-full object-contain" />
            ) : (
              "Sin foto"
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold">{g.nombre}</h1>
            <span className="mt-1 inline-block rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-medium text-violet-700">Central One</span>
          </div>
          <div className="shrink-0 text-center">
            <InterruptorJuego familia={id} publicados={g.publicados} publicables={g.publicables} nombre={g.nombre} />
            <p className="mt-1 text-[10px] text-neutral-500">{g.publicados > 0 ? "A la venta" : "Oculto"}</p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-2">
          <Kpi t="Paquetes" v={g.total} />
          <Kpi t="Publicados" v={g.publicados} />
          <Kpi t="Desde" v={g.desde ? "Bs " + g.desde.toFixed(2) : "—"} />
        </div>

        {sp?.ok && <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Cambios guardados.</p>}
        {ERRORES[sp?.error] && <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{ERRORES[sp.error]}</p>}

        <form action={guardarFichaJuego} className="mb-4 space-y-4">
          <input type="hidden" name="familia_id" value={id} />
          <section className={tarjeta}>
            <h2 className={titulo}>Logo y categoría del juego</h2>
            <SubirFoto actual={logo} />
            <SelectorCategoria categorias={cats.map((c) => c.categoria)} actual={g.categoria || ""} />
            <p className="text-[11px] text-neutral-500">La categoría se aplica a los {g.total} paquetes del juego.</p>
          </section>
          <button className="w-full rounded-xl bg-intenso py-3 font-semibold text-white hover:bg-marino">Guardar cambios</button>
        </form>

        <section className={tarjeta}>
          <h2 className={titulo}>Paquetes</h2>
          {(() => {
            const POR = 25;
            const ruta = "/admin/juegos/" + encodeURIComponent(id);
            const regionesLista = Object.keys(porRegion);
            const r = Object.prototype.hasOwnProperty.call(porRegion, String(sp?.r || "")) ? String(sp.r) : "";
            const qp = String(sp?.q || "").trim().toLowerCase();
            const est = ["venta", "oculto"].includes(sp?.e) ? sp.e : "todos";
            const pg = Math.max(1, Number.parseInt(sp?.pag, 10) || 1);
            const base = r ? porRegion[r] : paquetes;
            const filtrados = base.filter(
              (x) =>
                (!qp || String(x.nombre).toLowerCase().includes(qp)) &&
                (est === "todos" || (est === "venta" ? x.activo : !x.activo))
            );
            const pagina = filtrados.slice((pg - 1) * POR, pg * POR);
            const activos = filtrados.filter((x) => x.activo).length;
            const precios = filtrados.map((x) => Number(x.precio)).filter((n) => n > 0);
            const bsf = (n) => Number(n || 0).toFixed(2);
            const irA = (n) => {
              const u = new URLSearchParams();
              if (r) u.set("r", r);
              if (qp) u.set("q", qp);
              if (est !== "todos") u.set("e", est);
              if (n > 1) u.set("pag", String(n));
              const t = u.toString();
              return ruta + (t ? "?" + t : "") + "#paquetes";
            };
            const hayMas = filtrados.length > pg * POR;
            const entrada = "w-full rounded-xl bg-neutral-100 border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-acento";
            return (
              <div id="paquetes">
                <form method="get" action={ruta + "#paquetes"} className="mb-3 space-y-2">
                  <input name="q" defaultValue={qp} placeholder="Buscar paquete (ej. 100 diamantes)" className={entrada} />
                  <div className={"grid gap-2 " + (regionesLista.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
                    <select name="r" defaultValue={r} className={entrada + (regionesLista.length > 1 ? "" : " hidden")}>
                      <option value="">Todas las regiones ({paquetes.length})</option>
                      {regionesLista.map((reg) => (
                        <option key={reg} value={reg}>{reg} ({porRegion[reg].length})</option>
                      ))}
                    </select>
                    <select name="e" defaultValue={est} className={entrada}>
                      <option value="todos">Todos</option>
                      <option value="venta">A la venta</option>
                      <option value="oculto">Ocultos</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <button className="flex-1 rounded-xl bg-marino px-4 py-2 text-sm font-semibold text-white">Filtrar</button>
                    {(r || qp || est !== "todos") && (
                      <Link href={ruta + "#paquetes"} className="rounded-xl border border-neutral-300 px-4 py-2 text-sm text-neutral-600">Limpiar</Link>
                    )}
                  </div>
                </form>
                <p className="mb-2 text-xs text-neutral-500">
                  {regionesLista.length > 1 ? (r || "Todas las regiones") + " · " : ""}{filtrados.length} paquetes · {activos} a la venta
                  {precios.length > 0 ? " · Bs " + bsf(Math.min(...precios)) + " a " + bsf(Math.max(...precios)) : ""}
                </p>
                {pagina.length === 0 && <p className="py-4 text-center text-sm text-neutral-500">No hay paquetes con ese filtro.</p>}
                {pagina.map((x) => (
                  <div key={x.id} className="border-b border-neutral-100 py-2">
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <Link href={"/admin/productos/" + x.id} className="block truncate text-xs font-medium text-marino hover:underline">
                          {x.nombre}
                        </Link>
                        {!r && regionesLista.length > 1 && <span className="text-[10px] uppercase text-neutral-400">{x.region}</span>}
                      </div>
                      <EstrellaDestacado id={x.id} destacado={x.destacado} />
                      <Interruptor id={x.id} activo={x.activo} />
                    </div>
                    <PrecioPaquete id={x.id} precio={x.precio} costo={x.costo || 0} sugerido={x.sugerido || 0} sinStock={!x.proveedor_disponible} />
                  </div>
                ))}
                {(pg > 1 || hayMas) && (
                  <div className="mt-3 flex items-center justify-between text-sm">
                    {pg > 1 ? <Link href={irA(pg - 1)} className="text-marino hover:underline">← Anterior</Link> : <span />}
                    <span className="text-xs text-neutral-500">Página {pg} de {Math.max(1, Math.ceil(filtrados.length / POR))}</span>
                    {hayMas ? <Link href={irA(pg + 1)} className="text-marino hover:underline">Siguiente →</Link> : <span />}
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      </main>
    </>
  );
}
