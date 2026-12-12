import { procesarComprasStreamZone } from "@/lib/comprar-streamzone";
import { procesarComprasCentralOne } from "@/lib/comprar-central-one";
import { cerrarPedidoSiCompleto } from "@/lib/auto-entrega";

export async function procesarComprasProveedores(pedidoId, opciones = {}) {
  const resultado = {};
  let primerError = null;

  try {
    resultado.streamzone = await procesarComprasStreamZone(pedidoId);
  } catch (error) {
    primerError = primerError || error;
  }

  try {
    resultado.central_one = await procesarComprasCentralOne(pedidoId, opciones);
  } catch (error) {
    console.error("Procesamiento Central One:", error?.message || "");
    primerError = primerError || error;
  }

  // Auto-cerrar pedido si TODOS los items de proveedor están completados
  try {
    resultado.cerrado = await cerrarPedidoSiCompleto(pedidoId);
  } catch (error) {
    console.error("Auto-cierre pedido:", error?.message || "");
  }

  if (primerError) throw primerError;

  return resultado;
}
