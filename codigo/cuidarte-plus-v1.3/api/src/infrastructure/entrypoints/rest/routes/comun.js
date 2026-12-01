import multer from 'multer';
import {
  TAMANO_MAXIMO_BYTES,
  MAX_DOCUMENTOS_POR_LOTE,
  MIME_PERMITIDOS,
} from '../../../../domain/model/Documento.js';
import { DatosInvalidos } from '../../../../domain/error/errors.js';

/**
 * Utilidades compartidas por los routers de cada recurso.
 */

/**
 * Envuelve un handler asincrono para que sus rechazos lleguen al errorHandler.
 *
 * Sin esto, una promesa rechazada dentro de un handler quedaria sin atender y
 * la peticion se colgaria hasta el timeout del cliente.
 */
export const asinc = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

/**
 * Recepcion de archivos en memoria con tope de tamano (NFR-SEG-12).
 *
 * El filtro rechaza por lista blanca de tipo MIME declarado; el contenido
 * binario se verifica despues en el caso de uso contra la firma del archivo,
 * porque el `Content-Type` lo elige el cliente y no es confiable.
 *
 * VERSION 1.3 — se admite mas de un archivo por peticion (ERS §2.2). Los
 * limites de multer son la primera barrera y operan ANTES de que el cuerpo
 * termine de leerse: `fileSize` corta la transferencia en cuanto un archivo
 * excede su tope, y `files` la corta en cuanto llega uno de mas. Verificar
 * esto despues, en el caso de uso, significaria haber recibido ya en memoria
 * todo lo que se pretendia rechazar.
 *
 * @param {object} [opciones]
 * @param {number} [opciones.maxArchivos] archivos admitidos por peticion
 */
export function crearSubidor({ maxArchivos = MAX_DOCUMENTOS_POR_LOTE } = {}) {
  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: TAMANO_MAXIMO_BYTES,
      files: maxArchivos,
      // Un multipart sin este tope admite miles de campos de texto que nunca
      // se leen pero si se procesan (denegacion de servicio por analisis).
      fields: 10,
      parts: maxArchivos + 10,
    },
    fileFilter(_req, file, callback) {
      if (!Object.hasOwn(MIME_PERMITIDOS, file.mimetype)) {
        return callback(
          new DatosInvalidos(`Tipo de archivo no permitido: ${file.mimetype}`, {
            permitidos: Object.keys(MIME_PERMITIDOS),
          }),
        );
      }
      return callback(null, true);
    },
  });
}

/**
 * Reune los archivos de una peticion multipart en una lista unica.
 *
 * Se aceptan dos nombres de campo:
 *   - `archivo`  (uno solo)  — compatibilidad con los clientes de la v1.2 y
 *     con la coleccion de Postman heredada, que no deben romperse.
 *   - `archivos` (varios)    — carga multiple de la v1.3.
 *
 * Mantener el nombre antiguo no es cortesia: una ruta que cambia su contrato
 * sin aviso convierte una mejora en una regresion para todo integrador ya
 * desplegado.
 *
 * @param {object} files resultado de `subidor.fields(...)`
 * @returns {Array<object>} archivos recibidos, en orden
 */
export function archivosDe(files) {
  if (!files) {
    return [];
  }
  return [...(files.archivo ?? []), ...(files.archivos ?? [])];
}
