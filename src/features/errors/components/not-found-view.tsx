"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { buttonVariants } from "@/components/ui/button"
import { NOT_FOUND_COPY, sectionOf } from "../lib/sections"
import { STATUS_ACTION_CLASS, StatusPage } from "./status-page"

/**
 * 404 : l'adresse ne mène nulle part. Les mots et la sortie suivent la
 * partie de l'application visée (une conversation, une invitation, un
 * appel…), déduite de l'adresse.
 */
export function NotFoundView() {
  const { icon, title, description, exit } = NOT_FOUND_COPY[sectionOf(usePathname())]

  return (
    <StatusPage
      code="404"
      icon={icon}
      title={title}
      description={description}
      actions={
        <Link href={exit.href} className={buttonVariants({ size: "lg", className: STATUS_ACTION_CLASS })}>
          {exit.label}
        </Link>
      }
    />
  )
}
