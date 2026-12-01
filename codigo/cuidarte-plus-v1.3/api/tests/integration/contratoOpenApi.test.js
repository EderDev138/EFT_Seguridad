import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import { crearEntorno, sembrarEscenarioClinico } from '../soporte/entorno.js';
import { construirOpenApi } from '../../src/infrastructure/entrypoints/rest/docs/openapi.js';

/**
 * CP-EFT-15 a CP-EFT-21 · Contrato publicado de la API (ERS §3.1.2).
 *
 * El criterio de aceptacion del ERS para el backend es "coleccion con swagger
 * con test basicos y cobertura de endpoints criticos". Estas pruebas cubren
 * las tres partes:
 *
 *   1. Que la definicion se publique y sea valida.
 *   2. Que NO se publique donde no corresponde (es un control, no un adorno).
 *   3. Que lo publicado COINCIDA con lo que la API hace. Una especificacion
 *      que se aparta del codigo es peor que no tenerla: un integrador confia
 *      en ella y construye sobre algo que no existe.
 */

const DOCS_ORIGINAL = process.env.DOCS_HABILITADOS;

let conDocs;
let sinDocs;
let escenario;

beforeAll(async () => {
  process.env.DOCS_HABILITADOS = 'true';
  conDocs = await crearEntorno();
  escenario = await sembrarEscenarioClinico(conDocs.gateways);

  process.env.DOCS_HABILITADOS = 'false';
  sinDocs = await crearEntorno();
}, 60_000);

afterAll(() => {
  if (DOCS_ORIGINAL === undefined) {
    delete process.env.DOCS_HABILITADOS;
  } else {
    process.env.DOCS_HABILITADOS = DOCS_ORIGINAL;
  }
});

describe('CP-EFT-15 · Publicacion de la definicion', () => {
  test('la especificacion se sirve en /docs/openapi.json', async () => {
    const respuesta = await request(conDocs.app).get('/docs/openapi.json');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.openapi).toMatch(/^3\./);
    expect(respuesta.body.info.version).toBe('1.3.0');
  });

  test('Swagger UI responde en /docs', async () => {
    const respuesta = await request(conDocs.app).get('/docs/');

    expect(respuesta.status).toBe(200);
    expect(respuesta.text).toContain('swagger');
  });
});

describe('CP-EFT-16 · La documentacion es deshabilitable (control, no adorno)', () => {
  test('con DOCS_HABILITADOS=false la ruta no existe', async () => {
    const respuesta = await request(sinDocs.app).get('/docs/openapi.json');

    // 404, no 403: donde no hay documentacion no debe haber siquiera la
    // confirmacion de que existe una ruta que la sirve.
    expect(respuesta.status).toBe(404);
  });

  test('el valor por defecto NO publica la documentacion', async () => {
    const original = process.env.DOCS_HABILITADOS;
    delete process.env.DOCS_HABILITADOS;
    const porDefecto = await crearEntorno();
    process.env.DOCS_HABILITADOS = original;

    // Un despliegue que olvida configurar la variable debe fallar del lado
    // conservador. El valor por defecto de un control de exposicion nunca
    // puede ser "expuesto".
    const respuesta = await request(porDefecto.app).get('/docs/openapi.json');
    expect(respuesta.status).toBe(404);
  }, 30_000);
});

describe('CP-EFT-17 · Coherencia entre el contrato y la API real', () => {
  const especificacion = construirOpenApi();

  test('toda operacion documentada existe en la API, con su propio verbo', async () => {
    const inexistentes = [];

    for (const [ruta, operaciones] of Object.entries(especificacion.paths)) {
      // El identificador se sustituye por el del escenario sembrado: un id
      // inventado daria 404 de recurso y se confundiria con 404 de ruta.
      const concreta = ruta
        .replace('{examenId}', String(escenario.examen.id))
        .replace('{id}', String(escenario.paciente.id));

      for (const verbo of Object.keys(operaciones)) {
        /*
         * Se sondea con el VERBO documentado, no siempre con GET.
         *
         * Primera version de esta prueba: GET sobre toda ruta. Marco como
         * inexistentes `/auth/login`, `/auth/registro` y `/auth/logout`, que
         * existen pero solo responden a POST. Express devuelve 404 —no 405—
         * cuando la ruta existe y el metodo no coincide, de modo que el
         * sondeo no podia distinguir "no existe" de "no con ese verbo".
         *
         * Y se sondea SIN credencial, a proposito: toda operacion protegida
         * responde 401 antes de ejecutar nada, de manera que la verificacion
         * del contrato no crea, modifica ni borra un solo registro. Una
         * prueba de documentacion que altera datos no es una prueba de
         * documentacion.
         */
        const respuesta = await request(conDocs.app)[verbo](`/api/v1${concreta}`);

        if (respuesta.status === 404 && respuesta.body?.error === 'RUTA_NO_ENCONTRADA') {
          inexistentes.push(`${verbo.toUpperCase()} ${ruta}`);
        }
      }
    }

    expect(inexistentes).toEqual([]);
  }, 60_000);

  test('las rutas criticas del ERS estan documentadas', () => {
    const rutas = Object.keys(especificacion.paths);
    // Autenticacion (RF-1), pacientes (RF-2), examenes y carga (RF-3/RF-4),
    // descarga (RF-4.2) y auditoria (RF-5). Son los endpoints que el ERS
    // llama criticos; su ausencia en el contrato es una brecha de cobertura.
    expect(rutas).toEqual(
      expect.arrayContaining([
        '/auth/login',
        '/auth/logout',
        '/pacientes',
        '/pacientes/{id}/examenes',
        '/examenes/{examenId}/documentos',
        '/documentos/{id}/descarga',
        '/auditoria',
        '/auditoria/alertas',
      ]),
    );
  });

  test('toda operacion declara al menos una respuesta de error', () => {
    const sinErrores = [];
    for (const [ruta, operaciones] of Object.entries(especificacion.paths)) {
      for (const [verbo, definicion] of Object.entries(operaciones)) {
        const codigos = Object.keys(definicion.responses ?? {});
        // `/salud` es la unica operacion sin modo de fallo propio.
        if (ruta !== '/salud' && !codigos.some((codigo) => Number(codigo) >= 400)) {
          sinErrores.push(`${verbo.toUpperCase()} ${ruta}`);
        }
      }
    }
    expect(sinErrores).toEqual([]);
  });

  test('la carga multiple esta documentada con su limite real', () => {
    const cuerpo =
      especificacion.paths['/examenes/{examenId}/documentos'].post.requestBody.content[
        'multipart/form-data'
      ].schema;

    expect(cuerpo.properties.archivos.maxItems).toBe(5);
    expect(cuerpo.properties.archivo).toBeDefined();
  });

  test('las operaciones protegidas no se documentan como publicas', () => {
    const publicasLegitimas = new Set(['/salud', '/auth/login', '/auth/registro']);
    const publicasIndebidas = [];

    for (const [ruta, operaciones] of Object.entries(especificacion.paths)) {
      for (const definicion of Object.values(operaciones)) {
        // `security: []` anula el esquema global: declara la ruta como abierta.
        const esPublica = Array.isArray(definicion.security) && definicion.security.length === 0;
        if (esPublica && !publicasLegitimas.has(ruta)) {
          publicasIndebidas.push(ruta);
        }
      }
    }

    expect(publicasIndebidas).toEqual([]);
  });
});

describe('CP-EFT-18 · La documentacion no filtra datos', () => {
  test('la especificacion no contiene secretos ni credenciales reales', () => {
    const volcado = JSON.stringify(construirOpenApi());

    expect(volcado).not.toContain(process.env.JWT_SECRET);
    expect(volcado).not.toContain(process.env.JWT_REFRESH_SECRET);
    expect(volcado).not.toMatch(/postgres(ql)?:\/\//);
  });

  /**
   * REGRESION DEL INCIDENTE INC-EFT-01.
   *
   * La primera version de esta especificacion publicaba la contrasena del
   * ambiente QA como `example` del campo `password`. La sonda SEG-E9 lo
   * detecto en la linea base, pero una sonda corre cuando alguien lanza la
   * bateria; esta prueba corre en cada cambio.
   *
   * No se busca la cadena concreta, que seria una prueba inutil el dia que
   * la clave de QA cambie: se verifica que NINGUN campo de contrasena
   * publique un ejemplo, que es la regla de la que el incidente fue una
   * violacion particular.
   */
  test('ningun campo de contrasena publica un valor de ejemplo', () => {
    const ejemplosDeClave = [];

    const recorrer = (nodo, ruta = '') => {
      if (!nodo || typeof nodo !== 'object') {
        return;
      }
      if (Array.isArray(nodo)) {
        nodo.forEach((item, i) => recorrer(item, `${ruta}[${i}]`));
        return;
      }
      const esCampoDeClave =
        nodo.format === 'password' || /password|contrasena|clave|secret/i.test(ruta);
      if (esCampoDeClave && Object.hasOwn(nodo, 'example')) {
        ejemplosDeClave.push(`${ruta}: ${String(nodo.example)}`);
      }
      for (const [clave, valor] of Object.entries(nodo)) {
        recorrer(valor, ruta ? `${ruta}.${clave}` : clave);
      }
    };

    recorrer(construirOpenApi());
    expect(ejemplosDeClave).toEqual([]);
  });

  test('la especificacion no publica la clave del ambiente QA', () => {
    // Complementa a la anterior: cubre el caso de que la credencial se filtre
    // por una via distinta de un campo `example`, por ejemplo dentro de una
    // descripcion escrita a mano.
    const volcado = JSON.stringify(construirOpenApi());
    expect(volcado).not.toContain('Cuidarte2026!');
  });
});
