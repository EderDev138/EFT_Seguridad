# Diseño de casos de prueba — Cuidarte+ v1.3

**Evaluación Final Transversal · ISY1102 · Caso B**
Corresponde al apartado 4 del encargo. Sustenta IE5 (19 %) e IE9 (19 %).

Cada caso declara entradas, salida esperada y el requisito que lo origina. La
columna «Resultado» se completa con la ejecución registrada en los anexos, de
modo que el catálogo sirve a la vez de diseño y de registro.

---

## 1. Cómo se diseñaron

| Técnica | Dónde se aplicó |
|---|---|
| Partición de equivalencia | Tipo de documento: dentro / fuera de la lista blanca |
| Valores límite | Tamaño del lote: 1, 5 y 6 archivos |
| Tabla de decisión | Rol × operación, para las rutas nuevas |
| Casos negativos | Toda sonda del grupo E declara el rechazo que el requisito exige |
| Transición de estados | 5 intentos fallidos → cuenta bloqueada → alerta ALTA |
| Pruebas de contrato | La especificación publicada contra la API real |

**Predominan los casos negativos y es deliberado.** Un caso positivo demuestra
que la funcionalidad existe; sólo un caso negativo demuestra que el control
existe. «El médico sube cinco documentos» no dice nada sobre seguridad; «el
médico sube cinco documentos y uno es un ejecutable renombrado» sí.

---

## 2. Casos de la carga múltiple de documentos (RF-3.4)

| ID | Caso | Entrada | Salida esperada | Requisito |
|---|---|---|---|---|
| CP-EFT-01 | Carga de varios formatos en una operación | 3 archivos: PDF, PNG y JPG válidos | HTTP 201 · `total: 3` · los tres con su nombre original | RF-3.4, RF-4.3 |
| CP-EFT-02 | Los documentos quedan listados en el examen | Tras CP-EFT-01, consultar los documentos | 2 documentos presentes | RF-4.4 |
| CP-EFT-03 | Cada documento genera su registro de auditoría | Lote de 2 archivos | 2 registros `SUBIR_DOCUMENTO`, cada uno con `lote=2` | RF-5.1 |
| CP-EFT-04 | Un archivo inválido rechaza el lote completo | PDF válido + ejecutable declarado PDF + PNG válido | HTTP 400 · detalle con posición 2 y motivo | RF-3.4, NFR-SEG-12 |
| CP-EFT-05 | Tras el rechazo no queda nada almacenado | Lote con 1 archivo inválido | 0 documentos en el examen | RF-3.4 |
| CP-EFT-06 | El rechazo tampoco deja auditoría de subida | Lote con 1 archivo inválido | 0 registros `SUBIR_DOCUMENTO` | RF-5.1 |
| CP-EFT-07 | Superar el tope de archivos | 6 archivos válidos (máximo 5) | HTTP **400** `DEMASIADOS_ARCHIVOS`, no 500 | NFR-SEG-14 |
| CP-EFT-08 | Campo de formulario no declarado | Archivo en el campo `adjunto` | HTTP 400 `CAMPO_NO_ESPERADO` | NFR-SEG-14 |
| CP-EFT-09 | Petición sin archivos | Multipart vacío | HTTP 400 | RF-3.4 |
| CP-EFT-10 | Un paciente no puede usar la carga múltiple | Sesión PACIENTE, 2 archivos | HTTP 403 | RB-1, NFR-SEG-4 |
| CP-EFT-11 | Sin sesión no hay carga | Sin token, 1 archivo | HTTP 401 | RF-1.1 |
| CP-EFT-12 | Tipo fuera de la lista blanca, en lote | PDF válido + `shell.php` | HTTP 400 | RF-4.3, NFR-SEG-12 |
| CP-EFT-13 | Compatibilidad con el cliente de la v1.2 | Campo `archivo`, un PDF | HTTP 201 con el documento en la raíz, sin envoltorio de lote | Compatibilidad |
| CP-EFT-14 | El mensaje de error simple conserva el motivo | Campo `archivo`, ejecutable disfrazado | Mensaje «no corresponde al tipo declarado» | Compatibilidad |
| CP-EFT-15 | Saneamiento del nombre también en lote | `../../etc/passwd.pdf` y `img<script>.png` | Nombres sin `..`, sin `/`, sin `<` | NFR-SEG-12 |

**Por qué CP-EFT-07 verifica el código y no sólo el rechazo.** Un límite que se
manifiesta como HTTP 500 es indistinguible de una falla del servidor: inunda el
registro de errores internos y, entre ellos, deja de verse un error interno de
verdad. Es exactamente la clase de defecto que la EP3 cerró como INC-EP3-02, y
por eso el caso fija el código esperado y no sólo «que falle».

---

## 3. Casos de las alertas de seguridad (RF-5.3)

| ID | Caso | Entrada | Salida esperada | Requisito |
|---|---|---|---|---|
| CP-EFT-16 | Clasificación de códigos HTTP | 401, 403, 429, 500, 200, 404 | Cada uno a su alerta; 200 y 404 sin alerta | RF-5.3 |
| CP-EFT-17 | Un 400 en documentos es carga rechazada | Ruta de documentos vs. otra ruta | `CARGA_RECHAZADA` vs. `ENTRADA_RECHAZADA` | RF-5.3 |
| CP-EFT-18 | La ruta registrada no lleva datos personales | `/pacientes/417/examenes`, `?q=12345678-9` | `/pacientes/:id/examenes`, sin query | NOR-6, NFR-SEG-6 |
| CP-EFT-19 | El umbral descarta lo que está por debajo | BAJA, MEDIA y ALTA contra umbral MEDIA | false, true, true | NFR-SEG-16 |
| CP-EFT-20 | Escalada de privilegios genera alerta ALTA | PACIENTE intenta crear examen | `ALERTA_ACCESO_DENEGADO`, severidad ALTA, con `usuarioId` | NFR-SEG-4, NOR-3 |
| CP-EFT-21 | Consulta indebida de auditoría queda registrada | PACIENTE consulta `/auditoria` | Alerta con detalle `/auditoria -> 403` | RF-5.3 |
| CP-EFT-22 | Petición sin token genera alerta MEDIA | Sin credencial | `ALERTA_AUTENTICACION_FALLIDA`, `usuarioId: null` | RF-1.1 |
| CP-EFT-23 | El bloqueo de cuenta genera alerta ALTA | 5 intentos fallidos consecutivos | `ALERTA_BLOQUEO_CUENTA`, severidad ALTA | RF-1.3, NOR-3 |
| CP-EFT-24 | **El registro no guarda la contraseña intentada** | Login fallido con una clave señuelo | La clave NO aparece en el registro exportable | NFR-SEG-6, NOR-6 |
| CP-EFT-25 | El ruido BAJA no se persiste | Entrada inválida fuera de documentos, umbral MEDIA | Sin `ALERTA_ENTRADA_RECHAZADA` | NFR-SEG-16 |
| CP-EFT-26 | La severidad no la elige quien registra | Registro con severidad declarada BAJA | Se almacena ALTA | NFR-SEG-15 |
| CP-EFT-27 | El healthcheck no genera alerta | `GET /salud` | 0 alertas | NFR-DIS-1 |
| CP-EFT-28 | El administrador obtiene el resumen | Consulta de alertas | `total`, `porSeveridad`, todas con prefijo `ALERTA_` | RF-5.3 |
| CP-EFT-29 | El listado no mezcla acciones ordinarias | Crear paciente, luego consultar alertas | `CREAR_PACIENTE` ausente del listado | RF-5.3 |
| CP-EFT-30 | Un médico no accede a las alertas | Sesión MÉDICO | HTTP 403 | NFR-SEG-4 |
| CP-EFT-31 | Severidad fuera de la enumeración | `?severidad=CRITICA` | HTTP 400 | NFR-SEG-5 |
| CP-EFT-32 | El filtro por severidad acota | `?severidad=MEDIA` | Todas las devueltas son MEDIA | RF-5.3 |

**CP-EFT-24 es el caso más importante de este bloque.** La contraseña que
alguien escribe en un login fallido suele ser su contraseña real de otro
servicio. Registrarla en una tabla que el administrador puede exportar crearía
el dato sensible que el sistema intentaba proteger, y lo haría en nombre de la
seguridad. El caso existe para que esa regresión sea imposible de introducir sin
que una prueba se ponga roja.

**CP-EFT-26 verifica una decisión de diseño, no una función.** Si quien registra
un evento pudiera elegir su severidad, el componente que falla podría rebajar su
propia falla a informativa y desaparecer del registro. La severidad se deriva de
la acción en el modelo de dominio, y este caso comprueba que un intento
explícito de rebajarla se ignora.

---

## 4. Casos del contrato publicado (RF-6.1)

| ID | Caso | Entrada | Salida esperada | Requisito |
|---|---|---|---|---|
| CP-EFT-33 | La especificación se publica | `GET /docs/openapi.json` | HTTP 200, OpenAPI 3.x, versión 1.3.0 | RF-6.1 |
| CP-EFT-34 | Swagger UI responde | `GET /docs/` | HTTP 200 con la interfaz | RF-6.1 |
| CP-EFT-35 | Se puede deshabilitar | `DOCS_HABILITADOS=false` | HTTP **404**, no 403 | NFR-SEG-17 |
| CP-EFT-36 | **El valor por omisión no publica** | Variable ausente | HTTP 404 | NFR-SEG-17 |
| CP-EFT-37 | Toda operación documentada existe | Sondeo de cada ruta con su verbo, sin credencial | Ninguna devuelve `RUTA_NO_ENCONTRADA` | RF-6.1 |
| CP-EFT-38 | Las rutas críticas están documentadas | Lista del ERS | Las 8 presentes | ERS §3.1.2 |
| CP-EFT-39 | Toda operación declara un modo de fallo | Recorrido de la especificación | Ninguna sin respuesta ≥ 400, salvo `/salud` | ISO 29119 |
| CP-EFT-40 | La carga múltiple está documentada con su límite real | Esquema del cuerpo multipart | `maxItems: 5` y el campo `archivo` presente | RF-3.4 |
| CP-EFT-41 | Lo protegido no se documenta como público | `security: []` en cada operación | Sólo `/salud`, `/auth/login` y `/auth/registro` | NFR-SEG-4 |
| CP-EFT-42 | La especificación no filtra secretos | Volcado completo | Sin `JWT_SECRET`, sin cadena de conexión | NFR-SEG-13 |

**CP-EFT-35 distingue 404 de 403 a propósito.** Donde no hay documentación no
debe haber siquiera la confirmación de que existe una ruta que la serviría. Un
403 informa al atacante de que la funcionalidad existe y está apagada, que es
precisamente la mitad del trabajo de reconocimiento.

**CP-EFT-36 verifica el valor por omisión, que es donde fallan los despliegues.**
Un control de exposición cuyo valor por defecto sea «expuesto» convierte cada
olvido de configuración en una fuga. El caso obliga a que el olvido falle del
lado conservador.

**CP-EFT-37 y CP-EFT-39 encontraron dos defectos en la propia especificación**
durante el diseño: el primero reveló que el sondeo inicial no distinguía «la
ruta no existe» de «la ruta no acepta ese verbo», y el segundo, que
`GET /examenes/{examenId}/documentos` no declaraba ningún modo de fallo. Ambos
están corregidos. Se dejan registrados porque una prueba de contrato que nunca
encuentra nada es una prueba que no está mirando.

---

## 5. Sondas de seguridad del grupo E

Las sondas se ejecutan contra el ambiente levantado, no contra un doble de
prueba. Verifican el sistema tal como un atacante lo encuentra.

| ID | Sonda | Resultado exigido | Enfoque |
|---|---|---|---|
| SEG-E1 | Un archivo falsificado rechaza el lote completo | HTTP 400 con el detalle del rechazado | Validación de entradas |
| SEG-E2 | El lote rechazado no deja el archivo válido almacenado | 0 documentos tras el rechazo | Validación de entradas |
| SEG-E3 | Superar el tope de archivos se rechaza sin error interno | HTTP 400, no 500 | Configuración |
| SEG-E4 | Un paciente no accede a las alertas | HTTP 403 | Control de acceso |
| SEG-E5 | Un médico tampoco accede a las alertas | HTTP 403 | Control de acceso |
| SEG-E6 | Los dos intentos anteriores quedaron registrados como alerta ALTA | Al menos una `ALERTA_ACCESO_DENEGADO` de severidad ALTA | Configuración |
| SEG-E7 | El registro no almacena la contraseña intentada | La clave señuelo no aparece | Configuración |
| SEG-E8 | La definición se publica en `/docs/openapi.json` | HTTP 200, OpenAPI 3.x | Configuración |
| SEG-E9 | La definición publicada no revela secretos | Sin claves ni cadenas de conexión | Configuración |

**SEG-E6 es la única sonda del conjunto que verifica un registro, y lo hace
provocándolo.** Las sondas SEG-E4 y SEG-E5 son, ellas mismas, intentos de acceso
fuera de rol: si el módulo de alertas funciona, deben aparecer en la consulta
que hace SEG-E6 inmediatamente después. Es la única forma honesta de comprobar
que algo quedó registrado: generarlo y luego buscarlo. Consultar un registro
preexistente sólo demuestra que la consulta funciona.

**SEG-E9 falló en la primera ejecución** y ese hallazgo se documenta en el
apartado 6 del informe. La sonda se escribió antes de ejecutarla, contra la
funcionalidad que el mismo equipo acababa de construir, y encontró un defecto
real en ella.
