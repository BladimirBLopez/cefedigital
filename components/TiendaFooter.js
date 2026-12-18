import Link from "next/link";
import { limpiarWhatsapp } from "@/lib/ajustes";
import { FaWhatsapp } from "react-icons/fa";
import {
  FiShield,
  FiClock,
  FiCreditCard,
  FiArrowRight,
  FiShoppingBag
} from "react-icons/fi";

export default function TiendaFooter({ nombre, whatsapp }) {
  const n = limpiarWhatsapp(whatsapp);

  return (
    <footer className="cefe-footer cefe-footer-v3">
      <div className="cefe-footer-top-v3">

        <div className="cefe-footer-brand-v3">
          <Link href="/" aria-label="Volver al inicio"
            className="cefe-footer-logo-v3">
            <img src="/logo.png" alt={nombre} />
          </Link>

          <p className="cefe-footer-brand-title-v3">
            Tu mundo digital comienza aquí.
          </p>

          <p className="cefe-footer-description-v3">
            Encuentra productos digitales, entretenimiento,
            licencias y recargas en un solo lugar.
          </p>

          {n && (
            <a href={`https://wa.me/${n}`}
              target="_blank"
              rel="noopener noreferrer"
              className="cefe-footer-whatsapp-v3">
              <FaWhatsapp className="h-5 w-5" />
              Hablar con soporte
              <FiArrowRight className="h-4 w-4" />
            </a>
          )}
        </div>

        <div className="cefe-footer-column-v3">
          <h3>Explora la tienda</h3>
          <ul>
            <li><Link href="/">Inicio</Link></li>
            <li><Link href="/?todos=1">Catálogo completo</Link></li>
            <li><Link href="/?juegos=1">Recargas de juegos</Link></li>
            <li><Link href="/carrito">Mi carrito</Link></li>
          </ul>
        </div>

        <div className="cefe-footer-column-v3">
          <h3>Compra con confianza</h3>
          <ul className="cefe-footer-benefits-v3">
            <li><FiCreditCard /><span>Pago por QR</span></li>
            <li><FiShield /><span>Garantía de 7 días</span></li>
            <li><FiClock /><span>Atención personalizada</span></li>
            <li><FiShoppingBag /><span>Productos digitales</span></li>
          </ul>
        </div>

        <div className="cefe-footer-column-v3">
          <h3>Información</h3>
          <ul>
            <li><Link href="/garantia">Garantía y términos</Link></li>
            <li><Link href="/carrito">Gestionar mi carrito</Link></li>
            <li><Link href="/?todos=1">Ver productos</Link></li>
          </ul>
        </div>

      </div>

      <div className="cefe-footer-bottom-v3">
        <p>
          © {new Date().getFullYear()} {nombre}. Todos los derechos reservados.
        </p>
        <p>
          Gaming · Streaming · Licencias · Entretenimiento digital
        </p>
      </div>
    </footer>
  );
}
