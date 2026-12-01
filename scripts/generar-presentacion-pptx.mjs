/**
 * =====================================================================
 * Cuidarte+ v1.3 · EFT · Generador de la presentacion de la defensa
 *
 * Produce `entrega/Presentacion_EFT_Cuidarte+.pptx` con las once
 * diapositivas que describe `docs/04_Guion_defensa_EFT.md`, en el mismo
 * orden y con el mismo minutaje.
 *
 * CRITERIO DE DISENO
 *
 * Una diapositiva de defensa no es un documento proyectado. La regla que
 * se aplica aqui es que la diapositiva muestre el DATO y la persona
 * aporte la EXPLICACION: por eso hay tablas y cifras grandes, y no
 * parrafos. El texto que se dice en voz alta va en las NOTAS DEL ORADOR
 * de cada diapositiva, tomado literalmente del guion, de modo que quien
 * expone lo tenga delante sin tenerlo que proyectar.
 *
 * El minutaje acumulado aparece en cada diapositiva, arriba a la derecha.
 * En una defensa de diez minutos con nota individual, perder el control
 * del tiempo cuesta mas caro que cualquier error de contenido.
 *
 * Uso:
 *   cd scripts && npm install && node generar-presentacion-pptx.mjs
 * =====================================================================
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pptxgen from 'pptxgenjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const BASE = path.resolve(AQUI, '..');
const CAPTURAS = path.join(BASE, 'evidencias', 'v1.3', 'capturas');
const DESTINO = path.join(BASE, 'entrega', 'Presentacion_EFT_Cuidarte+.pptx');

fs.mkdirSync(path.dirname(DESTINO), { recursive: true });

// --- Identidad visual -------------------------------------------------
const NAVY = '13344F';
const NARANJA = 'C2410C';
const GRIS = '5A6472';
const GRIS_CLARO = 'E8EBEE';
const BLANCO = 'FFFFFF';
const VERDE = '15803D';
const ROJO = 'B91C1C';
const FUENTE = 'Arial';

const DATOS = {
  asignatura: 'ISY1102 · Seguridad y Calidad en el Desarrollo de Software',
  evaluacion: 'Evaluacion Final Transversal',
  integrantes: 'Eder Valdivia · Marcelo Morales',
  seccion: 'Seccion 003V',
  docente: 'Docente: Mauricio Andres Velasquez Silva',
  fecha: '1 de diciembre de 2026',
};

const pres = new pptxgen();
/*
 * LAYOUT_WIDE son 13,33 x 7,5 pulgadas, que es el 16:9 de PowerPoint.
 * Cuidado: la constante LAYOUT_16x9 de pptxgenjs mide 10 x 5,625, y usarla
 * con estas coordenadas deja la mitad del contenido fuera de la lamina.
 */
pres.layout = 'LAYOUT_WIDE';
pres.author = DATOS.integrantes;
pres.company = 'Duoc UC';
pres.title = 'EFT Cuidarte+ — Optimizando el aseguramiento de la calidad y seguridad';

const ANCHO = 13.33;
const MARGEN = 0.6;
const UTIL = ANCHO - MARGEN * 2;

// =====================================================================
// Plantilla comun de diapositiva
// =====================================================================

/**
 * Crea una diapositiva de contenido con su titulo, su minutaje y el pie.
 *
 * @param {string} titulo     enunciado de la diapositiva
 * @param {string} minutaje   tramo del guion, p. ej. "1:00 – 2:30"
 * @param {string} indicador  indicador de la rubrica que se juega aqui
 * @param {string} notas      texto del guion para las notas del orador
 */
function diapositiva(titulo, minutaje, indicador, notas) {
  const s = pres.addSlide();
  s.background = { color: BLANCO };

  // Banda superior
  s.addShape(pres.ShapeType.rect, {
    x: 0,
    y: 0,
    w: ANCHO,
    h: 0.1,
    fill: { color: NAVY },
  });

  s.addText(titulo, {
    x: MARGEN,
    y: 0.32,
    w: UTIL - 2.3,
    h: 0.75,
    fontFace: FUENTE,
    fontSize: 22,
    bold: true,
    color: NAVY,
    valign: 'middle',
    shrinkText: true,
  });

  const etiqueta = indicador ? `${minutaje}  ·  ${indicador}` : minutaje;
  s.addText(etiqueta, {
    x: ANCHO - MARGEN - 2.6,
    y: 0.34,
    w: 2.6,
    h: 0.58,
    fontFace: FUENTE,
    fontSize: 12,
    color: GRIS,
    align: 'right',
    valign: 'middle',
  });

  // Pie
  s.addText(`${DATOS.asignatura}  ·  Caso B: Cuidarte+`, {
    x: MARGEN,
    y: 7.02,
    w: UTIL - 1,
    h: 0.3,
    fontFace: FUENTE,
    fontSize: 9,
    color: GRIS,
  });
  s.addText(String(pres.slides.length), {
    x: ANCHO - MARGEN - 1,
    y: 7.02,
    w: 1,
    h: 0.3,
    fontFace: FUENTE,
    fontSize: 9,
    color: GRIS,
    align: 'right',
  });

  if (notas) s.addNotes(notas);
  return s;
}

/** Tabla con la cabecera marcada y tipografia legible al proyectar. */
function tabla(s, filas, opciones = {}) {
  const cuerpo = filas.map((fila, i) =>
    fila.map((celda) => {
      const texto = typeof celda === 'object' ? celda.text : celda;
      const extra = typeof celda === 'object' ? celda.options ?? {} : {};
      return {
        text: String(texto),
        options: {
          fontFace: FUENTE,
          fontSize: opciones.fontSize ?? 13,
          color: i === 0 ? NAVY : '1F2733',
          bold: i === 0,
          fill: { color: i === 0 ? GRIS_CLARO : BLANCO },
          valign: 'middle',
          margin: 3,
          ...extra,
        },
      };
    }),
  );

  s.addTable(cuerpo, {
    x: opciones.x ?? MARGEN,
    y: opciones.y ?? 1.25,
    w: opciones.w ?? UTIL,
    colW: opciones.colW,
    border: { type: 'solid', color: 'C9CED6', pt: 0.5 },
    autoPage: false,
    ...(opciones.extra ?? {}),
  });
}

/** Cifra grande con su rotulo, para las diapositivas de resultados. */
function cifra(s, { x, y, w, valor, rotulo, color = NAVY }) {
  s.addText(String(valor), {
    x,
    y,
    w,
    h: 0.9,
    fontFace: FUENTE,
    fontSize: 40,
    bold: true,
    color,
    align: 'center',
  });
  s.addText(rotulo, {
    x,
    y: y + 0.88,
    w,
    h: 0.55,
    fontFace: FUENTE,
    fontSize: 12,
    color: GRIS,
    align: 'center',
    valign: 'top',
  });
}

/** Lista de puntos con vineta cuadrada en color de acento. */
function puntos(s, items, opciones = {}) {
  s.addText(
    items.map((t) => ({
      text: t,
      options: {
        bullet: { code: '25AA' },
        fontFace: FUENTE,
        fontSize: opciones.fontSize ?? 15,
        color: '1F2733',
        paraSpaceAfter: 10,
      },
    })),
    {
      x: opciones.x ?? MARGEN,
      y: opciones.y ?? 1.3,
      w: opciones.w ?? UTIL,
      h: opciones.h ?? 4.8,
      valign: 'top',
    },
  );
}

// =====================================================================
// 1 · Portada
// =====================================================================
{
  const s = pres.addSlide();
  s.background = { color: NAVY };

  s.addShape(pres.ShapeType.rect, { x: 0, y: 3.02, w: ANCHO, h: 0.06, fill: { color: NARANJA } });

  s.addText(DATOS.asignatura, {
    x: MARGEN, y: 1.1, w: UTIL, h: 0.4, fontFace: FUENTE, fontSize: 14, color: 'A8B4C2',
  });

  s.addText('Iteracion del control de calidad,\nseguridad y cumplimiento normativo', {
    x: MARGEN, y: 1.6, w: UTIL, h: 1.4, fontFace: FUENTE, fontSize: 36, bold: true,
    color: BLANCO, lineSpacingMultiple: 1.05,
  });

  s.addText('Caso B: Cuidarte+  ·  sistema de examenes medicos  ·  version 1.3', {
    x: MARGEN, y: 3.3, w: UTIL, h: 0.45, fontFace: FUENTE, fontSize: 17, color: 'D4DCE4',
  });

  s.addText(
    [
      { text: DATOS.evaluacion, options: { bold: true, color: BLANCO, fontSize: 15 } },
      { text: '\n' + DATOS.integrantes, options: { color: 'D4DCE4', fontSize: 15 } },
      { text: '\n' + DATOS.seccion + '  ·  ' + DATOS.docente, options: { color: 'A8B4C2', fontSize: 13 } },
      { text: '\n' + DATOS.fecha, options: { color: 'A8B4C2', fontSize: 13 } },
    ],
    { x: MARGEN, y: 4.6, w: UTIL, h: 1.8, fontFace: FUENTE, lineSpacingMultiple: 1.25 },
  );

  s.addNotes(
    'Diapo 1 (0:00 - 0:20). Buenos dias. Presentamos la Evaluacion Final ' +
      'Transversal del caso Cuidarte+, el sistema de examenes medicos que venimos ' +
      'trabajando todo el semestre. Esta es una nueva iteracion del control de ' +
      'calidad y seguridad sobre la version 1.3.',
  );
}

// =====================================================================
// 2 · Introduccion · contenido 1 de la pauta · IE2
// =====================================================================
{
  const s = diapositiva(
    'Tres funcionalidades nuevas, y la tesis que ordeno el trabajo',
    '0:20 - 1:50',
    'IE2 · 12 %',
    'Diapo 2. Cuidarte+ trata documentos clinicos, que la Ley 19.628 clasifica como ' +
      'dato SENSIBLE. Esa clasificacion ordena todo lo demas: un dato de salud ' +
      'filtrado no se repara. Contrastamos el ERS version 2.0 contra la version ' +
      'anterior y encontramos tres brechas: carga multiple de documentos, contrato ' +
      'de la API publicado, y alertas de seguridad en auditoria. Las tres estaban ' +
      'exigidas y ninguna existia. Nuestra tesis de trabajo fue una sola: una ' +
      'funcionalidad nueva es superficie de ataque nueva, y es exactamente la que ' +
      'ninguna prueba heredada mira. Las 174 pruebas que arrastrabamos habrian ' +
      'seguido verdes aunque la carga multiple aceptara un ejecutable renombrado, ' +
      'porque no la conocen.',
  );

  tabla(
    s,
    [
      ['Brecha detectada', 'Origen', 'Estado en la v1.2'],
      ['Carga de VARIOS documentos por examen', 'ERS §2.2', 'Un archivo por peticion'],
      ['Definicion de servicios publicada', 'ERS §3.1.2', 'Contrato solo en el codigo'],
      ['ALERTAS de seguridad en auditoria', 'Encargo, modulo de auditoria', 'Ningun rechazo quedaba registrado'],
    ],
    { y: 1.3, colW: [4.9, 2.6, 4.6], fontSize: 14 },
  );

  s.addShape(pres.ShapeType.rect, { x: MARGEN, y: 3.5, w: UTIL, h: 0.9, fill: { color: 'FEF3E2' } });
  s.addText(
    'Una funcionalidad nueva es superficie de ataque nueva,\ny es precisamente la que ninguna prueba heredada mira.',
    {
      x: MARGEN + 0.25, y: 3.58, w: UTIL - 0.5, h: 0.75, fontFace: FUENTE, fontSize: 17,
      bold: true, color: NARANJA, align: 'center', lineSpacingMultiple: 1.1,
    },
  );

  puntos(
    s,
    [
      'Resultado: 5 defectos reales, 3 graves. Todos cerrados y verificados.',
      'Cuatro los encontraron controles que YA teniamos, apuntados al lugar correcto.',
      'El quinto nos enseno mas que los otros cuatro juntos.',
    ],
    { y: 4.6, h: 1.5, fontSize: 15 },
  );
}

// =====================================================================
// 3 · Reajustes de la estrategia · contenido 2 · IE4
// =====================================================================
{
  const s = diapositiva(
    'No agregamos herramientas: redirigimos las que ya teniamos',
    '1:50 - 3:00',
    'IE4 · 14 %',
    'Diapo 3. La estrategia heredada ya tenia cinco enfoques de prueba de seguridad ' +
      'y cuatro herramientas de automatizacion. Hicimos cinco ajustes. El grupo E de ' +
      'sondas, dedicado solo a la superficie nueva: uno de sus nueve casos fallo en ' +
      'la linea base y encontro el defecto mas expuesto de la evaluacion. Dos casos ' +
      'de interfaz nuevos, y este ajuste resulto decisivo, ya veran por que. Pruebas ' +
      'de contrato, que el proyecto no tenia: una especificacion que se aparta del ' +
      'codigo es peor que no tenerla, porque el integrador confia en ella. El caso ' +
      'positivo donde solo teniamos negativos, que un defecto nos obligo a agregar. ' +
      'Y el quinto: no afirmar lo que no ejecutamos. SonarQube y JMeter siguen ' +
      'definidos en el proyecto y NO los corrimos.',
  );

  tabla(
    s,
    [
      ['Ajuste', 'Que cambia', 'Por que'],
      ['1 · Grupo E de sondas', '9 casos sobre la superficie nueva', 'Lo heredado no conoce lo nuevo'],
      ['2 · Casos de interfaz', 'UI-08 carga multiple, UI-09 alertas', 'Unico control que recorre el flujo real'],
      ['3 · Pruebas de contrato', '10 casos especificacion vs. API', 'El integrador confia en lo publicado'],
      ['4 · Caso positivo', 'SEG-E10 y SEG-E11', 'Un defecto nos obligo (diapo 7)'],
      ['5 · Honestidad', 'SonarQube y JMeter: NO ejecutados', 'Declarar lo no corrido cae en 1 pregunta'],
    ],
    { y: 1.3, colW: [3.0, 4.6, 4.5], fontSize: 13 },
  );

  s.addShape(pres.ShapeType.rect, { x: MARGEN, y: 5.0, w: UTIL, h: 1.1, fill: { color: GRIS_CLARO } });
  s.addText(
    [
      { text: 'Ley 21.663 ', options: { bold: true, color: NAVY } },
      { text: 'obliga a gestionar vulnerabilidades ', options: { color: '1F2733' } },
      { text: 'Y ', options: { bold: true, color: NARANJA } },
      { text: 'a poder reconstruir un incidente.\nCumpliamos la primera mitad: rechazabamos el acceso indebido y eramos ', options: { color: '1F2733' } },
      { text: 'incapaces de demostrarlo al dia siguiente.', options: { bold: true, color: NAVY } },
    ],
    { x: MARGEN + 0.25, y: 5.12, w: UTIL - 0.5, h: 0.9, fontFace: FUENTE, fontSize: 14, lineSpacingMultiple: 1.15 },
  );
}

// =====================================================================
// 4 · Los cinco enfoques · contenido 3 · IE6 / IE10
// =====================================================================
{
  const s = diapositiva(
    'Cinco enfoques: cada uno ve lo que los demas no pueden ver',
    '3:00 - 4:00',
    'IE6 · 19 %  ·  IE10 · 19 %',
    'Diapo 4. Lo importante no es la herramienta sino que clase de defecto puede ' +
      'encontrar. El analisis estatico lee el codigo sin ejecutarlo. npm audit solo ' +
      've lo declarado en package.json. Trivy ve la imagen pero no su comportamiento. ' +
      'ZAP ve lo que el servidor emite, pero no sabe quien deberia ver que. Y la ' +
      'ultima fila es la que justifica todo el conjunto: ninguna herramienta generica ' +
      'sabe que en Cuidarte+ un lote de documentos debe rechazarse entero si uno ' +
      'falla. Esa regla la decidimos nosotros y su verificacion hubo que escribirla.',
  );

  tabla(
    s,
    [
      ['Enfoque', 'Herramienta', 'Que detecta', 'Que NO puede ver'],
      ['Estatico (SAST)', 'ESLint + plugin security', 'Patrones inseguros en el codigo', 'El comportamiento en ejecucion'],
      ['Composicion (SCA)', 'npm audit', 'Librerias con avisos publicados', 'Lo que no esta en package.json'],
      ['Composicion de imagen', 'Trivy', 'Sistema base del artefacto', 'La logica de la aplicacion'],
      ['Dinamico (DAST)', 'OWASP ZAP', 'Lo que el servidor realmente emite', 'Quien deberia poder ver que'],
      [
        { text: 'Dirigido', options: { bold: true, color: NAVY } },
        { text: 'Sondas propias (40)', options: { bold: true, color: NAVY } },
        { text: 'Las reglas de ESTE sistema', options: { bold: true, color: NAVY } },
        { text: 'Lo generico que nadie previo', options: { bold: true, color: NAVY } },
      ],
    ],
    { y: 1.3, colW: [2.5, 2.9, 3.6, 3.1], fontSize: 12 },
  );

  s.addText(
    'Ninguna herramienta generica sabe que en Cuidarte+ un lote de documentos\ndebe rechazarse entero si uno falla. Esa verificacion hubo que escribirla.',
    {
      x: MARGEN, y: 5.0, w: UTIL, h: 0.9, fontFace: FUENTE, fontSize: 16, italic: true,
      color: NAVY, align: 'center', lineSpacingMultiple: 1.15,
    },
  );
}

// =====================================================================
// 5 · Reajustes de las pruebas efectuadas · contenido 3 · IE6
// =====================================================================
{
  const s = diapositiva(
    '42 casos nuevos, 11 sondas, y todo ejecutado dos veces',
    '4:00 - 5:00',
    'IE6 · 19 %',
    'Diapo 5. Disenamos 42 casos nuevos y 11 sondas, y ejecutamos todo dos veces: ' +
      'una pasada ANTES de corregir nada y otra DESPUES. Sin linea base, una ' +
      'correccion no tiene con que compararse, y el informe solo podria afirmar que ' +
      'el sistema esta bien, no que mejoro. Las pruebas funcionales preguntan SI el ' +
      'sistema hace lo que debe; las no funcionales preguntan CON QUE CALIDAD lo ' +
      'hace; las de seguridad preguntan QUE PASA CUANDO ALGUIEN HACE LO QUE NO DEBE. ' +
      'Las tres familias son necesarias y ninguna sustituye a otra.',
  );

  tabla(
    s,
    [
      ['Familia', 'Pregunta que responde', 'Herramientas', 'Resultado'],
      ['Funcionales', 'Si hace lo que debe', 'Jest, Cucumber, Playwright, Newman', '176 · 6 · 9 · 58'],
      ['No funcionales', 'Con que calidad lo hace', 'Lighthouse, k6', '100 % · p95 17 ms'],
      ['De seguridad', 'Que pasa cuando alguien no debe', 'Sondas, ZAP, Trivy, ESLint, npm audit', '40 de 40 · 0 FAIL'],
    ],
    { y: 1.3, colW: [2.3, 3.5, 4.5, 3.0], fontSize: 13 },
  );

  cifra(s, { x: MARGEN, y: 3.3, w: 2.9, valor: '42', rotulo: 'casos de prueba nuevos' });
  cifra(s, { x: MARGEN + 3.0, y: 3.3, w: 2.9, valor: '11', rotulo: 'sondas del grupo E' });
  cifra(s, { x: MARGEN + 6.0, y: 3.3, w: 2.9, valor: '2', rotulo: 'pasadas: ANTES y DESPUES' });
  cifra(s, { x: MARGEN + 9.0, y: 3.3, w: 2.9, valor: '200', rotulo: 'usuarios concurrentes (k6)', color: VERDE });

  s.addText(
    'Cada caso declara el requisito que lo origina. La cadena va del articulo de la ley\nal requisito, del requisito al caso, y del caso al anexo con fecha y ejecutor.',
    {
      x: MARGEN, y: 5.1, w: UTIL, h: 0.8, fontFace: FUENTE, fontSize: 14,
      color: GRIS, align: 'center', lineSpacingMultiple: 1.15,
    },
  );
}

// =====================================================================
// 6 · Incidentes identificados · contenido 4 · IE8 (24 %)
// =====================================================================
{
  const s = diapositiva(
    'Cinco defectos, y ninguno estaba en el codigo de la aplicacion',
    '5:00 - 6:00',
    'IE8 · 24 %',
    'Diapo 6. Encontramos cinco defectos, tres graves. Y el dato que mas dice: ' +
      'ninguno estaba en el codigo de la aplicacion. El analisis estatico dio cero ' +
      'hallazgos antes y despues. Vivian en la configuracion, en las dependencias y ' +
      'en la imagen de contenedor. El primero es el mas vergonzoso: al escribir la ' +
      'especificacion de la API pusimos, como ejemplo del campo contrasena, la clave ' +
      'real del ambiente. No era un ejemplo didactico: era una credencial valida ' +
      'publicada en una pagina abierta, con el boton de ejecutar al lado. Lo detecto ' +
      'la sonda que habiamos escrito para esa misma funcionalidad.',
  );

  tabla(
    s,
    [
      ['ID', 'Defecto', 'Criticidad', 'Lo detecto'],
      ['INC-EFT-01', 'El contrato publicado traia la CONTRASENA REAL de QA como ejemplo', { text: 'Grave', options: { bold: true, color: ROJO } }, 'Sonda SEG-E9'],
      ['INC-EFT-02', 'Imagen de la SPA: 8 altas, una de ejecucion de codigo', { text: 'Grave', options: { bold: true, color: ROJO } }, 'Trivy'],
      ['INC-EFT-03', 'Imagen de la API: 2 altas en openssl', 'Moderado', 'Trivy'],
      ['INC-EFT-04', 'Dependencia de desarrollo con vulnerabilidad critica', 'Moderado', 'npm audit'],
      ['INC-EFT-05', 'La CORRECCION de INC-EFT-03 dejo inoperativa la carga de documentos', { text: 'Grave', options: { bold: true, color: ROJO } }, 'Playwright UI-08'],
    ],
    { y: 1.3, colW: [1.9, 5.8, 1.8, 2.6], fontSize: 12 },
  );

  s.addShape(pres.ShapeType.rect, { x: MARGEN, y: 4.6, w: UTIL, h: 1.4, fill: { color: 'FEF3E2' } });
  s.addText(
    [
      { text: 'Tipo de incidente segun la pauta\n', options: { bold: true, color: NARANJA, fontSize: 13 } },
      { text: 'Funcional: ', options: { bold: true } },
      { text: 'INC-EFT-05, la carga no funcionaba.   ' },
      { text: 'No funcional: ', options: { bold: true } },
      { text: 'INC-EFT-02 y 03.\n' },
      { text: 'Normativo: ', options: { bold: true } },
      { text: 'INC-EFT-01, expone una credencial (NFR-SEG-13).   ' },
      { text: 'Legal: ', options: { bold: true } },
      { text: 'INC-EFT-05, sin carga el paciente no accede a sus examenes (Ley 20.584).' },
    ],
    { x: MARGEN + 0.25, y: 4.72, w: UTIL - 0.5, h: 1.2, fontFace: FUENTE, fontSize: 13, color: '1F2733', lineSpacingMultiple: 1.2 },
  );
}

// =====================================================================
// 7 · INC-EFT-05 · contenido 4 · el plato fuerte
// =====================================================================
{
  const s = diapositiva(
    'INC-EFT-05: la correccion de una vulnerabilidad rompio el sistema',
    '6:00 - 7:00',
    'IE8 · 24 %',
    'Diapo 7. Este es el que hay que contar. Corregimos las vulnerabilidades de la ' +
      'imagen con apk upgrade, que es la correccion estandar. Reconstruimos. ' +
      'Relanzamos la bateria de seguridad: 38 de 38 sondas aprobadas, Trivy en cero. ' +
      'Todo indicaba un cierre limpio. Entonces corrimos la bateria de automatizacion ' +
      'y el caso de interfaz UI-08 fallo con un HTTP 500. El log decia: permiso ' +
      'denegado al crear el directorio del examen. Que habia pasado: apk upgrade ' +
      'actualizo un paquete que crea su propio usuario de sistema, Alpine asigna los ' +
      'identificadores por orden de llegada, y nuestro usuario paso de uid 100 a uid ' +
      '101. El volumen de documentos ya existia con la propiedad del uid anterior. La ' +
      'carga de documentos, que es la funcionalidad central del sistema, quedo ' +
      'completamente rota.',
  );

  puntos(
    s,
    [
      'Corregimos 2 vulnerabilidades altas de la imagen con "apk upgrade". Correccion estandar.',
      'Relanzamos seguridad: 38 de 38 sondas. Trivy: 0 vulnerabilidades. Cierre aparentemente limpio.',
      'Corrimos automatizacion: UI-08 FALLA con HTTP 500.',
      'El log: EACCES, permiso denegado al crear el directorio del examen.',
      'Causa: "apk upgrade" creo un usuario de sistema y desplazo el uid de la aplicacion de 100 a 101.',
      'El volumen de documentos conserva su propietario -> la carga entera quedo rota.',
    ],
    { y: 1.3, h: 3.3, fontSize: 14 },
  );

  s.addShape(pres.ShapeType.rect, { x: MARGEN, y: 4.75, w: UTIL, h: 1.35, fill: { color: NAVY } });
  s.addText(
    'Una bateria compuesta solo de casos negativos puede dar 38 de 38\nsobre un sistema que no guarda un solo archivo.',
    {
      x: MARGEN + 0.25, y: 4.95, w: UTIL - 0.5, h: 1.0, fontFace: FUENTE, fontSize: 19,
      bold: true, color: BLANCO, align: 'center', lineSpacingMultiple: 1.15,
    },
  );
}

// =====================================================================
// 8 · Quien lo detecto · contenido 4
// =====================================================================
{
  const s = diapositiva(
    'Uno de siete controles lo vio. Y por eso cambiamos el plan',
    '7:00 - 7:45',
    'IE8 · 24 %',
    'Diapo 8. Lo importante es QUE NO lo detecto. Las 174 pruebas Jest, porque usan ' +
      'almacenamiento en memoria. Los escenarios BDD, por lo mismo. Trivy, porque ' +
      'mira el contenido de la imagen y no su comportamiento. ZAP, porque no autentica ' +
      'ni sube archivos. Y las 38 sondas de seguridad, porque todas probaban que un ' +
      'lote INVALIDO se rechace, y el rechazo ocurre durante la validacion, antes de ' +
      'tocar el almacenamiento. Lo cerramos fijando el uid en 10001, fuera del rango ' +
      'de sistema, y agregando las dos sondas que faltaban: una que verifica que un ' +
      'lote valido SI se almacene, y otra que el documento se recupere integro.',
  );

  tabla(
    s,
    [
      ['Control', 'Resultado', 'Por que no lo vio'],
      ['174 pruebas Jest', 'Verdes', 'Almacenamiento en memoria; no tocan el volumen'],
      ['6 escenarios BDD', 'Verdes', 'Lo mismo'],
      ['38 sondas de seguridad', '38 de 38', 'Todas probaban el rechazo, ninguna el exito'],
      ['Newman · 58 aserciones', 'Verdes', 'La coleccion no sube documentos'],
      ['Trivy', '0 vulnerabilidades', 'Mira la imagen, no su comportamiento'],
      ['OWASP ZAP', '0 FAIL', 'No autentica ni sube archivos'],
      [
        { text: 'Playwright · UI-08', options: { bold: true, color: ROJO } },
        { text: 'FALLA', options: { bold: true, color: ROJO } },
        { text: 'Recorre el flujo real en un navegador', options: { bold: true, color: ROJO } },
      ],
    ],
    { y: 1.25, colW: [3.4, 2.4, 6.3], fontSize: 12 },
  );

  s.addText(
    'Mitigacion: uid fijo en 10001, fuera del rango de sistema  ·  dos sondas nuevas que recorren el almacenamiento real',
    {
      x: MARGEN, y: 5.25, w: UTIL, h: 0.6, fontFace: FUENTE, fontSize: 14,
      bold: true, color: VERDE, align: 'center',
    },
  );
}

// =====================================================================
// 9 · Antes y despues
// =====================================================================
{
  const s = diapositiva(
    'Antes y despues: los cinco cerrados y verificados',
    '7:45 - 8:30',
    '',
    'Diapo 9. Dejen que los numeros hablen. Las sondas pasan de 37 de 38 a 40 de 40, ' +
      'y el total sube porque incorporamos los dos casos positivos que faltaban. ' +
      'Trivy pasa de 35 vulnerabilidades, diez de ellas altas, a cero en ambas ' +
      'imagenes. La SPA pasa de una critica a cero. Y lo que NO cambio tambien ' +
      'importa: Lighthouse sigue en 100, k6 sigue sin errores con 200 usuarios, y ' +
      'la regresion heredada sigue verde. Ninguna correccion rompio nada, y esa es ' +
      'la razon de ejecutar la regresion DESPUES de cada cambio y no solo antes.',
  );

  tabla(
    s,
    [
      ['Medida', 'Antes', 'Despues'],
      ['Sondas dirigidas de seguridad', '37 de 38', { text: '40 de 40', options: { bold: true, color: VERDE } }],
      ['Trivy · imagen de la SPA', '20 (8 altas)', { text: '0', options: { bold: true, color: VERDE } }],
      ['Trivy · imagen de la API', '15 (2 altas)', { text: '0', options: { bold: true, color: VERDE } }],
      ['npm audit · SPA, todas las dependencias', '1 critica', { text: '0', options: { bold: true, color: VERDE } }],
      ['Pruebas Jest · escenarios BDD', '174 · 6', { text: '176 · 6', options: { bold: true, color: VERDE } }],
      ['Casos de interfaz (Playwright)', '9 de 9', { text: '9 de 9', options: { bold: true, color: VERDE } }],
      ['OWASP ZAP · SPA y API', '0 FAIL · 67 aprobadas', { text: '0 FAIL · 67 aprobadas', options: { bold: true, color: VERDE } }],
      ['Lighthouse · rendimiento / accesibilidad / practicas', '100 / 100 / 100', { text: '100 / 100 / 100', options: { bold: true, color: VERDE } }],
      ['k6 · 200 usuarios concurrentes', '0,00 % error', { text: '0,00 % error', options: { bold: true, color: VERDE } }],
    ],
    { y: 1.25, colW: [6.0, 3.0, 3.1], fontSize: 12 },
  );

  s.addText(
    'Ninguna correccion rompio nada: la regresion heredada sigue verde.\nPor eso se ejecuta DESPUES de cada cambio, y no solo antes.',
    {
      x: MARGEN, y: 5.5, w: UTIL, h: 0.7, fontFace: FUENTE, fontSize: 14,
      italic: true, color: GRIS, align: 'center', lineSpacingMultiple: 1.15,
    },
  );
}

// =====================================================================
// 10 · Propuestas de mejora · contenido 5
// =====================================================================
{
  const s = diapositiva(
    'Propuestas de mejora: tres que defenderiamos',
    '8:30 - 9:15',
    'IE12 · 12 %',
    'Diapo 10. Diez propuestas en el informe, ordenadas por riesgo que cierran frente ' +
      'al esfuerzo. Las tres que defenderia. M1: notificacion activa de las alertas ' +
      'ALTA, porque hoy la alerta existe pero espera a que alguien la consulte, y una ' +
      'capacidad de respuesta que depende de que alguien abra una pantalla no es una ' +
      'capacidad. M6: cifrado de los documentos en reposo, que es la brecha mas ' +
      'incomoda del sistema: ciframos el telefono del paciente y dejamos su ' +
      'radiografia en claro. Y M10, la que mas vale: un caso positivo por cada ' +
      'control que tenga casos negativos. No es una herramienta nueva ni un gasto: es ' +
      'un criterio de diseno que cuesta minutos y cierra una clase entera de ceguera.',
  );

  tabla(
    s,
    [
      ['#', 'Propuesta', 'Que resuelve', 'Norma'],
      ['M1', 'Notificacion activa de las alertas ALTA', 'La alerta existe pero espera a que alguien la consulte', 'Ley 21.663'],
      ['M6', 'Cifrado de los documentos en reposo', 'Ciframos el telefono del paciente y no su radiografia', 'Ley 19.628'],
      [
        { text: 'M10', options: { bold: true, color: NARANJA } },
        { text: 'Un caso POSITIVO por cada control con casos negativos', options: { bold: true, color: NARANJA } },
        { text: '38 sondas verdes sobre un sistema que no guardaba nada', options: { bold: true, color: NARANJA } },
        { text: 'ISO 29119', options: { bold: true, color: NARANJA } },
      ],
    ],
    { y: 1.35, colW: [1.0, 4.3, 5.3, 1.9], fontSize: 13 },
  );

  s.addShape(pres.ShapeType.rect, { x: MARGEN, y: 3.6, w: UTIL, h: 1.9, fill: { color: GRIS_CLARO } });
  s.addText(
    [
      { text: 'El plan de mantenimiento\n', options: { bold: true, color: NAVY, fontSize: 15 } },
      { text: 'Cada actividad responde cuatro preguntas: cuando, quien, que se re-ejecuta y que evidencia deja.\n', options: { fontSize: 13 } },
      { text: 'La mas dificil de sostener es la semanal, porque no la dispara ningun evento.\n', options: { fontSize: 13 } },
      { text: 'Y es la mas importante: ', options: { fontSize: 13 } },
      { text: 'un proyecto sin cambios no es un proyecto sin riesgo nuevo.', options: { bold: true, color: NAVY, fontSize: 13 } },
    ],
    { x: MARGEN + 0.3, y: 3.75, w: UTIL - 0.6, h: 1.6, fontFace: FUENTE, color: '1F2733', lineSpacingMultiple: 1.3 },
  );
}

// =====================================================================
// 11 · Conclusion · contenido 6 · IE12
// =====================================================================
{
  const s = diapositiva(
    'Conclusion: calidad, seguridad y cumplimiento normativo',
    '9:15 - 10:00',
    'IE12 · 12 %',
    'Diapo 11. Tres cosas. Sobre calidad: cerramos la linea base con 174 pruebas ' +
      'verdes, casi 90 % de cobertura y cero hallazgos de analisis estatico, y ' +
      'teniamos cinco defectos reales. La cobertura mide cuanto codigo se ejecuta, no ' +
      'cuantos riesgos se verifican. Sobre seguridad: lo decisivo fue la diversidad ' +
      'de enfoques, porque cada defecto lo encontro un instrumento distinto. Sobre ' +
      'cumplimiento: no es un capitulo del informe, es un requisito del producto. ' +
      'Antes de esta version, Cuidarte+ rechazaba correctamente los accesos indebidos ' +
      'y era incapaz de demostrar al dia siguiente que los habia rechazado. La ley no ' +
      'se cumple escribiendo que se cumple; se cumple cuando existe una prueba ' +
      'ejecutable que falla si se deja de cumplir. Gracias.',
  );

  tabla(
    s,
    [
      ['Dimension', 'Lo que esta iteracion demostro'],
      ['Calidad', '174 pruebas verdes y 89,7 % de cobertura convivian con 5 defectos reales. La cobertura mide codigo ejecutado, no riesgos verificados.'],
      ['Seguridad', 'Cada defecto lo encontro un instrumento distinto. Ninguno habria sido encontrado por los otros cuatro.'],
      ['Cumplimiento', 'La ley no se cumple escribiendo que se cumple. Se cumple cuando existe una prueba ejecutable que falla si se deja de cumplir.'],
    ],
    { y: 1.3, colW: [2.4, 9.7], fontSize: 13 },
  );

  s.addShape(pres.ShapeType.rect, { x: MARGEN, y: 4.0, w: UTIL, h: 1.5, fill: { color: NAVY } });
  s.addText(
    'Un control declarado no es un control ejecutado.\nY un control ejecutado sobre el objetivo equivocado tampoco protege nada.',
    {
      x: MARGEN + 0.25, y: 4.2, w: UTIL - 0.5, h: 1.1, fontFace: FUENTE, fontSize: 19,
      bold: true, color: BLANCO, align: 'center', lineSpacingMultiple: 1.15,
    },
  );

  s.addText('Gracias. Quedamos atentos a sus preguntas.', {
    x: MARGEN, y: 5.8, w: UTIL, h: 0.5, fontFace: FUENTE, fontSize: 18,
    bold: true, color: NAVY, align: 'center',
  });
}

// =====================================================================
await pres.writeFile({ fileName: DESTINO });
const tamano = (fs.statSync(DESTINO).size / 1024).toFixed(0);
console.log('Presentacion generada:');
console.log(`  ${DESTINO}`);
console.log(`  ${pres.slides.length} diapositivas · ${tamano} kB · 16:9`);
console.log('  Con notas del orador tomadas de docs/04_Guion_defensa_EFT.md');
