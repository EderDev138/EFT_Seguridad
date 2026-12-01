# EFT_Seguridad — Cuidarte+ · Evaluación Final Transversal (ISY1102)

Entregables de la **Evaluación Final Transversal** de *Seguridad y Calidad en el
Desarrollo de Software*, sobre el **Caso B: Cuidarte+** (sistema de exámenes
médicos).

**Eder Valdivia · Marcelo Morales** · Sección 003V · Docente: Mauricio Andrés
Velásquez Silva

Esta iteración incorporó a Cuidarte+ las tres funcionalidades que el ERS v2.0 y
el encargo exigían y la versión anterior no cubría, y dirigió sobre esa
superficie nueva los cinco enfoques de prueba de seguridad y las cuatro
herramientas de automatización que el proyecto ya tenía operativas.

Aparecieron **cinco defectos reales, tres graves**. Están todos cerrados y
verificados con la misma prueba que los detectó.

---

## 1. Qué se entrega

| Ruta | Contenido |
|---|---|
| `entrega/Informe_EFT_Cuidarte+.docx` | **Informe del encargo** (grupal, 8 %), con los nueve apartados y el formato de la pauta |
| `entrega/Presentacion_EFT_Cuidarte+.pptx` | **Presentación de la defensa**: 11 diapositivas con notas del orador |
| `docs/06_Informe_EFT_Cuidarte+.md` | Fuente de verdad del informe; el `.docx` se genera desde aquí |
| `docs/01_Clasificacion_requerimientos.md` | Apartado 2 · funcionales, no funcionales, seguridad y normativos |
| `docs/02_Plan_de_pruebas_EFT.md` | Apartado 3 · introducción, alcance, objetivos, estrategia, recursos y cronograma |
| `docs/03_Casos_de_prueba_EFT.md` | Apartado 4 · los 42 casos y las 11 sondas, con entradas y salidas |
| `docs/04_Guion_defensa_EFT.md` | Guion de la **defensa individual** (32 %) y banco de preguntas |
| `docs/05_Mantenimiento_y_mejora.md` | Apartados 7 y 8 · propuestas y plan de mantenimiento |
| `docs/07_Paso_a_Paso_Reproducir_EFT.md` | Cómo reproducir cada cifra, con lista de verificación final |
| `codigo/cuidarte-plus-v1.3/` | Software bajo prueba, derivado de la v1.2 de la EP3 |
| `seguridad/` | Batería de pruebas de seguridad: 40 sondas, ZAP, Trivy, SAST, SCA |
| `automatizacion/` | Batería de automatización: Playwright, Postman, Lighthouse, k6 |
| `scripts/` | Generadores del diagrama, del informe en Word y de la presentación |
| `evidencias/v1.3/` | Anexos de cada ejecución, en versión `ANTES` y `DESPUES` |

---

## 2. Qué cambió en el producto

Contrastado el ERS v2.0 contra la versión 1.2, las brechas eran tres:

| Funcionalidad incorporada | Origen | Qué hacía la v1.2 |
|---|---|---|
| **Carga múltiple de documentos** (RF-3.4) | ERS §2.2 | Un archivo por petición |
| **Alertas de seguridad en auditoría** (RF-5.3) | Encargo, módulo de auditoría | Ningún rechazo quedaba registrado |
| **Contrato de la API publicado** (RF-6.1) | ERS §3.1.2 | Contrato sólo en el código |

La carga múltiple es **todo o nada**: si un archivo del lote no supera la
validación, no se almacena ninguno. Un error visible es preferible a un examen
incompleto que parece completo.

---

## 3. Resultado de la evaluación

### Cinco defectos detectados, cinco cerrados

| ID | Defecto | Criticidad | Detectado por |
|---|---|---|---|
| INC-EFT-01 | El contrato publicado en `/docs` traía la **contraseña real de QA** como ejemplo | Grave | Sonda SEG-E9 |
| INC-EFT-02 | Imagen de la SPA: 8 altas, una de **ejecución de código** en libxml2 | Grave | Trivy |
| INC-EFT-03 | Imagen de la API: 2 altas en openssl | Moderado | Trivy |
| INC-EFT-04 | Dependencia de desarrollo con vulnerabilidad crítica (`cross-spawn`) | Moderado | `npm audit` |
| INC-EFT-05 | **La corrección de INC-EFT-03** desplazó el uid y dejó inoperativa la carga de documentos | Grave | Playwright UI-08 |

**Ninguno estaba en el código de la aplicación.** El análisis estático dio cero
hallazgos antes y después. Los cinco vivían en la configuración, en las
dependencias, en la imagen de contenedor y en la interacción entre la imagen y
el volumen.

### Antes y después

| Medida | Antes | Después |
|---|---|---|
| Sondas dirigidas de seguridad | 37 de 38 | **40 de 40** |
| Pruebas Jest · escenarios BDD | 174 · 6 | **176 · 6** |
| Casos de interfaz (Playwright) | 9 de 9 | **9 de 9** |
| Trivy · imagen de la SPA | 20 (8 altas) | **0** |
| Trivy · imagen de la API | 15 (2 altas) | **0** |
| `npm audit` · SPA, todas las dependencias | 1 crítica | **0** |
| OWASP ZAP · SPA y API | 0 FAIL · 67 aprobadas | **0 FAIL · 67 aprobadas** |
| Lighthouse · rendimiento / accesibilidad / prácticas | 100 / 100 / 100 | **100 / 100 / 100** |
| k6 · 200 usuarios concurrentes | 0,00 % error | **0,00 % error** |

### El hallazgo que más enseñó

Corregir INC-EFT-03 con `apk upgrade` —la mitigación estándar— hizo que un
paquete actualizado creara un usuario de sistema y desplazara el identificador
de la aplicación de **uid 100 a uid 101**. El volumen de documentos conserva su
propietario, de modo que la carga de documentos quedó completamente rota.

Tras ese cambio, la batería de seguridad reportó **38 de 38 sondas aprobadas** y
Trivy **0 vulnerabilidades**. Sólo **uno de siete controles** lo detectó: el
caso de interfaz que recorre el flujo real en un navegador.

> **Una batería compuesta sólo de casos negativos puede dar 38 de 38 sobre un
> sistema que no guarda un solo archivo.**

Se fijó el uid en 10001, fuera del rango de sistema, y se agregaron las dos
sondas que faltaban: una que verifica que un lote válido **sí** se almacene y
otra que el documento se recupere íntegro.

---

## 4. Arranque rápido

```bash
cd codigo/cuidarte-plus-v1.3
cp .env.example .env          # completar los tres secretos
docker compose up -d --build
docker compose --profile semilla run --rm semilla
```

| Recurso | URL |
|---|---|
| SPA | http://localhost:5173 |
| API | http://localhost:3000/api/v1 |
| **Contrato de la API** | **http://localhost:3000/docs** |

Usuarios de prueba, contraseña común `Cuidarte2026!`: `admin1`, `medico1`,
`medico2`, `paciente1`, `paciente2`. Esa credencial es pública a propósito y
válida **sólo** en el ambiente QA local; no figura en la especificación
publicada, y ese fue precisamente el incidente INC-EFT-01.

### Ejecutar las dos baterías

```bash
cd automatizacion && npm install
EJECUTOR="Su Nombre" bash ejecutar-automatizacion.sh DESPUES   # ~3 min

cd ../seguridad
EJECUTOR="Su Nombre" bash ejecutar-seguridad.sh DESPUES        # ~6 min
```

El procedimiento detallado, con el resultado esperado de cada paso y qué hacer
cuando algo falla, está en
[`docs/07_Paso_a_Paso_Reproducir_EFT.md`](docs/07_Paso_a_Paso_Reproducir_EFT.md).

---

## 5. Las dos baterías

### `seguridad/` — cinco enfoques, 40 sondas

| Archivo | Qué hace |
|---|---|
| `ejecutar-seguridad.sh` | Lanza la batería completa y guarda cada anexo con su encabezado |
| `sondas-seguridad.mjs` | 40 sondas: autenticación, control de acceso, validación, configuración y **grupo E** (funcionalidades nuevas) |
| `desbloquear-usuarios.sh` | Reinicia el bloqueo por intentos fallidos para poder repetir la batería |
| `zap/rules.tsv` | Reglas del escaneo de OWASP ZAP, trazadas a requisitos del ERS |

Las herramientas externas —OWASP ZAP, Trivy— se ejecutan en contenedor, sin
instalar nada en el equipo.

### `automatizacion/` — cuatro herramientas

| Archivo | Qué hace |
|---|---|
| `ejecutar-automatizacion.sh` | Lanza la batería completa en el orden correcto |
| `ui-flujo-playwright.mjs` | 9 casos de interfaz en un navegador real, con capturas |
| `navegador.mjs` | Apertura con respaldo: Chromium de Playwright, Chrome o Edge del sistema |
| `postman/` | Colección y ambiente de Postman, ejecutables con Newman |
| `lighthouse-spa.mjs` | Auditoría no funcional con umbrales declarados |
| `carga-k6.mjs` | Carga de 200 usuarios con los umbrales del ERS |

---

## 6. Diagrama de controles

![Integración de controles de seguridad automatizados](evidencias/v1.3/capturas/diagrama_controles.png)

Cinco etapas, de lo que se escribe a lo que se autoriza. En cada una, el control
que protege el producto y la puerta automatizada que lo verifica. El color
indica qué ley o estándar preserva ese control.

---

## 7. Advertencias de uso

- **El HTTP 429 es un control funcionando**, no un error. La sonda SEG-A6 agota
  a propósito la ventana del limitador. Para repetir la batería antes de que
  expire, ejecute `seguridad/desbloquear-usuarios.sh` y reinicie la API.
- **`npm audit` devuelve 1 y k6 devuelve 99 cuando hay hallazgos.** No es un
  fallo de ejecución: es el resultado de la prueba.
- **No se usó SonarQube ni JMeter en esta iteración.** Siguen definidos en el
  proyecto, pero no se ejecutaron, y el informe lo dice en esos términos.
- **El archivo `.env` no se versiona.** Genere secretos propios con
  `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
- **Si el ambiente viene de la v1.2**, migre la propiedad del volumen antes de
  subir documentos: ver §1.1 del paso a paso.
- **`DOCS_HABILITADOS` está en `false` por omisión.** En QA se activa a
  propósito; en producción se deja apagado.

---

ISY1102 · Sección 003V · Caso B: Cuidarte+ · Evaluación Final Transversal
Eder Valdivia · Marcelo Morales
