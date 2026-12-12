import { sql } from "@/lib/db";
import { asegurarEsquema } from "@/lib/esquema";

/**
 * Marca un pedido como "entregado" si TODOS sus items de proveedor
 * fueron completados (StreamZone + Central One).
 * Los items sin proveedor (propios) no bloquean la entrega automática.
 */
export async function cerrarPedidoSiCompleto(pedidoId) {
  const id = Number(pedidoId);
  if (!Number.isInteger(id) || id <= 0) return null;

  await asegurarEsquema();

  const [r] = await sql`
    update pedidos p
    set estado = 'entregado',
        entregado_en = now()
    where p.id = ${id}
      and p.estado = 'pagado'
      and not exists (
        select 1
        from pedido_items pi
        join productos pr on pr.id = pi.producto_id
        where pi.pedido_id = p.id
          and pr.proveedor is not null
          and pr.proveedor != ''
          and (
            (pr.proveedor = 'streamzone' and not exists (
              select 1 from streamzone_compras sc
              where sc.pedido_item_id = pi.id and sc.estado = 'completado'
            ))
            or
            (pr.proveedor = 'central_one' and not exists (
              select 1 from central_one_compras cc
              where cc.pedido_item_id = pi.id and cc.estado = 'completado'
            ))
          )
      )
    returning p.id, p.codigo
  `;

  if (r) {
    await sql`
      update pedido_items pi
      set vence_en = case
        when coalesce(pi.duracion_dias, 0) > 0
          then now() + make_interval(days => pi.duracion_dias)
        else null
      end
      where pi.pedido_id = ${id}
        and pi.vence_en is null
    `;
  }

  return r || null;
}
