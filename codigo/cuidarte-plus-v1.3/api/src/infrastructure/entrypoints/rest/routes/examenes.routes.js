import { Router } from 'express';
import { ROLES } from '../../../../domain/model/roles.js';
import { DatosInvalidos } from '../../../../domain/error/errors.js';
import { exigirRol, contextoDe } from '../middleware/autenticacion.js';
import { validar } from '../middleware/validacion.js';
import * as esquemas from '../schema/esquemas.js';
import { MAX_DOCUMENTOS_POR_LOTE } from '../../../../domain/model/Documento.js';
import { asinc, crearSubidor, archivosDe } from './comun.js';

/**
 * Rutas de examenes medicos y de sus documentos adjuntos
 * (ERS RF-3.1 a RF-3.3, RF-4.3, RF-4.4).
 *
 * Permisos:
 *  - Lectura del examen y de su lista de documentos: usuario autenticado, con
 *    el filtro de titularidad en el caso de uso (RB-1).
 *  - Escritura y adjuntos: solo MEDICO y ADMIN (RB-2, RB-3).
 */
export function rutasExamenes({ casosDeUso, requiereSesion }) {
  const router = Router();
  const subidor = crearSubidor();
  const soloClinico = exigirRol(ROLES.ADMIN, ROLES.MEDICO);

  router.use(requiereSesion);

  router.get(
    '/:id',
    validar(esquemas.esquemaIdRuta, 'params'),
    asinc(async (req, res) => {
      res.json(await casosDeUso.examenes.obtener(req.params.id, req.actor));
    }),
  );

  router.post(
    '/',
    soloClinico,
    validar(esquemas.esquemaCrearExamen),
    asinc(async (req, res) => {
      const examen = await casosDeUso.examenes.crear(req.body, req.actor, contextoDe(req));
      res.status(201).json(examen);
    }),
  );

  router.put(
    '/:id',
    soloClinico,
    validar(esquemas.esquemaIdRuta, 'params'),
    validar(esquemas.esquemaActualizarExamen),
    asinc(async (req, res) => {
      const examen = await casosDeUso.examenes.actualizar(
        req.params.id,
        req.body,
        req.actor,
        contextoDe(req),
      );
      res.json(examen);
    }),
  );

  /** RF-3.3 — baja LOGICA del examen; el registro se conserva para auditoria. */
  router.delete(
    '/:id',
    soloClinico,
    validar(esquemas.esquemaIdRuta, 'params'),
    asinc(async (req, res) => {
      res.json(await casosDeUso.examenes.eliminar(req.params.id, req.actor, contextoDe(req)));
    }),
  );

  // --- Documentos adjuntos al examen ---------------------------------------

  router.get(
    '/:examenId/documentos',
    validar(esquemas.esquemaExamenIdRuta, 'params'),
    asinc(async (req, res) => {
      res.json(await casosDeUso.documentos.listarPorExamen(req.params.examenId, req.actor));
    }),
  );

  /**
   * RF-4.3 / RF-3.4 (v1.3) — carga de UNO O VARIOS documentos.
   *
   * `fields` en vez de `single` o `array`: acepta el campo `archivo` de los
   * clientes de la v1.2 y el campo `archivos` de la carga multiple sin
   * duplicar la ruta ni versionar el endpoint.
   *
   * La respuesta cambia de forma segun lo pedido, no segun lo recibido: si el
   * cliente mando un solo `archivo` recibe el documento, como antes; si mando
   * `archivos` recibe el resumen del lote. Un cliente de la v1.2 que no se
   * modifica sigue funcionando igual.
   */
  router.post(
    '/:examenId/documentos',
    soloClinico,
    validar(esquemas.esquemaExamenIdRuta, 'params'),
    subidor.fields([
      { name: 'archivo', maxCount: 1 },
      { name: 'archivos', maxCount: MAX_DOCUMENTOS_POR_LOTE },
    ]),
    asinc(async (req, res) => {
      const recibidos = archivosDe(req.files);
      if (recibidos.length === 0) {
        throw new DatosInvalidos(
          'Debe adjuntar al menos un archivo en el campo "archivo" o "archivos"',
        );
      }

      const archivos = recibidos.map((archivo) => ({
        nombreArchivo: archivo.originalname,
        mime: archivo.mimetype,
        contenido: archivo.buffer,
      }));

      const resultado = await casosDeUso.documentos.adjuntarLote(
        { examenId: req.params.examenId, archivos },
        req.actor,
        contextoDe(req),
      );

      // Compatibilidad: un solo `archivo` devuelve el documento, como en v1.2.
      const cargaSimple = (req.files?.archivos ?? []).length === 0 && resultado.total === 1;
      res.status(201).json(cargaSimple ? resultado.documentos[0] : resultado);
    }),
  );

  return router;
}
