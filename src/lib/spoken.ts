/**
 * Les règles communes des annonces parlées (file d'écoute de l'accueil, mode
 * podcast), pour qu'elles sonnent comme quelqu'un qui présente plutôt qu'un
 * automate : on salue selon l'heure, on dit le prénom, un groupe est toujours
 * « le groupe Rando » (jamais « Rando » seul, qu'on prendrait pour une
 * personne), et les tournures varient d'une annonce à l'autre.
 *
 * Des phrases courtes, sans deux-points ni abréviations : la synthèse vocale
 * les dit mal (voir `speech.ts`, qui respire entre les phrases).
 */

/**
 * Une tournure parmi plusieurs, choisie par `seed` (la place du vocal) : deux
 * annonces qui se suivent ne se ressemblent pas, et une même écoute se
 * réécoute à l'identique.
 */
export function pick(options: readonly string[], seed: number) {
  return options[Math.abs(seed) % options.length]
}

export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** À l'oral, on dit le prénom : « Léa », pas « Léa Martin ». */
export function spokenFirstName(fullName: string) {
  const name = fullName.trim()
  return name.split(/\s+/)[0] || name
}

/** « de Léa », « d'Inès » : l'élision devant une voyelle. */
export function ofName(name: string) {
  return /^[aeiouyàâäéèêëîïôöûüù]/i.test(name) ? `d'${name}` : `de ${name}`
}

/** « le groupe Rando » : un groupe est toujours dit comme tel. */
export function spokenGroup(groupName: string) {
  return `le groupe ${groupName}`
}

function isEvening(now: Date) {
  const hour = now.getHours()
  return hour >= 18 || hour < 5
}

/** « Bonjour » ou « Bonsoir », selon l'heure. */
export function greeting(now: Date) {
  return isEvening(now) ? "Bonsoir" : "Bonjour"
}

/** « Bonne journée » ou « Bonne soirée », selon l'heure. */
export function farewell(now: Date) {
  return isEvening(now) ? "Bonne soirée" : "Bonne journée"
}
