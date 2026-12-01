# Informe de la Evaluación Final Transversal — Cuidarte+

**ISY1102 · Seguridad y Calidad en el Desarrollo de Software**
Caso B: Cuidarte+ — sistema de exámenes médicos
Eder Valdivia · Marcelo Morales · Sección 003V
Docente: Mauricio Andrés Velásquez Silva

---

## Resumen ejecutivo

Esta iteración incorporó a Cuidarte+ las tres funcionalidades que el ERS v2.0 y
el encargo exigían y la versión anterior no cubría, y sometió esa superficie
nueva a los cinco enfoques de prueba de seguridad y a las cuatro herramientas de
automatización que el proyecto ya tenía operativas.

Aparecieron **cinco defectos reales, tres de criticidad grave**. Todos están
cerrados y verificados con la misma prueba que los detectó.

| Medida | Antes | Después |
|---|---|---|
| Sondas dirigidas de seguridad | 37 de 38 | **40 de 40** |
| Pruebas Jest · escenarios BDD | 174 de 174 · 6 de 6 | **176 de 176 · 6 de 6** |
| Cobertura de líneas | 89,72 % | **89,76 %** |
| Casos de interfaz (Playwright) | 9 de 9 | **9 de 9** |
| Aserciones de API (Newman) | 58 de 58 | **58 de 58** |
| Trivy · imagen de la SPA | 20 (8 altas) | **0** |
| Trivy · imagen de la API | 15 (2 altas) | **0** |
| `npm audit` · producción | 0 | **0** |
| `npm audit` · SPA, todas las dependencias | 1 crítica | **0** |
| OWASP ZAP · SPA y API | 0 FAIL · 67 aprobadas | **0 FAIL · 67 aprobadas** |
| Lighthouse (rendimiento / accesibilidad / prácticas) | 100 / 100 / 100 | **100 / 100 / 100** |
| k6 · 200 usuarios concurrentes | 7.560 iteraciones · 0,00 % error | **7.556 iteraciones · 0,00 % error** |

El hallazgo más instructivo no fue ninguna de las vulnerabilidades, sino lo que
ocurrió al corregir una de ellas: **la corrección de INC-EFT-03 provocó
INC-EFT-05**, que dejó inoperativa la carga de documentos —la funcionalidad
central del sistema— sin que ninguna de las 38 sondas de seguridad lo notara.

La conclusión transversal de la iteración cabe en una frase:

> **Una batería compuesta sólo de casos negativos puede dar 38 de 38 sobre un
> sistema que no guarda un solo archivo.**

---

## 1. Introducción y contexto del sistema

### 1.1 La empresa y el producto

CreaLab SpA desarrolla soluciones tecnológicas para pymes. **Cuidarte+** es su
plataforma para clínicas y centros médicos: gestiona la información de pacientes
y permite visualizar los resultados de sus exámenes médicos, incluidos los
documentos clínicos asociados.

La naturaleza del dato que trata determina todo lo demás. Un dato de salud es,
para la Ley 19.628, un **dato sensible**: su tratamiento indebido no se corrige
con una disculpa ni con una indemnización, porque la información revelada no
vuelve a ser privada. Esa asimetría es la que justifica el nivel de exigencia de
este informe.

### 1.2 Objetivos del sistema

| Objetivo | Expresión en el producto |
|---|---|
| Centralizar la información clínica | Pacientes, exámenes y documentos en un único sistema |
| Dar al paciente acceso a lo suyo, y sólo a lo suyo | Rol PACIENTE con autorización por titularidad del dato |
| Permitir al profesional registrar y consultar | Roles MÉDICO y ADMIN con permisos diferenciados |
| Dejar constancia de todo acceso a un dato clínico | Auditoría inmutable de las acciones críticas |
| Ser usable por adultos mayores | Tipografía, contraste, controles grandes, navegación por teclado |
| Cumplir la normativa de protección de datos | Cifrado, minimización, trazabilidad, control de acceso |

### 1.3 Arquitectura

Aplicación web multicapa, según el ERS §4:

```
   Navegador                   Servidor                    Datos
┌──────────────┐  HTTPS   ┌──────────────────┐  TLS   ┌──────────────┐
│  SPA React   │ ───────► │  API REST        │ ─────► │ PostgreSQL   │
│  (nginx)     │   JWT    │  Node + Express  │        │   17         │
│  puerto 5173 │ ◄─────── │  puerto 3000     │ ◄───── │              │
└──────────────┘          └──────────────────┘        └──────────────┘
                                   │
                                   ▼
                          ┌──────────────────┐
                          │ Storage interno  │
                          │ de documentos    │
                          └──────────────────┘
```

La API se organiza en cuatro capas —dominio, aplicación, infraestructura y
puntos de entrada— con una regla que esta iteración volvió a poner a prueba: el
dominio no conoce la infraestructura. Es lo que permite que las 176 pruebas
corran contra adaptadores en memoria y, a la vez, ejerzan exactamente la misma
lógica de negocio que el servicio desplegado.

Esa misma separación explica un hallazgo de este informe. Las pruebas en memoria
no tocan el sistema de archivos, de modo que un defecto de **permisos sobre el
volumen** es, por construcción, invisible para ellas. La decisión de diseño que
hace rápidas y deterministas a 176 pruebas es la que les impide ver INC-EFT-05.

### 1.4 Qué cambió en el producto para esta iteración

El encargo informa tres modificaciones. Contrastado el ERS v2.0 contra la
versión 1.2 entregada en la evaluación anterior, las brechas concretas eran:

| Brecha | Origen | Estado en la v1.2 | Resuelto en la v1.3 |
|---|---|---|---|
| Carga de **varios** documentos por examen | ERS §2.2 | Un archivo por petición | RF-3.4 |
| Definición de servicios publicada | ERS §3.1.2 | Contrato sólo en el código | RF-6.1 |
| **Alertas de seguridad** en auditoría | Encargo, módulo de auditoría | Sólo acciones; ningún rechazo quedaba registrado | RF-5.3 |

El software bajo prueba de este informe es la **versión 1.3**, derivada de la
1.2 e incluida en `codigo/cuidarte-plus-v1.3/`.

---

## 2. Clasificación de requerimientos

El detalle completo está en `docs/01_Clasificacion_requerimientos.md`. Aquí se
resume lo que el informe necesita para sostenerse.

### 2.1 Las cuatro categorías y por qué se distinguen

| Categoría | Pregunta que responde | Quién decide |
|---|---|---|
| Funcional | ¿Qué hace el sistema? | El área de negocio |
| No funcional | ¿Con qué calidad lo hace? | El área de negocio, con límites técnicos |
| Seguridad | ¿Qué impide que lo haga quien no debe? | El equipo, bajo criterio de riesgo |
| **Normativo / legal** | ¿Qué obliga la ley o el estándar? | **Nadie: no se negocia** |

La última fila es la que importa en un sistema de salud. Un requisito funcional
puede posponerse a la siguiente iteración; una obligación legal, no.

### 2.2 Requerimientos funcionales incorporados

| ID | Requerimiento | Origen |
|---|---|---|
| **RF-3.4** | La carga de documentos debe admitir varios archivos en una operación | ERS §2.2 |
| **RF-5.3** | La auditoría debe registrar alertas de seguridad, distinguibles de las acciones de usuario | Encargo, módulo de auditoría |
| **RF-6.1** | La definición de los servicios debe publicarse de forma interactiva | ERS §3.1.2 |

RF-3.4 obligó a decidir una regla que el ERS no fija: **la carga múltiple es
todo o nada**. Si un archivo del lote falla la validación, no se almacena
ninguno. La alternativa —guardar los válidos y avisar de los rechazados— se
descartó por una razón clínica antes que técnica: un médico que sube cinco
documentos y recibe confirmación da el examen por completo y cierra la ficha; si
dos se rechazaron y el aviso quedó en un campo de la respuesta, el siguiente
profesional lee un examen incompleto creyéndolo entero. **Un error visible es
preferible a un dato incompleto que parece completo.**

### 2.3 Requerimientos de seguridad propios de la versión 1.3

Los cuatro nacieron de una pregunta hecha durante el diseño, no después de un
hallazgo: *¿qué permite esta funcionalidad que antes era imposible?*

| ID | Requerimiento | Razón |
|---|---|---|
| NFR-SEG-14 | La carga múltiple no debe permitir agotar memoria ni operaciones | Cinco archivos por petición multiplican por cinco el costo de cada carga |
| NFR-SEG-15 | La severidad de una alerta se **deriva** de la acción, nunca se acepta de quien registra | Si el componente que falla eligiera su severidad, podría rebajar su falla y desaparecer del registro |
| NFR-SEG-16 | El registro de alertas debe tener umbral de severidad configurable | Sin umbral, un escaneo de diez mil peticiones inválidas entierra las tres entradas ALTA que exigían decisión |
| NFR-SEG-17 | La publicación del contrato debe poder deshabilitarse, y estarlo por omisión | Swagger UI entrega el mapa completo de la superficie de una API de datos de salud |

### 2.4 Requerimientos normativos

| ID | Obligación | Norma | Traducción a producto |
|---|---|---|---|
| NOR-1 | El dato de salud es sensible | Ley 19.628 art. 2 g) y 10 | Cifrado en reposo, `Cache-Control: no-store`, acceso por titularidad |
| NOR-2 | Registro de actividades de tratamiento | Ley 21.719 art. 15 quáter | Auditoría append-only |
| NOR-3 | Gestión de vulnerabilidades y reconstrucción de incidentes | Ley 21.663 arts. 8 y 9 | Batería completa **y alertas de seguridad** |
| NOR-4 | El paciente accede a su ficha; el tercero no | Ley 20.584 arts. 12 y 13 | RB-1 aplicada en el backend |
| NOR-5 | Accesibilidad de los medios electrónicos | Ley 20.422 art. 24 | Contraste, ARIA, teclado, controles de 48 px |
| NOR-6 | Minimización del dato | Ley 19.628 art. 9 | La auditoría no guarda el cuerpo de la petición |
| NOR-7 | Integridad de la evidencia | ISO/IEC 27001 A.8.15 | `REVOKE UPDATE, DELETE` sobre la auditoría |

### 2.5 De la obligación legal a la línea de código

Una obligación legal que se queda en un párrafo del informe no es cumplimiento,
es una declaración de intenciones. El recorrido de NOR-3 en esta iteración es el
ejemplo completo:

```
Ley 21.663 · obliga a gestionar vulnerabilidades Y a reconstruir un incidente
        ↓
el sistema ya rechazaba los accesos indebidos (NFR-SEG-4)
pero no dejaba constancia de haberlos rechazado
        ↓
cumplía la primera mitad de la obligación y no la segunda:
podía rechazar un acceso y ser incapaz de demostrarlo al día siguiente
        ↓
RF-5.3 · alertas de seguridad en el módulo de auditoría
        ↓
observador en el borde + severidad derivada + umbral configurable
        ↓
sondas SEG-E4 a E7 y casos CP-EFT-16 a CP-EFT-32, que lo verifican en cada ejecución
```

**La ley no se cumple escribiendo que se cumple. Se cumple cuando existe una
prueba ejecutable que falla si se deja de cumplir.**

---

## 3. Ajustes del plan de pruebas

El plan completo está en `docs/02_Plan_de_pruebas_EFT.md`. Este apartado recoge
los ajustes, que es lo que el encargo pide.

### 3.1 El supuesto que ordena los ajustes

> **Una funcionalidad nueva es superficie de ataque nueva, y es precisamente la
> que ninguna prueba heredada mira.**

Las 174 pruebas y los 6 escenarios BDD heredados son excelentes verificando el
dominio que ya existía, y habrían seguido verdes aunque la carga múltiple
aceptara un ejecutable renombrado: no la conocen. El ajuste central no fue
agregar herramientas —ya había cinco enfoques y cuatro herramientas operativas—
sino **dirigir esa maquinaria a lo que se acababa de construir**.

### 3.2 Los cinco ajustes aplicados

**Ajuste 1 — Un grupo de sondas dedicado a la superficie nueva.** Las 29 sondas
heredadas se organizan en cuatro enfoques (A autenticación, B control de acceso,
C validación de entradas, D configuración). Se agregó un **grupo E** con nueve
casos para lo que esta iteración incorporó. De esos nueve, uno falló en la línea
base: SEG-E9 detectó INC-EFT-01.

**Ajuste 2 — Casos de interfaz para lo nuevo.** La batería de Playwright pasó de
siete a nueve casos: UI-08 (carga múltiple) y UI-09 (panel de alertas). Este
ajuste resultó decisivo: **UI-08 fue el único control de toda la batería que
detectó INC-EFT-05.**

**Ajuste 3 — Pruebas de contrato, que el proyecto no tenía.** Publicar una
definición de la API obliga a verificar que lo publicado coincida con lo que la
API hace. Se incorporaron diez casos que recorren la especificación y la
contrastan con el servicio. Dos defectos aparecieron durante el propio diseño de
estas pruebas y están corregidos: el sondeo inicial no distinguía «la ruta no
existe» de «la ruta no acepta ese verbo», y una operación no declaraba ningún
modo de fallo.

**Ajuste 4 — Incorporar el caso positivo donde sólo había negativos.** Es el
ajuste que INC-EFT-05 obligó a hacer, y se detalla en §5.4. Las sondas SEG-E1 a
E3 verifican que un lote inválido se **rechace**; ninguna verificaba que un lote
válido se **almacene**. Se agregaron SEG-E10 y SEG-E11.

**Ajuste 5 — No afirmar lo que no se ejecutó.** SonarQube y JMeter siguen
definidos en el proyecto y **no se ejecutaron** en esta iteración. El análisis
estático se hizo con ESLint y la carga con k6. Declarar una herramienta que no se
corrió es el error más fácil de detectar en una defensa y el más caro.

### 3.3 Tipos de prueba aplicados y su propósito

| Tipo | Propósito en el aseguramiento | Herramienta | Resultado |
|---|---|---|---|
| **Funcionales** | | | |
| Unitarias | Verificar el dominio aislado, con cobertura medida | Jest | 176 de 176 |
| Integración | Verificar la API completa, con sus middlewares | Jest + Supertest | incluidas arriba |
| Aceptación (BDD) | Verificar el comportamiento en lenguaje de negocio | Cucumber | 6 de 6 |
| Sistema (interfaz) | Verificar el recorrido real del usuario en navegador | Playwright | 9 de 9 |
| Sistema (servicios) | Verificar los contratos de la API | Postman + Newman | 58 de 58 |
| **No funcionales** | | | |
| Rendimiento | Verificar los umbrales del ERS bajo carga | k6 | p95 = 17 ms (umbral 300 ms) |
| Carga y concurrencia | Verificar NFR-PERF-3 | k6 | 200 usuarios · 0,00 % error |
| Usabilidad y accesibilidad | Verificar NFR-USAB y Ley 20.422 | Lighthouse | 100 % · 17 de 17 criterios |
| Compatibilidad | Verificar NFR-COMPAT | Playwright + revisión responsiva | sin hallazgos |
| **Seguridad** | | | |
| Estático (SAST) | Patrones inseguros en el código | ESLint + plugin security | 0 hallazgos |
| Composición (SCA) | Librerías con avisos publicados | `npm audit` | 0 en producción |
| Composición de imagen | Sistema base del artefacto desplegable | Trivy | 0 en ambas imágenes |
| Dinámico (DAST) | Lo que el servidor realmente emite | OWASP ZAP | 0 FAIL · 67 aprobadas |
| Dirigido | Las reglas de **este** sistema | Sondas propias | 40 de 40 |

La distinción entre funcional y no funcional no es administrativa. Una prueba
funcional pregunta *si* el sistema hace lo que debe; una no funcional pregunta
*con qué calidad* lo hace. Las dos pueden dar verde sobre un sistema inseguro, y
por eso la tercera familia existe: la de seguridad pregunta **qué pasa cuando
alguien hace lo que no debe**.

### 3.4 Criterios de aceptación

**De entrada:** ambiente levantado con semilla cargada, compilación sin errores,
`lint` sin errores, y regresión heredada en verde antes de tocar nada.

**De salida:** los siete criterios del plan, de los cuales el séptimo es el que
da valor a la evidencia:

> Cada hallazgo debe quedar cerrado y verificado **con la misma prueba que lo
> detectó.**

Una corrección verificada con una prueba distinta de la que encontró el defecto
no demuestra que el defecto se haya cerrado.

### 3.5 Herramientas y su función

| Herramienta | Qué ve | Qué **no** puede ver |
|---|---|---|
| ESLint + plugin security | Patrones inseguros en el código, sin ejecutarlo | El comportamiento en ejecución |
| `npm audit` | Librerías declaradas con avisos | Lo que no figura en `package.json` |
| Trivy | Sistema base, nginx, binarios de la imagen | La lógica de la aplicación |
| OWASP ZAP | Cabeceras, fugas, contenido cacheable del servidor encendido | Quién debería poder ver qué |
| Sondas propias | Las reglas de este sistema: RB-1 a RB-3, titularidad, lotes | Vulnerabilidades genéricas no previstas |
| Playwright | El recorrido del usuario con un navegador real | Lo que no pasa por la interfaz |
| Newman | Los contratos de la API | El renderizado |
| Lighthouse | Rendimiento percibido y 17 criterios de accesibilidad | Los criterios WCAG que exigen juicio humano |
| k6 | Comportamiento bajo 200 usuarios concurrentes | Corrección funcional |

La fila de las sondas propias justifica el conjunto: **ninguna herramienta
genérica sabe que en Cuidarte+ un lote de documentos debe rechazarse entero si
uno falla.** Esa regla se decidió en esta iteración y su verificación hubo que
escribirla.

### 3.6 Integración de los controles automatizados con el cumplimiento normativo

La figura muestra cómo se encadenan los controles del producto con las puertas
automatizadas que los verifican, en las cinco etapas que van de lo que se
escribe a lo que se autoriza. El color de cada barra indica **qué ley o
estándar preserva ese control**, que es lo que convierte un pipeline en un
instrumento de cumplimiento y no sólo de calidad.

![Integración de los controles de seguridad automatizados con el criterio normativo que cada uno preserva. Generada por `scripts/generar-diagrama.mjs`.](../evidencias/v1.3/capturas/diagrama_controles.png)

Tres lecturas que conviene hacer sobre la figura:

1. **Ninguna etapa queda sin puerta.** Un control del producto sin una puerta
   que lo verifique es una intención; la columna de la derecha de cada etapa es
   lo que lo convierte en un hecho comprobable.
2. **Las etapas 2 y 3 no miran el código propio.** Verifican lo que se hereda y
   lo que se despliega. Los cuatro primeros defectos de esta iteración vivían
   ahí, y es el argumento de por qué el pipeline no puede detenerse en la
   etapa 1.
3. **La etapa 5 incorpora una condición nueva**: las alertas de severidad ALTA
   del período deben estar revisadas antes de autorizar. Es la consecuencia
   directa de la funcionalidad que esta iteración agregó.

---

## 4. Diseño de casos de prueba

El catálogo completo, con entradas y salidas esperadas, está en
`docs/03_Casos_de_prueba_EFT.md`. Se diseñaron **42 casos nuevos** más **11
sondas** del grupo E.

### 4.1 Distribución

| Bloque | Casos | Requisito |
|---|---|---|
| Carga múltiple de documentos | 15 (CP-EFT-01 a 15) | RF-3.4, RF-4.3, RF-4.4, NFR-SEG-12, NFR-SEG-14 |
| Alertas de seguridad | 17 (CP-EFT-16 a 32) | RF-5.3, NFR-SEG-4, 6, 15, 16 |
| Contrato publicado | 10 (CP-EFT-33 a 42) | RF-6.1, NFR-SEG-17 |
| Sondas del grupo E | 11 (SEG-E1 a E11) | Los tres anteriores, sobre el ambiente real |

### 4.2 Técnicas aplicadas

| Técnica | Aplicación |
|---|---|
| Partición de equivalencia | Formato del documento: dentro / fuera de la lista blanca |
| Valores límite | Lote de 1, 5 y 6 archivos; 10 MB por archivo y 25 MB por lote |
| Tabla de decisión | Rol × operación sobre las rutas nuevas |
| Casos negativos | Columna vertebral de la seguridad |
| Transición de estados | 5 intentos fallidos → cuenta bloqueada → alerta ALTA |
| Pruebas de contrato | La especificación publicada contra la API real |

**Predominan los casos negativos y es deliberado.** Un caso positivo demuestra
que la funcionalidad existe; sólo un caso negativo demuestra que el control
existe. «El médico sube cinco documentos» no dice nada sobre seguridad; «el
médico sube cinco documentos y uno es un ejecutable renombrado» sí.

El apartado 5.4 muestra el límite de ese criterio llevado al extremo.

### 4.3 Tres casos que vale la pena explicar

**CP-EFT-24 · El registro no guarda la contraseña intentada.** La contraseña que
alguien escribe en un login fallido suele ser su contraseña real de otro
servicio. Registrarla en una tabla que el administrador puede exportar crearía el
dato sensible que el sistema intentaba proteger, y lo haría en nombre de la
seguridad. El caso existe para que esa regresión sea imposible de introducir sin
que una prueba se ponga roja.

**CP-EFT-26 · La severidad no la elige quien registra.** Verifica una decisión de
diseño, no una función: un registro con severidad declarada BAJA se almacena como
ALTA, porque la severidad se deriva de la acción en el modelo de dominio.

**CP-EFT-36 · El valor por omisión no publica la documentación.** Un control de
exposición cuyo valor por defecto sea «expuesto» convierte cada olvido de
configuración en una fuga. El caso obliga a que el olvido falle del lado
conservador.

---

## 5. Ejecución de pruebas

### 5.1 Procedimiento

La ejecución se hizo en dos pasadas completas sobre el ambiente levantado en
Docker, con la semilla cargada:

| Pasada | Cuándo | Para qué |
|---|---|---|
| **ANTES** | Antes de corregir nada | Línea base con la que comparar |
| **DESPUÉS** | Tras aplicar las cinco mitigaciones | Verificación del cierre |

El orden no es un detalle de método: **sin línea base, una corrección no tiene
con qué compararse**, y el informe sólo puede afirmar que el sistema está bien,
no que mejoró.

Cada ejecución deja un anexo fechado y con el nombre de quien la lanzó, en
`evidencias/v1.3/`. Las dos baterías se lanzan con un comando:

```
cd seguridad      && EJECUTOR="Nombre" bash ejecutar-seguridad.sh ANTES
cd automatizacion && EJECUTOR="Nombre" bash ejecutar-automatizacion.sh ANTES
```

### 5.2 Resultados de la línea base (ANTES)

| Enfoque | Resultado | Hallazgos |
|---|---|---|
| SAST (ESLint) | 0 hallazgos en API y SPA | — |
| SCA producción | 0 en API y SPA | — |
| SCA todas las dependencias | 1 crítica en la SPA; 21 moderadas en dev de la API | INC-EFT-04 |
| Trivy · SPA | 20 vulnerabilidades, **8 altas** | INC-EFT-02 |
| Trivy · API | 15 vulnerabilidades, **2 altas** | INC-EFT-03 |
| OWASP ZAP · SPA y API | 0 FAIL · 1 WARN · 67 aprobadas | — |
| Sondas dirigidas | **37 de 38** | INC-EFT-01 (SEG-E9) |
| Jest · BDD | 174 de 174 · 6 de 6 | — |
| Playwright | 9 de 9 | — |
| Newman | 58 de 58 aserciones | — |
| Lighthouse | 100 / 100 / 100 | — |
| k6 | 7.560 iteraciones · 0,00 % error | — |

**Sobre el único aviso de ZAP.** La regla 10049 reporta «Non-Storable Content».
No es un defecto: es el control funcionando. Toda respuesta de esta API
transporta datos de salud y debe llevar `Cache-Control: no-store`, de modo que
el contenido **no** sea almacenable. ZAP informa de la condición; el criterio de
si eso es deseable lo pone el requisito, no la herramienta. Es un ejemplo de por
qué una herramienta de seguridad no sustituye el juicio: entregada a un equipo
que corrige todo lo que la herramienta señala, esta línea habría llevado a
revertir una protección de la Ley 19.628.

### 5.3 Resultados de la verificación (DESPUÉS)

| Enfoque | Antes | Después |
|---|---|---|
| Sondas dirigidas | 37 de 38 | **40 de 40** |
| Trivy · SPA | 20 (8 altas) | **0** |
| Trivy · API | 15 (2 altas) | **0** |
| `npm audit` · SPA, todas | 1 crítica | **0** |
| Jest · BDD | 174 · 6 | **176 · 6** |
| Playwright | 9 de 9 | **9 de 9** |
| OWASP ZAP | 0 FAIL · 67 | **0 FAIL · 67** |
| Lighthouse | 100 / 100 / 100 | **100 / 100 / 100** |
| k6 | 0,00 % error | **0,00 % error** |

El total de sondas sube de 38 a 40 porque la verificación incorporó dos casos
nuevos, SEG-E10 y SEG-E11, cuya razón de ser se explica a continuación.

### 5.4 La ejecución que más enseñó: INC-EFT-05

Conviene seguir la secuencia completa, porque el valor del hallazgo está en el
orden en que ocurrió.

1. La línea base reportó **2 vulnerabilidades altas** en la imagen de la API
   (openssl, CVE-2026-124709). Se corrigió con `apk --no-cache upgrade` en el
   `Dockerfile`, que trae los parches del repositorio de Alpine sin esperar a
   que el proyecto base publique una etiqueta nueva. Corrección legítima y
   estándar.

2. Se reconstruyeron las imágenes y se relanzó la batería de seguridad:
   **38 de 38 sondas aprobadas.** Trivy: **0 vulnerabilidades** en ambas
   imágenes. Todo indicaba un cierre limpio.

3. Se lanzó la batería de automatización. El caso de interfaz **UI-08 falló**, y
   el registro de la consola del navegador mostró un **HTTP 500**.

4. El log de la API lo explicaba:
   `EACCES: permission denied, mkdir '/app/storage-documentos/examen-43'`.

5. La causa: `apk upgrade` actualizó un paquete que crea su propio usuario de
   sistema. Alpine asigna identificadores por orden de llegada, de modo que el
   usuario de la aplicación —declarado con `adduser -S` sin número— pasó de
   **uid 100 a uid 101**. El volumen de documentos ya existía, con los archivos
   dentro y con la propiedad del uid anterior; Docker conserva la propiedad de
   un volumen con datos. El contenedor nuevo arrancó sin poder escribir en él.

**El efecto:** la carga de documentos, que es la funcionalidad central del
sistema, quedó completamente inoperativa. Cada intento devolvía HTTP 500.

**Lo importante es qué no lo detectó, y por qué:**

| Control | Resultado | Por qué no lo vio |
|---|---|---|
| 174 pruebas Jest | Verdes | Usan almacenamiento en memoria; no tocan el volumen |
| 6 escenarios BDD | Verdes | Lo mismo |
| 38 sondas de seguridad | **38 de 38** | **Todas probaban el rechazo, ninguna el éxito** |
| Newman · 58 aserciones | Verdes | La colección no sube documentos |
| Trivy | 0 vulnerabilidades | Mira el contenido de la imagen, no su comportamiento |
| OWASP ZAP | 0 FAIL | No autentica ni sube archivos |
| **Playwright · UI-08** | **FALLA** | **Recorre el flujo real en un navegador** |

La fila de las sondas es la que merece una defensa. SEG-E1, E2 y E3 verifican
que un lote inválido se rechace, y las tres siguieron aprobando: **el rechazo
ocurre durante la validación, antes de tocar el almacenamiento**, de modo que un
fallo de permisos en el storage las deja intactas.

**Mitigación.** Se fijó el identificador del usuario en 10001, fuera del rango
de sistema, donde ningún paquete puede desplazarlo:

```dockerfile
ARG UID_APP=10001
RUN addgroup -S -g "$GID_APP" cuidarte \
    && adduser  -S -u "$UID_APP" -G cuidarte cuidarte
```

Y se agregaron las dos sondas que faltaban: **SEG-E10**, que verifica que un
lote válido sí se almacene, y **SEG-E11**, que verifica que el documento
almacenado se recupere íntegro. Ambas recorren el almacenamiento real.

**Verificación.** UI-08 vuelve a aprobar, los errores de consola del navegador
bajan de 1 a 0, y las sondas pasan de 38 a **40 de 40**.

---

## 6. Resultados, evidencias y análisis de hallazgos

### 6.1 Los cinco defectos

| ID | Defecto | Criticidad | Detectado por | Estado |
|---|---|---|---|---|
| INC-EFT-01 | El contrato publicado en `/docs` incluía la **contraseña real del ambiente QA** como ejemplo del campo `password` | **Grave** | Sonda SEG-E9 | Cerrado |
| INC-EFT-02 | Imagen de la SPA con 8 vulnerabilidades altas, una de ellas **ejecución de código** en libxml2 | **Grave** | Trivy | Cerrado |
| INC-EFT-03 | Imagen de la API con 2 vulnerabilidades altas en openssl | Moderado | Trivy | Cerrado |
| INC-EFT-04 | Dependencia de desarrollo de la SPA con vulnerabilidad **crítica** (`cross-spawn`) | Moderado | `npm audit` | Cerrado |
| INC-EFT-05 | La corrección de INC-EFT-03 desplazó el uid de la aplicación y dejó **inoperativa la carga de documentos** | **Grave** | Playwright UI-08 | Cerrado |

### 6.2 INC-EFT-01 · Una credencial publicada como ejemplo

**Qué pasaba.** El esquema `Credenciales` de la especificación OpenAPI declaraba:

```javascript
password: { type: 'string', format: 'password', example: 'Cuidarte2026!' }
```

Esa cadena es la contraseña real de **todas** las cuentas del ambiente QA.

**Por qué es grave.** No era un ejemplo didáctico: era una credencial válida
publicada en una página abierta, y Swagger UI incluye el botón para ejecutar la
petición. Cualquiera que abriera `/docs` obtenía un usuario, una clave y el
medio para usarlos, sin escribir una línea.

**Por qué nadie lo había notado.** Porque el ejemplo se escribió con buena
intención: hacer la documentación utilizable. Es el patrón habitual de este tipo
de fuga, y explica por qué una revisión de código no basta —el fragmento parece
correcto— y por qué una verificación automatizada sí lo encuentra.

**Mitigación.** Se eliminó el ejemplo. La política de contraseñas se describe en
texto, que es lo que el integrador necesita saber; la credencial concreta se
entrega por el canal donde se entregan las credenciales.

**Verificación.** SEG-E9 pasa de FALLA a APRUEBA. Además se incorporaron dos
casos de regresión a la suite de Jest, que corre en cada cambio y no sólo cuando
alguien lanza la batería: uno recorre la especificación completa comprobando que
**ningún** campo de contraseña publique un ejemplo —la regla, no el caso
particular— y otro verifica que la clave de QA no aparezca por ninguna vía.

### 6.3 INC-EFT-02 e INC-EFT-03 · Imágenes de contenedor

**Qué pasaba.** Las dos imágenes partían de bases actualizadas en la iteración
anterior (`node:24-alpine` y `nginx:1.31-alpine`, Alpine 3.24.4). Aun así, Trivy
reportó 35 vulnerabilidades, **10 de ellas altas**:

| Paquete | CVE | Severidad | Efecto |
|---|---|---|---|
| libcrypto3 / libssl3 | CVE-2026-124709 | Alta | Denegación de servicio por fuga de memoria en QUIC |
| libxml2 | CVE-2026-11979 | Alta | **Ejecución de código arbitrario** en xmlcatalog |

**Por qué importa, y por qué la de libxml2 obliga a actuar ahora.** Las tres
tienen parche publicado en el repositorio de Alpine y ninguna lo tiene aún en la
etiqueta base. Un equipo que confía en que «la base está actualizada» hereda el
defecto igual. Y la diferencia entre las dos filas no es de grado: una es
denegación de servicio, la otra es **ejecución de código**, y la imagen que la
contiene es la que atiende a todos los usuarios finales.

**Mitigación.** `apk --no-cache upgrade` en la etapa de ejecución de ambos
`Dockerfile`.

**El costo, dicho sin adornos.** La construcción deja de ser reproducible bit a
bit: la misma línea ejecutada en dos fechas distintas produce imágenes
distintas, porque el repositorio de Alpine habrá cambiado. Es un intercambio
consciente entre reproducibilidad y superficie de ataque, y se resuelve del lado
del proceso: la versión de cada paquete queda registrada en el anexo de Trivy que
acompaña a cada construcción, de modo que siempre se puede saber qué contenía una
imagen concreta aunque no se pueda recrear.

**Verificación.** Trivy: 20 → **0** en la SPA y 15 → **0** en la API.

### 6.4 INC-EFT-04 · Dependencia crítica de desarrollo

**Qué pasaba.** `cross-spawn` 7.0.0–7.0.6, con inyección de comandos en Windows
al invocar archivos por lotes, llegaba como dependencia transitiva del
instrumental de construcción de la SPA.

**Por qué se corrigió aunque no viaje a producción.** El ambiente de desarrollo
es un objetivo legítimo: compromete las credenciales del desarrollador y la
cadena de construcción, que es la vía de un ataque de cadena de suministro.

**Mitigación.** `npm audit fix`, sin cambios mayores de versión.
**Verificación.** La SPA pasa a **0 vulnerabilidades** en todas sus dependencias.

**Lo que queda abierto, declarado.** La API conserva **21 avisos moderados** en
dependencias de desarrollo, todos en la cadena `glob`/`minimatch` que arrastran
Jest y Stryker. La corrección disponible exige **degradar** Jest de la versión
30.5 a la 30.4 y Stryker de la 10 a la 6.4: cambiar el instrumental de pruebas
completo por una denegación de servicio en una herramienta que no se despliega
es un mal negocio. Se acepta como deuda conocida y se revisa en la actividad
semanal del plan de mantenimiento.

### 6.5 INC-EFT-05 · El defecto que introdujo la corrección

Desarrollado en §5.4. Lo que conviene retener para la defensa:

| Pregunta | Respuesta |
|---|---|
| ¿Qué lo causó? | La mitigación de INC-EFT-03, no un error de programación |
| ¿Qué rompió? | La carga de documentos, por completo |
| ¿Cuántos controles lo vieron? | **Uno de siete** |
| ¿Cuál? | Playwright UI-08, el único que recorre el flujo real |
| ¿Por qué los demás no? | Pruebas en memoria, o sólo casos negativos |
| ¿Qué cambió en el plan? | Dos sondas nuevas que recorren el almacenamiento real |

### 6.6 Evidencia disponible

| Anexo | Contenido |
|---|---|
| `Anexo_S1_sondas-seguridad-{ANTES,DESPUES}.txt` | 38 y 40 sondas con su esperado y obtenido |
| `Anexo_S2_npm-audit-{ANTES,DESPUES}.txt` | Dependencias de API y SPA, producción y desarrollo |
| `Anexo_S3_trivy-imagenes-{ANTES,DESPUES}.txt` | Escaneo de ambas imágenes, con el detalle por CVE |
| `Anexo_S4_sast-eslint-{ANTES,DESPUES}.txt` | Análisis estático de API y SPA |
| `zap/zap-{spa,api}-{ANTES,DESPUES}.html` | Informe navegable de OWASP ZAP |
| `Anexo_A0_jest-y-bdd-{ANTES,DESPUES}.txt` | Pruebas unitarias, integración, BDD y cobertura |
| `Anexo_A1_playwright-ui-{ANTES,DESPUES}.txt` | Casos de interfaz, con el navegador empleado |
| `Anexo_A2_newman-api-{ANTES,DESPUES}.txt` | 26 peticiones y 58 aserciones |
| `Anexo_A3_lighthouse-{ANTES,DESPUES}.txt` + `.html` | Rendimiento y accesibilidad |
| `Anexo_A4_k6-carga-{ANTES,DESPUES}.txt` | 200 usuarios concurrentes |
| `capturas/ui_*.png` | Capturas de cada paso del recorrido, en ambas versiones |
| `capturas/diagrama_controles.png` | Integración de controles y su criterio normativo |

Toda la evidencia se regenera con dos comandos. Una evidencia que no se puede
volver a producir es una afirmación, no una prueba.

**Capturas de las dos funcionalidades verificadas en la interfaz.** Las tomó
Playwright durante la ejecución, no una persona: por eso corresponden
exactamente al estado del sistema en el momento en que el caso se evaluó.

![Caso UI-08 · Carga de dos documentos de formatos distintos en una sola operación. El aviso confirma los dos adjuntos y el examen los lista (RF-3.4, ERS §2.2).](../evidencias/v1.3/capturas/ui_08_carga-multiple-DESPUES.png)

![Caso UI-09 · Panel de alertas de seguridad visto por el administrador, con el recuento por severidad sobre el registro de auditoría (RF-5.3). La palabra ALTA va escrita además del color, porque un indicador que sólo distingue por color es inaccesible (WCAG 1.4.1).](../evidencias/v1.3/capturas/ui_09_alertas-seguridad-DESPUES.png)

### 6.7 Análisis transversal de los hallazgos

**Ninguno de los cinco defectos estaba en el código de la aplicación.** El
análisis estático dio cero hallazgos antes y después. Los cinco vivían en la
**configuración** (INC-EFT-01), en las **dependencias** (INC-EFT-04), en la
**imagen de contenedor** (INC-EFT-02 y 03) y en la **interacción entre la imagen
y el volumen** (INC-EFT-05).

Es el argumento más fuerte a favor de aplicar varios enfoques: un equipo que
confíe en la revisión de código y en la cobertura de pruebas —89,76 % de líneas
en este proyecto— habría cerrado la iteración declarando el software en orden,
con la funcionalidad principal rota.

---

## 7. Propuesta de mejora

El plan completo está en `docs/05_Mantenimiento_y_mejora.md`. Ordenadas por la
relación entre el riesgo que cierran y el esfuerzo que cuestan:

| # | Propuesta | Qué resuelve | Esfuerzo | Norma |
|---|---|---|---|---|
| M1 | Notificación activa de las alertas ALTA | Hoy la alerta existe pero espera a que alguien la consulte. Una capacidad de respuesta que depende de que alguien abra una pantalla no es una capacidad | Bajo | Ley 21.663 |
| M2 | Retención y purga del registro de auditoría con plazo declarado | El registro crece sin límite; la minimización exige no conservar un dato más allá de su finalidad | Medio | Ley 19.628 · 21.719 |
| M3 | TLS en el ambiente, aunque sea con certificado local | Única condición de salida que queda abierta como deuda | Medio | NFR-SEG-1 |
| M4 | Revocación de tokens respaldada fuera del proceso | Con varias instancias, un `logout` sólo invalida la sesión en una | Medio | RF-1.2 |
| M5 | Antivirus sobre los documentos subidos | La validación verifica que un PDF **sea** un PDF, no que sea inofensivo | Medio | NFR-SEG-12 |
| M6 | Cifrado de los documentos en reposo | El sistema cifra el teléfono del paciente y deja su radiografía en claro | Alto | Ley 19.628 art. 10 |
| M7 | Pruebas de usabilidad con cinco adultos mayores reales | El ERS lo fija como criterio y Lighthouse no lo sustituye | Alto | Ley 20.422 |
| M8 | SonarQube en el pipeline | Deuda técnica y duplicación, que ESLint no mide | Alto | ISO/IEC 25010 |

**Dos mejoras del plan de pruebas**, que esta iteración dejó aprendidas:

| # | Propuesta | Origen |
|---|---|---|
| M9 | Incorporar la verificación del contrato al pipeline, no sólo a la suite local | Una especificación que se aparta del código engaña al integrador que confía en ella |
| M10 | **Exigir un caso positivo por cada control que tenga casos negativos** | INC-EFT-05: 38 sondas verdes sobre un sistema que no guardaba un solo archivo |

M10 es la que más vale. No es una herramienta nueva ni un gasto: es un criterio
de diseño de casos que cuesta minutos y cierra una clase entera de ceguera.

---

## 8. Conclusiones sobre calidad, seguridad y cumplimiento normativo

### 8.1 Sobre la calidad

La calidad del software no se mide en pruebas verdes. Este proyecto cerró la
línea base con 174 pruebas verdes, 89,72 % de cobertura y cero hallazgos de
análisis estático, y tenía cinco defectos reales, tres graves. La cobertura mide
**cuánto código se ejecuta** durante las pruebas; no mide cuántos riesgos se
verifican. Son dos magnitudes distintas y se parecen lo suficiente como para
confundirlas.

Lo que sí resultó decisivo fue la **diversidad de enfoques**. Cada uno de los
cinco defectos fue encontrado por un instrumento distinto, y ninguno habría sido
encontrado por los otros cuatro.

### 8.2 Sobre la seguridad

Tres conclusiones que esta iteración deja demostradas, no afirmadas:

**Primera: una funcionalidad nueva es superficie de ataque nueva.** De los cinco
defectos, el más grave en términos de exposición —INC-EFT-01, una credencial
válida publicada— estaba exactamente en la funcionalidad que el equipo acababa de
construir, y lo detectó la sonda escrita para ella. No fue casualidad: fue el
resultado de dirigir el esfuerzo al lugar correcto.

**Segunda: una corrección de seguridad es un cambio, y todo cambio puede
romper algo.** INC-EFT-05 nació de una mitigación correcta, estándar y bien
fundada. La lección no es evitar las correcciones, sino **ejecutar la regresión
completa después de cada una**, incluida la parte de la regresión que recorre el
sistema real y no su doble de prueba.

**Tercera: una batería de casos negativos puede dar verde sobre un sistema
roto.** Es la conclusión más incómoda y la más útil. Durante una ejecución
completa, 38 de 38 sondas de seguridad aprobaron sobre un sistema incapaz de
guardar un documento. Probar sólo el rechazo verifica que el sistema rechaza; no
verifica que acepte lo que debe aceptar.

### 8.3 Sobre el cumplimiento normativo y legal

El cumplimiento legal no es un capítulo del informe: es un requisito del
producto, con la misma condición de verificable que cualquier otro.

| Obligación | Cómo se verifica hoy | Estado |
|---|---|---|
| Dato de salud tratado como sensible (Ley 19.628) | Sondas de titularidad, `no-store`, cifrado en reposo | Cumple, con la brecha M6 declarada |
| Registro de actividades de tratamiento (Ley 21.719) | Auditoría append-only, con `REVOKE UPDATE, DELETE` | Cumple |
| Gestión de vulnerabilidades (Ley 21.663) | Cinco enfoques ejecutados y fechados | Cumple |
| Reconstrucción de incidentes (Ley 21.663) | **Alertas de seguridad incorporadas en esta iteración** | Cumple desde la v1.3 |
| Acceso del paciente a su ficha (Ley 20.584) | Sondas SEG-B3 y SEG-B4 | Cumple |
| Accesibilidad (Ley 20.422) | Lighthouse: 17 de 17 criterios automatizables | Cumple parcialmente; M7 declarada |
| Minimización (Ley 19.628) | La auditoría no guarda credenciales ni cuerpos | Cumple |

La fila que esta iteración cambió es la cuarta. Antes de la v1.3, Cuidarte+
rechazaba correctamente los accesos indebidos y era **incapaz de demostrar al
día siguiente que los había rechazado**. Cumplía la primera mitad de la
obligación de la Ley 21.663 y no la segunda. Hoy cada rechazo con severidad
media o superior queda registrado, con su sujeto cuando lo hay, su ruta
canonicalizada y su severidad derivada de la acción.

### 8.4 Grado de cumplimiento alcanzado

| Criterio de salida del plan | Estado |
|---|---|
| 100 % de los casos nuevos aprobados | **Cumple** · 42 casos y 11 sondas |
| Regresión heredada intacta | **Cumple** · 176 Jest, 6 BDD, sondas A–D |
| Cero críticas o altas en dependencias de producción | **Cumple** · 0 en API y SPA |
| Cero críticas o altas en imágenes de contenedor | **Cumple** · 0 en ambas |
| Cero hallazgos FAIL en ZAP | **Cumple** · 0 FAIL, 67 aprobadas |
| Cobertura sobre el umbral | **Cumple** · 89,76 % de líneas |
| Cada hallazgo verificado con la prueba que lo detectó | **Cumple** · los cinco |
| TLS fuera de `localhost` | **Abierto, declarado** · decisión de ambiente |

### 8.5 Una última observación

El valor de esta iteración no está en los cinco defectos cerrados. Está en que
cuatro de ellos fueron encontrados por controles que el proyecto ya tenía y que
bastó con **dirigir a la superficie correcta**, y en que el quinto —el más
grave en consecuencias— apareció porque alguien volvió a ejecutar la batería
completa después de corregir, en lugar de dar por buena una corrección que
Trivy, las sondas y la suite de pruebas declaraban exitosa.

**Un control declarado no es un control ejecutado. Y un control ejecutado sobre
el objetivo equivocado tampoco protege nada.**

---

## 9. Anexos

### 9.1 Documentos del repositorio

| Ruta | Contenido |
|---|---|
| `docs/01_Clasificacion_requerimientos.md` | Clasificación completa, con trazabilidad legal |
| `docs/02_Plan_de_pruebas_EFT.md` | Plan: introducción, alcance, objetivos, estrategia, recursos y cronograma |
| `docs/03_Casos_de_prueba_EFT.md` | Catálogo de los 42 casos y las 11 sondas |
| `docs/04_Guion_defensa_EFT.md` | Guion de la defensa individual y banco de preguntas |
| `docs/05_Mantenimiento_y_mejora.md` | Plan de mantenimiento y propuestas de mejora |
| `docs/07_Paso_a_Paso_Reproducir_EFT.md` | Cómo reproducir cada cifra de este informe |

### 9.2 Código de las funcionalidades incorporadas

| Archivo | Qué aporta |
|---|---|
| `api/src/domain/model/alertas.js` | Catálogo de alertas, severidades y umbral |
| `api/src/infrastructure/entrypoints/rest/middleware/alertas.js` | Observador en el borde |
| `api/src/application/usecase/DocumentoUseCase.js` | Carga múltiple con semántica de todo o nada |
| `api/src/infrastructure/entrypoints/rest/docs/openapi.js` | Especificación OpenAPI 3 |
| `api/Dockerfile` | Identificador de usuario fijo (INC-EFT-05) |
| `seguridad/sondas-seguridad.mjs` | 40 sondas, grupo E incluido |
| `automatizacion/ui-flujo-playwright.mjs` | 9 casos de interfaz |

### 9.3 Fragmento comentado: la decisión de diseño que más se defiende

```javascript
/**
 * Severidad asignada a cada alerta.
 *
 * ALTA  - hay un sujeto identificado detras del intento, o el sistema perdio
 *         el control de la peticion. Exige revision humana.
 * MEDIA - el control funciono y rechazo algo anomalo, pero el patron solo
 *         significa algo al acumularse.
 * BAJA  - ruido esperable de un cliente mal construido o de un escaneo.
 */
export const SEVERIDAD_POR_ALERTA = Object.freeze({
  // Una sesion VALIDA pidiendo lo que su rol no permite es, por definicion,
  // un intento de escalada de privilegios con autor conocido.
  [ALERTAS_SEGURIDAD.ACCESO_DENEGADO]: SEVERIDAD.ALTA,
  // El bloqueo es la consecuencia visible de una fuerza bruta en curso.
  [ALERTAS_SEGURIDAD.BLOQUEO_CUENTA]: SEVERIDAD.ALTA,
  // Un 500 es el unico resultado que el sistema no previo; tratarlo como
  // ruido fue lo que dejo pasar un incidente durante un mes.
  [ALERTAS_SEGURIDAD.ERROR_INTERNO]: SEVERIDAD.ALTA,
  ...
});
```

### 9.4 Referencias

- Ley 19.628 sobre protección de la vida privada (Chile).
- Ley 21.719 que regula la protección y el tratamiento de datos personales.
- Ley 21.663 marco de ciberseguridad e infraestructura crítica.
- Ley 20.584 sobre derechos y deberes del paciente.
- Ley 20.422 sobre igualdad de oportunidades e inclusión social.
- ISO/IEC 25010:2011 — Modelo de calidad del producto software.
- ISO/IEC/IEEE 29119 — Pruebas de software.
- ISO/IEC 27001:2022, control A.8.15 — Registro de eventos.
- OWASP Top 10 (2021) y OWASP ASVS 4.0.
- WCAG 2.1 nivel AA.
