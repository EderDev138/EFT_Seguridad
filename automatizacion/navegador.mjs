/**
 * =====================================================================
 * Cuidarte+ v1.3 · EFT · Apertura del navegador para la automatizacion
 *
 * POR QUE ESTE ARCHIVO EXISTE
 *
 * Playwright trae su propio Chromium, que descarga la primera vez. En el
 * equipo de esta iteracion esa descarga se interrumpio de forma repetida y
 * siempre en el mismo punto, dejando la instalacion incompleta. Antes que
 * dejar sin ejecutar la bateria de interfaz —que es la que produce las
 * capturas de pantalla del informe— se resolvio con una cadena de respaldo.
 *
 * ORDEN DE PREFERENCIA, Y SU FUNDAMENTO
 *
 *   1. El Chromium que Playwright administra. Es el preferido porque su
 *      version queda fijada por `package-lock.json`: dos ejecuciones en
 *      maquinas distintas usan exactamente el mismo navegador, que es lo
 *      que hace comparable una medicion.
 *   2. Google Chrome instalado en el equipo (`channel: 'chrome'`).
 *   3. Microsoft Edge (`channel: 'msedge'`), presente en todo Windows.
 *
 * QUE SE PIERDE AL CAER AL RESPALDO, dicho explicitamente porque el informe
 * debe poder sostenerlo: la version del navegador deja de estar fijada por
 * el proyecto y pasa a ser la que el equipo tenga instalada. Para las
 * pruebas funcionales de esta bateria —navegacion, formularios, roles y
 * presencia de elementos— eso no altera el resultado. Para una medicion de
 * rendimiento percibido si lo alteraria, y por eso Lighthouse se ejecuta
 * aparte y declara su propio motor.
 *
 * El anexo registra cual de los tres se uso. Una evidencia que no dice con
 * que se obtuvo no es reproducible.
 * =====================================================================
 */
import { chromium } from 'playwright';

/**
 * Abre un navegador Chromium, con respaldo al navegador del sistema.
 *
 * @param {object} [opciones] opciones de lanzamiento de Playwright
 * @returns {Promise<{navegador: import('playwright').Browser, motor: string}>}
 */
export async function abrirNavegador(opciones = { headless: true }) {
  const intentos = [
    { motor: 'Chromium administrado por Playwright', config: opciones },
    { motor: 'Google Chrome del sistema', config: { ...opciones, channel: 'chrome' } },
    { motor: 'Microsoft Edge del sistema', config: { ...opciones, channel: 'msedge' } },
  ];

  const fallos = [];
  for (const intento of intentos) {
    try {
      const navegador = await chromium.launch(intento.config);
      return { navegador, motor: intento.motor };
    } catch (error) {
      fallos.push(`${intento.motor}: ${String(error.message).split('\n')[0]}`);
    }
  }

  throw new Error(
    `No fue posible abrir ningun navegador.\n  ${fallos.join('\n  ')}\n` +
      'Instale el navegador de Playwright con `npx playwright install chromium`, ' +
      'o asegure que Chrome o Edge esten instalados en el equipo.',
  );
}
