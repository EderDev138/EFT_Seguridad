# Guion de la defensa — Evaluación Final Transversal

**Cuidarte+ v1.3 · Caso B · ISY1102 · Sección 003V**
Eder Valdivia · Marcelo Morales

La presentación dura **10 minutos como máximo** por grupo, más **5 minutos de
preguntas**. Deben participar todos los integrantes en ambas partes. La nota es
**individual** y depende del desempeño propio y de las respuestas.

Los seis contenidos exigidos por la pauta se cubren en el orden en que la pauta
los pide.

---

## 1. Reparto y tiempos

| Bloque | Contenido de la pauta | Minutos | Expone | Indicador |
|---|---|---|---|---|
| 1 | Introducción | 1:30 | Eder | IE2 (12 %) |
| 2 | Reajustes en la estrategia y el enfoque del plan de pruebas | 2:00 | Marcelo | IE4 (14 %) |
| 3 | Reajustes de las pruebas efectuadas | 2:00 | Eder | IE6 (19 %) |
| 4 | Incidentes funcionales, no funcionales, normativos y legales | 2:30 | Marcelo | IE8 (24 %) |
| 5 | Resumen de las propuestas de mejora | 1:00 | Eder | IE8 / IE12 |
| 6 | Conclusión sobre calidad, seguridad y cumplimiento normativo | 1:00 | Marcelo | IE12 (12 %) |
| — | **Total** | **10:00** | | |

El bloque 4 es el que más pesa (24 %) y es, además, el que tiene la mejor
historia. Si hay que recortar en vivo, se recorta el bloque 5, no el 4.

---

## 2. Bloque 1 · Introducción (1:30 · Eder)

> Cuidarte+ es la plataforma de CreaLab para que clínicas y centros médicos
> gestionen pacientes y exámenes. Trata documentos clínicos, que la Ley 19.628
> clasifica como **dato sensible**. Esa clasificación es la que ordena todo lo
> que viene después: un dato de salud filtrado no se repara, porque la
> información revelada no vuelve a ser privada.
>
> Para esta evaluación el sistema recibió tres modificaciones que contrastamos
> con el ERS versión 2.0: **carga múltiple de documentos**, **publicación del
> contrato de la API** y **alertas de seguridad en el módulo de auditoría**.
> Las tres estaban exigidas y ninguna existía en la versión anterior.
>
> Nuestra tesis de trabajo fue una sola: **una funcionalidad nueva es superficie
> de ataque nueva, y es exactamente la que ninguna prueba heredada mira.** Las
> 174 pruebas que veníamos arrastrando habrían seguido verdes aunque la carga
> múltiple aceptara un ejecutable renombrado, porque no la conocen.
>
> El resultado: cinco defectos reales, tres graves, todos cerrados y
> verificados. Y uno de ellos nos enseñó más que los otros cuatro juntos.

**Si preguntan por el rol de la calidad (IE2):** la calidad es lo que permite
que el sistema siga siendo confiable cuando cambia. En este proyecto la prueba
está en que cuatro de los cinco defectos los encontraron controles que ya
teníamos; lo que hicimos fue apuntarlos al lugar correcto.

---

## 3. Bloque 2 · Reajustes de la estrategia (2:00 · Marcelo)

> La estrategia heredada ya tenía cinco enfoques de prueba de seguridad y cuatro
> herramientas de automatización. No agregamos herramientas: **redirigimos las
> que había**. Hicimos cinco ajustes.
>
> **Uno.** Un grupo nuevo de sondas, el grupo E, dedicado sólo a la superficie
> que incorporamos. Nueve casos. Uno de ellos falló en la línea base y encontró
> el defecto más expuesto de toda la evaluación.
>
> **Dos.** Dos casos de interfaz nuevos en Playwright: carga múltiple y panel de
> alertas. Este ajuste resultó decisivo, y en el bloque 4 explico por qué.
>
> **Tres.** Pruebas de contrato, que el proyecto no tenía. Publicar la
> definición de una API obliga a verificar que lo publicado coincida con lo que
> la API hace: una especificación que se aparta del código es peor que no
> tenerla, porque el integrador confía en ella.
>
> **Cuatro.** Incorporar el caso positivo donde sólo teníamos casos negativos.
> Es el ajuste que un defecto nos obligó a hacer.
>
> **Cinco.** No afirmar lo que no ejecutamos. SonarQube y JMeter siguen
> definidos en el proyecto y **no los corrimos**. El análisis estático lo
> hicimos con ESLint y la carga con k6.

**Si preguntan por qué incluir seguridad y normativa en la estrategia (IE4):**
porque son requisitos verificables, no buenas intenciones. La Ley 21.663 obliga
a gestionar vulnerabilidades **y** a poder reconstruir un incidente. Nuestro
sistema cumplía la primera mitad y no la segunda: rechazaba correctamente los
accesos indebidos y era incapaz de demostrarlo al día siguiente. Esa brecha es
la que cerró la funcionalidad de alertas.

---

## 4. Bloque 3 · Reajustes de las pruebas efectuadas (2:00 · Eder)

> Diseñamos **42 casos nuevos** y **11 sondas**, y ejecutamos todo dos veces:
> una pasada ANTES de corregir nada y otra DESPUÉS. Sin línea base, una
> corrección no tiene con qué compararse.
>
> Los tipos de prueba y lo que aporta cada uno:
>
> - **Funcionales**: unitarias e integración con Jest, aceptación con Cucumber,
>   interfaz con Playwright, servicios con Postman. Preguntan *si* el sistema
>   hace lo que debe.
> - **No funcionales**: rendimiento y carga con k6 —200 usuarios concurrentes,
>   p95 de 17 milisegundos contra un umbral de 300—; usabilidad y accesibilidad
>   con Lighthouse, 100 % y los 17 criterios automatizables aprobados.
>   Preguntan *con qué calidad* lo hace.
> - **De seguridad**: cinco enfoques. Estático con ESLint, composición con
>   `npm audit`, imagen con Trivy, dinámico con OWASP ZAP y dirigido con sondas
>   propias. Preguntan **qué pasa cuando alguien hace lo que no debe**.
>
> La clave está en que **cada enfoque ve algo que los demás no pueden ver**.
> Ninguna herramienta genérica sabe que en Cuidarte+ un lote de documentos debe
> rechazarse entero si uno falla: esa regla la decidimos nosotros y su
> verificación hubo que escribirla.
>
> Resultado final: **40 de 40 sondas**, 176 pruebas Jest, 9 de 9 casos de
> interfaz, 58 de 58 aserciones de API, Lighthouse 100/100/100 y Trivy en cero
> para ambas imágenes.

**Si preguntan por la trazabilidad (IE6 / IE8):** cada caso declara el requisito
que lo origina. CP-EFT-04 viene de RF-3.4 y NFR-SEG-12; SEG-E4 viene de RF-5.3 y
NFR-SEG-4. La cadena completa va del artículo de la ley al requisito, del
requisito al caso, y del caso al anexo con fecha y ejecutor.

---

## 5. Bloque 4 · Incidentes identificados (2:30 · Marcelo) — **el bloque que más pesa**

> Encontramos cinco defectos. Ninguno estaba en el código de la aplicación: el
> análisis estático dio cero hallazgos antes y después. Vivían en la
> configuración, en las dependencias y en la imagen de contenedor.

| ID | Defecto | Criticidad | Lo detectó |
|---|---|---|---|
| INC-EFT-01 | El contrato publicado traía la **contraseña real de QA** como ejemplo | Grave | Sonda SEG-E9 |
| INC-EFT-02 | Imagen de la SPA: 8 altas, una de **ejecución de código** | Grave | Trivy |
| INC-EFT-03 | Imagen de la API: 2 altas en openssl | Moderado | Trivy |
| INC-EFT-04 | Dependencia de desarrollo con vulnerabilidad crítica | Moderado | `npm audit` |
| INC-EFT-05 | **La corrección de INC-EFT-03 dejó inoperativa la carga de documentos** | Grave | Playwright UI-08 |

> El primero es el más vergonzoso y el más instructivo sobre documentación. Al
> escribir la especificación de la API pusimos, como ejemplo del campo
> contraseña, la clave real del ambiente: `Cuidarte2026!`. No era un ejemplo
> didáctico, era una **credencial válida publicada en una página abierta**, con
> el botón de ejecutar al lado. Lo detectó la sonda que habíamos escrito para
> esa misma funcionalidad, antes de ejecutarla por primera vez.
>
> **Pero el que hay que contar es el quinto.**
>
> Corregimos las vulnerabilidades de la imagen de la API con `apk upgrade`, que
> es la corrección estándar. Reconstruimos. Relanzamos la batería de seguridad:
> **38 de 38 sondas aprobadas. Trivy: cero vulnerabilidades.** Todo indicaba un
> cierre limpio.
>
> Entonces corrimos la batería de automatización y el caso de interfaz UI-08
> falló con un HTTP 500. El log decía: *permiso denegado al crear el directorio
> del examen*.
>
> ¿Qué había pasado? `apk upgrade` actualizó un paquete que crea su propio
> usuario de sistema. Alpine asigna los identificadores por orden de llegada, y
> nuestro usuario —declarado sin número— pasó de uid 100 a uid 101. El volumen
> de documentos ya existía con la propiedad del uid anterior, y Docker conserva
> la propiedad de un volumen con datos. **La carga de documentos, que es la
> funcionalidad central del sistema, quedó completamente rota.**
>
> Lo que importa es qué **no** lo detectó: las 174 pruebas Jest, porque usan
> almacenamiento en memoria. Los 6 escenarios BDD, por lo mismo. Trivy, porque
> mira el contenido de la imagen y no su comportamiento. ZAP, porque no
> autentica ni sube archivos. Y **las 38 sondas de seguridad**, porque todas
> probaban que un lote inválido se rechace, y el rechazo ocurre durante la
> validación, antes de tocar el almacenamiento.
>
> Uno de siete controles lo vio: el que recorre el flujo real en un navegador.
>
> La conclusión que nos llevamos: **una batería compuesta sólo de casos
> negativos puede dar 38 de 38 sobre un sistema que no guarda un solo archivo.**
>
> Lo cerramos fijando el uid en 10001, fuera del rango de sistema, y agregando
> las dos sondas que faltaban: una que verifica que un lote válido **sí** se
> almacene y otra que el documento se recupere íntegro.

**Clasificación de los incidentes según la pauta:**

| Tipo | Cuáles |
|---|---|
| Funcional | INC-EFT-05: la carga de documentos no funcionaba |
| No funcional | INC-EFT-02 e INC-EFT-03: seguridad del artefacto desplegable |
| Normativo | INC-EFT-01: expone una credencial, contra NFR-SEG-13 y la Ley 19.628 |
| Legal | INC-EFT-05 también: sin carga de documentos, el paciente no accede a sus exámenes (Ley 20.584) |

---

## 6. Bloque 5 · Propuestas de mejora (1:00 · Eder)

> Diez propuestas, ordenadas por riesgo que cierran frente al esfuerzo. Las tres
> que defendería:
>
> **M1 · Notificación activa de las alertas ALTA.** Hoy la alerta existe, pero
> espera a que alguien la consulte. Una capacidad de respuesta que depende de
> que alguien abra una pantalla no es una capacidad.
>
> **M6 · Cifrado de los documentos en reposo.** Es la brecha más incómoda del
> sistema: ciframos el teléfono del paciente y dejamos su radiografía en claro
> en el volumen.
>
> **M10 · Un caso positivo por cada control que tenga casos negativos.** No es
> una herramienta nueva ni un gasto: es un criterio de diseño de casos que
> cuesta minutos y cierra una clase entera de ceguera. La aprendimos cara.

---

## 7. Bloque 6 · Conclusión (1:00 · Marcelo)

> Tres cosas.
>
> **Sobre calidad.** Cerramos la línea base con 174 pruebas verdes, 89,7 % de
> cobertura y cero hallazgos de análisis estático, y teníamos cinco defectos
> reales. La cobertura mide cuánto código se ejecuta, no cuántos riesgos se
> verifican. Son dos cosas distintas y se parecen lo bastante como para
> confundirlas.
>
> **Sobre seguridad.** Lo decisivo fue la diversidad de enfoques: cada defecto
> lo encontró un instrumento distinto y ninguno habría sido encontrado por los
> otros cuatro.
>
> **Sobre cumplimiento.** El cumplimiento legal no es un capítulo del informe:
> es un requisito del producto, con la misma condición de verificable que
> cualquier otro. Antes de esta versión, Cuidarte+ rechazaba correctamente los
> accesos indebidos y era incapaz de demostrar al día siguiente que los había
> rechazado. La ley no se cumple escribiendo que se cumple; se cumple cuando
> existe una prueba ejecutable que falla si se deja de cumplir.
>
> **La frase con la que cerramos:** un control declarado no es un control
> ejecutado, y un control ejecutado sobre el objetivo equivocado tampoco
> protege nada.

---

## 8. Banco de preguntas

### Sobre calidad y su rol (IE2)

**¿Por qué 89,7 % de cobertura no bastó?**
Porque la cobertura mide qué líneas se ejecutan, no qué riesgos se verifican.
Los cinco defectos vivían fuera del código: en la configuración, en las
dependencias, en la imagen y en la interacción entre la imagen y el volumen.
Ninguna línea de nuestro código era incorrecta.

**¿La calidad retrasa la entrega?**
En esta iteración la detección de INC-EFT-05 costó una reconstrucción y una
hora. Descubrirlo en producción habría costado que ningún médico pudiera subir
un examen, sin saber por qué.

### Sobre la estrategia (IE4)

**¿Por qué cinco enfoques y no sólo uno bueno?**
Porque cada uno es ciego a lo que ven los otros. El análisis estático no
enciende la aplicación; `npm audit` sólo ve lo declarado en `package.json`;
Trivy ve la imagen pero no el comportamiento; ZAP ve lo que el servidor emite
pero no sabe quién debería ver qué. Y ninguno conoce las reglas de negocio de
este sistema.

**¿Por qué escribir sondas propias si ya existe OWASP ZAP?**
Porque ZAP no sabe que un paciente sólo debe ver su propia ficha. Eso es RB-1
del ERS, es específico de este sistema, y su verificación hay que escribirla.

**¿Cómo se eligió el umbral de severidad de las alertas?**
En MEDIA. Con BAJA, un escaneo de diez mil peticiones inválidas genera diez mil
registros de ruido y entierra las entradas ALTA que sí exigen una decisión.
Diluir la evidencia equivale a destruirla.

### Sobre los tipos de prueba (IE6)

**Diferencia entre funcional y no funcional, con un ejemplo de este trabajo.**
Funcional: «el médico sube dos documentos y los dos quedan en el examen»
(UI-08). No funcional: «la página responde en menos de 2 segundos con 200
usuarios concurrentes» (k6, p95 de 17 ms). La primera pregunta si hace lo que
debe; la segunda, con qué calidad.

**¿Qué enfoque detectó qué?**
SEG-E9 (dirigido) detectó la credencial publicada. Trivy (composición de imagen)
detectó las 10 altas. `npm audit` (composición de dependencias) detectó la
crítica de desarrollo. Playwright (sistema, interfaz) detectó el defecto de
permisos. El análisis estático y ZAP no detectaron ninguno, y eso también es
información: nos dice dónde **no** estaban los problemas.

**¿Por qué el aviso de ZAP sobre «Non-Storable Content» no se corrigió?**
Porque no es un defecto: es el control funcionando. Nuestras respuestas llevan
`Cache-Control: no-store` a propósito, porque transportan datos de salud.
Corregir ese aviso habría sido revertir una protección de la Ley 19.628. Es un
buen ejemplo de que una herramienta no sustituye el juicio.

### Sobre la ejecución y la trazabilidad (IE8)

**Muéstreme la trazabilidad de un caso.**
CP-EFT-24: la auditoría no guarda la contraseña intentada. Viene de NFR-SEG-6 y
de NOR-6, que a su vez viene del artículo 9 de la Ley 19.628 (minimización). Se
verifica en `alertasSeguridad.test.js` y en la sonda SEG-E7. La evidencia está
en `Anexo_S1_sondas-seguridad-DESPUES.txt`.

**¿Por qué dos pasadas, ANTES y DESPUÉS?**
Porque sin línea base una corrección no tiene con qué compararse. El informe
sólo podría afirmar que el sistema está bien, no que mejoró.

**Si la corrección de una vulnerabilidad causó un defecto, ¿no era mejor no
corregir?**
No. La vulnerabilidad de libxml2 era ejecución de código arbitrario en la imagen
que atiende a todos los usuarios. La lección no es evitar las correcciones, es
**ejecutar la regresión completa después de cada una**, incluida la parte que
recorre el sistema real y no su doble de prueba.

### Sobre herramientas de seguridad (IE10)

**¿Qué es SAST, DAST y SCA, y cuál usaron?**
SAST lee el código sin ejecutarlo: ESLint con `eslint-plugin-security`. DAST
recorre la aplicación encendida: OWASP ZAP baseline. SCA contrasta las librerías
declaradas contra una base de avisos: `npm audit`, y Trivy para los paquetes de
la imagen de contenedor, que `npm audit` no puede ver porque no figuran en
`package.json`.

**¿Por qué no usaron SonarQube?**
Porque no lo ejecutamos. Sigue definido en el proyecto desde la evaluación
anterior y requiere un servidor y un token de servicio que no montamos. El
análisis estático de esta iteración lo hizo ESLint. Lo decimos así en el informe
porque declarar una herramienta que no se corrió es el error más fácil de
detectar en una defensa.

### Sobre el mantenimiento (IE12)

**¿Qué actividad del plan es la más difícil de sostener?**
La revisión semanal: `npm audit` y las alertas ALTA, aunque no haya cambios. No
la dispara ningún evento, de modo que nadie la recuerda si no está en el
calendario. Y es la más importante: en la iteración anterior el código llevaba
un mes sin tocarse y aparecieron dos vulnerabilidades altas en dependencias de
producción. **Un proyecto sin cambios no es un proyecto sin riesgo nuevo.**

**¿Qué no automatizaron y por qué?**
La revisión con lector de pantalla, porque Lighthouse cubre los criterios
automatizables de WCAG y los demás exigen juicio humano. La revisión de la base
legal del tratamiento, porque ninguna herramienta decide si una finalidad es
legítima. Y la interpretación de un patrón de alertas: cinco bloqueos pueden ser
un ataque o un curso de capacitación.

**¿Cuándo no autorizarían el paso a producción?**
Con cualquiera de siete condiciones: una puerta en rojo sin excepción
documentada, una crítica o alta en dependencias de producción o en las imágenes,
un FAIL de ZAP, cobertura bajo el umbral, exposición sin TLS o con la
documentación publicada, o una alerta ALTA del período sin revisar.

---

## 9. Lista de verificación para el día

- [ ] Docker en ejecución y ambiente levantado con la semilla cargada.
- [ ] `http://localhost:5173` y `http://localhost:3000/docs` abiertos en
      pestañas separadas.
- [ ] Informe en `.docx` y presentación en `.pptx` en el equipo, no sólo en la
      nube.
- [ ] Anexo `Anexo_S1_sondas-seguridad-DESPUES.txt` abierto, por si piden ver
      la evidencia de una sonda concreta.
- [ ] Diagrama de controles a mano para la pregunta sobre normativa.
- [ ] Las cuatro cifras de memoria: **5 defectos · 40 de 40 sondas · Trivy de 35
      a 0 · uno de siete controles detectó INC-EFT-05**.
- [ ] Si algo falla en vivo: el informe y los anexos tienen la evidencia
      fechada. No improvisar una ejecución nueva con el reloj corriendo.
