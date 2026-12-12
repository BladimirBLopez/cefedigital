import { sql } from "@/lib/db";
import { limpiarWhatsapp } from "@/lib/ajustes";
import { asegurarEsquema } from "@/lib/esquema";
import BotonConfirmar from "@/components/BotonConfirmar";
import { confirmarPago, marcarEntregado, cancelarPedido, procesarPedidoStreamZone, procesarPedidoCentralOne } from "../acciones-pedidos";
import { FiSearch, FiShoppingBag, FiMessageCircle, FiCheck, FiX, FiRefreshCw, FiClock, FiZap } from "react-icons/fi";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pedidos" };

const COLOR = {
  pendiente: { bg: "bg-amber-50", borde: "border-amber-200", texto: "text-amber-700", badge: "bg-amber-100 text-amber-700 border-amber-200" },
  pagado: { bg: "bg-blue-50", borde: "border-blue-200", texto: "text-blue-700", badge: "bg-blue-100 text-blue-700 border-blue-200" },
  entregado: { bg: "bg-emerald-50", borde: "border-emerald-200", texto: "text-emerald-700", badge: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  cancelado: { bg: "bg-neutral-50", borde: "border-neutral-200", texto: "text-neutral-500", badge: "bg-neutral-100 text-neutral-500 border-neutral-200" },
};

const LABEL = { pendiente: "Pendiente", pagado: "Pagado", entregado: "Entregado", cancelado: "Cancelado" };

const ESTADOS = [
  ["pendiente", "Pendientes"],
  ["pagado", "Pagados"],
  ["entregado", "Entregados"],
  ["cancelado", "Cancelados"],
];

const ERRORES = {
  pago: "No se pudo confirmar el pago.",
  entrega: "No se pudo marcar como entregado.",
  ya_entregado: "Ese pedido ya estaba entregado.",
  cancelado: "Ese pedido esta cancelado.",
  no_existe: "El pedido no existe.",
  fallo: "No se pudo confirmar, intenta de nuevo.",
  cancelacion: "No se pudo cancelar.",
  streamzone: "No se pudo procesar StreamZone. Revisa la conexion y el saldo.",
  centralone: "No se pudo procesar Central One. Revisa la conexion y el saldo.",
};

const fecha = (d) => new Date(d).toLocaleString("es-BO", { timeZone: "America/La_Paz", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const campo = "w-full rounded-xl bg-white border border-neutral-200 px-4 py-2.5 outline-none focus:border-intenso focus:ring-1 focus:ring-intenso/30 text-sm";

export default async function Pedidos({ searchParams }) {
  await asegurarEsquema();
  const sp = await searchParams;
  const q = sp?.q ? String(sp.q).trim().slice(0, 40) : null;
  const estado = ESTADOS.some(([e]) => e === sp?.estado) ? sp.estado : null;

  const conteos = await sql`select estado, count(*)::int as n from pedidos group by estado`;
  const cuenta = Object.fromEntries(conteos.map((c) => [c.estado, c.n]));
  const total = conteos.reduce((s, c) => s + c.n, 0);

  const pedidos = await sql`
    select p.id, p.codigo, p.total::float as total, p.estado, p.creado_en, p.entregado_en, c.nombre, c.whatsapp,
      (select string_agg(
        pi.cantidad || ' x ' || pr.nombre ||
        coalesce(
          ' (' || pi.plan_nombre ||
          case
            when pi.plan_compartida is true and pi.plan_nombre not ilike '%Perfil compartido%' then ' . Perfil compartido'
            when pi.plan_compartida is false and pi.plan_nombre not ilike '%Cuenta completa%' then ' . Cuenta completa'
            else ''
          end ||
          case when pi.plan_pantallas is not null
            and coalesce(pi.plan_nombre, '') not ilike '%pantalla%' then
            ' . ' || pi.plan_pantallas ||
            case when pi.plan_pantallas = 1 then ' pantalla' else ' pantallas' end
            else '' end ||
          case when pi.plan_perfiles is not null then
            ' . ' || pi.plan_perfiles ||
            case when pi.plan_perfiles = 1 then ' perfil' else ' perfiles' end
            else '' end ||
          case when nullif(pi.plan_calidad, '') is not null then
            ' . Calidad ' || pi.plan_calidad else '' end ||
          case when nullif(pi.plan_dispositivos, '') is not null then
            ' . Dispositivos: ' || pi.plan_dispositivos else '' end || ')',
          ''
        ) ||
        coalesce(' [ID: ' || pi.dato_cliente || ']', ''),
        ', '
      )
         from pedido_items pi join productos pr on pr.id = pi.producto_id
         where pi.pedido_id = p.id) as detalle,
      (select sum(pi.cantidad * (pi.precio_unit - pi.costo_unit))::float
         from pedido_items pi where pi.pedido_id = p.id and pi.costo_unit is not null) as ganancia,
      (select count(*)::int
       from pedido_items spi
       join productos spr on spr.id = spi.producto_id
       where spi.pedido_id = p.id and spr.proveedor = 'streamzone'
      ) as streamzone_items,
      (select count(*)::int from streamzone_compras sc
       where sc.pedido_id = p.id and sc.estado = 'completado'
      ) as streamzone_completados,
      (select count(*)::int from streamzone_compras sc
       where sc.pedido_id = p.id
         and (
           sc.estado in ('pendiente', 'error')
           or (sc.estado = 'procesando' and
             (sc.procesando_en is null or sc.procesando_en < now() - interval '10 minutes'))
         )
      ) as streamzone_reintentables,
      (select count(*)::int from streamzone_compras sc
       where sc.pedido_id = p.id
      ) as streamzone_registrados,
      (select count(*)::int
       from pedido_items cpi
       join productos cpr on cpr.id = cpi.producto_id
       where cpi.pedido_id = p.id and cpr.proveedor = 'central_one'
      ) as co_items,
      (select count(*)::int from central_one_compras cc
       where cc.pedido_id = p.id and cc.estado = 'completado'
      ) as co_completados,
      (select count(*)::int from central_one_compras cc
       where cc.pedido_id = p.id and cc.estado = 'procesando'
      ) as co_procesando,
      (select count(*)::int from central_one_compras cc
       where cc.pedido_id = p.id
         and cc.estado in ('pendiente', 'incierto', 'error', 'fallido')
      ) as co_reintentables,
      (select count(*)::int from central_one_compras cc
       where cc.pedido_id = p.id
      ) as co_registrados,
      (select count(*)::int
       from pedido_items opi
       join productos opr on opr.id = opi.producto_id
       where opi.pedido_id = p.id and opr.proveedor is null
      ) as propios_items
    from pedidos p join clientes c on c.id = p.cliente_id
    where (${q}::text is null or p.codigo ilike '%' || ${q} || '%' or c.nombre ilike '%' || ${q} || '%' or c.whatsapp ilike '%' || ${q} || '%')
      and (${estado}::text is null or p.estado = ${estado})
    order by p.id desc limit 50`;

  const href = (e) => {
    const u = new URLSearchParams();
    if (e) u.set("estado", e);
    if (q) u.set("q", q);
    const s = u.toString();
    return "/admin/pedidos" + (s ? "?" + s : "");
  };

  const pendientes = cuenta.pendiente || 0;
  const pagados = cuenta.pagado || 0;

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      {/* Header */}
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-marino/10">
            <FiShoppingBag className="h-5 w-5 text-marino" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-neutral-900">Pedidos</h1>
            <p className="text-xs text-neutral-400">{total} en total</p>
          </div>
        </div>
      </div>

      {/* Resumen rapido */}
      {(pendientes > 0 || pagados > 0) && (
        <div className="mb-4 grid grid-cols-2 gap-2">
          {pendientes > 0 && (
            <a href={href("pendiente")} className="rounded-xl border border-amber-200 bg-amber-50 p-3 hover:shadow-sm transition-all">
              <div className="flex items-center gap-2">
                <FiClock className="h-4 w-4 text-amber-600" />
                <span className="text-xs font-medium text-amber-800">Esperando pago</span>
              </div>
              <p className="text-2xl font-bold text-amber-700 mt-1">{pendientes}</p>
            </a>
          )}
          {pagados > 0 && (
            <a href={href("pagado")} className="rounded-xl border border-blue-200 bg-blue-50 p-3 hover:shadow-sm transition-all">
              <div className="flex items-center gap-2">
                <FiZap className="h-4 w-4 text-blue-600" />
                <span className="text-xs font-medium text-blue-800">Por entregar</span>
              </div>
              <p className="text-2xl font-bold text-blue-700 mt-1">{pagados}</p>
            </a>
          )}
        </div>
      )}

      {/* Tabs de estado */}
      <div className="mb-3 flex gap-1 rounded-xl bg-neutral-100 p-1">
        <a href={href(null)} className={"flex-1 rounded-lg px-2 py-2 text-center text-xs font-medium transition-all " + (!estado ? "bg-white text-marino shadow-sm" : "text-neutral-500")}>
          Todos <span className="opacity-60">{total}</span>
        </a>
        {ESTADOS.map(([e, t]) => (
          <a key={e} href={href(e)} className={"flex-1 rounded-lg px-2 py-2 text-center text-xs font-medium transition-all " + (estado === e ? "bg-white text-marino shadow-sm" : "text-neutral-500")}>
            {t.replace("s", "").replace("do", ".")} <span className="opacity-60">{cuenta[e] || 0}</span>
          </a>
        ))}
      </div>

      {/* Buscador */}
      <form method="GET" className="mb-4 flex gap-2">
        {estado && <input type="hidden" name="estado" value={estado} />}
        <div className="relative flex-1">
          <FiSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input name="q" defaultValue={q || ""} placeholder="Codigo, nombre o WhatsApp..." className={campo + " pl-9"} />
        </div>
        <button className="rounded-xl bg-marino px-4 text-sm font-medium text-white hover:bg-marino/90 transition-colors">Buscar</button>
      </form>

      {q && <p className="text-xs text-neutral-500 mb-3">Resultados para &quot;{q}&quot; . <a href={href(estado)} className="underline text-marino">Limpiar</a></p>}

      {/* Errores y avisos */}
      {sp?.error && <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{ERRORES[sp.error] || ERRORES.fallo}</p>}

      {sp?.aviso === "central_one_procesado" && (
        <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Central One procesado. Revisa el estado.</p>
      )}
      {sp?.aviso === "streamzone_procesado" && (
        <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">StreamZone procesado. Revisa el estado.</p>
      )}

      {/* Lista de pedidos */}
      <ul className="space-y-3">
        {pedidos.length === 0 && (
          <li className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">
            {q || estado ? "No se encontro ningun pedido." : "Todavia no hay pedidos."}
          </li>
        )}
        {pedidos.map((p) => {
          const c = COLOR[p.estado] || COLOR.cancelado;
          const wp = limpiarWhatsapp(p.whatsapp);
          const mensaje = encodeURIComponent("Hola " + p.nombre + ", te escribo por tu pedido " + p.codigo + ".");
          const szTotal = Number(p.streamzone_items || 0);
          const szOk = Number(p.streamzone_completados || 0);
          const coTotal = Number(p.co_items || 0);
          const coOk = Number(p.co_completados || 0);
          const coProcesando = Number(p.co_procesando || 0);
          const propios = Number(p.propios_items || 0);

          const szPendiente = szTotal > 0 && szOk < szTotal;
          const coPendiente = coTotal > 0 && coOk < coTotal;
          const todoAutomatico = propios === 0 && (szTotal > 0 || coTotal > 0);
          const szListo = szTotal > 0 && szOk === szTotal;
          const coListo = coTotal > 0 && coOk === coTotal;

          return (
            <li key={p.id} className={"rounded-xl border bg-white overflow-hidden transition-all hover:shadow-sm " + (p.estado === "pagado" && (szPendiente || coPendiente) ? "border-amber-300" : "border-neutral-200")}>
              {/* Cabecera */}
              <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-sm font-bold text-marino">{p.codigo}</span>
                  <span className={"rounded-full border px-2 py-0.5 text-[10px] font-medium " + c.badge}>{LABEL[p.estado]}</span>
                </div>
                <span className="text-[11px] text-neutral-400 shrink-0">{fecha(p.creado_en)}</span>
              </div>

              {/* Contenido */}
              <div className="px-4 pb-3">
                <p className="text-sm text-neutral-700 leading-relaxed">{p.detalle}</p>

                <div className="mt-2 flex items-center gap-2 text-xs text-neutral-500">
                  <span>{p.nombre}</span>
                  {wp && (
                    <>
                      <span className="text-neutral-300">.</span>
                      <a href={"https://wa.me/" + wp + "?text=" + mensaje} className="text-esmeralda hover:underline flex items-center gap-0.5">
                        <FiMessageCircle className="h-3 w-3" /> WhatsApp
                      </a>
                    </>
                  )}
                </div>

                {/* Estado de proveedores */}
                {["pagado", "entregado"].includes(p.estado) && (szTotal > 0 || coTotal > 0 || propios > 0) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {szTotal > 0 && (
                      <span className={"inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium " + (szListo ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-sky-50 border-sky-200 text-sky-700")}>
                        {szListo ? <FiCheck className="h-3 w-3" /> : <FiRefreshCw className="h-3 w-3" />}
                        SZ {szOk}/{szTotal}
                      </span>
                    )}
                    {coTotal > 0 && (
                      <span className={"inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium " + (coListo ? "bg-emerald-50 border-emerald-200 text-emerald-700" : coProcesando > 0 ? "bg-amber-50 border-amber-200 text-amber-700" : "bg-violet-50 border-violet-200 text-violet-700")}>
                        {coListo ? <FiCheck className="h-3 w-3" /> : <FiRefreshCw className="h-3 w-3" />}
                        CO {coOk}/{coTotal}{coProcesando > 0 ? " (" + coProcesando + " procesando)" : ""}
                      </span>
                    )}
                    {propios > 0 && (
                      <span className={"inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium " + (p.estado === "entregado" ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-neutral-50 border-neutral-200 text-neutral-600")}>
                        {p.estado === "entregado" ? <FiCheck className="h-3 w-3" /> : <FiMessageCircle className="h-3 w-3" />}
                        {propios} propio{propios > 1 ? "s" : ""}{p.estado !== "entregado" ? " (WhatsApp)" : ""}
                      </span>
                    )}
                    {todoAutomatico && szListo && (coTotal === 0 || coListo) && p.estado === "pagado" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-300 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <FiCheck className="h-3 w-3" /> Todo entregado automaticamente
                      </span>
                    )}
                  </div>
                )}

                {/* Precio y ganancia */}
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-sm font-bold text-neutral-900">Bs {p.total.toFixed(2)}</span>
                  {p.ganancia != null && p.ganancia > 0 && (
                    <span className="text-xs font-medium text-emerald-600">+Bs {p.ganancia.toFixed(2)}</span>
                  )}
                </div>

                {p.estado === "entregado" && p.entregado_en && (
                  <p className="text-[11px] text-neutral-400 mt-1">Entregado: {fecha(p.entregado_en)}</p>
                )}
              </div>

              {/* Acciones */}
              {p.estado !== "cancelado" && p.estado !== "entregado" && (
                <div className="flex flex-wrap gap-2 border-t border-neutral-100 px-4 py-2.5 bg-neutral-50/50">
                  {p.estado === "pendiente" && (
                    <>
                      <form action={confirmarPago}>
                        <input type="hidden" name="id" value={p.id} />
                        <BotonConfirmar mensaje={"Confirmar pago del pedido " + p.codigo + "?"} className="inline-flex items-center gap-1 text-xs rounded-lg bg-intenso hover:bg-marino text-white font-semibold px-3 py-1.5 transition-colors">
                          <FiCheck className="h-3 w-3" /> Confirmar pago
                        </BotonConfirmar>
                      </form>
                      <form action={cancelarPedido}>
                        <input type="hidden" name="id" value={p.id} />
                        <BotonConfirmar mensaje={"Cancelar el pedido " + p.codigo + "?"} className="inline-flex items-center gap-1 text-xs rounded-lg border border-red-200 text-red-600 px-3 py-1.5 hover:bg-red-50 transition-colors">
                          <FiX className="h-3 w-3" /> Cancelar
                        </BotonConfirmar>
                      </form>
                    </>
                  )}
                  {p.estado === "pagado" && propios > 0 && (
                    <form action={marcarEntregado}>
                      <input type="hidden" name="id" value={p.id} />
                      <BotonConfirmar mensaje={"Marcar como entregado el pedido " + p.codigo + "?"} className="inline-flex items-center gap-1 text-xs rounded-lg bg-esmeralda text-marino font-semibold px-3 py-1.5 hover:bg-esmeralda/80 transition-colors">
                        <FiCheck className="h-3 w-3" /> Marcar entregado
                      </BotonConfirmar>
                    </form>
                  )}
                  {["pagado", "entregado"].includes(p.estado) && szTotal > szOk &&
                    (Number(p.streamzone_reintentables || 0) > 0 || Number(p.streamzone_registrados || 0) < szTotal) && (
                    <form action={procesarPedidoStreamZone}>
                      <input type="hidden" name="id" value={p.id} />
                      <BotonConfirmar mensaje={"Procesar StreamZone del pedido " + p.codigo + "? Puede debitar saldo."} className="inline-flex items-center gap-1 text-xs rounded-lg border border-sky-200 text-sky-700 px-3 py-1.5 hover:bg-sky-50 transition-colors">
                        <FiRefreshCw className="h-3 w-3" /> Reintentar SZ
                      </BotonConfirmar>
                    </form>
                  )}
                  {["pagado", "entregado"].includes(p.estado) && coTotal > coOk &&
                    (Number(p.co_reintentables || 0) > 0 || coProcesando > 0 || Number(p.co_registrados || 0) < coTotal) && (
                    <form action={procesarPedidoCentralOne}>
                      <input type="hidden" name="id" value={p.id} />
                      <BotonConfirmar mensaje={"Procesar Central One del pedido " + p.codigo + "? Puede gastar saldo."} className="inline-flex items-center gap-1 text-xs rounded-lg border border-violet-200 text-violet-700 px-3 py-1.5 hover:bg-violet-50 transition-colors">
                        <FiRefreshCw className="h-3 w-3" /> Reintentar CO
                      </BotonConfirmar>
                    </form>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
