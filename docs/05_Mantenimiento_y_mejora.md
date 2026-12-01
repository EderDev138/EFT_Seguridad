# Propuesta de mejora y plan de mantenimiento — Cuidarte+ v1.3

**Evaluación Final Transversal · ISY1102 · Caso B**
Corresponde a los apartados 7 y 8 del encargo. Sustenta IE11 (12 %) en el
encargo e IE12 (12 %) en la defensa.

---

## 1. Por qué un plan de mantenimiento y no una lista de buenas intenciones

Un plan de mantenimiento útil responde cuatro preguntas por actividad:
**cuándo, quién, qué se re-ejecuta y qué evidencia deja.** Si falta cualquiera
de las cuatro, la actividad no ocurre: «revisar periódicamente las
dependencias» no es un plan, es un deseo.

El argumento que sostiene todo este apartado lo entregó la propia evaluación
anterior y conviene recordarlo porque es contraintuitivo:

> **Un proyecto sin cambios no es un proyecto sin riesgo nuevo.**

En la EP3, el código no se había tocado desde octubre y, aun así, `npm audit`
devolvió dos vulnerabilidades altas en dependencias de producción. No cambió el
código: cambió lo que se sabe de él. Un plan que sólo re-ejecute controles
«cuando se toca el código» es ciego a esa clase de riesgo, que es la más
frecuente.

---

## 2. Actividades del plan

| Frecuencia | Actividad | Responsable | Evidencia que deja | Qué preserva |
|---|---|---|---|---|
| **Cada cambio de código** | `npm run verify` en `api/`: formato, ESLint con reglas de seguridad, Jest con cobertura, BDD y `npm audit` | Quien integra el cambio | Salida del pipeline | ISO/IEC 25010 · NFR-CAL |
| **Cada cambio de interfaz** | Playwright y Lighthouse | Responsable de frontend | `Anexo_A1`, `Anexo_A3` | Ley 20.422 · NFR-USAB |
| **Cada cambio de API** | Colección de Postman con Newman **y** verificación del contrato OpenAPI | Responsable de backend | `Anexo_A2` | ISO/IEC 29119 · RF-6.1 |
| **Cada cambio en el esquema** | Ejecutar la migración sobre un volumen que venga de la versión anterior, no sobre uno vacío | Responsable de base de datos | Registro de la migración | NFR-DIS-2 |
| **Semanal** | `npm audit` en API y SPA, **aunque no haya cambios** | Rol de seguridad | `Anexo_S2` fechado | Ley 21.663 |
| **Semanal** | Revisión de las alertas de severidad **ALTA** del período | Rol de seguridad | Consulta `/auditoria/alertas` exportada | Ley 21.663 · RF-5.3 |
| **Cada candidato a entrega** | Batería de seguridad completa: sondas, Trivy, ZAP, SAST | Rol de seguridad | Carpeta `evidencias/<versión>/seguridad/` | Ley 21.663 · OWASP |
| **Cada candidato a entrega** | k6 con los 200 usuarios del NFR-PERF-3 | Rol de rendimiento | `Anexo_A4` | NFR-PERF-1/2/3 |
| **Mensual** | Reconstrucción de las imágenes base y nuevo escaneo con Trivy | Rol de despliegue | `Anexo_S3` fechado | Ley 21.663 |
| **Trimestral** | Revisión de hallazgos abiertos y de la normativa aplicable | Equipo completo | Acta breve | Ley 19.628 / 21.719 |
| **Antes de salir de `localhost`** | TLS obligatorio, rotación de secretos, revisión de `CORS_ORIGENES` y **`DOCS_HABILITADOS=false`** | Rol de despliegue | Lista de verificación de despliegue | NFR-SEG-1 · 13 · 17 |

### 2.1 La actividad que esta iteración agrega al plan

**Revisión semanal de las alertas ALTA.** Es nueva y es la que más fácilmente se
abandona, porque no la dispara ningún cambio: nadie la recuerda si no está en el
calendario. Su valor es que opera sobre señales que ninguna herramienta de
análisis puede producir, porque dependen de lo que ocurre en producción:

| Patrón observado | Qué puede significar |
|---|---|
| Varias `ALERTA_BLOQUEO_CUENTA` sobre cuentas distintas en poco tiempo | Relleno de credenciales con una lista filtrada |
| `ALERTA_ACCESO_DENEGADO` repetida por un mismo `usuarioId` | Una cuenta legítima comprometida, o un integrante probando los límites de su rol |
| `ALERTA_CARGA_RECHAZADA` recurrente desde una misma IP | Intentos de subir contenido activo disfrazado |
| `ALERTA_ERROR_INTERNO` que aparece y persiste | Un defecto en explotación; fue así como la EP3 descubrió INC-EP3-02, un mes tarde |

La última fila es el argumento: ese incidente existió durante un mes porque
nadie miraba los errores internos. El registro de alertas convierte esa
observación en una actividad con responsable y periodicidad.

---

## 3. Automatización del plan

Lo que el plan automatiza no depende de que alguien se acuerde. La EP3 dejó
operativas las cuatro etapas de puertas automatizadas; esta iteración las
mantiene y propone dos incorporaciones:

| Prioridad | Incorporación | Qué hace falta | Por qué |
|---|---|---|---|
| 1 | **Verificación del contrato** en el pipeline: la prueba que compara la especificación publicada con la API real | Nada: ya existe como caso de prueba | Una especificación que se aparta del código es peor que no tenerla: el integrador confía en ella |
| 2 | **Umbral de alertas ALTA** como puerta: si una ejecución de la batería genera alertas ALTA inesperadas, el pipeline avisa | Consulta a `/auditoria/alertas` al final de la batería | Convierte el registro en una señal activa y no en un archivo que nadie abre |

### 3.1 Lo que deliberadamente no se automatiza

| Actividad | Por qué sigue siendo manual |
|---|---|
| Revisión de accesibilidad con lector de pantalla | Lighthouse verifica los criterios automatizables de WCAG 2.1 AA; los demás exigen juicio humano |
| Revisión de la base legal del tratamiento | Ninguna herramienta decide si una finalidad es legítima |
| Modelado de amenazas ante un requisito nuevo | Es un ejercicio de diseño, no de verificación |
| Validación de que los datos de QA no son reales | Control de proceso: la Ley 19.628 lo exige y la semilla lo documenta |
| Interpretación de un patrón de alertas | Cinco bloqueos pueden ser un ataque o un curso de capacitación. Decide una persona |

Decir qué **no** cubre la automatización es parte del plan. Un plan que afirme
cubrirlo todo describe un sistema que no existe.

---

## 4. Criterio de salida a producción

El software **no se autoriza** mientras exista alguna de estas condiciones:

1. Una puerta automatizada en rojo sin excepción documentada y con plazo.
2. Una vulnerabilidad crítica o alta en dependencias de **producción**.
3. Una vulnerabilidad crítica o alta en las imágenes de contenedor.
4. Un hallazgo de ZAP clasificado como FAIL según `.zap/rules.tsv`.
5. Cobertura de líneas bajo el umbral de `jest.config.js`.
6. Exposición fuera de `localhost` sin TLS, sin secretos rotados, sin
   `CORS_ORIGENES` revisado o con **`DOCS_HABILITADOS=true`**.
7. Una alerta de severidad ALTA del período sin revisar.

Las condiciones 6 y 7 son nuevas de esta iteración y ambas provienen de
funcionalidades que se acaban de incorporar. Es el patrón que conviene retener:
**cada funcionalidad nueva añade una condición de salida, porque añade algo que
puede salir mal de una forma que antes no existía.**

---

## 5. Propuestas de mejora para la próxima iteración

Ordenadas por la relación entre el riesgo que cierran y el esfuerzo que cuestan.

| # | Propuesta | Qué resuelve | Esfuerzo | Norma |
|---|---|---|---|---|
| M1 | **Notificación activa de alertas ALTA** (correo o canal del equipo) en vez de consulta bajo demanda | Hoy la alerta existe pero espera a que alguien la consulte. La Ley 21.663 exige capacidad de respuesta, y una respuesta que depende de que alguien abra una pantalla no es una capacidad | Bajo | Ley 21.663 |
| M2 | **Retención y purga del registro de auditoría** con plazo declarado | El registro es append-only y crece sin límite. La minimización de la Ley 19.628 exige no conservar un dato más allá de su finalidad: hoy no hay plazo definido | Medio | Ley 19.628 · 21.719 |
| M3 | **TLS en el ambiente**, aunque sea con certificado local | Es la única condición de salida que hoy queda abierta como deuda conocida. Se verifica la cabecera HSTS, no el certificado | Medio | NFR-SEG-1 |
| M4 | **Revocación de refresh tokens respaldada fuera del proceso** (Redis o tabla) | La lista de revocación vive en memoria: con varias instancias de la API, un `logout` sólo invalida la sesión en una | Medio | RF-1.2 |
| M5 | **Antivirus sobre los documentos subidos** | La validación verifica que un PDF sea un PDF, no que sea inofensivo. Un PDF con contenido activo pasa la firma binaria | Medio | NFR-SEG-12 · OWASP A04 |
| M6 | **Cifrado de los documentos en reposo**, no sólo de los datos de contacto | NFR-SEG-3 se cumple en la base de datos; los archivos del storage están en claro en el volumen | Alto | Ley 19.628 art. 10 |
| M7 | **Pruebas de usabilidad con cinco adultos mayores reales** | El ERS lo fija como criterio de aceptación y no puede sustituirse por Lighthouse, que cubre sólo los criterios automatizables | Alto | Ley 20.422 · §3.1.1 |
| M8 | **SonarQube** incorporado al pipeline | Deuda técnica y duplicación, que ESLint no mide. Sigue declarado en el proyecto y sin ejecutar | Alto | ISO/IEC 25010 |

**M5 y M6 son las dos que conviene defender si el docente pregunta por lo que
falta.** M5 porque describe con precisión el límite de un control que el
proyecto presenta como fuerte: validar la firma binaria impide subir un
ejecutable renombrado, y no impide subir un PDF malicioso que es, efectivamente,
un PDF. M6 porque es la brecha más incómoda: el sistema cifra el teléfono del
paciente y deja su radiografía en claro.

---

## 6. Qué queda abierto, declarado

| Pendiente | Estado | Razón |
|---|---|---|
| TLS en el ambiente de evaluación | Abierto, conocido | Decisión de ambiente: QA corre en `localhost` |
| 21 avisos moderados en dependencias de **desarrollo** | Abierto, aceptado | No viajan a la imagen de producción. Se revisan en la actividad semanal |
| Disponibilidad del 99,5 % mensual | No verificable en dos semanas | Se verifica el instrumento, no la métrica |
| Usabilidad con adultos mayores | No ejecutada | Exige sujetos reales (propuesta M7) |
| SonarQube y JMeter | Declarados, **no ejecutados** | El análisis estático se hizo con ESLint y la carga con k6 |

La última fila importa más de lo que parece. Declarar en un informe una
herramienta que no se corrió es el error más fácil de detectar en una defensa y
el más caro: basta una pregunta para que caiga, y arrastra consigo la
credibilidad de todo lo demás que sí se hizo.
