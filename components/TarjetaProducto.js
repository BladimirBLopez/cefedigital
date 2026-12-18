import Link from "next/link";
import { optimizar } from "@/lib/imagen";
import { iconoCategoria } from "@/lib/iconosCategoria";
import AccionTarjeta from "./AccionTarjeta";
import { limpiarNombre } from "@/lib/nombre-producto";
import { etiquetaCategoria } from "@/lib/categorias-tienda";

export default function TarjetaProducto({ p }) {
  const Icono = iconoCategoria(p.categoria);
  const nombre = limpiarNombre(p.nombre);
  const categoriaVisible = etiquetaCategoria(p.categoria, p.nombre);
  const precio = Number(p.precio);

  const tienePrecio =
    p.precio !== null &&
    p.precio !== undefined &&
    Number.isFinite(precio);

  return (
    <article className="cefe-product-card-v3 group">

      <Link
        href={`/producto/${p.slug}`}
        aria-label={`Ver ${nombre}`}
        className="cefe-product-media-v3"
      >
        <span className="cefe-product-media-badge">
          CEFE DIGITAL
        </span>

        {p.imagen_url ? (
          <img
            src={optimizar(p.imagen_url, 480)}
            alt={nombre}
            loading="lazy"
            decoding="async"
            className="cefe-product-image-v3"
          />
        ) : (
          <div className="cefe-product-placeholder-v3">
            <Icono className="h-16 w-16" />
          </div>
        )}
      </Link>

      <div className="cefe-product-info-v3">

        <span className="cefe-product-category-v3">
          {categoriaVisible}
        </span>

        <Link
          href={`/producto/${p.slug}`}
          className="cefe-product-title-v3"
        >
          {nombre}
        </Link>

        <div className="cefe-product-price-area-v3">

          <div className="cefe-product-price-info-v3">
            {p.con_planes && (
              <span className="cefe-product-from-v3">
                Desde
              </span>
            )}

            {tienePrecio ? (
              <p className="cefe-product-price-v3">
                Bs {precio.toFixed(2)}
              </p>
            ) : (
              <p className="cefe-product-price-consult-v3">
                Consultar precio
              </p>
            )}
          </div>

          <AccionTarjeta p={{ ...p, nombre }} />

        </div>

      </div>
    </article>
  );
}
