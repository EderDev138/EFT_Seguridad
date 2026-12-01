import { describe, test, expect, beforeEach, afterAll } from '@jest/globals';
import request from 'supertest';
import {
  crearEntorno,
  sembrarEscenarioClinico,
  iniciarSesion,
  PASSWORD_VALIDA,
} from '../soporte/entorno.js';
import {
  ALERTAS_SEGURIDAD,
  SEVERIDAD,
  severidadDe,
  alcanzaUmbral,
} from '../../src/domain/model/alertas.js';
import {
  alertaPara,
  rutaCanonica,
} from '../../src/infrastructure/entrypoints/rest/middleware/alertas.js';

/**
 * CP-EFT-08 a CP-EFT-14 · Alertas de seguridad del modulo de auditoria.
 *
 * Requisito: encargo del Caso B — "modulo de auditoria, que registra acciones
 * de los usuarios Y ALERTAS DE SEGURIDAD"; RF-5.1, NFR-SEG-4, NFR-SEG-6,
 * RF-1.3 (bloqueo por intentos fallidos).
 *
 * El criterio de estas pruebas: un control que rechaza correctamente pero no
 * deja rastro es, para efectos de una investigacion posterior, un control que
 * no se aplico. Nadie puede demostrar lo que no quedo escrito.
 */

const UMBRAL_ORIGINAL = process.env.ALERTAS_SEVERIDAD_MINIMA;

let entorno;
let escenario;
let sesiones;

beforeEach(async () => {
  process.env.ALERTAS_SEVERIDAD_MINIMA = SEVERIDAD.MEDIA;
  entorno = await crearEntorno();
  escenario = await sembrarEscenarioClinico(entorno.gateways);
  sesiones = {
    admin: await iniciarSesion(entorno.app, request, 'admin1'),
    medico: await iniciarSesion(entorno.app, request, 'medico1'),
    paciente: await iniciarSesion(entorno.app, request, 'paciente1'),
  };
}, 60_000);

afterAll(() => {
  if (UMBRAL_ORIGINAL === undefined) {
    delete process.env.ALERTAS_SEVERIDAD_MINIMA;
  } else {
    process.env.ALERTAS_SEVERIDAD_MINIMA = UMBRAL_ORIGINAL;
  }
});

const comoAutorizado = (peticion, sesion) =>
  peticion.set('Authorization', `Bearer ${sesion.token}`);

/**
 * El registro de la alerta ocurre en el evento `finish` de la respuesta, que
 * no esta sincronizado con la resolucion del cliente HTTP. Esperar por el
 * resultado, en vez de asumir un orden, evita una prueba intermitente.
 */
async function esperarAlertas(gateways, minimo = 1, intentos = 40) {
  for (let i = 0; i < intentos; i += 1) {
    const alertas = await gateways.auditoriaGateway.listar({ soloAlertas: true, limite: 500 });
    if (alertas.length >= minimo) {
      return alertas;
    }
    await new Promise((resolver) => setTimeout(resolver, 25));
  }
  return gateways.auditoriaGateway.listar({ soloAlertas: true, limite: 500 });
}

describe('CP-EFT-08 · Clasificacion de eventos (unidad)', () => {
  test('cada codigo HTTP se traduce a la alerta que le corresponde', () => {
    expect(alertaPara(401)).toBe(ALERTAS_SEGURIDAD.AUTENTICACION_FALLIDA);
    expect(alertaPara(403)).toBe(ALERTAS_SEGURIDAD.ACCESO_DENEGADO);
    expect(alertaPara(429)).toBe(ALERTAS_SEGURIDAD.LIMITE_PETICIONES);
    expect(alertaPara(500)).toBe(ALERTAS_SEGURIDAD.ERROR_INTERNO);
    // Un 200 no es un evento de seguridad: la ausencia de alerta tambien se
    // verifica, porque un clasificador que alerta de todo no informa de nada.
    expect(alertaPara(200)).toBeNull();
    expect(alertaPara(404)).toBeNull();
  });

  test('un 400 sobre documentos es carga rechazada; sobre el resto, entrada invalida', () => {
    expect(alertaPara(400, '/api/v1/examenes/:id/documentos')).toBe(
      ALERTAS_SEGURIDAD.CARGA_RECHAZADA,
    );
    expect(alertaPara(400, '/api/v1/pacientes')).toBe(ALERTAS_SEGURIDAD.ENTRADA_RECHAZADA);
  });

  test('la ruta se canonicaliza y no transporta datos personales', () => {
    expect(rutaCanonica('/api/v1/pacientes/417/examenes')).toBe('/api/v1/pacientes/:id/examenes');
    expect(rutaCanonica('/api/v1/pacientes?q=12345678-9')).toBe('/api/v1/pacientes');
  });

  test('el umbral descarta lo que queda por debajo', () => {
    expect(alcanzaUmbral(SEVERIDAD.BAJA, SEVERIDAD.MEDIA)).toBe(false);
    expect(alcanzaUmbral(SEVERIDAD.MEDIA, SEVERIDAD.MEDIA)).toBe(true);
    expect(alcanzaUmbral(SEVERIDAD.ALTA, SEVERIDAD.MEDIA)).toBe(true);
  });
});

describe('CP-EFT-09 · Un intento de escalada de privilegios deja alerta ALTA', () => {
  test('un paciente que intenta escribir genera ACCESO_DENEGADO de severidad ALTA', async () => {
    await comoAutorizado(
      request(entorno.app)
        .post('/api/v1/examenes')
        .send({ pacienteId: escenario.paciente.id, tipo: 'Examen no autorizado' }),
      sesiones.paciente,
    );

    const alertas = await esperarAlertas(entorno.gateways);
    const acceso = alertas.find((a) => a.accion === ALERTAS_SEGURIDAD.ACCESO_DENEGADO);

    expect(acceso).toBeDefined();
    expect(acceso.severidad).toBe(SEVERIDAD.ALTA);
    // El sujeto queda identificado: la sesion era valida, lo que no era valido
    // era la operacion. Esa distincion es la que convierte el registro en
    // evidencia utilizable.
    expect(acceso.usuarioId).toBe(sesiones.paciente.usuario.id);
    expect(acceso.detalle).toContain('POST /api/v1/examenes -> 403');
  });

  test('un paciente que consulta la auditoria tambien queda registrado', async () => {
    await comoAutorizado(request(entorno.app).get('/api/v1/auditoria'), sesiones.paciente);

    const alertas = await esperarAlertas(entorno.gateways);
    expect(alertas.some((a) => a.detalle.includes('/api/v1/auditoria -> 403'))).toBe(true);
  });
});

describe('CP-EFT-10 · Autenticacion fallida y bloqueo de cuenta (RF-1.3)', () => {
  test('una peticion sin token genera AUTENTICACION_FALLIDA de severidad MEDIA', async () => {
    await request(entorno.app).get('/api/v1/pacientes');

    const alertas = await esperarAlertas(entorno.gateways);
    const fallo = alertas.find((a) => a.accion === ALERTAS_SEGURIDAD.AUTENTICACION_FALLIDA);

    expect(fallo).toBeDefined();
    expect(fallo.severidad).toBe(SEVERIDAD.MEDIA);
    // Sin sesion no hay sujeto; inventarlo seria peor que dejarlo en null.
    expect(fallo.usuarioId).toBeNull();
  });

  test('cinco intentos fallidos consecutivos generan BLOQUEO_CUENTA de severidad ALTA', async () => {
    for (let intento = 0; intento < 5; intento += 1) {
      await request(entorno.app)
        .post('/api/v1/auth/login')
        .send({ nombreUsuario: 'medico1', password: 'ClaveIncorrecta1!' });
    }

    const alertas = await esperarAlertas(entorno.gateways);
    const bloqueo = alertas.find((a) => a.accion === ALERTAS_SEGURIDAD.BLOQUEO_CUENTA);

    expect(bloqueo).toBeDefined();
    expect(bloqueo.severidad).toBe(SEVERIDAD.ALTA);
    expect(bloqueo.usuarioId).toBe(escenario.medico.id);
  });

  test('el registro NO contiene la contrasena intentada (NFR-SEG-6)', async () => {
    const claveIntentada = 'SecretoDeOtroServicio9!';
    await request(entorno.app)
      .post('/api/v1/auth/login')
      .send({ nombreUsuario: 'medico1', password: claveIntentada });

    const todos = await entorno.gateways.auditoriaGateway.listar({ limite: 500 });
    const volcado = JSON.stringify(todos);

    // La contrasena intentada en un login fallido suele ser la contrasena real
    // de esa persona en otro servicio. Escribirla en un registro exportable
    // seria crear el dato sensible que se intentaba proteger.
    expect(volcado).not.toContain(claveIntentada);
    expect(volcado).not.toContain(PASSWORD_VALIDA);
  });
});

describe('CP-EFT-11 · Carga rechazada y umbral de severidad', () => {
  test('el ruido de severidad BAJA no se persiste con el umbral en MEDIA', async () => {
    // Entrada invalida sobre una ruta que no es de documentos -> BAJA.
    await comoAutorizado(
      request(entorno.app).post('/api/v1/pacientes').send({ rut: 'no-es-un-rut' }),
      sesiones.medico,
    );
    await new Promise((resolver) => setTimeout(resolver, 150));

    const alertas = await entorno.gateways.auditoriaGateway.listar({
      soloAlertas: true,
      limite: 500,
    });
    expect(alertas.some((a) => a.accion === ALERTAS_SEGURIDAD.ENTRADA_RECHAZADA)).toBe(false);
  });

  test('la severidad se deriva de la accion y no la elige quien registra', async () => {
    const registro = await entorno.gateways.auditoriaGateway.registrar({
      usuarioId: null,
      accion: ALERTAS_SEGURIDAD.ACCESO_DENEGADO,
      // Intento explicito de rebajar la severidad del propio evento.
      severidad: SEVERIDAD.BAJA,
    });

    expect(registro.severidad).toBe(SEVERIDAD.ALTA);
    expect(severidadDe(ALERTAS_SEGURIDAD.ACCESO_DENEGADO)).toBe(SEVERIDAD.ALTA);
  });

  test('el healthcheck fallido no genera alerta (ruta exenta)', async () => {
    await request(entorno.app).get('/api/v1/salud');
    await new Promise((resolver) => setTimeout(resolver, 100));

    const alertas = await entorno.gateways.auditoriaGateway.listar({
      soloAlertas: true,
      limite: 500,
    });
    expect(alertas).toHaveLength(0);
  });
});

describe('CP-EFT-12 · Consulta de alertas (RF-5.3)', () => {
  test('el administrador obtiene el resumen por severidad', async () => {
    await comoAutorizado(
      request(entorno.app).post('/api/v1/examenes').send({ pacienteId: escenario.paciente.id }),
      sesiones.paciente,
    );
    await esperarAlertas(entorno.gateways);

    const respuesta = await comoAutorizado(
      request(entorno.app).get('/api/v1/auditoria/alertas'),
      sesiones.admin,
    );

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.total).toBeGreaterThan(0);
    expect(respuesta.body.porSeveridad[SEVERIDAD.ALTA]).toBeGreaterThan(0);
    expect(respuesta.body.alertas.every((a) => a.accion.startsWith('ALERTA_'))).toBe(true);
  });

  test('el listado de alertas NO mezcla las acciones ordinarias', async () => {
    await comoAutorizado(
      request(entorno.app)
        .post('/api/v1/pacientes')
        .send({ rut: '15555555-0', nombres: 'Carla', apellidos: 'Diaz' }),
      sesiones.medico,
    );

    const respuesta = await comoAutorizado(
      request(entorno.app).get('/api/v1/auditoria/alertas'),
      sesiones.admin,
    );

    expect(respuesta.body.alertas.some((a) => a.accion === 'CREAR_PACIENTE')).toBe(false);
  });

  test('un medico NO puede consultar las alertas (403)', async () => {
    const respuesta = await comoAutorizado(
      request(entorno.app).get('/api/v1/auditoria/alertas'),
      sesiones.medico,
    );
    expect(respuesta.status).toBe(403);
  });

  test('una severidad fuera de la enumeracion se rechaza con 400', async () => {
    const respuesta = await comoAutorizado(
      request(entorno.app).get('/api/v1/auditoria/alertas?severidad=CRITICA'),
      sesiones.admin,
    );
    expect(respuesta.status).toBe(400);
  });

  test('el filtro por severidad acota el listado', async () => {
    await request(entorno.app).get('/api/v1/pacientes');
    await esperarAlertas(entorno.gateways);

    const respuesta = await comoAutorizado(
      request(entorno.app).get(`/api/v1/auditoria/alertas?severidad=${SEVERIDAD.MEDIA}`),
      sesiones.admin,
    );

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.alertas.every((a) => a.severidad === SEVERIDAD.MEDIA)).toBe(true);
  });
});
