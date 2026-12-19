import { sql } from "@/lib/db";
import Link from "next/link";
import { asegurarEsquema } from "@/lib/esquema";
import { estadoVence } from "@/lib/vence";
import { publicarLista } from "../actions";
import Interruptor from "@/components/Interruptor";
import ConfirmarForm from "@/components/ConfirmarForm";
import InterruptorJuego from "@/components/InterruptorJuego";
import MenuProducto from "@/components/MenuProducto";
import { FiSearch, FiPlus, FiPackage, FiAlertTriangle, FiFilter, FiStar } from "react-icons/fi";

export const dynamic = "force-dynamic";
export const metadata = { title: "Productos" };

const campo = "w-full rounded-xl bg-white border border-neutral-200 px-4 py-3 outline-none focus:border-intenso focus:ring-1 focus:ring-intenso/30 text-sm";
const TIPOS = { clave: "Clave", cuenta: "Cuenta", recarga: "Recarga" };
const ERRORES = {
  pedidos: "Ese producto ya tiene pedidos: no se borra para no perder tus ventas. Ocúltalo con el interruptor.",
  borrar: "No se pudo borrar. Inténtalo otra vez.",
};
const PROV = {
  streamzone: "StreamZone",
  central_one: "Central One",
};
const bs = (n) => Number(n || 0).toFixed(2);

export default async function Productos({ searchParams }) {
  await asegurarEsquema();
  const sp = await searchParams;
  const q = String(sp?.q || "").trim().toLowerCase();
  const estado = ["venta", "oculto", "vencen"].includes(sp?.estado) ? sp.estado : "todos";
  const cats = String(sp?.cat || "").split("|").map((c) => c.trim()).filter(Boolean);
  const prov = ["central_one", "streamzone", "propio"].includes(sp?.prov) ? sp.prov : "todos";

  const POR_PAGINA = 40;
  const pagina = Math.max(1, Number.parseInt(sp?.pag, 10) || 1);
  const patron = q ? "%" + q.replace(/[%_\\]/g, "") + "%" : null;
  const catsJson = JSON.stringify(cats);

  const vencen = (p) => ["vencido", "pronto"].includes(estadoVence(p.vence).clave);

  const [conteo] = await sql`
    select count(distinct coalesce('j'||central_one_family_id,'p'||id))::int as total,
           count(distinct coalesce('j'||central_one_family_id,'p'||id)) filter (where activo)::int as venta,
           count(distinct coalesce('j'||central_one_family_id,'p'||id)) filter (where not activo)::int as oculto,
           count(distinct coalesce('j'||central_one_family_id,'p'||id)) filter (where proveedor is null)::int as propio,
           count(distinct coalesce('j'||central_one_family_id,'p'||id)) filter (where proveedor = 'streamzone')::int as streamzone,
           count(distinct central_one_family_id) filter (where proveedor = 'central_one')::int as central_one
    from productos`;
  const conVence = await sql`select vence::text as vence from productos where vence is not null`;
  const [alertas] = await sql`
    select
      count(distinct coalesce('j'||central_one_family_id,'p'||id)) filter (where activo and proveedor is not null and not proveedor_disponible)::int as sin_stock,
      count(distinct coalesce('j'||central_one_family_id,'p'||id)) filter (where activo and (
        (proveedor = 'streamzone' and costo_proveedor_bs > 0 and precio < costo_proveedor_bs)
        or (proveedor = 'central_one' and costo_proveedor_bs_central_one > 0 and precio < costo_proveedor_bs_central_one)
      ))::int as bajo_costo,
      count(distinct coalesce('j'||central_one_family_id,'p'||id)) filter (where activo and (precio is null or precio <= 0))::int as sin_precio
    from productos`;
  const categoriasProductos = await sql`
    select distinct coalesce(categoria, 'Sin categoria') as categoria from productos`;

  const stats = {
    total: conteo.total,
    venta: conteo.venta,
    oculto: conteo.oculto,
    vencen: conVence.filter(vencen).length,
  };

  const filas = await sql`
    select p.id, p.nombre, p.categoria, p.tipo, p.imagen_url, p.destacado, p.vence::text as vence,
      p.precio::float as precio, p.activo, p.proveedor, p.costo_proveedor_bs::float as costo_proveedor_bs, p.costo_proveedor_bs_central_one::float as costo_proveedor_bs_central_one, p.precio_sugerido::float as precio_sugerido, p.margen_porcentaje::float as margen_porcentaje, p.precio_manual, p.proveedor_disponible, p.stock_proveedor,
      exists(select 1 from planes pl where pl.producto_id = p.id) as tiene_planes
    from productos p
    where (${patron}::text is null or lower(p.nombre || ' ' || coalesce(p.categoria, '')) like ${patron})
      and (${cats.length}::int = 0 or coalesce(p.categoria, 'Sin categoria') in (select jsonb_array_elements_text(${catsJson}::jsonb)))
      and (${estado} <> 'venta' or p.activo)
      and (${estado} <> 'oculto' or not p.activo)
      and (${estado} <> 'vencen' or p.vence is not null)
      and (${prov} = 'todos' or (${prov} = 'propio' and p.proveedor is null) or p.proveedor = ${prov})
      and (${prov} = 'central_one' or p.proveedor is distinct from 'central_one')
    order by p.id desc
    limit ${estado === "vencen" ? 5000 : POR_PAGINA + 1}
    offset ${estado === "vencen" ? 0 : (pagina - 1) * POR_PAGINA}`;

  const hayMas = estado !== "vencen" && filas.length > POR_PAGINA;
  const lista = estado === "vencen" ? filas.filter(vencen) : filas.slice(0, POR_PAGINA);

  const modoJuegos = prov === "central_one" && estado !== "vencen";
  let juegosAdmin = [];
  let hayMasJuegos = false;

  if (modoJuegos) {
    const fj = await sql`
      select central_one_family_id as id,
             max(central_one_family_name) as nombre,
             count(*)::int as total,
             count(*) filter (where activo)::int as publicados,
             count(*) filter (where not activo and precio > 0 and proveedor_disponible)::int as publicables,
             (min(precio) filter (where precio > 0))::float as desde,
             coalesce((select ji.imagen_url from juegos_imagen ji where ji.familia_id = central_one_family_id limit 1), (array_agg(imagen_url) filter (where imagen_url is not null))[1]) as imagen
      from productos
      where proveedor = 'central_one' and central_one_family_id is not null
        and (${patron}::text is null or lower(central_one_family_name) like ${patron})
      group by central_one_family_id
      having (${estado} <> 'venta' or count(*) filter (where activo) > 0)
         and (${estado} <> 'oculto' or count(*) filter (where not activo) > 0)
      order by max(central_one_family_name)
      limit ${POR_PAGINA + 1}
      offset ${(pagina - 1) * POR_PAGINA}`;
    hayMasJuegos = fj.length > POR_PAGINA;
    juegosAdmin = fj.slice(0, POR_PAGINA);
  }

  const publicables = modoJuegos ? [] : lista.filter((p) => !p.activo && p.precio > 0 && (!p.proveedor || p.proveedor_disponible));

  // Una sola función para todos los enlaces: cambia solo lo que se le pase.
  const construirHref = (cambios = {}) => {
    const v = { q, prov, estado, cat: cats.join("|"), pag: 1, ...cambios };
    const u = new URLSearchParams();
    if (v.q) u.set("q", v.q);
    if (v.prov !== "todos") u.set("prov", v.prov);
    if (v.estado !== "todos") u.set("estado", v.estado);
    if (v.cat) u.set("cat", v.cat);
    if (v.pag > 1) u.set("pag", String(v.pag));
    const t = u.toString();
    return "/admin/productos" + (t ? "?" + t : "");
  };
  const hrefCat = (c) => {
    const nuevas = c === null ? [] : cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c];
    return construirHref({ cat: nuevas.join("|") });
  };

  const categoriasRegistradas = await sql`
    select nombre as categoria from categorias order by orden, nombre
  `;
  const categorias = [...new Set([
    ...categoriasRegistradas.map((c) => c.categoria),
    ...categoriasProductos.map((c) => c.categoria),
  ])].filter(Boolean).sort((a, b) => a.localeCompare(b, "es"));

  const chips = [
    ["todos", "Todos", stats.total],
    ["venta", "A la venta", stats.venta],
    ["oculto", "Ocultos", stats.oculto],
    ["vencen", "Por vencer", stats.vencen],
  ];
  const tabs = [
    ["todos", "Todos", stats.total],
    ["propio", "Propios", conteo.propio],
    ["streamzone", "StreamZone", conteo.streamzone],
    ["central_one", "Central One", conteo.central_one],
  ];

  const nFiltros = (prov !== "todos" ? 1 : 0) + cats.length;
  const avisos = [
    alertas.sin_stock > 0 && alertas.sin_stock + " sin stock",
    alertas.bajo_costo > 0 && alertas.bajo_costo + " bajo costo",
    alertas.sin_precio > 0 && alertas.sin_precio + " sin precio",
  ].filter(Boolean);

  const chipBase = "shrink-0 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ";
  const chipOn = "border-marino bg-marino text-white";
  const chipOff = "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300";

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-marino/10">
            <FiPackage className="h-5 w-5 text-marino" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-neutral-900">Productos</h1>
            <p className="text-xs text-neutral-500">{stats.total} en el catálogo</p>
          </div>
        </div>
        <Link
          href="/admin/productos/nuevo"
          className="flex min-h-11 items-center gap-1.5 rounded-xl bg-intenso px-4 text-sm font-semibold text-white shadow-sm hover:bg-marino active:scale-[0.98] transition-all"
        >
          <FiPlus className="h-4 w-4" />
          Nuevo
        </Link>
      </div>

      {["pedidos", "borrar"].includes(sp?.error) && (
        <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{ERRORES[sp.error]}</p>
      )}
      {sp?.publicados != null && (
        <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          Se pusieron a la venta {Number(sp.publicados) || 0} producto(s).
        </p>
      )}

      <form method="get" className="mb-3 flex gap-2">
        {estado !== "todos" && <input type="hidden" name="estado" value={estado} />}
        {prov !== "todos" && <input type="hidden" name="prov" value={prov} />}
        {cats.length > 0 && <input type="hidden" name="cat" value={cats.join("|")} />}
        <div className="relative flex-1">
          <FiSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input name="q" defaultValue={q} placeholder="Buscar producto o categoría" className={campo + " pl-10"} />
        </div>
        <button className="min-h-11 rounded-xl bg-marino px-4 text-sm font-medium text-white hover:bg-marino/90 transition-colors">Buscar</button>
      </form>

      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {chips.map(([e, t, n]) => (
          <Link key={e} href={construirHref({ estado: e })} className={chipBase + (estado === e ? chipOn : chipOff)}>
            {t} <span className="opacity-70">{n}</span>
          </Link>
        ))}
      </div>

      <details className="mb-4 overflow-hidden rounded-xl border border-neutral-200 bg-white" open={nFiltros > 0}>
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 text-sm font-medium text-neutral-700 hover:bg-neutral-50">
          <FiFilter className="h-4 w-4 text-neutral-500" />
          Filtros
          {nFiltros > 0 && <span className="rounded-full bg-marino px-2 py-0.5 text-xs text-white">{nFiltros}</span>}
        </summary>
        <div className="space-y-3 border-t border-neutral-100 px-3 py-3">
          <div>
            <p className="mb-1.5 px-1 text-xs font-medium text-neutral-500">Proveedor</p>
            <div className="flex flex-wrap gap-2">
              {tabs.map(([v, t, n]) => (
                <Link key={v} href={construirHref({ prov: v })} className={chipBase + (prov === v ? chipOn : chipOff)}>
                  {t} <span className="opacity-70">{n}</span>
                </Link>
              ))}
            </div>
          </div>
          {categorias.length > 0 && (
            <div>
              <p className="mb-1.5 px-1 text-xs font-medium text-neutral-500">Categoría</p>
              <div className="flex flex-wrap gap-2">
                <Link href={hrefCat(null)} className={chipBase + (cats.length === 0 ? chipOn : chipOff)}>Todas</Link>
                {categorias.map((c) => (
                  <Link key={c} href={hrefCat(c)} className={chipBase + (cats.includes(c) ? chipOn : chipOff)}>{c}</Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </details>

      {avisos.length > 0 && (
        <Link href="/admin/diagnostico" className="mb-4 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
          <FiAlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <p className="text-xs text-amber-800">
            <span className="font-semibold">Revisar:</span> {avisos.join(" · ")}
          </p>
        </Link>
      )}

      {publicables.length > 0 && (
        <ConfirmarForm action={publicarLista} mensaje={"¿Publicar " + publicables.length + " productos de esta página? Revisa que los precios estén bien."} className="mb-4">
          {publicables.map((p) => <input key={p.id} type="hidden" name="ids" value={p.id} />)}
          <input type="hidden" name="volver" value={construirHref({ pag: pagina })} />
          <button className="min-h-11 w-full rounded-xl bg-intenso px-4 text-sm font-semibold text-white hover:bg-marino transition-colors">
            Publicar {publicables.length} ocultos de esta página
          </button>
        </ConfirmarForm>
      )}

      {modoJuegos && (
        <ul className="space-y-2">
          {juegosAdmin.length === 0 && (
            <li className="rounded-xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-500">No hay juegos con ese filtro.</li>
          )}
          {juegosAdmin.map((g) => (
            <li key={g.id} className="rounded-xl border border-neutral-200 bg-white p-3">
              <div className="flex items-center gap-3">
                <Link href={"/admin/juegos/" + encodeURIComponent(g.id)} className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-100 bg-neutral-50">
                    {g.imagen ? (
                      <img src={g.imagen} alt="" loading="lazy" className="h-full w-full object-contain" />
                    ) : (
                      <FiPackage className="h-5 w-5 text-neutral-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-neutral-900">{g.nombre}</p>
                    <p className="mt-0.5 text-xs text-neutral-500">Central One · {g.total} paquetes · {g.publicados} publicados</p>
                    <p className="mt-0.5 text-sm font-bold text-marino">{g.desde ? "Desde Bs " + bs(g.desde) : "Sin precio"}</p>
                  </div>
                </Link>
                <InterruptorJuego familia={String(g.id)} publicados={g.publicados} publicables={g.publicables} total={g.total} nombre={g.nombre} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {!modoJuegos && (
        <ul className="space-y-2">
          {lista.length === 0 && (
            <li className="rounded-xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-500">No hay productos con ese filtro.</li>
          )}
          {lista.map((p) => {
            const ev = estadoVence(p.vence);
            const costo =
              p.proveedor === "streamzone" ? p.costo_proveedor_bs
              : p.proveedor === "central_one" ? p.costo_proveedor_bs_central_one
              : 0;
            const sinStock = !!p.proveedor && !p.proveedor_disponible;
            const bajoCosto = costo > 0 && p.precio < costo;
            const hayAviso = ev.clave !== "sin" || sinStock || bajoCosto;
            return (
              <li key={p.id} className={"rounded-xl border bg-white p-3 " + (sinStock ? "border-red-200" : "border-neutral-200") + (p.activo ? "" : " bg-neutral-50")}>
                <div className="flex items-center gap-3">
                  <Link href={"/admin/productos/" + p.id} className="flex min-w-0 flex-1 items-center gap-3">
                    <div className={"flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-100 bg-neutral-50 " + (p.activo ? "" : "opacity-60")}>
                      {p.imagen_url ? (
                        <img src={p.imagen_url} alt="" loading="lazy" className="h-full w-full object-contain" />
                      ) : (
                        <FiPackage className="h-5 w-5 text-neutral-300" />
                      )}
                    </div>
                    <div className={"min-w-0 flex-1 " + (p.activo ? "" : "opacity-60")}>
                      <p className="flex items-center gap-1 text-sm font-semibold text-neutral-900">
                        <span className="truncate">{p.nombre}</span>
                        {p.destacado && <FiStar className="h-3.5 w-3.5 shrink-0 text-amber-500" fill="currentColor" />}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-neutral-500">
                        {PROV[p.proveedor] || "Propio"} · {p.categoria || "Sin categoría"} · {TIPOS[p.tipo] || "Clave"}
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-marino">
                        {p.tiene_planes ? "Desde Bs " : "Bs "}{bs(p.precio)}
                      </p>
                    </div>
                  </Link>
                  <div className="flex shrink-0 items-center gap-1">
                    <Interruptor id={p.id} activo={p.activo} />
                    <MenuProducto
                      id={p.id}
                      nombre={p.nombre}
                      destacado={p.destacado}
                      tienePlanes={p.tiene_planes}
                      precio={p.precio}
                      costo={costo || 0}
                      sugerido={p.precio_sugerido || 0}
                      sinStock={sinStock}
                    />
                  </div>
                </div>
                {hayAviso && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {ev.clave !== "sin" && <span className={"rounded-full px-2.5 py-1 text-xs " + ev.clase}>{ev.texto}</span>}
                    {sinStock && <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs text-red-600">Sin stock</span>}
                    {bajoCosto && <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs text-amber-700">Bajo costo</span>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {estado !== "vencen" && (pagina > 1 || hayMas || hayMasJuegos) && (
        <nav className="mt-5 flex items-center justify-between">
          {pagina > 1 ? (
            <Link href={construirHref({ pag: pagina - 1 })} className="flex min-h-11 items-center rounded-lg border border-neutral-200 bg-white px-4 text-sm font-medium text-marino hover:bg-marino/5">Anterior</Link>
          ) : <span />}
          <span className="text-xs text-neutral-500">Página {pagina}</span>
          {hayMas || hayMasJuegos ? (
            <Link href={construirHref({ pag: pagina + 1 })} className="flex min-h-11 items-center rounded-lg border border-neutral-200 bg-white px-4 text-sm font-medium text-marino hover:bg-marino/5">Siguiente</Link>
          ) : <span />}
        </nav>
      )}

      <div className="mt-6 flex justify-center gap-3 text-xs text-neutral-500">
        <Link href="/admin/registro?f=producto" className="hover:text-marino transition-colors">Historial</Link>
        <span>·</span>
        <Link href="/admin/diagnostico" className="hover:text-marino transition-colors">Diagnóstico</Link>
      </div>
    </main>
  );
}
