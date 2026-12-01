# Cómo reproducir cada cifra del informe

**Cuidarte+ v1.3 · EFT · Caso B**

Toda afirmación numérica del informe sale de un comando de este documento. Una
evidencia que no se puede volver a producir es una afirmación, no una prueba.

---

## 0. Antes de empezar

| Requisito | Comprobación |
|---|---|
| Docker en ejecución | `docker info` responde sin error |
| Node 22 o superior | `node --version` |
| Espacio libre | Al menos 5 GB. Las imágenes de ZAP y Trivy pesan |
| Navegador | Playwright usa el suyo; si falta, cae a Chrome o Edge del sistema |

> **Si el disco está ajustado.** El navegador de Playwright pesa unos 550 MB.
> Para instalarlo en otra unidad:
> `PLAYWRIGHT_BROWSERS_PATH=D:\ms-playwright npx playwright install chromium`
> y exportar esa misma variable al ejecutar la batería. Si no se instala, los
> scripts usan automáticamente el Chrome o el Edge del equipo, y el anexo deja
> constancia de cuál se usó.

---

## 1. Levantar el ambiente

```bash
cd codigo/cuidarte-plus-v1.3
cp .env.example .env
```

Completar los tres secretos del `.env` con valores propios:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Hay que generar **tres distintos**: `POSTGRES_PASSWORD`, `JWT_SECRET` y
`JWT_REFRESH_SECRET`.

```bash
docker compose up -d --build
docker compose --profile semilla run --rm semilla
```

**Resultado esperado:** tres contenedores en verde y la semilla informando
5 usuarios, 5 pacientes y 5 exámenes.

| Recurso | URL |
|---|---|
| SPA | http://localhost:5173 |
| API | http://localhost:3000/api/v1 |
| Healthcheck | http://localhost:3000/api/v1/salud |
| **Contrato de la API** | **http://localhost:3000/docs** |

Usuarios de prueba, contraseña común `Cuidarte2026!`: `admin1`, `medico1`,
`medico2`, `paciente1`, `paciente2`. Esa credencial es pública a propósito y
válida **sólo** en el ambiente QA local. No aparece en la especificación
publicada: ese fue el incidente INC-EFT-01.

### 1.1 Si el ambiente viene de la versión 1.2

El usuario de la aplicación cambió de identificador (incidente INC-EFT-05). Un
volumen creado con la versión anterior conserva el propietario antiguo y la
carga de documentos falla con `EACCES`. La migración es una orden:

```bash
docker run --rm -v cuidarte-plus-v13_documentos:/v alpine chown -R 10001:10001 /v
```

En Git Bash sobre Windows hay que anteponer `MSYS_NO_PATHCONV=1` para que no
convierta la ruta `/v`.

---

## 2. Regresión heredada · 176 pruebas y 6 escenarios

```bash
cd codigo/cuidarte-plus-v1.3/api
npm install
npm run test:cov
npm run test:bdd
```

| Cifra del informe | Dónde aparece |
|---|---|
| 176 de 176 pruebas | `Tests: 176 passed` |
| 89,76 % de líneas | `Lines : 89.76%` |
| 6 escenarios · 34 pasos | Salida de Cucumber |

---

## 3. Batería de seguridad · 40 sondas, Trivy, ZAP, SAST, SCA

```bash
cd seguridad
EJECUTOR="Su Nombre" bash ejecutar-seguridad.sh DESPUES
```

Duración: unos seis minutos, de los cuales cuatro son los dos escaneos de ZAP.

| Cifra del informe | Anexo |
|---|---|
| 40 de 40 sondas | `Anexo_S1_sondas-seguridad-DESPUES.txt`, línea `Total:` |
| 0 vulnerabilidades en ambas imágenes | `Anexo_S3_trivy-imagenes-DESPUES.txt`, tablas `Report Summary` |
| 0 en dependencias de producción | `Anexo_S2_npm-audit-DESPUES.txt` |
| 0 hallazgos de análisis estático | `Anexo_S4_sast-eslint-DESPUES.txt` |
| 0 FAIL · 67 reglas aprobadas | `zap/zap-spa-DESPUES-consola.txt` |

> **El HTTP 429 es un control funcionando.** La sonda SEG-A6 agota a propósito
> la ventana del limitador de autenticación, por eso se ejecuta al final. Para
> repetir la batería antes de que expire: `bash seguridad/desbloquear-usuarios.sh`
> y reiniciar el contenedor de la API.

> **`npm audit` devuelve 1 cuando hay hallazgos.** No es un fallo de ejecución:
> es el resultado de la prueba.

---

## 4. Batería de automatización · Playwright, Newman, Lighthouse, k6

```bash
cd automatizacion
npm install
npx playwright install chromium   # opcional; si falla se usa el navegador del sistema
EJECUTOR="Su Nombre" bash ejecutar-automatizacion.sh DESPUES
```

Duración: unos tres minutos, de los cuales 45 segundos son la prueba de carga.

| Cifra del informe | Anexo |
|---|---|
| 9 de 9 casos de interfaz | `Anexo_A1_playwright-ui-DESPUES.txt`, línea `Total:` |
| 0 errores de consola del navegador | mismo anexo, al final |
| 26 peticiones · 58 aserciones | `Anexo_A2_newman-api-DESPUES.txt` |
| 100 / 100 / 100 | `Anexo_A3_lighthouse-DESPUES.txt`, tabla de puntajes |
| 17 de 17 criterios de accesibilidad | mismo anexo |
| 200 usuarios · 0,00 % de error | `Anexo_A4_k6-carga-DESPUES.txt` |
| p95 de 17 ms frente a 300 ms | mismo anexo, `http_req_duration` |

Las capturas de cada paso quedan en `evidencias/v1.3/capturas/`.

> **k6 devuelve 99 cuando un umbral se incumple.** También es el resultado de la
> prueba, no un fallo del script.

---

## 5. Verificar las tres funcionalidades a mano

Útil para la defensa, si el docente pide ver algo en vivo.

### 5.1 Carga múltiple (RF-3.4)

1. Entrar como `medico1`.
2. Buscar un paciente y abrir sus exámenes.
3. «Adjuntar documentos» → seleccionar **dos o más archivos** (PDF, PNG, JPG).
4. El aviso confirma el total. Si uno de los archivos no es lo que dice ser,
   **no se guarda ninguno** y el aviso indica cuál falló y por qué.

### 5.2 Alertas de seguridad (RF-5.3)

1. Entrar como `paciente1` e intentar algo que su rol no permite.
2. Cerrar sesión y entrar como `admin1`.
3. Pestaña «Auditoría»: el panel de alertas aparece **arriba**, con el recuento
   por severidad. El intento anterior figura como `ALERTA_ACCESO_DENEGADO` de
   severidad **ALTA**.

O por API:

```bash
curl -s -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/v1/auditoria/alertas?limite=20" | head -40
```

### 5.3 Contrato publicado (RF-6.1)

1. Abrir http://localhost:3000/docs
2. Comprobar que el campo `password` **no trae ningún valor de ejemplo**: ese
   fue el incidente INC-EFT-01.
3. Comprobar que se puede apagar:

```bash
DOCS_HABILITADOS=false docker compose up -d api
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/docs/openapi.json
# 404 esperado
```

---

## 6. Regenerar los entregables

```bash
cd scripts
npm install
node generar-diagrama.mjs        # evidencias/v1.3/capturas/diagrama_controles.png
node generar-informe-docx.mjs    # entrega/Informe_EFT_Cuidarte+.docx
node generar-presentacion-pptx.mjs  # entrega/Presentacion_EFT_Cuidarte+.pptx
```

El informe en Word se genera **desde** `docs/06_Informe_EFT_Cuidarte+.md`. Si
hay que corregir una cifra, se corrige ahí y se vuelve a generar: mantener dos
copias del mismo texto garantiza que tarde o temprano digan cosas distintas.

---

## 7. Antes de entregar

- [ ] Completar la **carrera** exacta en `scripts/generar-informe-docx.mjs`
      (campo `PORTADA.carrera`) y regenerar el `.docx`.
- [ ] Ajustar la **fecha** de la portada a la de la entrega real.
- [ ] Renombrar el PDF al formato de la pauta: `ET_SECCION_GRUPO_X.pdf`.
- [ ] Verificar en Word que los títulos quedaron en **Arial 14** y el cuerpo en
      **Arial 11**, con interlineado 1,5.
- [ ] Comprobar que la portada lleva nombre completo de cada integrante,
      carrera, sección, docente y fecha.
- [ ] Repasar las cuatro cifras de memoria: **5 defectos · 40 de 40 sondas ·
      Trivy de 35 a 0 · uno de siete controles detectó INC-EFT-05**.

---

## 8. Qué hacer si algo falla

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| `HTTP 0` en todas las sondas | La API no está arriba | `docker compose ps` y revisar el log de `api` |
| `EACCES` al subir un documento | Volumen con el propietario antiguo | La orden de §1.1 |
| `read-only file system` en Docker | Disco lleno | `docker builder prune -af` y reiniciar Docker |
| Playwright no abre el navegador | Instalación incompleta | Se usa Chrome o Edge automáticamente; el anexo lo registra |
| Lighthouse termina con `EPERM` | Windows no soltó el perfil temporal | Ya está contemplado: la medición se conserva |
| HTTP 429 en el login | La ventana del limitador está agotada | `bash seguridad/desbloquear-usuarios.sh` |
