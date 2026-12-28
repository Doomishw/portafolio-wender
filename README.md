# Portafolio de Wender Chona, con un chat que responde sobre mi currículo

**Ver el sitio:** https://portafolio-wender.wenalexchona118.workers.dev

Página personal con un chat RAG (*Retrieval-Augmented Generation*: buscar primero en los documentos y responder con lo encontrado). Funciona completo en el plan gratuito de Cloudflare.

## Publicarlo por primera vez

No hace falta instalar Node.js ni usar la terminal. Cada vez que subas un cambio a GitHub, Cloudflare publica la página sola.

### 1. Subirlo a GitHub con GitHub Desktop

1. Descarga e instala [GitHub Desktop](https://desktop.github.com) y entra con tu cuenta.
2. Menú **File > Add local repository** y elige esta carpeta.
3. Avisará que todavía no es un repositorio. Haz clic en **create a repository** y luego en **Create repository**. No marques la opción de crear un README, porque ya existe.
4. Haz clic en **Publish repository**. En **Name** escribe `portafolio-wender`, desmarca **Keep this code private** y confirma.

### 2. Conectarlo a Cloudflare

1. Entra a [dash.cloudflare.com](https://dash.cloudflare.com) y abre **Workers & Pages**.
2. **Create application > GitHub**. Autoriza a Cloudflare y dale acceso solo a `portafolio-wender`.
3. Elige el repositorio. El nombre del proyecto debe ser exactamente `portafolio-wender`, igual que en `wrangler.jsonc`; si no coincide, la publicación falla.
4. Si pide comandos: **Build command** vacío y **Deploy command** `npx wrangler deploy`.
5. **Save and Deploy**. Al terminar aparece la dirección, que acaba en `.workers.dev`.

### 3. Imagen para LinkedIn

La dirección del sitio está en `"homepage"`, dentro de `package.json`. De ahí sale la imagen que aparece al compartir el enlace. Si cambias de dirección, actualízala ahí.

## Subir un cambio

En GitHub Desktop: escribe un resumen abajo a la izquierda, **Commit to main** y luego **Push origin**. En un par de minutos queda publicado.

## Cambiar el contenido

Todo sale de la carpeta `contenido/`. La página y el bot leen los mismos archivos, así que siempre dicen lo mismo. Después de cambiar algo, sube el cambio a GitHub.

**Agregar un proyecto:** crea un archivo en `contenido/proyectos/`, por ejemplo `5-prediccion-ventas.md`. El número define el orden.

```
---
titulo: Nombre del proyecto
tipo: Proyecto personal
fecha: 2027
tecnologias: Python, Scikit-learn
enlace: https://github.com/...
claves: palabras, que alguien usaría, para preguntar por esto
---
Un párrafo que diga qué problema resuelve.

- Qué hiciste.
- Qué resultado obtuviste.
```

`enlace` y `claves` son opcionales.

**No pongas** en `contenido/` nada que no quieras que sea público.

## Cómo funciona

```
Pregunta -> 1. Buscar -> 2. Armar el mensaje -> 3. Generar -> 4. Mostrar las fuentes
```

1. **Buscar** (`src/buscador.js`). Cada párrafo del currículo se convierte en un *embedding*: una lista de números que representa su significado. La pregunta también. Se eligen los 8 párrafos con mayor similitud de coseno.
2. **Armar el mensaje** (`src/worker.js`). Se le envían al modelo las reglas, los 8 párrafos numerados y la pregunta.
3. **Generar.** El modelo redacta y anota de qué párrafo salió cada dato, por ejemplo `[2]`.
4. **Mostrar las fuentes** (`public/chat.js`). Cada número se vuelve un botón que resalta ese párrafo en la página.

No usa base de datos vectorial porque son unos 31 párrafos: compararlos todos es inmediato. Con miles de párrafos convendría una, como Cloudflare Vectorize.

| Archivo | Para qué sirve |
| --- | --- |
| `contenido/` | Los textos del currículo y los proyectos |
| `plantilla/index.html` | La estructura de la página |
| `scripts/construir.mjs` | Genera la página y los fragmentos del bot |
| `src/worker.js` | Recibe las preguntas y llama al modelo |
| `src/buscador.js` | La búsqueda |
| `public/` | Estilos, imágenes, tipografías y el código del chat |
| `pruebas/` | Pruebas automáticas |

`public/index.html` y `src/conocimiento.js` se generan solos: no los edites.

## Límites del plan gratuito

- Cloudflare regala 10.000 "neuronas" (su unidad de uso de IA) al día. Con el modelo elegido, una pregunta gasta unas 20 a 25, así que alcanza para **unas 400 preguntas diarias** (cálculo aproximado).
- Si se acaban, el chat no se cae: responde con una búsqueda por palabras hasta que el cupo se renueva, a las 7 p. m. hora de Colombia.
- Cada visitante puede hacer 8 preguntas por minuto.
- Mientras sigas en el plan gratuito no hay cobros: al pasar el límite, Cloudflare rechaza la petición.

## Probarlo en tu computador (opcional)

Instala [Node.js](https://nodejs.org) (versión LTS), abre una terminal en esta carpeta y ejecuta una sola vez `npm install` y `npx wrangler login`. Si PowerShell dice que la ejecución de scripts está deshabilitada, usa el Símbolo del sistema (cmd).

| Comando | Qué hace |
| --- | --- |
| `npm run local` | Abre la página en tu computador (usa el cupo real de IA) |
| `npm run probar` | Ejecuta las pruebas, sin gastar cupo |
| `npm run publicar` | Publica sin pasar por GitHub |
| `npx wrangler tail` | Muestra los errores del sitio publicado, en vivo |

## Si algo falla

- **El chat dice que el modelo no está disponible:** ejecuta `npx wrangler tail`, haz una pregunta y mira el mensaje. Si un modelo fue retirado, elige otro del [catálogo](https://developers.cloudflare.com/workers-ai/models/) y cámbialo en `MODELOS`, en `src/worker.js`.
- **`publicar` da error por `ratelimits`:** borra ese bloque en `wrangler.jsonc`. El chat funciona igual, sin el límite por visitante.

## Créditos

Diseño inspirado en [Illustration Based Portfolio Website Template](https://www.figma.com/community/file/1318529372146880502), de Jhanvi Shah ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Tipografías: Bricolage Grotesque y Atkinson Hyperlegible Next (SIL Open Font License).
