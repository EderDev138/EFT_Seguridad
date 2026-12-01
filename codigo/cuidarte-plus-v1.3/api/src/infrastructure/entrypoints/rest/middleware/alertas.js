import {
  ALERTAS_SEGURIDAD,
  SEVERIDAD,
  severidadDe,
  alcanzaUmbral,
} from '../../../../domain/model/alertas.js';

/**
 * Registrador de alertas de seguridad en el modulo de auditoria (v1.3).
 *
 * POR QUE UN SOLO OBSERVADOR Y NO QUINCE LLAMADAS DISPERSAS
 *
 * La alternativa evidente era llamar a `auditoria.registrar(...)` desde cada
 * punto que rechaza algo: el middleware de autenticacion, el de rol, el
 * limitador, el validador de esquemas, el validador de firma binaria. Son al
 * menos quince sitios, y el problema de esa via no es la repeticion sino la
 * COBERTURA: el dia que alguien agrega un rechazo nuevo y olvida instrumentarlo
 * —que es exactamente lo que ocurre— el intento no deja rastro y nadie lo nota,
 * porque un registro ausente no falla ninguna prueba.
 *
 * Este middleware observa el EVENTO `finish` de la respuesta, de modo que ve
 * todo lo que el servidor devuelve, sin importar quien lo produjo ni por que
 * camino. Un rechazo nuevo queda cubierto el dia que se escribe.
 *
 * POR QUE `finish` Y NO EL MANEJADOR DE ERRORES
 *
 * El limitador de peticiones (`express-rate-limit`) responde 429 por su cuenta
 * y nunca llama a `next(error)`. Un observador instalado en la cadena de
 * errores no veria ninguno de esos rechazos, que son justamente los que
 * delatan un ataque automatizado.
 *
 * TRES PRECAUCIONES
 *
 *  1. El registro es posterior a la respuesta y su fallo NO puede propagarse:
 *     una auditoria caida no debe convertir un 403 correcto en un 500.
 *  2. No se registra el cuerpo de la peticion ni las cabeceras. El cuerpo de
 *     un login fallido contiene la contrasena intentada, que suele ser la
 *     contrasena real de otro servicio de esa persona. Escribirla en un
 *     registro que el administrador puede exportar seria crear el dato
 *     sensible que se intentaba proteger (NFR-SEG-6, Ley 19.628 art. 11).
 *  3. Se registra la ruta CANONICA (sin query ni identificadores), por la
 *     misma razon: `?rut=12345678-9` en el registro es un dato personal.
 */

/** Rutas de observabilidad que no generan alerta aunque fallen. */
const RUTAS_EXENTAS = new Set(['/api/v1/salud']);

/**
 * Traduce el codigo HTTP de la respuesta a una alerta del catalogo.
 *
 * @param {number} status codigo de la respuesta
 * @param {string} ruta ruta solicitada
 * @returns {string|null} accion del catalogo, o null si no corresponde alerta
 */
export function alertaPara(status, ruta = '') {
  if (status === 401) {
    return ALERTAS_SEGURIDAD.AUTENTICACION_FALLIDA;
  }
  if (status === 403) {
    return ALERTAS_SEGURIDAD.ACCESO_DENEGADO;
  }
  if (status === 429) {
    return ALERTAS_SEGURIDAD.LIMITE_PETICIONES;
  }
  if (status === 413) {
    return ALERTAS_SEGURIDAD.CARGA_RECHAZADA;
  }
  if (status === 400) {
    /*
     * Un 400 sobre una ruta de documentos es un archivo rechazado por tipo o
     * por firma binaria: el patron del ejecutable renombrado (OWASP A04). Un
     * 400 sobre cualquier otra ruta es, casi siempre, un cliente mal escrito.
     * Distinguirlos cambia la severidad y, con ella, si el evento sobrevive
     * al umbral.
     */
    return /\/documentos(\/|$)/.test(ruta)
      ? ALERTAS_SEGURIDAD.CARGA_RECHAZADA
      : ALERTAS_SEGURIDAD.ENTRADA_RECHAZADA;
  }
  if (status >= 500) {
    return ALERTAS_SEGURIDAD.ERROR_INTERNO;
  }
  return null;
}

/**
 * Normaliza la ruta para que no transporte datos personales.
 * `/api/v1/pacientes/417/examenes` -> `/api/v1/pacientes/:id/examenes`
 */
export function rutaCanonica(url = '') {
  return String(url)
    .split('?')[0]
    .replace(/\/\d+(?=\/|$)/g, '/:id')
    .slice(0, 120);
}

/**
 * @param {object} auditoriaGateway puerto de auditoria
 * @param {object} [opciones]
 * @param {string} [opciones.umbral] severidad minima que se registra
 * @returns {Function} middleware de Express
 */
export function registrarAlertas(auditoriaGateway, { umbral } = {}) {
  const severidadMinima = umbral ?? process.env.ALERTAS_SEVERIDAD_MINIMA ?? SEVERIDAD.MEDIA;

  return (req, res, next) => {
    res.on('finish', () => {
      try {
        const ruta = rutaCanonica(req.originalUrl);
        if (RUTAS_EXENTAS.has(ruta)) {
          return;
        }
        const accion = alertaPara(res.statusCode, ruta);
        if (!accion || !alcanzaUmbral(severidadDe(accion), severidadMinima)) {
          return;
        }
        const registro = auditoriaGateway.registrar({
          // Si la peticion no llego a autenticarse no hay sujeto: queda en
          // null y el rastro es la IP. Inventar un usuario seria peor.
          usuarioId: req.actor?.id ?? null,
          accion,
          entidad: 'seguridad',
          entidadId: null,
          detalle: `${req.method} ${ruta} -> ${res.statusCode}`,
          ip: req.ip ?? null,
        });
        // Fallo del registro: se traga aqui. La respuesta ya se envio y el
        // control que la produjo si se aplico.
        if (registro && typeof registro.catch === 'function') {
          registro.catch(() => {});
        }
      } catch {
        /* nunca propagar: ver precaucion 1 */
      }
    });
    next();
  };
}
