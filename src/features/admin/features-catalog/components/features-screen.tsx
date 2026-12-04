"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowRight01Icon, Cancel01Icon, Search01Icon, SearchRemoveIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Effect } from "@animate-ui/react/primitives/effects/effect"
import { HorizontalScroll } from "@/components/horizontal-scroll"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Kbd } from "@/components/ui/kbd"
import { ROUTES } from "@/features/auth/lib/routes"
import { PAGE_ENTRANCE } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { AdminHeader } from "../../components/admin-header"
import { useFeatureCatalog } from "../hooks/use-features"
import {
  AUDIENCE_LABEL,
  CATEGORY_STYLE,
  formatSince,
  matchesSearch,
  searchWords,
  STATUS_LABEL,
} from "../lib/presentation"
import type { FeatureCategory, FeatureCategoryId, FeatureSummary } from "../types"

/** Paramètres d'URL : la recherche et le domaine survivent au retour depuis une fiche. */
const SEARCH_PARAM = "q"
const CATEGORY_PARAM = "domaine"

/**
 * L'annuaire : toutes les fonctionnalités de l'application, rangées par
 * domaine, avec une recherche instantanée (titre, résumé, mots-clés).
 */
export function FeaturesScreen() {
  const { data: catalog, error, reload } = useFeatureCatalog()
  const searchParams = useSearchParams()
  // Lus une fois dans l'URL, puis tenus ici : le champ reste fluide à la frappe.
  const [query, setQuery] = useState(() => searchParams.get(SEARCH_PARAM) ?? "")
  const [categoryParam, setCategoryParam] = useState(() => searchParams.get(CATEGORY_PARAM))
  const searchRef = useRef<HTMLInputElement>(null)

  const category = catalog?.categories.some((c) => c.id === categoryParam)
    ? (categoryParam as FeatureCategoryId)
    : null

  function setParams(next: { q?: string; domaine?: FeatureCategoryId | null }) {
    const q = next.q ?? query
    const domaine = next.domaine !== undefined ? next.domaine : category
    setQuery(q)
    setCategoryParam(domaine)
    // Reflétés dans l'adresse (sans navigation) : le retour depuis une fiche les retrouve.
    const params = new URLSearchParams()
    if (q) params.set(SEARCH_PARAM, q)
    if (domaine) params.set(CATEGORY_PARAM, domaine)
    const search = params.toString()
    window.history.replaceState(null, "", search ? `?${search}` : window.location.pathname)
  }

  // « / » place le curseur dans la recherche, comme sur la plupart des annuaires.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      const isTyping = target?.closest("input, textarea, [contenteditable=true]")
      if (event.key === "/" && !isTyping && !event.metaKey && !event.ctrlKey) {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const labels = useMemo(
    () => new Map(catalog?.categories.map((c) => [c.id, c.label]) ?? []),
    [catalog]
  )

  /** Les fiches qui correspondent à la recherche (tous domaines), pour les compteurs. */
  const matching = useMemo(() => {
    if (!catalog) return []
    const words = searchWords(query)
    return catalog.features.filter((f) => matchesSearch(f, labels.get(f.category) ?? "", words))
  }, [catalog, query, labels])

  const sections = useMemo(() => {
    if (!catalog) return []
    return catalog.categories
      .filter((c) => category === null || c.id === category)
      .map((c) => ({ category: c, features: matching.filter((f) => f.category === c.id) }))
      .filter((section) => section.features.length > 0)
  }, [catalog, category, matching])

  const shownCount = sections.reduce((total, section) => total + section.features.length, 0)

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-6 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6 md:pt-8">
      <AdminHeader subtitle="Annuaire des fonctionnalités : spécifications et implémentation" />

      {catalog ? (
        <Effect {...PAGE_ENTRANCE} className="flex flex-col gap-5">
          <Overview catalog={catalog.features} categoryCount={catalog.categories.length} />

          <div role="search" className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-muted-foreground">
              <HugeiconsIcon icon={Search01Icon} size={16} strokeWidth={2} />
            </span>
            <Input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setParams({ q: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === "Escape") setParams({ q: "" })
              }}
              maxLength={100}
              placeholder="Rechercher une fonctionnalité, un mot-clé…"
              aria-label="Rechercher une fonctionnalité"
              autoComplete="off"
              spellCheck={false}
              className="h-11 pr-11 pl-10 md:h-10 [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setParams({ q: "" })}
                aria-label="Effacer la recherche"
                className="absolute inset-y-0 right-1 my-auto size-9 text-muted-foreground"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
              </Button>
            ) : (
              <Kbd className="pointer-events-none absolute inset-y-0 right-3 my-auto max-md:hidden">/</Kbd>
            )}
          </div>

          <CategoryFilter
            categories={catalog.categories}
            features={matching}
            selected={category}
            onSelect={(id) => setParams({ domaine: id })}
          />

          <p aria-live="polite" className="sr-only">
            {shownCount} fonctionnalité{shownCount > 1 ? "s" : ""} affichée{shownCount > 1 ? "s" : ""}
          </p>

          {sections.length > 0 ? (
            <div className="flex flex-col gap-8">
              {sections.map(({ category: c, features }) => (
                <CategorySection key={c.id} category={c} features={features} />
              ))}
            </div>
          ) : (
            <EmptyResults onReset={() => setParams({ q: "", domaine: null })} />
          )}
        </Effect>
      ) : error ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-3xl border border-dashed px-6 py-10 text-center">
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button variant="outline" onClick={reload}>
            Réessayer
          </Button>
        </div>
      ) : (
        <FeaturesSkeleton />
      )}
    </main>
  )
}

/** Les chiffres de l'annuaire, et la dernière fonctionnalité mise en place. */
function Overview({ catalog, categoryCount }: { catalog: FeatureSummary[]; categoryCount: number }) {
  const latest = catalog.reduce<FeatureSummary | null>(
    (current, feature) => (!current || feature.since > current.since ? feature : current),
    null
  )

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:gap-3">
      <Stat label="Fonctionnalités" value={catalog.length} />
      <Stat label="Domaines" value={categoryCount} />
      {latest && (
        <Link
          href={ROUTES.adminFeature(latest.slug)}
          className="press col-span-2 flex flex-col justify-between gap-3 rounded-2xl border bg-card p-3.5 outline-none [--press-scale:0.98] hover:border-foreground/20 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:col-span-1 sm:p-4"
        >
          <span className="text-sm text-muted-foreground">Dernière mise en place</span>
          <span className="flex min-w-0 items-baseline justify-between gap-2">
            <span className="truncate font-medium">{latest.title}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{formatSince(latest.since)}</span>
          </span>
        </Link>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-3.5 sm:p-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-2xl font-semibold tracking-tight tabular-nums">{value}</span>
    </div>
  )
}

interface CategoryFilterProps {
  categories: FeatureCategory[]
  /** Fiches correspondant à la recherche : chaque domaine affiche combien il en contient. */
  features: FeatureSummary[]
  selected: FeatureCategoryId | null
  onSelect: (id: FeatureCategoryId | null) => void
}

/** Les domaines, à choix unique ; « Tous » les montre tous. */
function CategoryFilter({ categories, features, selected, onSelect }: CategoryFilterProps) {
  const chip = (isActive: boolean) =>
    cn(
      "press flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm whitespace-nowrap outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
      isActive
        ? "border-foreground bg-foreground text-background"
        : "bg-card text-muted-foreground hover:border-foreground/20 hover:text-foreground"
    )

  return (
    <HorizontalScroll label="Filtrer par domaine" className="-mx-4 flex gap-2 px-4 sm:-mx-6 sm:px-6">
      <button type="button" aria-pressed={selected === null} onClick={() => onSelect(null)} className={chip(selected === null)}>
        Tous
        <span className="tabular-nums opacity-70">{features.length}</span>
      </button>
      {categories.map((category) => {
        const count = features.filter((f) => f.category === category.id).length
        const isActive = selected === category.id
        return (
          <button
            key={category.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(isActive ? null : category.id)}
            className={chip(isActive)}
          >
            <HugeiconsIcon icon={CATEGORY_STYLE[category.id].icon} size={15} strokeWidth={2} aria-hidden />
            {category.label}
            <span className="tabular-nums opacity-70">{count}</span>
          </button>
        )
      })}
    </HorizontalScroll>
  )
}

/** Un domaine : son titre, sa description, et ses fiches en cartes. */
function CategorySection({ category, features }: { category: FeatureCategory; features: FeatureSummary[] }) {
  const style = CATEGORY_STYLE[category.id]
  const headingId = `domaine-${category.id}`

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-xl", style.tone)}>
          <HugeiconsIcon icon={style.icon} size={18} strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="flex items-baseline gap-2 font-semibold">
            {category.label}
            <span className="text-sm font-normal text-muted-foreground tabular-nums">{features.length}</span>
          </h2>
          <p className="truncate text-sm text-muted-foreground">{category.description}</p>
        </div>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:gap-3">
        {features.map((feature) => (
          <li key={feature.slug} className="flex">
            <FeatureCard feature={feature} />
          </li>
        ))}
      </ul>
    </section>
  )
}

const AUDIENCE_SHOWN = 2

function FeatureCard({ feature }: { feature: FeatureSummary }) {
  const extraAudience = feature.audience.length - AUDIENCE_SHOWN

  return (
    <Link
      href={ROUTES.adminFeature(feature.slug)}
      className="group/card press flex w-full flex-col gap-2 rounded-2xl border bg-card p-4 outline-none [--press-scale:0.985] hover:border-foreground/20 hover:shadow-sm focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <span className="flex items-start gap-2">
        <span className="min-w-0 flex-1 font-medium text-balance">{feature.title}</span>
        {feature.status === "beta" && (
          <span className="shrink-0 rounded-full bg-amber-500/14 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
            {STATUS_LABEL.beta}
          </span>
        )}
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          size={16}
          strokeWidth={2}
          aria-hidden
          className="mt-0.5 shrink-0 text-muted-foreground transition-transform group-hover/card:translate-x-0.5"
        />
      </span>
      <span className="line-clamp-2 text-sm text-muted-foreground">{feature.summary}</span>
      <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-1 text-xs text-muted-foreground">
        <span>Depuis le {formatSince(feature.since)}</span>
        <span aria-hidden>·</span>
        {feature.audience.slice(0, AUDIENCE_SHOWN).map((audience) => (
          <span key={audience} className="rounded-full bg-muted px-2 py-0.5">
            {AUDIENCE_LABEL[audience]}
          </span>
        ))}
        {extraAudience > 0 && <span className="rounded-full bg-muted px-2 py-0.5">+{extraAudience}</span>}
      </span>
    </Link>
  )
}

function EmptyResults({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
        <HugeiconsIcon icon={SearchRemoveIcon} size={22} strokeWidth={2} />
      </span>
      <div className="space-y-1">
        <p className="font-medium">Aucune fonctionnalité trouvée</p>
        <p className="text-sm text-muted-foreground">Essayez un autre mot, ou cherchez dans tous les domaines.</p>
      </div>
      <Button variant="outline" onClick={onReset}>
        Tout afficher
      </Button>
    </div>
  )
}

function FeaturesSkeleton() {
  return (
    <div aria-busy aria-label="Chargement de l'annuaire" className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={cn("h-[5.5rem] animate-pulse rounded-2xl bg-muted", i === 2 && "col-span-2 sm:col-span-1")} />
        ))}
      </div>
      <div className="h-11 animate-pulse rounded-4xl bg-muted md:h-10" />
      <div className="flex gap-2 overflow-hidden">
        {[64, 160, 140, 120, 150].map((width, i) => (
          <div key={i} className="h-9 shrink-0 animate-pulse rounded-full bg-muted" style={{ width }} />
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    </div>
  )
}
