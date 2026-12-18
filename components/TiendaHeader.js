import Link from "next/link";
import Image from "next/image";
import { limpiarWhatsapp } from "@/lib/ajustes";
import { FaWhatsapp } from "react-icons/fa";
import { FiSearch, FiHome, FiGrid, FiZap } from "react-icons/fi";
import BotonCarrito from "@/components/BotonCarrito";
import AccesoGoogle from "@/components/AccesoGoogle";

function Buscador({ className = "" }) {
  return (
    <form
      method="GET"
      action="/"
      role="search"
      className={"cefe-search-form relative " + className}
    >
      <FiSearch className="cefe-search-icon pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2" />

      <input
        name="q"
        type="search"
        maxLength={40}
        aria-label="Buscar productos"
        placeholder="¿Qué estás buscando?"
        className="cefe-search cefe-search-input w-full rounded-2xl border py-3.5 pl-12 pr-4 text-sm outline-none transition"
      />
    </form>
  );
}

export default function TiendaHeader({ nombre, whatsapp }) {
  const n = limpiarWhatsapp(whatsapp);

  return (
    <header className="cefe-header sticky top-0 z-50">
      <div className="cefe-header-inner mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="cefe-header-main flex flex-wrap items-center gap-x-5 gap-y-3 py-3 sm:py-4">

          <Link
            href="/"
            aria-label="Ir al inicio"
            className="cefe-brand order-1 flex shrink-0 items-center"
          >
            <Image
              src="/logo.png"
              alt={nombre}
              width={420}
              height={289}
              priority
              sizes="80px"
              className="h-[46px] w-auto object-contain sm:h-[54px]"
            />
          </Link>

          <Buscador className="order-3 w-full sm:order-2 sm:min-w-0 sm:flex-1 sm:max-w-2xl" />

          <div className="cefe-header-actions order-2 ml-auto flex shrink-0 items-center gap-2 sm:order-3">

            {n && (
              <a
                href={`https://wa.me/${n}`}
                aria-label="Soporte por WhatsApp"
                className="cefe-header-whatsapp inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition sm:h-11 sm:px-4"
              >
                <FaWhatsapp className="h-5 w-5" />
                <span className="hidden md:inline">
                  Soporte
                </span>
              </a>
            )}

            <AccesoGoogle />

            <BotonCarrito />

          </div>
        </div>
      </div>

      <nav className="cefe-main-nav" aria-label="Navegación principal">
        <Link href="/" className="cefe-main-nav-link">
          <FiHome aria-hidden="true" />
          <span>Inicio</span>
        </Link>

        <Link href="/?todos=1" className="cefe-main-nav-link">
          <FiGrid aria-hidden="true" />
          <span>Catálogo</span>
        </Link>

        <Link href="/?juegos=1" className="cefe-main-nav-link">
          <FiZap aria-hidden="true" />
          <span>Juegos</span>
        </Link>
      </nav>
    </header>
  );
}
