# Clasificación de requerimientos — Cuidarte+ v1.3

**Evaluación Final Transversal · ISY1102 · Caso B**
Corresponde al apartado 2 del encargo. Sustenta los indicadores IE1 (12 %),
IE3 (14 %) e IE5 (19 %).

Clasificar no es copiar la lista del ERS. Un requerimiento solo sirve si se
puede verificar, de modo que cada fila de este documento declara **qué lo
verifica** y, cuando corresponde, **qué norma lo obliga**.

---

## 1. Criterio de clasificación

El ERS v2.0 entrega los requisitos en dos grupos (funcionales y no funcionales).
El encargo pide cuatro: funcionales, no funcionales, de seguridad y normativos.
Los dos últimos no son un subconjunto arbitrario de los no funcionales:

| Categoría | Pregunta que responde | Consecuencia de incumplirlo |
|---|---|---|
| **Funcional** | ¿Qué hace el sistema? | El usuario no puede completar su tarea |
| **No funcional** | ¿Con qué calidad lo hace? | El usuario completa la tarea, pero mal: lento, inaccesible, inestable |
| **Seguridad** | ¿Qué impide que lo haga quien no debe? | Un tercero accede a un dato clínico |
| **Normativo / legal** | ¿Qué obliga la ley o el estándar? | Sanción, y responsabilidad para el titular del dato |

La distinción importa porque cambia **quién decide**. Un requisito funcional lo
negocia el área de negocio; uno normativo no se negocia.

---

## 2. Requerimientos funcionales

### 2.1 Heredados del ERS, vigentes en la v1.3

| ID | Requerimiento | Prioridad | Verificado por |
|---|---|---|---|
| RF-1.1 | Autenticación con usuario y contraseña | Alta | Jest · sondas SEG-A1 a A5 · Postman |
| RF-1.2 | Cierre de sesión con revocación del token | Alta | Jest · sonda SEG-A4 |
| RF-1.3 | Bloqueo por intentos fallidos consecutivos | Alta | Sonda SEG-A6 · caso CP-EFT-10 |
| RF-2.1 | Autorregistro con rol PACIENTE por defecto | Alta | Jest · sonda SEG-B6 |
| RF-2.2 | Búsqueda de pacientes por médico o administrador | Alta | Jest · Playwright · Postman |
| RF-2.3 | Registro de paciente | Alta | Jest · Playwright |
| RF-2.4 | Edición de paciente | Alta | Jest |
| RF-2.5 | Visualización de la ficha del paciente | Alta | Jest · Playwright |
| RF-2.6 | Listado de usuarios por el administrador | Alta | Jest · Postman |
| RF-2.7 | Edición de usuario, incluido el cambio de rol | Alta | Jest · sonda SEG-B5 |
| RF-2.8 | Baja de usuario | Alta | Jest |
| RF-3.1 | Registro de examen médico | Alta | Jest · Playwright · BDD |
| RF-3.2 | Edición de examen y de sus documentos | Alta | Jest |
| RF-3.3 | Baja **lógica** de examen y documentos, con confirmación | Alta | Jest · BDD |
| RF-4.1 | El paciente visualiza sus exámenes | Alta | Jest · sonda SEG-B3 |
| RF-4.2 | El paciente descarga sus documentos | Alta | Jest · sonda SEG-B4 |
| RF-4.3 | Formatos admitidos: PDF, DOC, PPT, JPG, PNG | Alta | Jest · sondas SEG-C11, SEG-E1 |
| RF-4.4 | Documentos en storage interno, referenciados en la base | Alta | Jest · caso CP-EFT-01 |
| RF-5.1 | Auditoría de las acciones críticas | Alta | Jest · caso CP-EFT-01 |

### 2.2 Incorporados en la v1.3

| ID | Requerimiento | Origen | Verificado por |
|---|---|---|---|
| **RF-3.4** | La carga de documentos de un examen debe admitir **varios archivos** en una operación | ERS §2.2 | CP-EFT-01 a CP-EFT-05 · sondas SEG-E1 a E3 |
| **RF-5.3** | El módulo de auditoría debe registrar **alertas de seguridad**, distinguibles de las acciones de usuario | Encargo Caso B, módulo de auditoría | CP-EFT-08 a CP-EFT-14 · sondas SEG-E4 a E7 |
| **RF-6.1** | La definición de los servicios debe publicarse de forma interactiva | ERS §3.1.2, criterio de aceptación | CP-EFT-15 a CP-EFT-18 · sondas SEG-E8, E9 |

**RF-3.4 incorpora una regla de negocio que el ERS no fija y hubo que decidir:**
la carga múltiple es **todo o nada**. Si un archivo del lote no supera la
validación, no se almacena ninguno. La alternativa —guardar los válidos y avisar
de los rechazados— se descartó por una razón clínica, no técnica: un médico que
sube cinco documentos y recibe una confirmación da el examen por completo y
cierra la ficha. Si dos se rechazaron y el aviso quedó en un campo de la
respuesta, el siguiente profesional lee un examen incompleto creyéndolo entero.
**Un error visible es preferible a un dato incompleto que parece completo.**

---

## 3. Requerimientos no funcionales

| ID | Requerimiento | Umbral del ERS | Verificado por |
|---|---|---|---|
| NFR-PERF-1 | CRUD simple bajo carga normal | < 300 ms | k6 |
| NFR-PERF-2 | Carga de la página principal | < 2 s en móvil promedio | Lighthouse |
| NFR-PERF-3 | Usuarios concurrentes | 200 por defecto | k6 |
| NFR-USAB-1 | Tipografía legible, contraste y controles grandes | Para adultos mayores | Lighthouse · verificación de contraste |
| NFR-USAB-2 | Flujos claros de registro y visualización | — | Playwright |
| NFR-USAB-3 | Ayuda contextual y mensajes de error amigables | — | Playwright · revisión manual |
| NFR-USAB-4 | Flujo escalonado: primero el paciente, luego sus exámenes | — | Playwright · Postman |
| NFR-DIS-1 | Disponibilidad objetivo | 99,5 % mensual | Healthcheck (instrumento, no métrica) |
| NFR-DIS-2 | Actualizaciones con ventana y migración segura | — | Migración idempotente del esquema v1.2 → v1.3 |
| NFR-COMPAT-1 | Dos últimas versiones de los navegadores modernos | — | Playwright (Chromium) · revisión |
| NFR-COMPAT-2 | Responsivo en móvil y tablet | — | Lighthouse · revisión responsiva |

**NFR-DIS-2 dejó de ser teórico en esta iteración.** La tabla de auditoría
necesitaba una columna nueva (`severidad`) y `CREATE TABLE IF NOT EXISTS` no
altera una tabla que ya existe: en un ambiente que viene de la v1.2 la columna
nunca se habría creado y la aplicación habría fallado al primer registro. Se
resolvió con `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, que es idempotente y no
pierde los registros históricos; registros que, por ser append-only, **no se
pueden recrear**.

---

## 4. Requerimientos de seguridad

| ID | Requerimiento | Control implementado | Verificado por |
|---|---|---|---|
| NFR-SEG-1 | TLS en todas las comunicaciones | `Strict-Transport-Security` | Sondas SEG-D1, D2 · ZAP |
| NFR-SEG-2 | Contraseñas con hashing seguro (bcrypt) | bcrypt coste 12 | Jest · sonda SEG-A2 |
| NFR-SEG-3 | Cifrado de datos sensibles en reposo | pgcrypto en datos de contacto | Esquema de base de datos |
| NFR-SEG-4 | Control de acceso por rol **en el backend** | Matriz rol × ruta explícita | Sondas SEG-B1 a B7 · CP-EFT-04 |
| NFR-SEG-5 | Protección CSRF, XSS, inyección; validación de entrada | Esquemas Zod, consultas parametrizadas, CSP | Sondas SEG-C1 a C11 |
| NFR-SEG-6 | Gestión segura de logs | Sin credenciales ni datos personales en el registro | CP-EFT-10 · sonda SEG-E7 |
| NFR-SEG-7 | Políticas de respaldo y recuperación | Volúmenes declarados; procedimiento en el plan | Plan de mantenimiento |
| NFR-SEG-8 | Cumplimiento de protección de datos | Minimización, auditoría, datos ficticios en QA | Transversal |
| NFR-SEG-9 | Sesión por token de acceso (JWT) | JWT corto + refresh + revocación | Jest · sondas SEG-A |
| NFR-SEG-10 | Cabeceras de seguridad HTTP | Helmet + configuración explícita en nginx | Sondas SEG-D1, D2 · ZAP |
| NFR-SEG-11 | Limitación de peticiones | Limitador general y de autenticación | Sonda SEG-A6 |
| NFR-SEG-12 | Validación del contenido de los documentos | Lista blanca MIME **y** firma binaria | Sondas SEG-C11, E1 · CP-EFT-02 |
| NFR-SEG-13 | Gestión de secretos | `.env` no versionado, sin valores por defecto | Revisión del repositorio |

### 4.1 Requisitos de seguridad propios de la v1.3

| ID | Requerimiento | Por qué se incorpora |
|---|---|---|
| **NFR-SEG-14** | La carga múltiple no debe permitir agotar memoria ni operaciones | Cinco archivos por petición multiplican por cinco el costo de cada carga. Se acotan los dos ejes: número de archivos (5) y tamaño total del lote (25 MB) |
| **NFR-SEG-15** | La severidad de una alerta debe **derivarse** de la acción, nunca aceptarse de quien registra | Si el componente que falla pudiera elegir su propia severidad, podría rebajar su falla a informativa y desaparecer del registro |
| **NFR-SEG-16** | El registro de alertas debe tener un umbral de severidad configurable | Sin umbral, un escaneo de diez mil peticiones inválidas genera diez mil registros de ruido y entierra las tres entradas ALTA que exigían una decisión. Diluir la evidencia equivale a destruirla |
| **NFR-SEG-17** | La publicación del contrato de la API debe poder deshabilitarse, y estar deshabilitada por defecto | Swagger UI entrega el mapa completo de la superficie de una API que trata datos de salud. Un despliegue que olvida configurar la variable debe fallar del lado conservador |

Los cuatro nacieron de una pregunta hecha **durante el diseño**, no después de
un hallazgo: *¿qué permite esta funcionalidad que antes era imposible?*

---

## 5. Requerimientos normativos y legales

El cumplimiento legal no es un apartado del informe: es un requisito del
producto, con la misma condición de verificable que cualquier otro. Esta tabla
es la que sustenta IE1.

| ID | Obligación | Norma | Traducción a producto | Verificación |
|---|---|---|---|---|
| **NOR-1** | El dato de salud es **sensible** y exige tratamiento reforzado | Ley 19.628, art. 2 letra g) y art. 10 | Cifrado en reposo, `Cache-Control: no-store`, acceso por titularidad | Sondas B · ZAP regla 10049 |
| **NOR-2** | Registro de las actividades de tratamiento | Ley 21.719, art. 15 quáter | Auditoría append-only de toda acción crítica | RF-5.1 · auditoría inmutable |
| **NOR-3** | Gestión de vulnerabilidades y capacidad de reconstruir un incidente | Ley 21.663, arts. 8 y 9 | `npm audit`, Trivy, ZAP **y alertas de seguridad** | Batería completa · RF-5.3 |
| **NOR-4** | El paciente accede a su ficha; el tercero no | Ley 20.584, arts. 12 y 13 | RB-1 aplicada en el backend por titularidad del dato | Sondas SEG-B3, B4 |
| **NOR-5** | Accesibilidad de los medios electrónicos | Ley 20.422, art. 24 | Contraste, ARIA, teclado, controles de 48 px | Lighthouse · verificación de contraste |
| **NOR-6** | Minimización: solo el dato necesario para la finalidad | Ley 19.628, art. 9 | La auditoría no guarda el cuerpo de la petición ni la contraseña intentada | CP-EFT-10 · sonda SEG-E7 |
| **NOR-7** | Integridad y disponibilidad de la evidencia | ISO/IEC 27001 A.8.15 | `REVOKE UPDATE, DELETE` sobre la tabla de auditoría | Esquema de base de datos |
| **NOR-8** | Calidad del producto como atributo medible | ISO/IEC 25010 | Cobertura, mantenibilidad, fiabilidad | Jest con cobertura · ESLint |
| **NOR-9** | Proceso documentado de pruebas | ISO/IEC 29119 | Plan, casos, ejecución y reporte trazables | Este conjunto de documentos |

### 5.1 De la obligación legal a la línea de código

Una obligación legal que se queda en un párrafo del informe no es cumplimiento:
es una declaración de intenciones. El caso de NOR-3 en esta iteración muestra el
recorrido completo, y es el ejemplo que mejor responde a IE1.

```
Ley 21.663 (ciberseguridad)
    obliga a gestionar vulnerabilidades y a poder reconstruir un incidente
        ↓
el sistema ya rechazaba los accesos indebidos (NFR-SEG-4)
pero no dejaba constancia de haberlos rechazado
        ↓
cumplía la primera mitad de la obligación y no la segunda:
podía rechazar perfectamente un acceso y ser incapaz de demostrarlo al día siguiente
        ↓
RF-5.3 · alertas de seguridad en el módulo de auditoría
        ↓
middleware observador en el borde + severidad derivada + umbral configurable
        ↓
sondas SEG-E4 a E7 y casos CP-EFT-08 a CP-EFT-14, que lo verifican en cada ejecución
```

**El sentido de este recorrido:** la ley no se cumple escribiendo que se cumple.
Se cumple cuando existe una prueba ejecutable que falla si se deja de cumplir.
