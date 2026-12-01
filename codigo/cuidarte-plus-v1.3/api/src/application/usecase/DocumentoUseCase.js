import {
  Documento,
  firmaCoincide,
  MIME_PERMITIDOS,
  TAMANO_MAXIMO_BYTES,
  MAX_DOCUMENTOS_POR_LOTE,
  TAMANO_MAXIMO_LOTE_BYTES,
} from '../../domain/model/Documento.js';
import { ROLES, ACCIONES_AUDITABLES } from '../../domain/model/roles.js';
import { NoEncontrado, NoAutorizado, DatosInvalidos } from '../../domain/error/errors.js';

/**
 * Gestion de documentos clinicos (ERS RF-4.2, RF-4.3, RF-4.4).
 *
 * Reglas de acceso:
 *  - MEDICO / ADMIN: adjuntan y eliminan documentos (RF-4.3, RB-2, RB-3).
 *  - PACIENTE: descarga los documentos de SUS propios examenes (RF-4.2, RB-1).
 *
 * El binario se guarda en el storage interno y la base de datos solo conserva
 * la referencia (RF-4.4). Cada descarga queda auditada, porque acceder a un
 * documento clinico es tratamiento de un dato sensible (Ley 19.628 / 21.719).
 */
export class DocumentoUseCase {
  constructor({ documentoGateway, examenUseCase, storage, auditoriaGateway }) {
    this.documentos = documentoGateway;
    this.examenUseCase = examenUseCase;
    this.storage = storage;
    this.auditoria = auditoriaGateway;
  }

  static #puedeEscribir(actor) {
    return actor && (actor.rol === ROLES.ADMIN || actor.rol === ROLES.MEDICO);
  }

  /** Documentos de un examen; hereda la autorizacion del examen. */
  async listarPorExamen(examenId, actor) {
    await this.examenUseCase.obtener(examenId, actor);
    return this.documentos.listarPorExamen(examenId);
  }

  /**
   * RF-4.3 / RF-4.4 — adjunta un documento a un examen.
   *
   * Se valida el tipo declarado contra la lista blanca Y la firma binaria del
   * contenido. Confiar solo en el `Content-Type` que envia el cliente permite
   * subir un archivo ejecutable renombrado (NFR-SEG-12, OWASP A04).
   */
  async adjuntar({ examenId, nombreArchivo, mime, contenido }, actor, contexto = {}) {
    if (!DocumentoUseCase.#puedeEscribir(actor)) {
      throw new NoAutorizado('Solo un medico o un administrador puede adjuntar documentos');
    }
    await this.examenUseCase.obtener(examenId, actor);

    /*
     * v1.3 — La validacion y la escritura se delegan en los mismos metodos que
     * usa `adjuntarLote`. Tener dos implementaciones de "que archivo es
     * aceptable" es la forma mas comun de que una de las dos se quede atras:
     * basta endurecer una regla en un camino y olvidarla en el otro para que
     * exista una via de carga mas permisiva que nadie recuerda.
     */
    const motivo = DocumentoUseCase.#motivoDeRechazo({ nombreArchivo, mime, contenido });
    if (motivo) {
      throw new DatosInvalidos(motivo);
    }
    return this.#persistir({ nombreArchivo, mime, contenido }, examenId, actor, contexto);
  }

  /**
   * RF-3.4 (v1.3) — adjunta VARIOS documentos a un examen en una operacion.
   *
   * SEMANTICA: TODO O NADA.
   *
   * La alternativa era el exito parcial: guardar los archivos validos y
   * devolver la lista de los rechazados. Se descarto, y la razon es clinica
   * antes que tecnica. Un medico que sube los cinco documentos de un examen y
   * recibe "201 Created" da el examen por completo y cierra la ficha; si dos
   * archivos se rechazaron y el aviso quedo en un campo del cuerpo de la
   * respuesta, el examen queda incompleto sin que nadie lo sepa, y el proximo
   * profesional lee ese examen creyendolo entero. Un error visible es
   * preferible a un dato incompleto que se ve completo.
   *
   * Por eso se valida TODO el lote antes de escribir nada: si un solo archivo
   * falla, la peticion entera devuelve 400 con el detalle por archivo y el
   * storage no recibe un solo byte.
   *
   * El orden de las comprobaciones tambien importa: primero la autorizacion y
   * la existencia del examen, despues el tamano total, y recien al final la
   * firma binaria de cada archivo, que es lo mas costoso. No tiene sentido
   * verificar firmas de un lote que un paciente no podia subir.
   *
   * @param {{examenId: string|number, archivos: Array<object>}} entrada
   * @param {object} actor sujeto autenticado
   * @param {object} [contexto] datos de la peticion (ip)
   * @returns {Promise<{examenId: *, total: number, documentos: Array}>}
   */
  async adjuntarLote({ examenId, archivos }, actor, contexto = {}) {
    if (!DocumentoUseCase.#puedeEscribir(actor)) {
      throw new NoAutorizado('Solo un medico o un administrador puede adjuntar documentos');
    }
    if (!Array.isArray(archivos) || archivos.length === 0) {
      throw new DatosInvalidos(
        'Debe adjuntar al menos un archivo en el campo "archivo" o "archivos"',
      );
    }
    if (archivos.length > MAX_DOCUMENTOS_POR_LOTE) {
      throw new DatosInvalidos(
        `Se admiten hasta ${MAX_DOCUMENTOS_POR_LOTE} documentos por carga; se recibieron ${archivos.length}`,
      );
    }
    await this.examenUseCase.obtener(examenId, actor);

    const bytesTotales = archivos.reduce(
      (suma, archivo) => suma + (archivo.contenido?.length ?? 0),
      0,
    );
    if (bytesTotales > TAMANO_MAXIMO_LOTE_BYTES) {
      throw new DatosInvalidos(
        `El lote excede el tamano maximo permitido (${Math.round(TAMANO_MAXIMO_LOTE_BYTES / 1024 / 1024)} MB)`,
      );
    }

    // --- Fase 1: validacion completa, sin efectos secundarios --------------
    const rechazos = [];
    archivos.forEach((archivo, indice) => {
      const motivo = DocumentoUseCase.#motivoDeRechazo(archivo);
      if (motivo) {
        rechazos.push({ posicion: indice + 1, nombreArchivo: archivo.nombreArchivo, motivo });
      }
    });
    if (rechazos.length > 0) {
      /*
       * Con un solo archivo el mensaje es el motivo concreto; con varios, el
       * recuento, y el motivo de cada uno viaja en `detalle.rechazados`.
       *
       * No es cosmetico. "El lote fue rechazado: 1 de 1 documentos no superaron
       * la validacion" obliga al cliente a abrir el detalle para saber algo que
       * ya se sabia, y rompe el contrato de la v1.2, cuyos clientes leen el
       * mensaje. Un endpoint que se amplia no debe degradar el caso que ya
       * funcionaba.
       */
      const mensaje =
        archivos.length === 1
          ? rechazos[0].motivo
          : `El lote fue rechazado: ${rechazos.length} de ${archivos.length} documentos no superaron la validacion`;
      throw new DatosInvalidos(mensaje, { rechazados: rechazos });
    }

    // --- Fase 2: persistencia ---------------------------------------------
    const documentos = [];
    for (const archivo of archivos) {
      documentos.push(
        await this.#persistir(archivo, examenId, actor, contexto, {
          lote: archivos.length,
        }),
      );
    }
    return { examenId, total: documentos.length, documentos };
  }

  /**
   * Devuelve el motivo por el que un archivo no puede adjuntarse, o null.
   * Separar el juicio de la escritura es lo que permite validar el lote
   * completo antes de tocar el storage.
   */
  static #motivoDeRechazo({ nombreArchivo, mime, contenido }) {
    if (!Buffer.isBuffer(contenido) || contenido.length === 0) {
      return 'El documento esta vacio';
    }
    if (!Object.hasOwn(MIME_PERMITIDOS, mime)) {
      return `Tipo de archivo no permitido: ${mime}`;
    }
    if (!firmaCoincide(contenido, mime)) {
      return `El contenido del archivo no corresponde al tipo declarado (${mime})`;
    }
    if (contenido.length > TAMANO_MAXIMO_BYTES) {
      return `El documento ${nombreArchivo} excede el tamano maximo por archivo`;
    }
    return null;
  }

  /** Escritura en storage + fila en base de datos + registro de auditoria. */
  async #persistir({ nombreArchivo, mime, contenido }, examenId, actor, contexto, extra = {}) {
    const rutaStorage = await this.storage.guardar(contenido, { examenId, nombreArchivo, mime });
    const documento = new Documento({
      examenId,
      // El nombre original es dato del usuario: se guarda saneado para que no
      // pueda usarse como vector de path traversal ni de XSS al mostrarlo.
      nombreArchivo: DocumentoUseCase.#sanearNombre(nombreArchivo),
      mime,
      tamanoBytes: contenido.length,
      rutaStorage,
      subidoPor: actor.id,
    }).validar();

    const creado = await this.documentos.crear(documento);
    const sufijoLote = extra.lote ? ` lote=${extra.lote}` : '';
    await this.auditoria.registrar({
      usuarioId: actor.id,
      accion: ACCIONES_AUDITABLES.SUBIR_DOCUMENTO,
      entidad: 'documento',
      entidadId: creado.id,
      detalle: `examenId=${examenId} mime=${mime} bytes=${contenido.length}${sufijoLote}`,
      ip: contexto.ip ?? null,
    });
    return creado;
  }

  /** RF-4.2 — descarga del documento, auditada y con verificacion de acceso. */
  async descargar(id, actor, contexto = {}) {
    const documento = await this.documentos.obtenerPorId(id);
    if (!documento) {
      throw new NoEncontrado('Documento', id);
    }
    // La autorizacion sube por la cadena documento -> examen -> paciente, de
    // modo que un paciente solo descarga lo propio (RB-1).
    await this.examenUseCase.obtener(documento.examenId, actor);

    const contenido = await this.storage.leer(documento.rutaStorage);
    await this.auditoria.registrar({
      usuarioId: actor.id,
      accion: ACCIONES_AUDITABLES.DESCARGAR_DOCUMENTO,
      entidad: 'documento',
      entidadId: id,
      ip: contexto.ip ?? null,
    });
    return { documento, contenido };
  }

  /** RF-3.3 — eliminacion logica del documento asociado a un examen. */
  async eliminar(id, actor, contexto = {}) {
    if (!DocumentoUseCase.#puedeEscribir(actor)) {
      throw new NoAutorizado('Solo un medico o un administrador puede eliminar documentos');
    }
    const documento = await this.documentos.obtenerPorId(id);
    if (!documento) {
      throw new NoEncontrado('Documento', id);
    }
    await this.examenUseCase.obtener(documento.examenId, actor);

    await this.documentos.eliminar(id);
    await this.auditoria.registrar({
      usuarioId: actor.id,
      accion: ACCIONES_AUDITABLES.ELIMINAR_DOCUMENTO,
      entidad: 'documento',
      entidadId: id,
      ip: contexto.ip ?? null,
    });
    return { eliminado: true, logica: true };
  }

  /**
   * Deja solo caracteres seguros en el nombre del archivo.
   *
   * El enfoque es de LISTA BLANCA y el orden de los pasos importa:
   *  1. Se descarta todo lo que no sea letra, numero, punto, guion, guion bajo
   *     o espacio. Esto elimina de raiz los separadores de ruta de ambos
   *     sistemas operativos y cualquier caracter de control.
   *  2. Recien entonces se colapsan las secuencias de puntos, de modo que no
   *     pueda quedar un ".." reconstruido tras eliminar las barras.
   *
   * Resultado: el nombre que se almacena no puede contener un componente de
   * ruta (anti path traversal) ni caracteres que un navegador interprete.
   */
  static #sanearNombre(nombre) {
    const base = String(nombre ?? 'documento')
      .replace(/[^\w.\- ]/g, '')
      .replace(/\.{2,}/g, '.')
      .replace(/^[.\s]+/, '')
      .trim();
    return base.length > 0 ? base.slice(0, 180) : 'documento';
  }
}
