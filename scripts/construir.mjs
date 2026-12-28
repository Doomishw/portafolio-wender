// Lee los archivos de "contenido/" y genera dos cosas:
//   1. public/index.html      -> la página que ve el visitante
//   2. src/conocimiento.js    -> los fragmentos en los que busca el bot
// Así la página y el bot siempre dicen lo mismo.
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (ruta) => readFileSync(join(raiz, ruta), "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");

const escapar = (t) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// **negrita** y [texto](enlace) -> HTML
const aHtml = (t) =>
  escapar(t)
    .replace(/\*\*(.+?)([.:]?)\*\*/g, (_, t, punto) => `<strong>${t}${punto && `<span class="punto">${punto}</span>`}</strong>`)
    .replace(/\[(.+?)\]\(((?:https?:|mailto:)[^)\s]+)\)/g, '<a href="$2">$1</a>');

// Lo mismo, pero en texto simple para el bot
const aTexto = (t) => t.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\[(.+?)\]\((.+?)\)/g, "$1");

function leerArchivo(ruta) {
  const partes = leer(ruta).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!partes) throw new Error(`${ruta}: faltan los datos del comienzo, entre dos líneas "---"`);
  const datos = {};
  for (const linea of partes[1].split("\n")) {
    const i = linea.indexOf(":");
    if (i > 0) datos[linea.slice(0, i).trim()] = linea.slice(i + 1).trim();
  }
  if (!datos.titulo) throw new Error(`${ruta}: falta "titulo:"`);

  // Un bloque es un párrafo o un punto de lista.
  const bloques = [];
  for (const parrafo of partes[2].trim().split(/\n\s*\n/)) {
    let actual = null;
    for (const linea of parrafo.split("\n").map((l) => l.trim()).filter(Boolean)) {
      if (linea.startsWith("- ")) bloques.push((actual = { lista: true, texto: linea.slice(2) }));
      else if (actual) actual.texto += " " + linea;
      else bloques.push((actual = { lista: false, texto: linea }));
    }
  }
  return { ...datos, bloques };
}

const archivos = (carpeta) =>
  readdirSync(join(raiz, carpeta))
    .filter((n) => n.endsWith(".md"))
    .sort((a, b) => a.localeCompare(b, "es", { numeric: true }))
    .map((n) => ({ id: n.replace(/^\d+-/, "").replace(/\.md$/, ""), ...leerArchivo(`${carpeta}/${n}`) }));

const fragmentos = [];

// Convierte los bloques en HTML y, de paso, guarda cada uno como fragmento para el bot.
function pintarBloques(doc, contexto) {
  let html = "";
  let enLista = false;
  doc.bloques.forEach((b, i) => {
    const id = `${doc.id}-${i + 1}`;
    fragmentos.push({ id, titulo: doc.titulo, texto: `${contexto}: ${aTexto(b.texto)}`, claves: doc.claves ?? "" });
    if (b.lista !== enLista) html += b.lista ? "<ul>\n" : "</ul>\n";
    enLista = b.lista;
    const etiqueta = b.lista ? "li" : "p";
    html += `<${etiqueta} id="${id}"><span class="marca">${aHtml(b.texto)}</span></${etiqueta}>\n`;
  });
  return html + (enLista ? "</ul>\n" : "");
}

function pintarProyecto(doc) {
  const detalle = [doc.tipo, doc.fecha].filter(Boolean).join(", ");
  const contexto = `Proyecto "${doc.titulo}" (${detalle}${doc.tecnologias ? `; tecnologías: ${doc.tecnologias}` : ""})`;
  return `<article class="proyecto">
<div class="ficha">
<h3>${escapar(doc.titulo)}</h3>
<p class="detalle">${escapar(detalle)}</p>
${doc.tecnologias ? `<p class="tecnologias">${escapar(doc.tecnologias)}</p>\n` : ""}${
    doc.enlace ? `<p class="enlace">${aHtml(`[Ver el código](${doc.enlace})`)}</p>\n` : ""
  }</div>
<div class="texto">
${pintarBloques(doc, contexto)}</div>
</article>\n`;
}

// Cada archivo de contenido/ ocupa su lugar en la plantilla: <!--SECCION:perfil-->, <!--PROYECTOS-->...
const proyectos = archivos("contenido/proyectos");
let html = leer("plantilla/index.html").replace("<!--PROYECTOS-->", () => proyectos.map(pintarProyecto).join(""));
for (const doc of archivos("contenido")) {
  const lugar = `<!--SECCION:${doc.id}-->`;
  if (!html.includes(lugar)) throw new Error(`Falta ${lugar} en plantilla/index.html`);
  html = html.replace(lugar, () => `<div class="${doc.forma ?? "texto"}">\n${pintarBloques(doc, doc.titulo)}</div>`);
}

// Para que LinkedIn muestre la imagen al compartir, necesita la dirección completa del sitio.
// Se escribe una sola vez, en "homepage" de package.json.
const sitio = (JSON.parse(leer("package.json")).homepage ?? "").replace(/\/$/, "");
html = html.replace("<!--COMPARTIR-->", () =>
  sitio
    ? `<meta property="og:url" content="${escapar(sitio)}/">
<meta property="og:image" content="${escapar(sitio)}/imagenes/compartir.jpg">
<meta name="twitter:card" content="summary_large_image">`
    : ""
);

const repetidos = fragmentos.map((f) => f.id).filter((id, i, t) => t.indexOf(id) !== i);
if (repetidos.length) throw new Error(`Hay archivos con el mismo nombre: ${repetidos.join(", ")}`);

// Solo escribe si algo cambió, para no reiniciar el servidor local sin necesidad.
function escribir(ruta, texto) {
  const completa = join(raiz, ruta);
  if (!existsSync(completa) || readFileSync(completa, "utf8") !== texto) writeFileSync(completa, texto);
}

escribir("public/index.html", html);
escribir(
  "src/conocimiento.js",
  "// Archivo generado por scripts/construir.mjs. No lo edites: cambia los archivos de contenido/.\n" +
    `export const fragmentos = ${JSON.stringify(fragmentos, null, 2)};\n`
);
console.log(`Listo: ${proyectos.length} proyectos y ${fragmentos.length} fragmentos para el bot.`);
