import express from 'express';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';

import { AuthUseCase } from './application/usecase/AuthUseCase.js';
import { UsuarioUseCase } from './application/usecase/UsuarioUseCase.js';
import { PacienteUseCase } from './application/usecase/PacienteUseCase.js';
import { ExamenUseCase } from './application/usecase/ExamenUseCase.js';
import { DocumentoUseCase } from './application/usecase/DocumentoUseCase.js';
import { AuditoriaUseCase } from './application/usecase/AuditoriaUseCase.js';

import { crearRutas } from './infrastructure/entrypoints/rest/routes/index.js';
import { construirOpenApi } from './infrastructure/entrypoints/rest/docs/openapi.js';
import { registrarAlertas } from './infrastructure/entrypoints/rest/middleware/alertas.js';
import {
  errorHandler,
  notFoundHandler,
} from './infrastructure/entrypoints/rest/middleware/errorHandler.js';
import {
  cabecerasSeguridad,
  corsRestringido,
  limitadorGeneral,
} from './infrastructure/entrypoints/rest/middleware/seguridad.js';
import { logger, opcionesLogHttp } from './infrastructure/config/logger.js';

import * as password from './infrastructure/security/password.js';
import * as token from './infrastructure/security/token.js';

/**
 * Composicion de los casos de uso a partir de los puertos.
 *
 * Es el unico punto del sistema que conoce a la vez el dominio y la
 * infraestructura. Separarlo asi permite armar la aplicacion con gateways en
 * memoria (pruebas) o con PostgreSQL (QA y produccion) sin tocar nada mas.
 */
export function crearCasosDeUso({ gateways, storage }) {
  const pacientes = new PacienteUseCase({
    pacienteGateway: gateways.pacienteGateway,
    auditoriaGateway: gateways.auditoriaGateway,
  });

  const examenes = new ExamenUseCase({
    examenGateway: gateways.examenGateway,
    pacienteUseCase: pacientes,
    auditoriaGateway: gateways.auditoriaGateway,
  });

  return {
    auth: new AuthUseCase({
      usuarioGateway: gateways.usuarioGateway,
      sesionGateway: gateways.sesionGateway,
      auditoriaGateway: gateways.auditoriaGateway,
      password,
      token,
    }),
    usuarios: new UsuarioUseCase({
      usuarioGateway: gateways.usuarioGateway,
      auditoriaGateway: gateways.auditoriaGateway,
      password,
    }),
    pacientes,
    examenes,
    documentos: new DocumentoUseCase({
      documentoGateway: gateways.documentoGateway,
      examenUseCase: examenes,
      storage,
      auditoriaGateway: gateways.auditoriaGateway,
    }),
    auditoria: new AuditoriaUseCase({ auditoriaGateway: gateways.auditoriaGateway }),
  };
}

/**
 * Construye la aplicacion Express.
 *
 * El orden de los middlewares es deliberado y es en si mismo un control de
 * seguridad:
 *   1. `trust proxy` para que `req.ip` sea real detras del balanceador
 *      (de lo contrario el rate limit y la auditoria registran la IP del proxy).
 *   2. Cabeceras de seguridad antes que cualquier respuesta.
 *   3. CORS restringido antes de procesar el cuerpo.
 *   4. Limite de tamano del cuerpo JSON (anti denegacion de servicio).
 *   5. Rutas.
 *   6. 404 y, al final, el manejador de errores.
 */
export function crearApp({ casosDeUso, gateways, servirEstaticos = null }) {
  const app = express();

  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1));
  // No revelar el framework en las respuestas (OWASP A05).
  app.disable('x-powered-by');

  if (process.env.NODE_ENV !== 'test') {
    app.use(pinoHttp(opcionesLogHttp));
  }

  app.use(cabecerasSeguridad());
  app.use(corsRestringido());
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(limitadorGeneral());

  /*
   * v1.3 — Observador de alertas de seguridad.
   *
   * Va DESPUES del limitador y ANTES de las rutas: asi ve tanto los 429 que
   * el limitador responde por su cuenta como los 401 y 403 que producen los
   * controles de las rutas. Si se instalara antes del limitador veria lo
   * mismo (observa el evento `finish`), pero el orden declarado deja claro
   * que su alcance es toda la API y no un subconjunto.
   */
  app.use(registrarAlertas(gateways.auditoriaGateway));

  /*
   * Documentacion interactiva del contrato (ERS §3.1.2).
   *
   * DECISION: montaje condicional, NO permanente.
   *
   * Swagger UI publica la superficie completa de una API que trata datos de
   * salud: rutas, parametros, formatos y codigos de error. Para un integrador
   * es documentacion; para quien busca una via de entrada es un mapa que se
   * ahorra descubrir. En QA el beneficio supera al costo, porque el ambiente
   * contiene datos ficticios y el contrato debe poder revisarse. En
   * produccion no: ahi el contrato se entrega a los integradores por un canal
   * controlado.
   *
   * El valor por defecto es deliberadamente seguro: si la variable no esta
   * definida, la documentacion NO se monta. Un despliegue que olvida
   * configurarla falla del lado conservador, no del permisivo.
   */
  if (process.env.DOCS_HABILITADOS === 'true') {
    const especificacion = construirOpenApi({
      servidor: process.env.URL_PUBLICA_API ?? 'http://localhost:3000',
    });
    // El JSON crudo tambien se expone: es lo que consumen Postman, los
    // generadores de clientes y la puerta de gobernanza del contrato.
    app.get('/docs/openapi.json', (_req, res) => res.json(especificacion));
    app.use(
      '/docs',
      swaggerUi.serve,
      swaggerUi.setup(especificacion, {
        customSiteTitle: 'Cuidarte+ API',
        swaggerOptions: { persistAuthorization: false },
      }),
    );
  }

  app.use('/api/v1', crearRutas({ casosDeUso, gateways }));

  if (servirEstaticos) {
    app.use(express.static(servirEstaticos, { index: 'index.html', maxAge: '1h' }));
  }

  app.use(notFoundHandler);
  app.use(errorHandler(logger));

  return app;
}
