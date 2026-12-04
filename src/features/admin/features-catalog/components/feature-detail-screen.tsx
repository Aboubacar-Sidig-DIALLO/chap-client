"use client"

import { useState } from "react"
import Link from "next/link"
import {
  Alert02Icon,
  ArrowDataTransferHorizontalIcon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  BulbIcon,
  CheckListIcon,
  CodeIcon,
  Copy01Icon,
  Database01Icon,
  Flowchart01Icon,
  Layers01Icon,
  Link01Icon,
  Plug01Icon,
  Route01Icon,
  SearchRemoveIcon,
  SecurityCheckIcon,
  Settings02Icon,
  Tick02Icon,
  UserMultipleIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import { Effect } from "@animate-ui/react/primitives/effects/effect"
import { Tabs } from "@animate-ui/react/primitives/base-ui/tabs"
import { Button, buttonVariants } from "@/components/ui/button"
import { ROUTES } from "@/features/auth/lib/routes"
import { PAGE_ENTRANCE } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { AdminHeader } from "../../components/admin-header"
import { useFeature, useFeatureCatalog } from "../hooks/use-features"
import { AUDIENCE_LABEL, CATEGORY_STYLE, formatSince, METHOD_TONE, STATUS_LABEL } from "../lib/presentation"
import type { FeatureCatalog, FeatureDoc, FeatureFile } from "../types"
import { RichText } from "./rich-text"

type TabId = "functional" | "technical" | "implementation"

const TABS: { id: TabId; label: string; short: string; icon: IconSvgElement }[] = [
  { id: "functional", label: "Spécification fonctionnelle", short: "Fonctionnel", icon: CheckListIcon },
  { id: "technical", label: "Spécification technique", short: "Technique", icon: CodeIcon },
  { id: "implementation", label: "Implémentation", short: "Implémentation", icon: Layers01Icon },
]

/** La fiche d'une fonctionnalité : en-tête, puis ses trois volets en onglets. */
export function FeatureDetailScreen({ slug }: { slug: string }) {
  const { data: feature, error, notFound, reload } = useFeature(slug)
  const { data: catalog } = useFeatureCatalog()

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-6 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6 md:pt-8">
      <AdminHeader subtitle="Annuaire des fonctionnalités : spécifications et implémentation" />

      <Link
        href={ROUTES.adminFeatures}
        className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-3 gap-1.5 self-start text-muted-foreground" })}
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} size={16} strokeWidth={2} aria-hidden />
        Toutes les fonctionnalités
      </Link>

      {feature ? (
        // Remonté à chaque fiche : l'entrée se rejoue et l'onglet revient au premier.
        <Effect key={feature.slug} {...PAGE_ENTRANCE} className="flex flex-col gap-6">
          <FeatureHero feature={feature} catalog={catalog} />
          <FeatureTabs feature={feature} />
          <RelatedFeatures feature={feature} catalog={catalog} />
          <Neighbours slug={feature.slug} catalog={catalog} />
        </Effect>
      ) : notFound ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
            <HugeiconsIcon icon={SearchRemoveIcon} size={22} strokeWidth={2} />
          </span>
          <div className="space-y-1">
            <p className="font-medium">Fiche introuvable</p>
            <p className="text-sm text-muted-foreground">Cette fonctionnalité n’est pas (ou plus) documentée.</p>
          </div>
          <Link href={ROUTES.adminFeatures} className={buttonVariants({ variant: "outline" })}>
            Voir l’annuaire
          </Link>
        </div>
      ) : error ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-3xl border border-dashed px-6 py-10 text-center">
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button variant="outline" onClick={reload}>
            Réessayer
          </Button>
        </div>
      ) : (
        <DetailSkeleton />
      )}
    </main>
  )
}

function FeatureHero({ feature, catalog }: { feature: FeatureDoc; catalog: FeatureCatalog | null }) {
  const style = CATEGORY_STYLE[feature.category]
  const categoryLabel = catalog?.categories.find((c) => c.id === feature.category)?.label

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-2">
          <span aria-hidden className={cn("grid size-7 place-items-center rounded-lg", style.tone)}>
            <HugeiconsIcon icon={style.icon} size={15} strokeWidth={2} />
          </span>
          {categoryLabel ? (
            <Link
              href={`${ROUTES.adminFeatures}?domaine=${feature.category}`}
              className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {categoryLabel}
            </Link>
          ) : (
            <span className="h-4 w-28 animate-pulse rounded-full bg-muted" />
          )}
        </span>
        <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{feature.title}</h2>
        <p className="max-w-3xl text-base text-pretty text-muted-foreground">{feature.summary}</p>
      </div>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-[auto_auto_1fr] lg:gap-3">
        <MetaItem label="Statut">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
              feature.status === "stable"
                ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                : "bg-amber-500/14 text-amber-700 dark:text-amber-300"
            )}
          >
            <span aria-hidden className="size-1.5 rounded-full bg-current" />
            {STATUS_LABEL[feature.status]}
          </span>
        </MetaItem>
        <MetaItem label="Mise en place">
          <span className="text-sm font-medium whitespace-nowrap">{formatSince(feature.since)}</span>
        </MetaItem>
        <MetaItem label="Accessible à" className="col-span-2 sm:col-span-1">
          <span className="flex flex-wrap gap-1.5">
            {feature.audience.map((audience) => (
              <span key={audience} className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                {AUDIENCE_LABEL[audience]}
              </span>
            ))}
          </span>
        </MetaItem>
      </dl>

      {feature.tags.length > 0 && (
        <ul aria-label="Mots-clés" className="flex flex-wrap gap-1.5">
          {feature.tags.map((tag) => (
            <li key={tag}>
              <Link
                href={`${ROUTES.adminFeatures}?q=${encodeURIComponent(tag)}`}
                className="inline-flex rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground"
              >
                #{tag}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function MetaItem({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1.5 rounded-2xl border bg-card px-3.5 py-3", className)}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function FeatureTabs({ feature }: { feature: FeatureDoc }) {
  const [tab, setTab] = useState<TabId>("functional")

  return (
    <Tabs.Root value={tab} onValueChange={(value: TabId) => setTab(value)} className="flex flex-col gap-5">
      <Tabs.List
        aria-label="Volets de la fiche"
        className="sticky top-[max(0.5rem,env(safe-area-inset-top))] z-10 flex gap-1 self-stretch rounded-2xl bg-muted/90 p-1 backdrop-blur sm:self-start sm:rounded-full"
      >
        {TABS.map((t) => (
          <Tabs.Tab
            key={t.id}
            value={t.id}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-selected:bg-background aria-selected:text-foreground aria-selected:shadow-sm sm:flex-none sm:rounded-full sm:px-4"
          >
            <HugeiconsIcon icon={t.icon} size={16} strokeWidth={2} aria-hidden />
            <span className="sm:hidden">{t.short}</span>
            <span className="max-sm:hidden">{t.label}</span>
          </Tabs.Tab>
        ))}
      </Tabs.List>

      <Tabs.Panel value="functional" className="outline-none">
        <FunctionalPanel feature={feature} />
      </Tabs.Panel>
      <Tabs.Panel value="technical" className="outline-none">
        <TechnicalPanel feature={feature} />
      </Tabs.Panel>
      <Tabs.Panel value="implementation" className="outline-none">
        <ImplementationPanel feature={feature} />
      </Tabs.Panel>
    </Tabs.Root>
  )
}

/* ——— Volets ——— */

function FunctionalPanel({ feature }: { feature: FeatureDoc }) {
  const { overview, rules, scenarios, edgeCases } = feature.functional
  return (
    <div className="flex flex-col gap-6">
      <Paragraphs items={overview} />

      {rules.length > 0 && (
        <Section icon={CheckListIcon} title="Règles métier" count={rules.length}>
          <ol className="flex flex-col divide-y rounded-2xl border bg-card">
            {rules.map((rule, index) => (
              <li key={index} className="flex gap-3 px-4 py-3 text-sm">
                <span className="mt-px shrink-0 font-mono text-xs leading-5 text-muted-foreground tabular-nums">
                  R{index + 1}
                </span>
                <span className="text-pretty">
                  <RichText text={rule} />
                </span>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {scenarios.length > 0 && (
        <Section icon={UserMultipleIcon} title="Parcours utilisateur" count={scenarios.length}>
          <div className="grid gap-3 lg:grid-cols-2">
            {scenarios.map((scenario, index) => (
              <div key={index} className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
                <h4 className="font-medium">{scenario.title}</h4>
                <Steps items={scenario.steps} />
              </div>
            ))}
          </div>
        </Section>
      )}

      {edgeCases.length > 0 && (
        <Section icon={Alert02Icon} title="Cas limites" count={edgeCases.length}>
          <BulletList items={edgeCases} marker="bg-amber-500" />
        </Section>
      )}
    </div>
  )
}

function TechnicalPanel({ feature }: { feature: FeatureDoc }) {
  const { overview, endpoints, socketEvents, models, routes, constants, security } = feature.technical
  return (
    <div className="flex flex-col gap-6">
      <Paragraphs items={overview} />

      {endpoints.length > 0 && (
        <Section icon={Plug01Icon} title="API HTTP" count={endpoints.length}>
          <ul className="flex flex-col divide-y rounded-2xl border bg-card">
            {endpoints.map((endpoint, index) => (
              <li key={index} className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-3">
                <span className="flex min-w-0 items-baseline gap-2 sm:w-[45%] sm:shrink-0">
                  <span
                    className={cn(
                      "w-14 shrink-0 rounded-md px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold",
                      METHOD_TONE[endpoint.method]
                    )}
                  >
                    {endpoint.method}
                  </span>
                  <code className="min-w-0 font-mono text-[13px] break-all">{endpoint.path}</code>
                </span>
                <span className="text-sm text-muted-foreground">
                  <RichText text={endpoint.description} />
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {socketEvents.length > 0 && (
        <Section icon={ArrowDataTransferHorizontalIcon} title="Événements temps réel" count={socketEvents.length}>
          <ul className="flex flex-col divide-y rounded-2xl border bg-card">
            {socketEvents.map((event, index) => {
              const toServer = event.direction === "client-to-server"
              return (
                <li key={index} className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-3">
                  <span className="flex min-w-0 items-baseline gap-2 sm:w-[45%] sm:shrink-0">
                    <span
                      title={toServer ? "Du client vers le serveur" : "Du serveur vers le client"}
                      className={cn(
                        "w-14 shrink-0 rounded-md px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold",
                        toServer
                          ? "bg-violet-500/12 text-violet-700 dark:text-violet-300"
                          : "bg-teal-500/12 text-teal-700 dark:text-teal-300"
                      )}
                    >
                      {toServer ? "C → S" : "S → C"}
                    </span>
                    <code className="min-w-0 font-mono text-[13px] break-all">{event.name}</code>
                  </span>
                  <span className="text-sm text-muted-foreground">
                    <RichText text={event.description} />
                  </span>
                </li>
              )
            })}
          </ul>
        </Section>
      )}

      {(models.length > 0 || routes.length > 0) && (
        <div className="grid gap-6 sm:grid-cols-2">
          {models.length > 0 && (
            <Section icon={Database01Icon} title="Modèles de données" count={models.length}>
              <ChipList items={models} />
            </Section>
          )}
          {routes.length > 0 && (
            <Section icon={Route01Icon} title="Pages concernées" count={routes.length}>
              <ChipList items={routes} />
            </Section>
          )}
        </div>
      )}

      {constants.length > 0 && (
        <Section icon={Settings02Icon} title="Paramètres et constantes" count={constants.length}>
          <ul className="flex flex-col divide-y rounded-2xl border bg-card">
            {constants.map((constant, index) => (
              <li key={index} className="flex flex-col gap-1 px-4 py-3">
                <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <code className="font-mono text-[13px] font-medium break-all">{constant.name}</code>
                  <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs break-all">{constant.value}</span>
                </span>
                <span className="text-sm text-muted-foreground">
                  <RichText text={constant.description} />
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {security.length > 0 && (
        <Section icon={SecurityCheckIcon} title="Sécurité et contrôle d’accès" count={security.length}>
          <BulletList items={security} marker="bg-emerald-500" />
        </Section>
      )}
    </div>
  )
}

function ImplementationPanel({ feature }: { feature: FeatureDoc }) {
  const { overview, flow, decisions, files } = feature.implementation
  const backendFiles = files.filter((file) => file.repo === "backend")
  const frontendFiles = files.filter((file) => file.repo === "frontend")

  return (
    <div className="flex flex-col gap-6">
      <Paragraphs items={overview} />

      {flow.length > 0 && (
        <Section icon={Flowchart01Icon} title="Déroulé technique" count={flow.length}>
          <div className="rounded-2xl border bg-card p-4">
            <Steps items={flow} />
          </div>
        </Section>
      )}

      {decisions.length > 0 && (
        <Section icon={BulbIcon} title="Choix d’implémentation" count={decisions.length}>
          <div className="grid gap-3 lg:grid-cols-2">
            {decisions.map((decision, index) => (
              <div key={index} className="flex flex-col gap-1.5 rounded-2xl border bg-card p-4">
                <p className="text-sm font-medium text-pretty">
                  <RichText text={decision.choice} />
                </p>
                <p className="text-sm text-pretty text-muted-foreground">
                  <RichText text={decision.reason} />
                </p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {files.length > 0 && (
        <Section icon={CodeIcon} title="Fichiers clés" count={files.length}>
          <div className="flex flex-col gap-4">
            {backendFiles.length > 0 && <FileGroup label="Backend · sse (NestJS)" files={backendFiles} />}
            {frontendFiles.length > 0 && <FileGroup label="Frontend · chat-nextjs (Next.js)" files={frontendFiles} />}
          </div>
        </Section>
      )}
    </div>
  )
}

function FileGroup({ label, files }: { label: string; files: FeatureFile[] }) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</h4>
      <ul className="flex flex-col divide-y rounded-2xl border bg-card">
        {files.map((file) => (
          <li key={file.path} className="flex items-start gap-2 py-2.5 pr-2 pl-4">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <code className="font-mono text-[13px] break-all">{file.path}</code>
              <span className="text-sm text-muted-foreground">
                <RichText text={file.role} />
              </span>
            </div>
            <CopyButton value={file.path} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Copie un chemin de fichier, pour l'ouvrir aussitôt dans son éditeur. */
function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Presse-papiers refusé (contexte non sécurisé) : le chemin reste sélectionnable.
    }
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => void copy()}
      aria-label={copied ? "Chemin copié" : `Copier le chemin ${value}`}
      className="size-8 shrink-0 text-muted-foreground"
    >
      <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} size={15} strokeWidth={2} />
    </Button>
  )
}

/* ——— Fiches liées et voisines ——— */

function RelatedFeatures({ feature, catalog }: { feature: FeatureDoc; catalog: FeatureCatalog | null }) {
  if (feature.related.length === 0 || !catalog) return null
  const related = feature.related
    .map((slug) => catalog.features.find((f) => f.slug === slug))
    .filter((f) => f !== undefined)
  if (related.length === 0) return null

  return (
    <Section icon={Link01Icon} title="Fonctionnalités liées" count={related.length}>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {related.map((f) => {
          const style = CATEGORY_STYLE[f.category]
          return (
            <li key={f.slug} className="flex">
              <Link
                href={ROUTES.adminFeature(f.slug)}
                className="press flex w-full items-center gap-3 rounded-2xl border bg-card p-3 outline-none [--press-scale:0.985] hover:border-foreground/20 focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-lg", style.tone)}>
                  <HugeiconsIcon icon={style.icon} size={16} strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{f.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{f.summary}</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

/** Fiche précédente et suivante, dans l'ordre de l'annuaire : on le parcourt comme un livre. */
function Neighbours({ slug, catalog }: { slug: string; catalog: FeatureCatalog | null }) {
  if (!catalog) return null
  const ordered = catalog.categories.flatMap((c) => catalog.features.filter((f) => f.category === c.id))
  const index = ordered.findIndex((f) => f.slug === slug)
  if (index === -1) return null
  const previous = ordered[index - 1]
  const next = ordered[index + 1]

  const linkClass =
    "press flex min-w-0 flex-1 flex-col gap-0.5 rounded-2xl border bg-card px-4 py-3 outline-none [--press-scale:0.985] hover:border-foreground/20 focus-visible:ring-[3px] focus-visible:ring-ring/50"

  return (
    <nav aria-label="Fiches voisines" className="flex gap-2 border-t pt-6">
      {previous ? (
        <Link href={ROUTES.adminFeature(previous.slug)} className={linkClass}>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={2} aria-hidden />
            Précédente
          </span>
          <span className="truncate text-sm font-medium">{previous.title}</span>
        </Link>
      ) : (
        <span className="flex-1" />
      )}
      {next ? (
        <Link href={ROUTES.adminFeature(next.slug)} className={cn(linkClass, "items-end text-right")}>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            Suivante
            <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={2} aria-hidden />
          </span>
          <span className="max-w-full truncate text-sm font-medium">{next.title}</span>
        </Link>
      ) : (
        <span className="flex-1" />
      )}
    </nav>
  )
}

/* ——— Briques ——— */

function Section({
  icon,
  title,
  count,
  children,
}: {
  icon: IconSvgElement
  title: string
  count?: number
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="flex items-center gap-2 font-semibold">
        <HugeiconsIcon icon={icon} size={18} strokeWidth={2} aria-hidden className="text-muted-foreground" />
        {title}
        {count !== undefined && <span className="text-sm font-normal text-muted-foreground tabular-nums">{count}</span>}
      </h3>
      {children}
    </section>
  )
}

function Paragraphs({ items }: { items: string[] }) {
  if (items.length === 0) return null
  return (
    <div className="flex max-w-3xl flex-col gap-3 text-[15px] leading-relaxed text-pretty">
      {items.map((text, index) => (
        <p key={index}>
          <RichText text={text} />
        </p>
      ))}
    </div>
  )
}

/** Étapes numérotées, reliées par un fil : un déroulé se lit de haut en bas. */
function Steps({ items }: { items: string[] }) {
  return (
    <ol className="flex flex-col">
      {items.map((step, index) => (
        <li key={index} className="relative flex gap-3 pb-4 last:pb-0">
          {index < items.length - 1 && (
            <span aria-hidden className="absolute top-7 bottom-1 left-[0.6875rem] w-px bg-border" />
          )}
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium tabular-nums">
            {index + 1}
          </span>
          <span className="pt-0.5 text-sm text-pretty">
            <RichText text={step} />
          </span>
        </li>
      ))}
    </ol>
  )
}

function BulletList({ items, marker }: { items: string[]; marker: string }) {
  return (
    <ul className="flex flex-col gap-2 rounded-2xl border bg-card p-4">
      {items.map((item, index) => (
        <li key={index} className="flex gap-3 text-sm text-pretty">
          <span aria-hidden className={cn("mt-2 size-1.5 shrink-0 rounded-full", marker)} />
          <span>
            <RichText text={item} />
          </span>
        </li>
      ))}
    </ul>
  )
}

function ChipList({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li key={item}>
          <code className="inline-flex rounded-lg border bg-card px-2.5 py-1 font-mono text-[13px]">{item}</code>
        </li>
      ))}
    </ul>
  )
}

function DetailSkeleton() {
  return (
    <div aria-busy aria-label="Chargement de la fiche" className="flex flex-col gap-5">
      <div className="h-4 w-32 animate-pulse rounded-full bg-muted" />
      <div className="h-8 w-2/3 animate-pulse rounded-full bg-muted" />
      <div className="h-4 w-full max-w-xl animate-pulse rounded-full bg-muted" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={cn("h-16 animate-pulse rounded-2xl bg-muted", i === 2 && "col-span-2 sm:col-span-1")} />
        ))}
      </div>
      <div className="h-12 w-full animate-pulse rounded-full bg-muted sm:w-[32rem]" />
      <div className="flex flex-col gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-4 animate-pulse rounded-full bg-muted" style={{ width: `${90 - i * 12}%` }} />
        ))}
      </div>
    </div>
  )
}
