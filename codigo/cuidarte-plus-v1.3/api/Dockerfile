# =====================================================================
# Imagen de la API de Cuidarte+ — build multi-stage
#
# Controles de seguridad del contenedor:
#  * Imagen base alpine minima -> menos paquetes = menos CVE (verificable con
#    `trivy image`).
#  * `npm ci --omit=dev` -> las dependencias de desarrollo no llegan al runtime.
#  * Usuario NO root -> una ejecucion de codigo arbitrario no obtiene root en
#    el contenedor.
#  * HEALTHCHECK -> soporta el objetivo de disponibilidad (NFR-DIS-1/3).
#  * dumb-init como PID 1 -> propaga SIGTERM para el apagado ordenado
#    (NFR-DIS-2, ventana de mantenimiento).
# =====================================================================

FROM node:24-alpine AS dependencias
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:24-alpine AS runtime
WORKDIR /app

# ---------------------------------------------------------------------
# CORRECCION DEL EFT · incidente INC-EFT-03
#
# El escaneo de la linea base reporto 2 vulnerabilidades ALTAS en la imagen
# de la API: libcrypto3 y libssl3 en 3.5.9-r0, afectadas por CVE-2026-124709
# (fuga de memoria en QUIC, con denegacion de servicio como consecuencia).
# La correccion existe en el repositorio de Alpine desde 3.5.9-r2, pero la
# etiqueta `node:24-alpine` sigue publicada con la version anterior: hasta
# que el proyecto reconstruya su imagen, cualquiera que parta de esa etiqueta
# hereda el defecto.
#
# `apk upgrade` trae los parches del sistema base en el momento de construir,
# sin esperar a que se publique una etiqueta nueva.
#
# EL COSTO, dicho sin adornos: la construccion deja de ser bit a bit
# reproducible. La misma linea ejecutada en dos fechas distintas produce
# imagenes distintas, porque el repositorio de Alpine habra cambiado. Es un
# intercambio consciente entre reproducibilidad y superficie de ataque, y se
# resuelve del lado del proceso, no del Dockerfile: la version de cada
# paquete queda registrada en el anexo de Trivy que acompana a cada
# construccion, de modo que siempre se puede saber que contenia una imagen
# concreta aunque no se pueda recrear.
# ---------------------------------------------------------------------
ARG UID_APP=10001
ARG GID_APP=10001

# ---------------------------------------------------------------------
# CORRECCION DEL EFT · incidente INC-EFT-05
#
# El identificador del usuario de la aplicacion se FIJA, y la razon merece
# el comentario porque el defecto que la origina es de los que no se ven
# venir.
#
# La version anterior usaba `addgroup -S` y `adduser -S` sin numero: Alpine
# asigna entonces el primer identificador libre del rango de sistema. Al
# agregar `apk upgrade` en la linea de arriba —que era, ella misma, la
# correccion de INC-EFT-03— algun paquete actualizado creo un usuario de
# sistema propio, y el identificador libre dejo de ser el mismo: la
# aplicacion paso de uid 100 a uid 101.
#
# El volumen `documentos` ya existia, creado con el uid anterior y con los
# documentos clinicos dentro. Docker conserva la propiedad de un volumen con
# datos, de modo que el contenedor nuevo arranco sin poder escribir en el: la
# carga de documentos entera, que es la funcionalidad central del sistema,
# devolvia HTTP 500 con EACCES.
#
# Un identificador fijo y fuera del rango de sistema (10001) no puede ser
# desplazado por ningun paquete, hoy ni en una actualizacion futura.
#
# Para un ambiente que ya tenga el volumen con la propiedad antigua, la
# migracion es una sola orden, documentada en el paso a paso:
#   docker run --rm -v <proyecto>_documentos:/v alpine chown -R 10001:10001 /v
# ---------------------------------------------------------------------
RUN apk --no-cache upgrade \
    && apk add --no-cache dumb-init \
    && addgroup -S -g "$GID_APP" cuidarte \
    && adduser -S -u "$UID_APP" -G cuidarte cuidarte

COPY --from=dependencias /app/node_modules ./node_modules
COPY --chown=cuidarte:cuidarte package.json ./
COPY --chown=cuidarte:cuidarte src ./src

# El storage de documentos debe pertenecer al usuario de la aplicacion.
RUN mkdir -p /app/storage-documentos && chown -R cuidarte:cuidarte /app/storage-documentos

# ---------------------------------------------------------------------
# CORRECCION DE LA EP3 · incidente INC-EP3-06
#
# La imagen base node:24-alpine incluye npm, y npm trae empaquetadas sus
# propias copias de undici, brace-expansion y otras librerias. Trivy las
# reporta como vulnerabilidades de la imagen (6 altas en el escaneo previo),
# y `npm audit` NO puede verlas porque no figuran en package.json: no son
# dependencias de la aplicacion, son herramientas del entorno de construccion
# que viajaron al artefacto desplegable.
#
# La aplicacion no necesita ningun gestor de paquetes para ejecutarse: arranca
# con `node src/server.js` y su healthcheck usa `node -e`. Las dependencias ya
# vienen instaladas desde la etapa anterior. Eliminarlos reduce la superficie
# de ataque y elimina esas alertas en su origen, en vez de justificarlas.
#
# Es, ademas, el ejemplo mas claro de por que un solo enfoque de analisis no
# basta: este defecto es invisible para el SAST y para el SCA de dependencias,
# y solo aparece al escanear la imagen.
# ---------------------------------------------------------------------
RUN rm -rf /usr/local/lib/node_modules/npm \
           /usr/local/bin/npm /usr/local/bin/npx \
           /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg

ENV NODE_ENV=production \
    PORT=3000 \
    STORAGE_DIR=/app/storage-documentos

USER cuidarte
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3000/api/v1/salud').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "src/server.js"]
