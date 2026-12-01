/**
 * Alertas de seguridad del modulo de auditoria (Caso B · EFT).
 *
 * El encargo del examen final describe el modulo de auditoria como el que
 * "registra acciones de los usuarios Y ALERTAS DE SEGURIDAD". Son dos cosas
 * distintas y conviene no confundirlas:
 *
 *   - Una ACCION auditable es algo que un usuario autorizado hizo y que la ley
 *     obliga a poder reconstruir despues: quien creo, edito o descargo que dato
 *     clinico (RF-5.1, Ley 19.628 art. 11, ISO/IEC 27001 A.8.15).
 *   - Una ALERTA de seguridad es algo que el sistema RECHAZO: un acceso sin
 *     credencial, un rol que intento salirse de su ambito, un archivo que no
 *     correspondia a su tipo declarado, una rafaga de peticiones. No describe
 *     el uso legitimo del sistema sino los intentos de uso ilegitimo.
 *
 * Ambas viven en la misma tabla append-only porque comparten el mismo valor
 * probatorio y el mismo ciclo de retencion, pero se distinguen por el prefijo
 * de la accion y por la columna `severidad`, de modo que el administrador
 * puede consultarlas por separado (GET /auditoria/alertas).
 */

/** Prefijo que distingue una alerta de una accion ordinaria. */
export const PREFIJO_ALERTA = 'ALERTA_';

/**
 * Niveles de severidad, ordenados.
 *
 * El orden importa: el registrador descarta todo lo que quede por debajo del
 * umbral configurado. Sin umbral, un escaneo automatizado de diez mil
 * peticiones invalidas genera diez mil registros BAJA y sepulta las tres
 * entradas ALTA que si importaban. Diluir la evidencia es, en la practica,
 * destruirla.
 */
export const SEVERIDAD = Object.freeze({
  BAJA: 'BAJA',
  MEDIA: 'MEDIA',
  ALTA: 'ALTA',
});

export const ORDEN_SEVERIDAD = Object.freeze([SEVERIDAD.BAJA, SEVERIDAD.MEDIA, SEVERIDAD.ALTA]);

/** Severidad por defecto de una accion ordinaria (no es una alerta). */
export const SEVERIDAD_INFORMATIVA = 'INFO';

/**
 * Catalogo de alertas.
 *
 * La severidad no es una etiqueta decorativa: es el criterio con el que se
 * decide que se conserva y que se notifica.
 */
export const ALERTAS_SEGURIDAD = Object.freeze({
  /** Credencial ausente, token invalido, expirado o revocado (HTTP 401). */
  AUTENTICACION_FALLIDA: `${PREFIJO_ALERTA}AUTENTICACION_FALLIDA`,
  /** Sesion valida que intenta una operacion fuera de su rol (HTTP 403). */
  ACCESO_DENEGADO: `${PREFIJO_ALERTA}ACCESO_DENEGADO`,
  /** Cuenta bloqueada por intentos fallidos consecutivos (RF-1.3). */
  BLOQUEO_CUENTA: `${PREFIJO_ALERTA}BLOQUEO_CUENTA`,
  /** Limite de peticiones por IP superado (HTTP 429). */
  LIMITE_PETICIONES: `${PREFIJO_ALERTA}LIMITE_PETICIONES`,
  /** Documento rechazado por tipo, firma binaria o tamano (NFR-SEG-12). */
  CARGA_RECHAZADA: `${PREFIJO_ALERTA}CARGA_RECHAZADA`,
  /** Entrada rechazada por el esquema de validacion (NFR-SEG-5). */
  ENTRADA_RECHAZADA: `${PREFIJO_ALERTA}ENTRADA_RECHAZADA`,
  /** Error no controlado: puede ser el sintoma de una explotacion en curso. */
  ERROR_INTERNO: `${PREFIJO_ALERTA}ERROR_INTERNO`,
});

/**
 * Severidad asignada a cada alerta, con su justificacion.
 *
 * ALTA  - hay un sujeto identificado detras del intento, o el sistema perdio
 *         el control de la peticion. Exige revision humana.
 * MEDIA - el control funciono y rechazo algo anomalo, pero el patron solo
 *         significa algo al acumularse.
 * BAJA  - ruido esperable de un cliente mal construido o de un escaneo.
 */
export const SEVERIDAD_POR_ALERTA = Object.freeze({
  // Una sesion VALIDA pidiendo lo que su rol no permite es, por definicion, un
  // intento de escalada de privilegios con autor conocido (RB-1, RB-2, RB-3).
  [ALERTAS_SEGURIDAD.ACCESO_DENEGADO]: SEVERIDAD.ALTA,
  // El bloqueo es la consecuencia visible de una fuerza bruta en curso.
  [ALERTAS_SEGURIDAD.BLOQUEO_CUENTA]: SEVERIDAD.ALTA,
  // Un 500 es el unico resultado que el sistema no previo; tratarlo como ruido
  // fue lo que dejo pasar el incidente INC-EP3-02 durante un mes.
  [ALERTAS_SEGURIDAD.ERROR_INTERNO]: SEVERIDAD.ALTA,
  [ALERTAS_SEGURIDAD.AUTENTICACION_FALLIDA]: SEVERIDAD.MEDIA,
  [ALERTAS_SEGURIDAD.LIMITE_PETICIONES]: SEVERIDAD.MEDIA,
  // Un archivo cuya firma binaria no coincide con su tipo declarado no es un
  // error del usuario: es el patron de un ejecutable renombrado (OWASP A04).
  [ALERTAS_SEGURIDAD.CARGA_RECHAZADA]: SEVERIDAD.MEDIA,
  [ALERTAS_SEGURIDAD.ENTRADA_RECHAZADA]: SEVERIDAD.BAJA,
});

/** @returns {boolean} true si la accion corresponde a una alerta de seguridad. */
export function esAlertaSeguridad(accion) {
  return typeof accion === 'string' && accion.startsWith(PREFIJO_ALERTA);
}

/** Severidad de una accion; las acciones ordinarias son informativas. */
export function severidadDe(accion) {
  return SEVERIDAD_POR_ALERTA[accion] ?? SEVERIDAD_INFORMATIVA;
}

/**
 * @param {string} severidad severidad del evento
 * @param {string} umbral severidad minima configurada
 * @returns {boolean} true si el evento alcanza el umbral y debe registrarse
 */
export function alcanzaUmbral(severidad, umbral) {
  const posicion = ORDEN_SEVERIDAD.indexOf(severidad);
  const minimo = ORDEN_SEVERIDAD.indexOf(umbral);
  if (posicion === -1) {
    return false;
  }
  return posicion >= (minimo === -1 ? 0 : minimo);
}
