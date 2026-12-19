import { sql } from "@/lib/db";
import Link from "next/link";
import { asegurarEsquema } from "@/lib/esquema";
import { estadoVence } from "@/lib/vence";
import { publicarLista } from "../actions";
import Interruptor from "@/components/Interruptor";
import PrecioPaquete from "@/components/PrecioPaquete";
import ConfirmarForm from "@/components/ConfirmarForm";
import InterruptorJuego from "@/components/InterruptorJuego";
import { FiEdit2, FiSearch, FiPlus, FiPackage, FiAlertTriangle } from "react-icons/fi";
import EstrellaDestacado from "@/components/EstrellaDestacado";
import BorrarIcono from "@/components/BorrarIcono";

export const dynamic = "force-dynamic";
export const metadata = { title: "Productos" };

const campo = "w-full rounded-xl bg-white border border-neutral-200 px-4 py-2.5 outline-none focus:border-intenso focus:ring-1 focus:ring-intenso/30 text-sm";
const TIPOS = { clave: "Clave", cuenta: "Cuenta", recarga: "Recarga" };
const ERRORES = {
  pedidos: "Ese producto ya tiene pedidos: no se borra para no perder tus ventas. Ocúltalo con el interruptor.",
  borrar: "No se pudo borrar. Intenta otra vez.",
};
const PROV = {
  streamzone: { texto: "StreamZone", clase: "bg-sky-50 text-sky-700 border border-sky-200" },
  central_one: { texto: "Central One", clase: "bg-violet-50 text-violet-700 border border-violet-200" },
};
const PROPIO = { texto: "Propio", clase: "bg-emerald-50 text-emerald-700 border border-emerald-200" };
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

  const hrefProv = (v) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (estado !== "todos") u.set("estado", estado);
    if (cats.length) u.set("cat", cats.join("|"));
    if (v !== "todos") u.set("prov", v);
    const t = u.toString();
    return "/admin/productos" + (t ? "?" + t : "");
  };
  const hrefPag = (n) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (prov !== "todos") u.set("prov", prov);
    if (estado !== "todos") u.set("estado", estado);
    if (cats.length) u.set("cat", cats.join("|"));
    if (n > 1) u.set("pag", String(n));
    const t = u.toString();
    return "/admin/productos" + (t ? "?" + t : "");
  };
  const href = (e) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (prov !== "todos") u.set("prov", prov);
    if (e !== "todos") u.set("estado", e);
    if (cats.length) u.set("cat", cats.join("|"));
    const s = u.toString();
    return "/admin/productos" + (s ? "?" + s : "");
  };
  const categoriasRegistradas = await sql`
    select nombre as categoria from categorias order by orden, nombre
  `;
  const categorias = [...new Set([
    ...categoriasRegistradas.map((c) => c.categoria),
    ...categoriasProductos.map((c) => c.categoria),
  ])].filter(Boolean).sort((a, b) => a.localeCompare(b, "es"));
  const hrefCat = (c) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (prov !== "todos") u.set("prov", prov);
    if (estado !== "todos") u.set("estado", estado);
    const nuevas = c === null ? [] : cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c];
    if (nuevas.length) u.set("cat", nuevas.join("|"));
    const t = u.toString();
    return "/admin/productos" + (t ? "?" + t : "");
  };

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

  const hayAlertas = alertas.sin_stock > 0 || alertas.bajo_costo > 0 || alertas.sin_precio > 0;

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      {/* Header */}
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-marino/10">
              <FiPackage className="h-5 w-5 text-marino" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-neutral-900">Productos</h1>
              <p className="text-xs text-neutral-400">{stats.total} en catalogo</p>
            </div>
          </div>
        </div>
        <Link
          href="/admin/productos/nuevo"
          className="flex items-center gap-1.5 rounded-xl bg-intenso px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-intenso/20 hover:bg-marino active:scale-[0.98] transition-all"
        >
          <FiPlus className="h-4 w-4" />
          Nuevo
        </Link>
      </div>

      {/* Stats */}
      <div className="mb-4 grid grid-cols-4 gap-2">
        {[
          ["A la venta", stats.venta, "text-emerald-600", "bg-emerald-50 border-emerald-100"],
          ["Ocultos", stats.oculto, "text-neutral-500", "bg-neutral-50 border-neutral-100"],
          ["Por vencer", stats.vencen, stats.vencen ? "text-amber-600" : "text-neutral-400", stats.vencen ? "bg-amber-50 border-amber-100" : "bg-neutral-50 border-neutral-100"],
          ["Sin stock", alertas.sin_stock, alertas.sin_stock ? "text-red-600" : "text-neutral-400", alertas.sin_stock ? "bg-red-50 border-red-100" : "bg-neutral-50 border-neutral-100"],
        ].map(([t, n, tc, bg]) => (
          <div key={t} className={"rounded-xl border p-2 text-center " + bg}>
            <p className={"text-lg font-bold " + tc}>{n}</p>
            <p className="text-[10px] text-neutral-500 leading-tight">{t}</p>
          </div>
        ))}
      </div>

      {/* Alerta */}
      {hayAlertas && (
        <Link href="/admin/diagnostico" className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="text-xs text-amber-800">
            <p className="font-semibold">Revisar productos</p>
            <p className="mt-0.5 text-amber-700">
              {[
                alertas.bajo_costo > 0 && alertas.bajo_costo + " bajo costo",
                alertas.sin_stock > 0 && alertas.sin_stock + " sin stock",
                alertas.sin_precio > 0 && alertas.sin_precio + " sin precio",
              ].filter(Boolean).join(" . ")}
            </p>
          </div>
        </Link>
      )}

      {/* Errores */}
      {["pedidos", "borrar"].includes(sp?.error) && (
        <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{ERRORES[sp.error]}</p>
      )}

      {/* Tabs proveedor */}
      <div className="mb-3 flex gap-1 rounded-xl bg-neutral-100 p-1">
        {tabs.map(([v, t, n]) => (
          <Link
            key={v}
            href={hrefProv(v)}
            className={
              "flex-1 shrink-0 whitespace-nowrap rounded-lg px-2 py-2 text-center text-xs font-medium transition-all " +
              (prov === v ? "bg-white text-marino shadow-sm" : "text-neutral-500 hover:text-neutral-700")
            }
          >
            {t} <span className="opacity-60">{n}</span>
          </Link>
        ))}
      </div>

      {/* Buscador */}
      <form method="get" className="mb-3 flex gap-2">
        {estado !== "todos" && <input type="hidden" name="estado" value={estado} />}
        {prov !== "todos" && <input type="hidden" name="prov" value={prov} />}
        {cats.length > 0 && <input type="hidden" name="cat" value={cats.join("|")} />}
        <div className="relative flex-1">
          <FiSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input name="q" defaultValue={q} placeholder="Buscar producto o categoria..." className={campo + " pl-9"} />
        </div>
        <button className="rounded-xl bg-marino px-4 text-sm font-medium text-white hover:bg-marino/90 transition-colors">Buscar</button>
      </form>

      {/* Chips estado */}
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-0.5">
        {chips.map(([e, t, n]) => (
          <Link
            key={e}
            href={href(e)}
            className={
              "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium border transition-all " +
              (estado === e
                ? "bg-marino text-white border-marino"
                : "bg-white border-neutral-200 text-neutral-600 hover:border-neutral-300")
            }
          >
            {t} <span className="opacity-70">{n}</span>
          </Link>
        ))}
      </div>

      {/* Categorias */}
      {categorias.length > 0 && (
        <details className="mb-4 rounded-xl border border-neutral-200 bg-white overflow-hidden" open={cats.length > 0}>
          <summary className="cursor-pointer px-4 py-2.5 text-xs font-medium text-neutral-600 hover:bg-neutral-50 transition-colors">
            Categorias{cats.length > 0 ? " (" + cats.length + ")" : ""}
          </summary>
          <div className="flex flex-wrap gap-1.5 px-3 pb-3">
            <Link href={hrefCat(null)} className={"shrink-0 rounded-full px-2.5 py-1 text-xs border transition-all " + (cats.length === 0 ? "bg-marino text-white border-marino" : "bg-white border-neutral-200 text-neutral-600")}>Todas</Link>
            {categorias.map((c) => (
              <Link key={c} href={hrefCat(c)} className={"shrink-0 rounded-full px-2.5 py-1 text-xs border transition-all " + (cats.includes(c) ? "bg-marino text-white border-marino" : "bg-white border-neutral-200 text-neutral-600")}>{c}</Link>
            ))}
          </div>
        </details>
      )}

      {sp?.publicados != null && (
        <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          Se pusieron a la venta {Number(sp.publicados) || 0} producto(s).
        </p>
      )}

      {publicables.length > 0 && (
        <ConfirmarForm action={publicarLista} mensaje={"Publicar " + publicables.length + " productos de esta pagina? Revisa que los precios esten bien."} className="mb-4">
          {publicables.map((p) => <input key={p.id} type="hidden" name="ids" value={p.id} />)}
          <input type="hidden" name="volver" value={hrefPag(pagina)} />
          <button className="w-full rounded-xl bg-intenso px-4 py-3 text-sm font-semibold text-white hover:bg-marino transition-colors">
            Publicar {publicables.length} ocultos de esta pagina
          </button>
        </ConfirmarForm>
      )}

      {prov === "todos" && conteo.central_one > 0 && (
        <Link
          href={"/admin/productos?prov=central_one" + (q ? "&q=" + encodeURIComponent(q) : "")}
          className="mb-4 flex items-center justify-between rounded-xl border border-violet-200 bg-gradient-to-r from-violet-50 to-white px-4 py-3 text-sm"
        >
          <span className="text-violet-800"><span className="font-semibold">Central One</span> . {conteo.central_one} juegos y tarjetas</span>
          <span className="font-semibold text-violet-600">Ver</span>
        </Link>
      )}

      {modoJuegos && (
        <ul className="space-y-2">
          {juegosAdmin.length === 0 && (
            <li className="rounded-xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-500">No hay juegos con ese filtro.</li>
          )}
          {juegosAdmin.map((g) => (
            <li key={g.id} className="group rounded-xl border border-neutral-200 bg-white p-3 hover:border-violet-200 hover:shadow-sm transition-all">
              <div className="flex items-center gap-3">
                <Link href={"/admin/juegos/" + encodeURIComponent(g.id)} className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-neutral-50 border border-neutral-100 text-[10px] text-neutral-400">
                    {g.imagen ? (
                      <img src={g.imagen} alt="" loading="lazy" className="h-full w-full object-contain" />
                    ) : (
                      <FiPackage className="h-5 w-5 text-neutral-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-sm text-neutral-900 group-hover:text-marino transition-colors">{g.nombre}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-violet-50 border border-violet-200 px-1.5 py-0.5 text-[10px] font-medium text-violet-700">Central One</span>
                      <span className="text-[11px] text-neutral-500">{g.total} paquetes . {g.publicados} publicados</span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-marino">{g.desde ? "Desde Bs " + g.desde.toFixed(2) : "Sin precio"}</p>
                  </div>
                </Link>
                <div className="flex shrink-0 flex-col items-center gap-2">
                  <InterruptorJuego familia={String(g.id)} publicados={g.publicados} publicables={g.publicables} total={g.total} nombre={g.nombre} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ul className="space-y-2">
        {!modoJuegos && lista.length === 0 && (
          <li className="rounded-xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-500">No hay productos con ese filtro.</li>
        )}
        {(modoJuegos ? [] : lista).map((p) => {
          const ev = estadoVence(p.vence);
          const et = PROV[p.proveedor] || PROPIO;
          const costo =
            p.proveedor === "streamzone" ? p.costo_proveedor_bs
            : p.proveedor === "central_one" ? p.costo_proveedor_bs_central_one
            : 0;
          const sinStock = p.proveedor && !p.proveedor_disponible;
          return (
            <li key={p.id} className={"group rounded-xl border bg-white p-3 transition-all hover:shadow-sm " + (sinStock ? "border-red-200" : p.activo ? "border-neutral-200 hover:border-intenso/30" : "border-neutral-200 opacity-70")}>
              <div className="flex items-center gap-3">
                <Link href={"/admin/productos/" + p.id} className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-neutral-50 border border-neutral-100 text-[10px] text-neutral-400">
                    {p.imagen_url ? (
                      <img src={p.imagen_url} alt="" loading="lazy" className="h-full w-full object-contain" />
                    ) : (
                      <FiPackage className="h-5 w-5 text-neutral-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-sm text-neutral-900 group-hover:text-marino transition-colors">{p.nombre}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className={"rounded-full px-1.5 py-0.5 text-[10px] font-medium " + et.clase}>{et.texto}</span>
                      <span className="text-[11px] text-neutral-500">{p.categoria || "Sin categoria"}</span>
                      <span className="text-[11px] text-neutral-300">.</span>
                      <span className="text-[11px] text-neutral-500">{TIPOS[p.tipo] || "Clave"}</span>
                    </div>
                    {(ev.clave !== "sin" || sinStock || (p.precio_manual && p.proveedor)) && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {ev.clave !== "sin" && <span className={"rounded-full px-2 py-0.5 text-[10px] " + ev.clase}>{ev.texto}</span>}
                        {sinStock && <span className="rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] text-red-600">Sin stock</span>}
                        {p.precio_manual && p.proveedor && <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] text-neutral-600">Precio manual</span>}
                      </div>
                    )}
                  </div>
                </Link>
                <div className="flex shrink-0 flex-col items-center gap-2">
                  <Interruptor id={p.id} activo={p.activo} />
                  <div className="flex items-center gap-1.5">
                    <Link href={"/admin/productos/" + p.id} aria-label="Editar" className="rounded-full border border-neutral-200 p-1.5 text-neutral-400 hover:text-marino hover:border-marino/30 transition-colors">
                      <FiEdit2 className="h-3.5 w-3.5" />
                    </Link>
                    <EstrellaDestacado id={p.id} destacado={p.destacado} />
                    <BorrarIcono id={p.id} nombre={p.nombre} />
                  </div>
                </div>
              </div>
              {p.tiene_planes ? (
                <Link href={"/admin/productos/" + p.id + "/planes"} className="mt-2 block rounded-lg border border-neutral-100 bg-neutral-50 px-3 py-2 text-xs font-semibold text-marino hover:bg-marino/5 transition-colors">
                  Desde Bs {bs(p.precio)} . Editar planes y precios
                </Link>
              ) : (
                <PrecioPaquete id={p.id} precio={p.precio} costo={costo || 0} sugerido={p.precio_sugerido || 0} sinStock={!!sinStock} />
              )}
            </li>
          );
        })}
      </ul>

      {estado !== "vencen" && (pagina > 1 || hayMas || hayMasJuegos) && (
        <nav className="mt-5 flex items-center justify-between">
          {pagina > 1 ? (
            <Link href={hrefPag(pagina - 1)} className="rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-medium text-marino hover:bg-marino/5 transition-colors">Anterior</Link>
          ) : <span />}
          <span className="text-xs text-neutral-400">Pagina {pagina}</span>
          {hayMas || hayMasJuegos ? (
            <Link href={hrefPag(pagina + 1)} className="rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-medium text-marino hover:bg-marino/5 transition-colors">Siguiente</Link>
          ) : <span />}
        </nav>
      )}

      <div className="mt-6 flex justify-center gap-3 text-xs text-neutral-400">
        <Link href="/admin/registro?f=producto" className="hover:text-marino transition-colors">Historial</Link>
        <span>.</span>
        <Link href="/admin/diagnostico" className="hover:text-marino transition-colors">Diagnostico</Link>
      </div>
    </main>
  );
}
