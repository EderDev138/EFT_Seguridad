import { severidadDe, esAlertaSeguridad } from './alertas.js';

/**
 * Entrada del registro de auditoria (ERS RF-5.1).
 *
 * El registro es append-only: el dominio no expone ninguna operacion que lo
 * actualice ni lo elimine. Esa inmutabilidad es la que le da valor probatorio
 * frente a una auditoria (ISO/IEC 27001 A.8.15, Ley 21.663).
 *
 * VERSION 1.3 — se agrega `severidad`, que distingue la accion ordinaria de
 * un usuario autorizado (INFO) de una alerta de seguridad (BAJA / MEDIA /
 * ALTA). La severidad se deriva de la accion y no la elige quien registra:
 * si el llamador pudiera rebajarla, el propio componente que falla podria
 * ocultar su falla.
 */
export class RegistroAuditoria {
  constructor({
    id = null,
    usuarioId = null,
    accion,
    entidad = null,
    entidadId = null,
    detalle = null,
    ip = null,
    severidad = null,
    creadoEn = null,
  }) {
    this.id = id;
    this.usuarioId = usuarioId;
    this.accion = accion;
    this.entidad = entidad;
    this.entidadId = entidadId;
    this.detalle = detalle;
    this.ip = ip;
    this.severidad = severidad ?? severidadDe(accion);
    this.creadoEn = creadoEn;
  }

  /** @returns {boolean} true si la entrada es una alerta de seguridad. */
  get esAlerta() {
    return esAlertaSeguridad(this.accion);
  }
}
