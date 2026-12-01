"use client"

import { Figtree } from "next/font/google"
import { type ErrorBoundaryProps, GlobalErrorView } from "@/features/errors/components/error-view"
import { THEME_SCRIPT } from "@/features/theme/lib/theme-script"
import { APP_NAME } from "@/lib/config"
import "./globals.css"

const figtree = Figtree({ subsets: ["latin"], variable: "--font-sans" })

/**
 * « 500 » : le layout racine lui-même a échoué. Cette page le remplace, avec
 * son propre document : styles, police et thème (posé avant la première
 * peinture, comme d'habitude) y sont donc repris.
 */
export default function GlobalError({ error, retry }: ErrorBoundaryProps) {
  return (
    <html lang="fr" className={`${figtree.variable} h-full font-sans antialiased`} suppressHydrationWarning>
      <head>
        <title>{`Erreur · ${APP_NAME}`}</title>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <GlobalErrorView error={error} retry={retry} />
      </body>
    </html>
  )
}
