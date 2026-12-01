# Plan de pruebas — Cuidarte+ v1.3

**Evaluación Final Transversal · ISY1102 · Caso B**
Corresponde al apartado 3 del encargo, «Ajustes del plan de pruebas», y es el
documento que sustenta el indicador IE7 (24 %).

El plan no se escribe de cero: la EP1 definió el plan inicial, la EP2 lo ejecutó
sobre las versiones 1.0 y 1.1 y la EP3 lo amplió con seguridad y automatización
sobre la 1.2. Este documento registra **qué se ajusta y por qué**, que es lo que
pide el encargo.

---

## 1. Introducción

### 1.1 Qué cambió en el producto y por qué obliga a ajustar el plan

El encargo informa tres modificaciones sobre Cuidarte+: funcionalidades nuevas,
corrección de vulnerabilidades previas y un control de acceso por roles más
estricto. Contrastado el ERS v2.0 contra la versión 1.2 entregada en la EP3, las
brechas concretas eran tres:

| Brecha detectada | Origen en el ERS | Qué hacía la v1.2 |
|---|---|---|
| Carga de **varios** documentos por examen | §2.2 «la carga de exámenes médicos debe permitir múltiples archivos» | Un archivo por petición |
| Definición de servicios publicada | §3.1.2, criterio de aceptación «colección con swagger» | Contrato solo en el código |
| **Alertas de seguridad** en auditoría | Encargo: «auditoría, que registra acciones de los usuarios y alertas de seguridad» | Solo acciones; ningún rechazo quedaba registrado |

Las tres se implementaron en la versión 1.3, que es el software bajo prueba de
esta iteración.

### 1.2 El supuesto que ordena todo el plan

> **Una funcionalidad nueva es superficie de ataque nueva, y es precisamente la
> que ninguna prueba heredada mira.**

Las 132 pruebas y los 6 escenarios BDD que vienen de la EP2 son excelentes
verificando el dominio que ya existía, y seguirán verdes aunque la carga
múltiple acepte un ejecutable renombrado: no la conocen. El ajuste central de
esta iteración no es agregar herramientas —la EP3 ya incorporó cinco enfoques y
cuatro herramientas— sino **dirigir esa maquinaria a lo que se acaba de
construir**.

### 1.3 Qué se hereda y no se rehace

| Activo | Procedencia | Tratamiento en esta iteración |
|---|---|---|
| 132 pruebas Jest · 6 escenarios BDD | EP2 | Regresión obligatoria, sin modificar |
| 29 sondas dirigidas de seguridad (A–D) | EP3 | Regresión, más un grupo E nuevo |
| Batería de automatización (Playwright, Newman, Lighthouse, k6) | EP3 | Se amplía su alcance a lo nuevo |
| Pipeline de puertas automatizadas | EP3 | Se mantiene y se amplía |
| 14 + 6 incidentes cerrados en v1.1 y v1.2 | EP2 y EP3 | Regresión permanente: no deben reaparecer |

---

## 2. Alcance

### 2.1 Dentro del alcance

| Módulo del caso | Qué se prueba en esta iteración |
|---|---|
| Autenticación | Regresión completa, más el bloqueo de cuenta como emisor de alerta |
| Gestión de pacientes | Regresión completa (CRUD, búsqueda, baja lógica) |
| **Exámenes médicos** | **Carga múltiple de documentos: formatos, límites, validación de contenido y atomicidad del lote** |
| **Auditoría** | **Alertas de seguridad: emisión, severidad, umbral, consulta y no filtración de credenciales** |
| Gestión de usuarios | Regresión completa (roles, alta, baja) |
| **Contrato de la API** | **Publicación en `/docs`, coherencia con la API real y no exposición de secretos** |

Se prueban además, de forma transversal, los requisitos no funcionales del ERS:
seguridad (NFR-SEG-1 a 13), rendimiento (NFR-PERF-1 a 3), usabilidad y
accesibilidad (NFR-USAB-1 a 4), disponibilidad (NFR-DIS) y compatibilidad
(NFR-COMPAT).

### 2.2 Fuera del alcance, y por qué

| Fuera del alcance | Razón |
|---|---|
| Verificación de TLS en producción (NFR-SEG-1) | El ambiente de evaluación corre en `localhost`. Se verifica que la cabecera `Strict-Transport-Security` se emite, no el certificado |
| Disponibilidad mensual del 99,5 % (NFR-DIS-1) | Requiere observación durante un mes; se verifica el instrumento (healthcheck), no la métrica |
| Pruebas de usabilidad con cinco adultos mayores (§3.1.1) | Exige sujetos reales. Se verifican los criterios automatizables de accesibilidad y se declara explícitamente lo que eso **no** cubre |
| SonarQube y JMeter | Siguen definidos en el proyecto y **no se ejecutaron** en esta iteración. El análisis estático se hizo con ESLint y la carga con k6 |

Declarar lo que no se cubre es parte del plan. Un plan que afirma cubrirlo todo
describe un sistema que no existe, y es lo primero que una defensa desarma.

---

## 3. Objetivos

| # | Objetivo | Criterio de cumplimiento | Indicador |
|---|---|---|---|
| O1 | Verificar que las tres funcionalidades nuevas cumplen el requisito que las origina | 100 % de los casos nuevos aprobados | IE5 |
| O2 | Verificar que ninguna funcionalidad nueva debilitó un control existente | Regresión heredada verde: 132 Jest + 6 BDD + 29 sondas A–D | IE5, IE9 |
| O3 | Detectar vulnerabilidades en la superficie incorporada | Cinco enfoques de prueba de seguridad ejecutados sobre lo nuevo | IE9 |
| O4 | Dejar evidencia reproducible y fechada de cada medición | Un anexo por ejecución, en versión ANTES y DESPUÉS | IE5, IE7 |
| O5 | Verificar la conformidad legal y normativa de lo incorporado | Cada caso trazado a la ley o estándar que preserva | IE1, IE3 |
| O6 | Dejar el producto en condiciones de mantener lo logrado | Plan de mantenimiento con responsable, frecuencia y evidencia | IE11 |

---

## 4. Estrategia

### 4.1 Los cinco enfoques y qué puede ver cada uno

Un enfoque no es una herramienta: la herramienta es el instrumento, el enfoque
es **qué clase de defecto puede encontrar**. Se conservan los cinco de la EP3
porque cada uno ve algo que los demás no pueden ver por construcción.

| Enfoque | Herramienta | Qué detecta | Qué no puede ver |
|---|---|---|---|
| Estático (SAST) | ESLint + `eslint-plugin-security` | Patrones inseguros en el código sin ejecutarlo | El comportamiento en ejecución |
| Composición (SCA) | `npm audit` | Librerías declaradas con avisos publicados | Lo que no figura en `package.json` |
| Composición de imagen | Trivy | Sistema base, nginx y binarios del artefacto desplegable | La lógica de la aplicación |
| Dinámico (DAST) | OWASP ZAP baseline | Lo que el servidor realmente emite: cabeceras, fugas, caché | Quién debería poder ver qué |
| Dirigido | Sondas propias | Las reglas **de este sistema**: RB-1 a RB-3, titularidad, lotes | Vulnerabilidades genéricas no previstas |

La última fila justifica el conjunto: **ninguna herramienta genérica sabe que en
Cuidarte+ un lote de documentos debe rechazarse entero si uno falla**. Esa regla
se decidió en esta iteración y su verificación hay que escribirla.

### 4.2 Niveles y tipos de prueba

| Nivel | Tipo | Técnica | Herramienta |
|---|---|---|---|
| Unitario | Funcional | Caja blanca, con cobertura medida | Jest |
| Integración | Funcional | Caja negra sobre la API completa | Jest + Supertest |
| Aceptación | Funcional | BDD, lenguaje de negocio | Cucumber |
| Sistema | Funcional de extremo a extremo | Navegador real | Playwright |
| Sistema | Funcional de servicios | Colección ejecutable | Postman + Newman |
| Sistema | **No funcional**: rendimiento percibido y accesibilidad | Auditoría automatizada | Lighthouse |
| Sistema | **No funcional**: carga y concurrencia | 200 usuarios del NFR-PERF-3 | k6 |
| Sistema | **Seguridad** | Los cinco enfoques de §4.1 | Sondas, ZAP, Trivy, ESLint, npm audit |
| Sistema | **Compatibilidad** | Navegadores y tamaños de pantalla | Playwright + revisión responsiva |

### 4.3 Diseño de los casos: por qué estas técnicas

| Técnica | Dónde se aplica en esta iteración |
|---|---|
| Partición de equivalencia | Formatos de documento: admitido / no admitido |
| Valores límite | Tamaño del lote: 1, 5 y 6 archivos; 10 MB por archivo y 25 MB por lote |
| Tabla de decisión | Matriz rol × operación (ADMIN, MÉDICO, PACIENTE, anónimo) |
| **Casos negativos** | Columna vertebral de la seguridad: toda sonda declara el rechazo que el requisito exige |
| Transición de estados | Intentos fallidos → cuenta bloqueada → alerta ALTA |
| Pruebas basadas en riesgo | El esfuerzo se concentra donde hay dato sensible: documentos clínicos y auditoría |

### 4.4 Criterios de aceptación

**Criterio de entrada** (sin esto no se empieza a probar):

1. Ambiente levantado en Docker, semilla cargada y healthcheck en verde.
2. Compilación de la SPA sin errores y `npm run lint` sin errores en API y SPA.
3. Regresión heredada en verde antes de tocar nada.

**Criterio de salida** (sin esto el software no se autoriza):

1. 100 % de los casos nuevos aprobados.
2. Regresión heredada intacta: 132 Jest, 6 BDD, 29 sondas A–D.
3. Cero vulnerabilidades **críticas o altas** en dependencias de producción.
4. Cero vulnerabilidades **críticas o altas** en las imágenes de contenedor.
5. Cero hallazgos ZAP clasificados como FAIL según `.zap/rules.tsv`.
6. Cobertura de líneas por encima del umbral declarado en `jest.config.js`.
7. Cada hallazgo, cerrado y verificado **con la misma prueba que lo detectó**.

El punto 7 es el que da valor a la evidencia: una corrección verificada con una
prueba distinta de la que encontró el defecto no demuestra que el defecto se
haya cerrado.

### 4.5 Clasificación de severidad

| Severidad | Definición operativa | Tratamiento |
|---|---|---|
| **Grave** | Permite acceder a un dato clínico sin autorización, revela una credencial, o incumple un requisito legal explícito | Bloquea la entrega |
| **Moderado** | Degrada un control sin romperlo, o incumple un NFR medible | Se corrige en la iteración |
| **Menor** | Afecta la mantenibilidad o la claridad; no cambia el comportamiento observable | Se registra como deuda |

---

## 5. Recursos

### 5.1 Equipo y responsabilidades

| Rol | Responsabilidad en esta iteración |
|---|---|
| Analista de calidad | Diseño de los casos nuevos, criterios de aceptación, informe |
| Responsable de seguridad | Sondas del grupo E, ZAP, Trivy, clasificación de hallazgos |
| Responsable de desarrollo | Implementación de la v1.3 y de las mitigaciones |
| Responsable de ambiente | Docker, semilla, reproducibilidad de la evidencia |

En un equipo de dos los roles se reparten, pero se declaran por separado porque
el plan debe seguir siendo válido cuando el equipo crezca.

### 5.2 Ambiente de pruebas

| Componente | Especificación |
|---|---|
| Orquestación | Docker Compose, proyecto `cuidarte-plus-v13` |
| SPA | nginx:alpine, puerto 5173 |
| API | Node 22, Express 5, puerto 3000 |
| Base de datos | PostgreSQL 17, sin puerto publicado hacia el host |
| Datos | Semilla ficticia: 5 usuarios, 5 pacientes, 5 exámenes |
| Secretos | Archivo `.env` no versionado, generado por quien levanta el ambiente |

**Los datos de prueba son ficticios y la decisión es normativa, no de
comodidad.** La Ley 19.628 no autoriza tratar datos de salud reales con una
finalidad distinta de aquella para la que se recogieron, y probar un sistema no
es esa finalidad.

### 5.3 Herramientas

| Herramienta | Versión | Uso | Instalación |
|---|---|---|---|
| Jest | 30.x | Unitarias e integración | npm |
| Cucumber | 13.x | Escenarios BDD | npm |
| Playwright | 1.56 | Interfaz en navegador real | npm + chromium |
| Postman / Newman | 6.x | API REST | npm |
| Lighthouse | 12.x | Rendimiento y accesibilidad | npm |
| k6 | grafana/k6 | Carga, 200 usuarios | contenedor |
| OWASP ZAP | stable | DAST | contenedor |
| Trivy | 0.6x | Imágenes de contenedor | contenedor |
| ESLint + plugin security | 10.x | SAST | npm |

Las herramientas externas se ejecutan **en contenedor**, sin instalar nada en el
equipo: es lo que permite que un tercero reproduzca la medición con un comando.

---

## 6. Cronograma

Dos semanas, según el encargo. Las fechas son relativas al inicio de la
iteración.

| Día | Actividad | Entregable | Objetivo |
|---|---|---|---|
| 1 | Contraste del ERS v2.0 contra la v1.2; identificación de brechas | Tabla de brechas (§1.1) | O1 |
| 2 | Ajuste del plan y clasificación de requerimientos | Este documento | O1, O5 |
| 3–4 | Implementación de la v1.3 | Código de las tres funcionalidades | O1 |
| 5 | Diseño de los casos de prueba nuevos | Catálogo de casos con entradas y salidas | O1, O5 |
| 6 | Ejecución de la regresión heredada | `Anexo_A0` | O2 |
| 7 | **Línea base ANTES**: batería de seguridad completa | `Anexo_S1` a `Anexo_S4`, ZAP | O3, O4 |
| 8 | **Línea base ANTES**: batería de automatización completa | `Anexo_A1` a `Anexo_A4` | O3, O4 |
| 9 | Análisis y clasificación de hallazgos | Tabla de incidentes con severidad | O3 |
| 10 | Mitigación de los hallazgos | Correcciones en la v1.3 | O3 |
| 11 | **Verificación DESPUÉS**: ambas baterías completas | Anexos con sufijo `-DESPUES` | O3, O4 |
| 12 | Diagrama de controles y plan de mantenimiento | Diagrama y plan | O6 |
| 13 | Redacción del informe y de la presentación | Informe y presentación | O4 |
| 14 | Revisión final y verificación de reproducibilidad | Lista de verificación | O4 |

El orden no es arbitrario: **la línea base ANTES se captura antes de corregir
nada**. Sin ella, la corrección no tiene con qué compararse y el informe solo
puede afirmar que el sistema está bien, no que mejoró.

---

## 7. Trazabilidad con el marco legal y normativo

Cada tipo de prueba de este plan preserva un requisito, y cada requisito
responde a una norma. La cadena completa es lo que pide IE7.

| Norma o ley | Qué exige | Requisito del ERS | Qué lo verifica aquí |
|---|---|---|---|
| **Ley 19.628** (protección de la vida privada) | Trato especial del dato sensible de salud; finalidad y consentimiento | NFR-SEG-3, NFR-SEG-8, RB-1 | Sondas B (titularidad), `Cache-Control: no-store`, datos ficticios |
| **Ley 21.719** (nueva ley de datos personales) | Responsabilidad proactiva, registro de actividades de tratamiento | RF-5.1, NFR-SEG-6 | Auditoría append-only y su verificación |
| **Ley 21.663** (ciberseguridad) | Gestión de vulnerabilidades y notificación de incidentes | NFR-SEG-5, NFR-SEG-7 | `npm audit`, Trivy, ZAP, sondas, **alertas de seguridad** |
| **Ley 20.584** (derechos del paciente) | Acceso del paciente a su ficha; reserva frente a terceros | RF-4.1, RF-4.2, RB-1 | Sondas de control de acceso por titularidad |
| **Ley 20.422** (inclusión) | Accesibilidad de los medios electrónicos | NFR-USAB-1 a 4 | Lighthouse, contraste, ARIA, navegación por teclado |
| **ISO/IEC 25010** | Modelo de calidad del producto | NFR-CAL | Cobertura, mantenibilidad, fiabilidad |
| **ISO/IEC 29119** | Proceso y documentación de pruebas | Todo el plan | Estructura de este documento y de los casos |
| **ISO/IEC 27001 A.8.15** | Registro de eventos y su protección | RF-5.1, RF-5.3 | Auditoría inmutable y alertas con severidad |
| **OWASP Top 10 / ASVS** | Riesgos de aplicación web | NFR-SEG-4/5/12 | Los cinco enfoques de §4.1 |

> **Por qué esto no es relleno.** La Ley 21.663 obliga a gestionar
> vulnerabilidades y a poder reconstruir un incidente. Un sistema sin registro
> de los intentos rechazados cumple la primera parte y no la segunda: puede
> rechazar perfectamente un acceso indebido y ser incapaz de demostrar, al día
> siguiente, que lo rechazó. Esa es exactamente la brecha que cierra la
> funcionalidad de alertas de esta iteración, y es la razón de que una
> obligación legal se haya traducido en código y no en un párrafo.
