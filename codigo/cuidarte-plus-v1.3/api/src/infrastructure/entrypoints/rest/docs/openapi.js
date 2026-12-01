/**
 * Especificacion OpenAPI 3.0 de la API de Cuidarte+ (v1.3).
 *
 * POR QUE ESTE ARCHIVO EXISTE
 *
 * El ERS §3.1.2 fija como criterio de aceptacion del backend "coleccion con
 * swagger con test basicos y cobertura de endpoints criticos", y la guia de
 * levantamiento del examen muestra la definicion de servicios publicada en
 * `/docs`. La v1.2 cumplia la parte de las pruebas y no la de la definicion:
 * el contrato de la API existia solo en el codigo y en una coleccion de
 * Postman, de modo que un integrador externo no tenia forma de conocerlo sin
 * leer el repositorio.
 *
 * POR QUE ESCRITA A MANO Y NO GENERADA DESDE EL CODIGO
 *
 * Una especificacion generada por anotaciones describe lo que el codigo hace.
 * Una escrita a mano describe lo que el codigo DEBE hacer, y por eso puede
 * discrepar: esa discrepancia es un hallazgo, no un error de documentacion.
 * La coleccion de Postman de esta iteracion verifica la API contra este
 * documento, no al reves.
 *
 * NOTA DE SEGURIDAD
 *
 * Publicar el contrato completo de una API que trata datos de salud le entrega
 * a un atacante el mapa de la superficie sin que tenga que descubrirla. Por
 * eso el montaje es condicional (`DOCS_HABILITADOS`) y queda deshabilitado
 * por defecto fuera de desarrollo y QA. Esta decision se detalla en app.js.
 */

const ERROR = {
  type: 'object',
  properties: {
    error: { type: 'string', example: 'NO_AUTORIZADO' },
    mensaje: { type: 'string' },
    detalle: { type: 'object', nullable: true },
  },
};

const respuestaError = (descripcion) => ({
  description: descripcion,
  content: { 'application/json': { schema: ERROR } },
});

const RESPUESTAS_COMUNES = {
  400: respuestaError('Entrada invalida (NFR-SEG-5)'),
  401: respuestaError('Sin credencial valida (RF-1.1)'),
  403: respuestaError('El rol no autoriza la operacion (NFR-SEG-4, RB-1/2/3)'),
  404: respuestaError('Recurso inexistente'),
  429: respuestaError('Limite de peticiones superado (NFR-SEG-11)'),
};

/**
 * Partes estables de la especificacion.
 *
 * Se definen en el ambito del modulo y no dentro de la funcion porque no
 * dependen de ningun parametro: lo unico que cambia entre ambientes es la URL
 * del servidor. Mantener la estructura aqui ademas deja la funcion en un
 * tamano legible, que es lo que exige la regla `max-lines-per-function` del
 * proyecto.
 */
const INFO = {
  title: 'Cuidarte+ API (espanol)',
  version: '1.3.0',
  description:
    'API REST de gestion de pacientes, examenes medicos y documentos clinicos.\n\n' +
    'Cada operacion declara el requisito del ERS que la origina y los roles que ' +
    'pueden invocarla. La autorizacion se aplica siempre en el backend: ocultar ' +
    'un control en la interfaz no es un control de acceso.',
  contact: { name: 'CreaLab SpA - Departamento de desarrollo' },
};

const TAGS = [
  { name: 'Autenticacion', description: 'RF-1, RF-2.1 · sesion y registro' },
  { name: 'Usuarios', description: 'RF-2.6 a RF-2.8 · solo ADMIN' },
  { name: 'Pacientes', description: 'RF-2.2 a RF-2.5' },
  { name: 'Examenes', description: 'RF-3 · incluye carga multiple (v1.3)' },
  { name: 'Documentos', description: 'RF-4 · descarga y baja logica' },
  { name: 'Auditoria', description: 'RF-5 · acciones y alertas de seguridad' },
  { name: 'Operacion', description: 'NFR-DIS-1 · estado del servicio' },
];

const ESPECIFICACION_BASE = {
  openapi: '3.0.3',
  info: INFO,
  tags: TAGS,
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Error: ERROR,
      Credenciales: {
        type: 'object',
        required: ['nombreUsuario', 'password'],
        properties: {
          nombreUsuario: { type: 'string', example: 'medico1' },
          /*
           * CORRECCION DEL EFT · incidente INC-EFT-01
           *
           * Esta propiedad llevaba `example: 'Cuidarte2026!'`, que es la
           * contrasena real de todas las cuentas del ambiente QA. El efecto
           * no era un ejemplo didactico sino una credencial valida publicada
           * en una pagina abierta: cualquiera que abriera /docs obtenia un
           * usuario y una clave con los que entrar, y Swagger UI incluso
           * ofrece el boton para ejecutar la peticion.
           *
           * La detecto la sonda SEG-E9, escrita para esta misma
           * funcionalidad antes de ejecutarla.
           *
           * Ahora no hay ejemplo. La politica se describe en texto, que es
           * lo que el integrador necesita saber; la credencial concreta se
           * entrega por el canal donde se entregan las credenciales.
           */
          password: {
            type: 'string',
            format: 'password',
            minLength: 12,
            description:
              'Minimo 12 caracteres, con mayuscula, minuscula, numero y simbolo. ' +
              'No se publica ningun valor de ejemplo: un ejemplo de contrasena ' +
              'que funciona es una credencial, no un ejemplo.',
          },
        },
      },
      Sesion: {
        type: 'object',
        properties: {
          tokenAcceso: { type: 'string' },
          tokenRefresh: { type: 'string' },
          usuario: { $ref: '#/components/schemas/Usuario' },
        },
      },
      Usuario: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 2 },
          nombreUsuario: { type: 'string', example: 'medico1' },
          email: { type: 'string', format: 'email' },
          rol: { type: 'string', enum: ['ADMIN', 'MEDICO', 'PACIENTE'] },
          activo: { type: 'boolean' },
        },
      },
      Paciente: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          rut: { type: 'string', example: '12345678-5' },
          nombres: { type: 'string' },
          apellidos: { type: 'string' },
          fechaNacimiento: { type: 'string', format: 'date' },
        },
      },
      Examen: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          pacienteId: { type: 'integer' },
          tipo: { type: 'string', example: 'HEMOGRAMA' },
          descripcion: { type: 'string' },
          fechaExamen: { type: 'string', format: 'date' },
        },
      },
      Documento: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          examenId: { type: 'integer' },
          nombreArchivo: { type: 'string', example: 'hemograma.pdf' },
          mime: { type: 'string', example: 'application/pdf' },
          tamanoBytes: { type: 'integer' },
        },
      },
      ResultadoLote: {
        type: 'object',
        description:
          'Resultado de una carga multiple. La operacion es todo o nada: si un ' +
          'documento no supera la validacion, no se almacena ninguno.',
        properties: {
          examenId: { type: 'integer' },
          total: { type: 'integer', example: 3 },
          documentos: {
            type: 'array',
            items: { $ref: '#/components/schemas/Documento' },
          },
        },
      },
      RegistroAuditoria: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          usuarioId: { type: 'integer', nullable: true },
          accion: { type: 'string', example: 'DESCARGAR_DOCUMENTO' },
          entidad: { type: 'string', nullable: true },
          entidadId: { type: 'integer', nullable: true },
          detalle: { type: 'string', nullable: true },
          ip: { type: 'string', nullable: true },
          severidad: {
            type: 'string',
            enum: ['INFO', 'BAJA', 'MEDIA', 'ALTA'],
            description: 'INFO para una accion de usuario; el resto son alertas.',
          },
          creadoEn: { type: 'string', format: 'date-time' },
        },
      },
      ResumenAlertas: {
        type: 'object',
        properties: {
          total: { type: 'integer' },
          porSeveridad: {
            type: 'object',
            additionalProperties: { type: 'integer' },
            example: { ALTA: 2, MEDIA: 11 },
          },
          alertas: {
            type: 'array',
            items: { $ref: '#/components/schemas/RegistroAuditoria' },
          },
        },
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/salud': {
      get: {
        tags: ['Operacion'],
        summary: 'Estado del servicio (NFR-DIS-1)',
        security: [],
        responses: { 200: { description: 'Servicio operativo' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Autenticacion'],
        summary: 'Iniciar sesion (RF-1.1)',
        description:
          'Tras cinco intentos fallidos consecutivos la cuenta se bloquea y se ' +
          'emite una alerta de severidad ALTA (RF-1.3).',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/Credenciales' } },
          },
        },
        responses: {
          200: {
            description: 'Sesion iniciada',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/Sesion' } },
            },
          },
          401: RESPUESTAS_COMUNES[401],
          429: RESPUESTAS_COMUNES[429],
        },
      },
    },
    '/auth/registro': {
      post: {
        tags: ['Autenticacion'],
        summary: 'Registrar nuevo usuario (RF-2.1)',
        description: 'El rol asignado es siempre PACIENTE; no puede elegirse en la peticion.',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nombreUsuario', 'email', 'password'],
                properties: {
                  nombreUsuario: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: {
                    type: 'string',
                    description: 'Minimo 12 caracteres con mayuscula, minuscula, numero y simbolo',
                  },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Usuario creado' }, 400: RESPUESTAS_COMUNES[400] },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Autenticacion'],
        summary: 'Cerrar sesion y revocar el token (RF-1.2)',
        responses: { 200: { description: 'Sesion cerrada' }, 401: RESPUESTAS_COMUNES[401] },
      },
    },
    '/usuarios': {
      get: {
        tags: ['Usuarios'],
        summary: 'Listar usuarios (RF-2.6) · solo ADMIN',
        responses: {
          200: {
            description: 'Listado',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Usuario' } },
              },
            },
          },
          403: RESPUESTAS_COMUNES[403],
        },
      },
    },
    '/pacientes': {
      get: {
        tags: ['Pacientes'],
        summary: 'Buscar pacientes (RF-2.2)',
        parameters: [
          {
            name: 'q',
            in: 'query',
            schema: { type: 'string', maxLength: 80 },
            description: 'RUT, nombres o apellidos',
          },
        ],
        responses: {
          200: {
            description: 'Coincidencias; un PACIENTE solo recibe su propia ficha (RB-1)',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Paciente' } },
              },
            },
          },
          401: RESPUESTAS_COMUNES[401],
        },
      },
      post: {
        tags: ['Pacientes'],
        summary: 'Registrar paciente (RF-2.3) · MEDICO o ADMIN',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/Paciente' } },
          },
        },
        responses: { 201: { description: 'Creado' }, 403: RESPUESTAS_COMUNES[403] },
      },
    },
    '/pacientes/{id}/examenes': {
      get: {
        tags: ['Examenes'],
        summary: 'Examenes de un paciente (NFR-USAB-4)',
        description:
          'El flujo escalonado del ERS: primero se accede al paciente y luego a sus ' +
          'examenes. Un PACIENTE solo obtiene los propios.',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Listado de examenes',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Examen' } },
              },
            },
          },
          403: RESPUESTAS_COMUNES[403],
        },
      },
    },
    '/examenes/{examenId}/documentos': {
      post: {
        tags: ['Examenes'],
        summary: 'Adjuntar uno o varios documentos (RF-4.3, RF-3.4 v1.3)',
        description:
          'Admite `archivo` (un documento, compatible con la v1.2) y `archivos` ' +
          '(hasta 5 documentos). La carga multiple es TODO O NADA: si un archivo ' +
          'no supera la validacion de tipo, firma binaria o tamano, la peticion ' +
          'devuelve 400 y no se almacena ninguno.',
        parameters: [{ name: 'examenId', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  archivo: { type: 'string', format: 'binary' },
                  archivos: {
                    type: 'array',
                    maxItems: 5,
                    items: { type: 'string', format: 'binary' },
                  },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Documento o lote almacenado',
            content: {
              'application/json': {
                schema: {
                  oneOf: [
                    { $ref: '#/components/schemas/Documento' },
                    { $ref: '#/components/schemas/ResultadoLote' },
                  ],
                },
              },
            },
          },
          400: respuestaError('Lote rechazado; el detalle indica el archivo y el motivo'),
          403: RESPUESTAS_COMUNES[403],
          413: respuestaError('Un documento excede los 10 MB'),
        },
      },
      get: {
        tags: ['Examenes'],
        summary: 'Documentos de un examen',
        description:
          'Hereda la autorizacion del examen: un PACIENTE solo ve los documentos ' +
          'de sus propios examenes (RB-1).',
        parameters: [{ name: 'examenId', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Listado',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Documento' } },
              },
            },
          },
          401: RESPUESTAS_COMUNES[401],
          403: RESPUESTAS_COMUNES[403],
          404: RESPUESTAS_COMUNES[404],
        },
      },
    },
    '/documentos/{id}/descarga': {
      get: {
        tags: ['Documentos'],
        summary: 'Descargar documento clinico (RF-4.2)',
        description:
          'Cada descarga queda auditada: acceder a un documento clinico es ' +
          'tratamiento de un dato sensible (Ley 19.628 art. 11).',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: {
            description: 'Contenido binario',
            content: {
              'application/octet-stream': { schema: { type: 'string', format: 'binary' } },
            },
          },
          403: RESPUESTAS_COMUNES[403],
          404: RESPUESTAS_COMUNES[404],
        },
      },
    },
    '/auditoria': {
      get: {
        tags: ['Auditoria'],
        summary: 'Acciones registradas (RF-5.1) · solo ADMIN',
        parameters: [
          { name: 'accion', in: 'query', schema: { type: 'string' } },
          { name: 'usuarioId', in: 'query', schema: { type: 'integer' } },
          { name: 'entidad', in: 'query', schema: { type: 'string' } },
          { name: 'limite', in: 'query', schema: { type: 'integer', maximum: 500 } },
        ],
        responses: {
          200: {
            description: 'Registros',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/RegistroAuditoria' },
                },
              },
            },
          },
          403: RESPUESTAS_COMUNES[403],
        },
      },
    },
    '/auditoria/alertas': {
      get: {
        tags: ['Auditoria'],
        summary: 'Alertas de seguridad (RF-5.3 v1.3) · solo ADMIN',
        description:
          'Solo los eventos que el sistema RECHAZO: credenciales invalidas, roles ' +
          'fuera de ambito, cuentas bloqueadas, cargas rechazadas y limites de ' +
          'peticiones. Se registran a partir de severidad MEDIA.',
        parameters: [
          {
            name: 'severidad',
            in: 'query',
            schema: { type: 'string', enum: ['BAJA', 'MEDIA', 'ALTA'] },
          },
          { name: 'usuarioId', in: 'query', schema: { type: 'integer' } },
          { name: 'limite', in: 'query', schema: { type: 'integer', maximum: 500 } },
        ],
        responses: {
          200: {
            description: 'Resumen y listado de alertas',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/ResumenAlertas' } },
            },
          },
          400: respuestaError('Severidad fuera de la enumeracion admitida'),
          403: RESPUESTAS_COMUNES[403],
        },
      },
    },
  },
};

/**
 * Especificacion completa para un ambiente concreto.
 *
 * @param {object} [opciones]
 * @param {string} [opciones.servidor] URL publica de la API
 * @returns {object} documento OpenAPI 3.0
 */
export function construirOpenApi({ servidor = 'http://localhost:3000' } = {}) {
  return {
    ...ESPECIFICACION_BASE,
    servers: [{ url: `${servidor}/api/v1`, description: 'Ambiente local de QA' }],
  };
}
