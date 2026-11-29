"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { asegurarEsquema } from "@/lib/esquema";
import { subirFoto } from "@/lib/cloudinary";
import { anotar } from "@/lib/registro";

export async function guardarFichaJuego(formData) {
  await requireAdmin();
  await asegurarEsquema();
  const id = String(formData.get("familia_id") || "").trim().slice(0, 120);
  if (!id) redirect("/admin/productos?prov=central_one");
  const base = "/admin/juegos/" + encodeURIComponent(id);

  const [ok] = await sql`
    select id from productos
    where proveedor = 'central_one' and central_one_family_id = ${id}
    limit 1`;
  if (!ok) redirect(base);

  if (formData.get("quitar_foto") === "1") {
    await sql`delete from juegos_imagen where familia_id = ${id}`;
  } else {
    let url = null;
    try {
      url = await subirFoto(formData.get("foto"));
    } catch {
      redirect(base + "?error=foto");
    }
    if (url) {
      await sql`
        insert into juegos_imagen (familia_id, imagen_url)
        values (${id}, ${url})
        on conflict (familia_id)
        do update set imagen_url = excluded.imagen_url, actualizado_en = now()`;
    }
  }

  if (formData.has("categoria")) {
    const cat = String(formData.get("categoria") || "").trim().slice(0, 40);
    if (cat) {
      const r = await sql`
        update productos set categoria = ${cat}
        where proveedor = 'central_one' and central_one_family_id = ${id}
          and categoria is distinct from ${cat}
        returning id`;
      if (r.length) {
        await anotar("editar", "producto", r[0].id, `Cambió la categoría a "${cat}" en ${r.length} paquete(s) de un juego`);
      }
    }
  }

  revalidatePath("/");
  revalidatePath("/admin/productos");
  revalidatePath(base);
  redirect(base + "?ok=1");
}

export async function alternarJuego(formData) {
  await requireAdmin();
  await asegurarEsquema();
  const id = String(formData.get("familia_id") || "").trim().slice(0, 120);
  const publicar = formData.get("publicar") === "1";
  if (!id) return { ok: false };
  if (publicar && formData.get("confirmo") !== "on") return { ok: false };

  const r = publicar
    ? await sql`
        update productos set activo = true
        where proveedor = 'central_one' and central_one_family_id = ${id}
          and not activo and precio > 0 and proveedor_disponible = true
        returning id`
    : await sql`
        update productos set activo = false
        where proveedor = 'central_one' and central_one_family_id = ${id}
          and activo
        returning id`;

  const [c] = await sql`
    select max(central_one_family_name) as nombre,
           count(*) filter (where activo)::int as publicados,
           count(*) filter (where not activo and precio > 0 and proveedor_disponible)::int as publicables,
           count(*) filter (where not activo and not (coalesce(precio, 0) > 0 and coalesce(proveedor_disponible, false)))::int as saltados
    from productos
    where proveedor = 'central_one' and central_one_family_id = ${id}`;
  const saltados = publicar ? c?.saltados || 0 : 0;

  if (r.length) {
    try {
      await anotar(
        publicar ? "activar" : "ocultar",
        "producto",
        r[0].id,
        (publicar ? "Puso a la venta " : "Ocultó ") + r.length + " paquete(s) · " + (c?.nombre || id) +
          (saltados ? " · saltó " + saltados + " sin stock o precio" : "")
      );
    } catch {}
  }

  revalidatePath("/");
  revalidatePath("/admin/productos");
  revalidatePath("/admin/juegos/" + encodeURIComponent(id));
  return { ok: true, cambiados: r.length, saltados, publicados: c?.publicados || 0, publicables: c?.publicables || 0 };
}

export async function cambiarNombrePaquete(formData) {
  await requireAdmin();
  await asegurarEsquema();
  const id = Number(formData.get("id"));
  const nuevo = String(formData.get("nombre") || "").trim().slice(0, 120);
  if (!Number.isInteger(id)) return { ok: false };
  const [antes] = await sql`
    select nombre, nombre_editado from productos
    where id = ${id} and proveedor = 'central_one'`;
  if (!antes) return { ok: false };
  const valor = nuevo && nuevo !== antes.nombre ? nuevo : null;
  await sql`update productos set nombre_editado = ${valor}::text where id = ${id}`;
  try {
    if ((antes.nombre_editado || null) !== valor) {
      await anotar(
        "editar",
        "producto",
        id,
        valor
          ? `Nombre "${antes.nombre_editado || antes.nombre}" → "${valor}"`
          : `Restauró el nombre original "${antes.nombre}"`
      );
    }
  } catch {}
  revalidatePath("/admin/productos");
  return { ok: true, nombre_editado: valor || "" };
}

const PESTANAS = {
  recargas: "Recargas",
  membresias: "Membresías",
  pases: "Pases",
  tarjetas: "Tarjetas de regalo",
  otros: "Otros",
};

export async function cambiarEtiquetaPestana(formData) {
  await requireAdmin();
  await asegurarEsquema();
  const llave = String(formData.get("llave") || "");
  const defecto = PESTANAS[llave];
  if (!defecto) return { ok: false };
  const nuevo = String(formData.get("rotulo") || "").trim().slice(0, 30);
  const valor = nuevo && nuevo !== defecto ? nuevo : null;
  const [antes] = await sql`select rotulo from etiquetas_pestana where llave = ${llave}`;
  if (valor) {
    await sql`
      insert into etiquetas_pestana (llave, rotulo) values (${llave}, ${valor})
      on conflict (llave) do update set rotulo = excluded.rotulo`;
  } else {
    await sql`delete from etiquetas_pestana where llave = ${llave}`;
  }
  try {
    if ((antes?.rotulo || null) !== valor) {
      await anotar(
        "editar",
        "ajuste",
        0,
        valor ? `Pestaña "${defecto}" ahora se llama "${valor}"` : `Pestaña "${defecto}" vuelve a su nombre original`
      );
    }
  } catch {}
  return { ok: true, rotulo: valor || defecto };
}
