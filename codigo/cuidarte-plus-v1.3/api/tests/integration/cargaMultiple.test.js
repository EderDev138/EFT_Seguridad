import { describe, test, expect, beforeEach } from '@jest/globals';
import request from 'supertest';
import {
  crearEntorno,
  sembrarEscenarioClinico,
  iniciarSesion,
  pdfDePrueba,
  pngDePrueba,
  jpgDePrueba,
  ejecutableDisfrazado,
} from '../soporte/entorno.js';
import { ACCIONES_AUDITABLES } from '../../src/domain/model/roles.js';
import { MAX_DOCUMENTOS_POR_LOTE } from '../../src/domain/model/Documento.js';

/**
 * CP-EFT-01 a CP-EFT-07 · Carga multiple de documentos clinicos.
 *
 * Requisito: ERS §2.2 — "gestionar la carga de examenes medicos debe permitir
 * multiples archivos"; RF-4.3 (formatos admitidos), RF-4.4 (storage interno),
 * RF-5.1 (auditoria de cada subida), NFR-SEG-12 (validacion de contenido).
 *
 * Lo que estas pruebas vigilan no es que la carga multiple funcione —eso lo
 * demuestra un caso— sino que al AMPLIAR la ruta no se haya aflojado ninguno
 * de los controles que protegian la carga simple. Es el riesgo real de esta
 * funcionalidad: cinco archivos por peticion significa cinco oportunidades de
 * que uno se cuele sin validar.
 */

let entorno;
let escenario;
let sesiones;

beforeEach(async () => {
  entorno = await crearEntorno();
  escenario = await sembrarEscenarioClinico(entorno.gateways);
  sesiones = {
    admin: await iniciarSesion(entorno.app, request, 'admin1'),
    medico: await iniciarSesion(entorno.app, request, 'medico1'),
    paciente: await iniciarSesion(entorno.app, request, 'paciente1'),
  };
}, 60_000);

const rutaCarga = () => `/api/v1/examenes/${escenario.examen.id}/documentos`;

const comoAutorizado = (peticion, sesion) =>
  peticion.set('Authorization', `Bearer ${sesion.token}`);

describe('CP-EFT-01 · Carga de varios documentos en una operacion (ERS §2.2)', () => {
  test('tres archivos de formatos distintos se almacenan en una sola peticion', async () => {
    const respuesta = await comoAutorizado(
      request(entorno.app)
        .post(rutaCarga())
        .attach('archivos', pdfDePrueba(), 'informe.pdf')
        .attach('archivos', pngDePrueba(), 'radiografia.png')
        .attach('archivos', jpgDePrueba(), 'ecografia.jpg'),
      sesiones.medico,
    );

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.total).toBe(3);
    expect(respuesta.body.documentos).toHaveLength(3);
    expect(respuesta.body.documentos.map((d) => d.nombreArchivo)).toEqual([
      'informe.pdf',
      'radiografia.png',
      'ecografia.jpg',
    ]);
  });

  test('los tres quedan listados en el examen (RF-4.4)', async () => {
    await comoAutorizado(
      request(entorno.app)
        .post(rutaCarga())
        .attach('archivos', pdfDePrueba(), 'a.pdf')
        .attach('archivos', pngDePrueba(), 'b.png'),
      sesiones.medico,
    );

    const listado = await comoAutorizado(request(entorno.app).get(rutaCarga()), sesiones.medico);

    expect(listado.status).toBe(200);
    expect(listado.body).toHaveLength(2);
  });

  test('cada documento del lote genera su propio registro de auditoria (RF-5.1)', async () => {
    await comoAutorizado(
      request(entorno.app)
        .post(rutaCarga())
        .attach('archivos', pdfDePrueba(), 'a.pdf')
        .attach('archivos', pngDePrueba(), 'b.png'),
      sesiones.medico,
    );

    const registros = await entorno.gateways.auditoriaGateway.listar({
      accion: ACCIONES_AUDITABLES.SUBIR_DOCUMENTO,
    });

    // Dos entradas, no una por lote: la trazabilidad es por documento, porque
    // lo que la ley obliga a reconstruir es el acceso a cada dato clinico.
    expect(registros).toHaveLength(2);
    expect(registros.every((registro) => registro.detalle.includes('lote=2'))).toBe(true);
  });
});

describe('CP-EFT-02 · El lote es todo o nada', () => {
  test('un solo archivo invalido rechaza el lote completo (400)', async () => {
    const respuesta = await comoAutorizado(
      request(entorno.app)
        .post(rutaCarga())
        .attach('archivos', pdfDePrueba(), 'valido1.pdf')
        .attach('archivos', ejecutableDisfrazado(), 'malicioso.pdf')
        .attach('archivos', pngDePrueba(), 'valido2.png'),
      sesiones.medico,
    );

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.detalle.rechazados).toHaveLength(1);
    expect(respuesta.body.detalle.rechazados[0]).toMatchObject({
      posicion: 2,
      nombreArchivo: 'malicioso.pdf',
    });
    expect(respuesta.body.detalle.rechazados[0].motivo).toContain(
      'no corresponde al tipo declarado',
    );
  });

  test('tras el rechazo NO queda ningun documento almacenado', async () => {
    await comoAutorizado(
      request(entorno.app)
        .post(rutaCarga())
        .attach('archivos', pdfDePrueba(), 'valido.pdf')
        .attach('archivos', ejecutableDisfrazado(), 'malicioso.pdf'),
      sesiones.medico,
    );

    const listado = await comoAutorizado(request(entorno.app).get(rutaCarga()), sesiones.medico);

    // Si este caso fallara, el examen quedaria con un documento y el medico
    // habria recibido un error: el peor de los dos resultados posibles.
    expect(listado.body).toHaveLength(0);
  });

  test('el rechazo tampoco deja registros de auditoria de subida', async () => {
    await comoAutorizado(
      request(entorno.app)
        .post(rutaCarga())
        .attach('archivos', pdfDePrueba(), 'valido.pdf')
        .attach('archivos', ejecutableDisfrazado(), 'malicioso.pdf'),
      sesiones.medico,
    );

    const registros = await entorno.gateways.auditoriaGateway.listar({
      accion: ACCIONES_AUDITABLES.SUBIR_DOCUMENTO,
    });
    expect(registros).toHaveLength(0);
  });
});

describe('CP-EFT-03 · Limites del lote (NFR-SEG-12)', () => {
  test(`rechaza mas de ${MAX_DOCUMENTOS_POR_LOTE} documentos sin devolver 500`, async () => {
    let peticion = request(entorno.app).post(rutaCarga());
    for (let i = 0; i <= MAX_DOCUMENTOS_POR_LOTE; i += 1) {
      peticion = peticion.attach('archivos', pdfDePrueba(), `informe-${i}.pdf`);
    }
    const respuesta = await comoAutorizado(peticion, sesiones.medico);

    // El punto del caso es el codigo: un limite que se manifiesta como 500
    // es indistinguible de una falla del servidor (ver INC-EP3-02).
    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error).toBe('DEMASIADOS_ARCHIVOS');
  });

  test('rechaza un campo de formulario no declarado', async () => {
    const respuesta = await comoAutorizado(
      request(entorno.app).post(rutaCarga()).attach('adjunto', pdfDePrueba(), 'informe.pdf'),
      sesiones.medico,
    );

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error).toBe('CAMPO_NO_ESPERADO');
  });

  test('rechaza una peticion sin ningun archivo', async () => {
    const respuesta = await comoAutorizado(request(entorno.app).post(rutaCarga()), sesiones.medico);

    expect(respuesta.status).toBe(400);
  });
});

describe('CP-EFT-04 · La ampliacion no debilita el control de acceso (RB-1)', () => {
  test('un paciente NO puede usar la carga multiple (403)', async () => {
    const respuesta = await comoAutorizado(
      request(entorno.app)
        .post(rutaCarga())
        .attach('archivos', pdfDePrueba(), 'informe.pdf')
        .attach('archivos', pngDePrueba(), 'radiografia.png'),
      sesiones.paciente,
    );

    expect(respuesta.status).toBe(403);
  });

  test('sin sesion la carga multiple es 401', async () => {
    const respuesta = await request(entorno.app)
      .post(rutaCarga())
      .attach('archivos', pdfDePrueba(), 'informe.pdf');

    expect(respuesta.status).toBe(401);
  });

  test('un tipo MIME fuera de la lista blanca se rechaza tambien en lote', async () => {
    const respuesta = await comoAutorizado(
      request(entorno.app)
        .post(rutaCarga())
        .attach('archivos', pdfDePrueba(), 'valido.pdf')
        .attach('archivos', Buffer.from('<?php system($_GET[0]); ?>'), 'shell.php', {
          contentType: 'application/x-php',
        }),
      sesiones.medico,
    );

    expect(respuesta.status).toBe(400);
  });
});

describe('CP-EFT-05 · Compatibilidad con los clientes de la v1.2', () => {
  test('el campo "archivo" sigue devolviendo el documento, no un lote', async () => {
    const respuesta = await comoAutorizado(
      request(entorno.app).post(rutaCarga()).attach('archivo', pdfDePrueba(), 'informe.pdf'),
      sesiones.medico,
    );

    expect(respuesta.status).toBe(201);
    // Forma de la v1.2: el documento en la raiz, sin envoltorio de lote.
    expect(respuesta.body.nombreArchivo).toBe('informe.pdf');
    expect(respuesta.body.total).toBeUndefined();
  });

  test('el mensaje de error de la carga simple conserva el motivo concreto', async () => {
    const respuesta = await comoAutorizado(
      request(entorno.app)
        .post(rutaCarga())
        .attach('archivo', ejecutableDisfrazado(), 'malicioso.pdf'),
      sesiones.medico,
    );

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.mensaje).toContain('no corresponde al tipo declarado');
  });

  test('el nombre del archivo se sanea tambien en la carga multiple', async () => {
    const respuesta = await comoAutorizado(
      request(entorno.app)
        .post(rutaCarga())
        .attach('archivos', pdfDePrueba(), '../../etc/passwd.pdf')
        .attach('archivos', pngDePrueba(), 'img<script>.png'),
      sesiones.medico,
    );

    expect(respuesta.status).toBe(201);
    const nombres = respuesta.body.documentos.map((d) => d.nombreArchivo);
    expect(nombres.some((n) => n.includes('..'))).toBe(false);
    expect(nombres.some((n) => n.includes('/'))).toBe(false);
    expect(nombres.some((n) => n.includes('<'))).toBe(false);
  });
});
