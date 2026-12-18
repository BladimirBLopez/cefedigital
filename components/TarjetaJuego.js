import Link from "next/link";
import { optimizar } from "@/lib/imagen";
import { FiZap, FiArrowUpRight } from "react-icons/fi";

export default function TarjetaJuego({ j }) {
  const precio = Number(j.precio);
  const tienePrecio = Number.isFinite(precio) && precio > 0;
  const n = Number(j.paquetes) || 0;

  return (
    <Link
      href={`/juego/${encodeURIComponent(j.id)}`}
      aria-label={`Ver paquetes de ${j.nombre}`}
      className="cefe-product-card-v3 cefe-game-card-v3 group"
    >

      <div className="cefe-product-media-v3">

        <span className="cefe-product-media-badge">
          GAMING
        </span>

        {j.imagen ? (
          <img
            src={optimizar(j.imagen, 480)}
            alt={j.nombre}
            loading="lazy"
            decoding="async"
            className="cefe-product-image-v3"
          />
        ) : (
          <div className="cefe-product-placeholder-v3">
            <FiZap className="h-16 w-16" />
          </div>
        )}

      </div>

      <div className="cefe-product-info-v3">

        <span className="cefe-product-category-v3">
          {j.categoria === "gift_card"
            ? "Tarjeta de regalo"
            : "Recarga de juego"}
        </span>

        <p className="cefe-product-title-v3">
          {j.nombre}
        </p>

        <div className="cefe-game-details-v3">

          <p className="cefe-game-packages-v3">
            {n} {n === 1 ? "paquete disponible" : "paquetes disponibles"}
          </p>

          <p className="cefe-product-price-v3">
            {tienePrecio
              ? `Desde Bs ${precio.toFixed(2)}`
              : "Consultar precio"}
          </p>

          <div className="cefe-game-link-v3">
            Ver paquetes
            <FiArrowUpRight className="h-4 w-4" />
          </div>

        </div>

      </div>
    </Link>
  );
}
