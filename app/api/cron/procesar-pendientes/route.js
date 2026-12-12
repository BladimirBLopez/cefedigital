import { sql } from "@/lib/db";
import { asegurarEsquema } from "@/lib/esquema";
import { procesarComprasStreamZone } from "@/lib/comprar-streamzone";
import {
  procesarComprasCentralOne,
  sincronizarEstadoCentralOne
} from "@/lib/comprar-central-one";
import { cerrarPedidoSiCompleto } from "@/lib/auto-entrega";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request) {
  const secreto = process.env.CRON_SECRET;

  if (
    !secreto ||
    request.headers.get("authorization") !== `Bearer ${secreto}`
  ) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    await asegurarEsquema();

    const resumen = {
      streamzone_reintentos: 0,
      central_one_reintentos: 0,
      central_one_revisados: 0,
      pedidos_cerrados: 0,
      errores: []
    };

    const szFallidas = await sql`
      select distinct sc.pedido_id
      from streamzone_compras sc
      join pedidos p on p.id = sc.pedido_id
      where sc.estado = 'error'
        and sc.intentos < 5
        and p.estado in ('pagado', 'entregado')
    `;

    for (const { pedido_id } of szFallidas) {
      try {
        await procesarComprasStreamZone(pedido_id);
        resumen.streamzone_reintentos++;
      } catch (e) {
        resumen.errores.push(`SZ ${pedido_id}: ${e?.message || "?"}`);
      }
    }

    const coFallidas = await sql`
      select distinct cc.pedido_id
      from central_one_compras cc
      join pedidos p on p.id = cc.pedido_id
      where cc.estado in ('error', 'fallido')
        and cc.intentos < 5
        and p.estado in ('pagado', 'entregado')
    `;

    for (const { pedido_id } of coFallidas) {
      try {
        await procesarComprasCentralOne(pedido_id, {});
        resumen.central_one_reintentos++;
      } catch (e) {
        resumen.errores.push(`CO ${pedido_id}: ${e?.message || "?"}`);
      }
    }

    const coAtascadas = await sql`
      select distinct cc.pedido_id
      from central_one_compras cc
      join pedidos p on p.id = cc.pedido_id
      where cc.estado = 'procesando'
        and cc.central_one_order_id is not null
        and cc.actualizado_en < now() - interval '30 minutes'
        and p.estado in ('pagado', 'entregado')
    `;

    for (const { pedido_id } of coAtascadas) {
      try {
        const r = await sincronizarEstadoCentralOne(pedido_id);
        resumen.central_one_revisados += r.revisadas || 0;
      } catch (e) {
        resumen.errores.push(`CO sync ${pedido_id}: ${e?.message || "?"}`);
      }
    }

    const pedidosPagados = await sql`
      select distinct p.id
      from pedidos p
      join pedido_items pi on pi.pedido_id = p.id
      join productos pr on pr.id = pi.producto_id
      where p.estado = 'pagado'
        and pr.proveedor is not null
        and pr.proveedor != ''
    `;

    for (const { id } of pedidosPagados) {
      try {
        const cerrado = await cerrarPedidoSiCompleto(id);
        if (cerrado) resumen.pedidos_cerrados++;
      } catch (e) {
        resumen.errores.push(`Cierre ${id}: ${e?.message || "?"}`);
      }
    }

    return Response.json({
      ok: true,
      ...resumen,
      errores: resumen.errores.length > 0
        ? resumen.errores.slice(0, 10)
        : undefined
    });
  } catch (error) {
    console.error("Cron procesar-pendientes:", error);

    return Response.json(
      { ok: false, error: "Error en procesamiento de pendientes." },
      { status: 500 }
    );
  }
}
