import Link from "next/link";
import { BuildStory } from "@/components/build-story";
import { ClientsSection } from "@/components/clients-section";
import { ContactSection } from "@/components/contact-section";
import { IntegrationBeams } from "@/components/integration-beams";
import { LayerStory } from "@/components/layer-story";
import { Logo } from "@/components/logo";
import { MagneticLink } from "@/components/magnetic";
import { SceneHero } from "@/components/scene-hero";
import { TrainingStory } from "@/components/training-story";
import { WordmarkFooter } from "@/components/wordmark-footer";
import { clients } from "@/lib/clients";
import { CONTACT_EMAIL } from "@/lib/contact";
import { serviceLabel, services } from "@/lib/services";
import { softwareLayers } from "@/lib/software-layers";
import { trainingModules } from "@/lib/training";

const nav = [
  { href: "#software", label: "Software a medida" },
  { href: "#bots", label: "Bots" },
  { href: "#capacitaciones", label: "Capacitaciones" },
  { href: "#clientes", label: "Clientes" },
  { href: "#contacto", label: "Contacto" },
];

const steps = [
  { title: "Diagnóstico", text: "Vemos cómo trabaja tu equipo y elegimos la tarea que más tiempo le lleva." },
  { title: "Prototipo", text: "Una primera versión con datos reales, en semanas." },
  { title: "Puesta en marcha", text: "Lo conectamos a tus sistemas, capacitamos a tu equipo y medimos cuánto tiempo ahorra." },
  { title: "Iteración", text: "Cada versión suma algo: leer fotos y PDF, armar un tablero o trabajar con otros bots." },
];

export default function LandingV1c() {
  return (
    <div className="grain relative flex flex-1 flex-col">
      <header className="sticky top-0 z-30 h-[4.5rem] border-b border-line/60 bg-background/60 backdrop-blur-md">
        <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between px-6 max-[359px]:px-3">
          <a href="#inicio" aria-label="Itera Software, inicio">
            <Logo />
          </a>
          <nav className="hidden items-center gap-8 text-sm text-muted lg:flex">
            {nav.map((item) => (
              <a key={item.href} href={item.href} className="transition-colors hover:text-foreground">
                {item.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2 max-[359px]:gap-0 sm:gap-3">
            {/* Sin prefetch: el panel es para el equipo, no para que lo descargue cada visita. */}
            <Link
              href="/panel"
              prefetch={false}
              aria-label="Ingresar al panel"
              title="Ingresar al panel"
              className="flex size-10 items-center justify-center rounded-full text-muted transition-colors hover:text-foreground"
            >
              <svg viewBox="0 0 24 24" aria-hidden className="size-5 fill-none stroke-current" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="8" r="4" />
                <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
              </svg>
            </Link>
            <a href="#contacto" className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-background transition-opacity hover:opacity-90">
              Hablemos
            </a>
          </div>
        </div>
      </header>

      <main id="inicio" className="flex-1">
        <SceneHero scene="city" fallback={<IntegrationBeams />}>
          <div className="max-w-xl">
            <p className="fade-up font-mono text-xs uppercase tracking-widest text-accent">Software · Bots · Capacitaciones</p>
            <h1
              className="fade-up mt-6 text-4xl font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl"
              style={{ animationDelay: "80ms" }}
            >
              Toda tu empresa, <span className="inline-block text-accent">un solo sistema.</span>
            </h1>
            <p className="fade-up mt-6 max-w-md text-lg text-muted" style={{ animationDelay: "160ms" }}>
              Software a medida e inteligencia artificial para empresas industriales.
            </p>
            <div className="fade-up mt-8 flex flex-wrap items-center gap-5" style={{ animationDelay: "240ms" }}>
              <MagneticLink href="#contacto" className="gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-background">
                Contanos tu desafío <span aria-hidden>→</span>
              </MagneticLink>
              <a href="#software" className="hidden text-sm text-muted underline-offset-4 md:inline transition-colors hover:text-foreground hover:underline">
                Ver cómo funciona
              </a>
            </div>
          </div>
        </SceneHero>

        <LayerStory id="software" label={serviceLabel("software")} title="Hecho para tu empresa, capa por capa." layers={softwareLayers} />

        <BuildStory id="bots" label={serviceLabel("bots")} title={["Dejale lo repetitivo", "a un bot."]} steps={steps} />

        <TrainingStory
          id="capacitaciones"
          label={serviceLabel("capacitaciones")}
          title="Tecnología que tu equipo sabe usar."
          intro="Talleres de IA, datos y software para gente de la industria, con ejemplos de su propio trabajo."
          topic="Capacitaciones"
          modules={trainingModules}
        />

        <ClientsSection clients={clients} />

        <ContactSection email={CONTACT_EMAIL} />
      </main>

      <div className="border-t border-line">
        <WordmarkFooter
          blurb="Software a medida, bots y capacitaciones en IA para la industria."
          columns={[
            { title: "Servicios", links: services.map((s) => ({ href: `#${s.id}`, label: s.title })) },
            { title: "Contacto", links: [{ href: "#contacto", label: "Escribinos" }, { href: `mailto:${CONTACT_EMAIL}`, label: CONTACT_EMAIL }] },
          ]}
        />
      </div>
    </div>
  );
}
