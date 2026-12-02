import { SIMPLE_MODE_ATTRIBUTE, SIMPLE_MODE_ON, SIMPLE_MODE_STORAGE_KEY } from "./simple-mode"

const json = JSON.stringify

/**
 * Script lancé pendant la lecture du HTML, avant la première peinture : il pose
 * `data-simple` sur `<html>` si le mode est choisi sur cet appareil, sans
 * flash de petits textes ni erreur d'hydratation. Construit uniquement à partir
 * de constantes ; un stockage inaccessible ramène au mode standard.
 * Doit rester fidèle à `applySimpleMode` (`simple-mode-dom.ts`), qui prend le relais.
 */
export const SIMPLE_MODE_SCRIPT = `(function(){try{if(localStorage.getItem(${json(SIMPLE_MODE_STORAGE_KEY)})===${json(SIMPLE_MODE_ON)})document.documentElement.setAttribute(${json(SIMPLE_MODE_ATTRIBUTE)},"")}catch(e){}})()`
