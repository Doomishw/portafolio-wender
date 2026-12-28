const $ = (id) => document.getElementById(id);
const chat = $("chat");
const mensajes = $("mensajes");
const formularios = document.querySelectorAll("form[data-chat]");
const pantallaAncha = matchMedia("(min-width: 62rem)");
const historial = [];
let ocupado = false;
let portadaVisible = true;

function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto) el.textContent = texto; // textContent: nada de lo que escriba el modelo se ejecuta como HTML
  return el;
}

// En computador el chat queda al lado de la página. En celular ocupa toda la pantalla.
function mostrarChat(abierto) {
  chat.hidden = !abierto;
  $("abrir-chat").hidden = abierto || portadaVisible;
  document.body.classList.toggle("con-chat", abierto);
  $("pagina").inert = abierto && !pantallaAncha.matches;
}
pantallaAncha.addEventListener("change", () => mostrarChat(!chat.hidden));

function resaltar(ids) {
  document.querySelectorAll(".activa").forEach((el) => el.classList.remove("activa"));
  ids.forEach((id) => $(id)?.classList.add("activa"));
}

const irA = (id) => $(id)?.scrollIntoView({ block: "center" });

function botonFuente(fuente, numero, ids) {
  const b = crear("button", "cita", String(numero));
  b.type = "button";
  b.setAttribute("aria-label", `Ver la fuente ${numero} en la página: ${fuente.titulo}`);
  b.addEventListener("click", () => {
    if (!pantallaAncha.matches) mostrarChat(false);
    resaltar(ids);
    irA(fuente.id);
  });
  return b;
}

// Cambia cada [1] del texto por un botón que lleva a esa parte de la página.
function pintarRespuesta(el, texto, fuentes) {
  const ids = fuentes.map((f) => f.id);
  el.replaceChildren();
  for (const parte of texto.split(/(\[\d+\][.,;:]?)/)) {
    const [, numero, signo] = parte.match(/^\[(\d+)\](.?)$/) ?? [];
    const fuente = fuentes[numero - 1];
    if (!fuente) { el.append(parte); continue; }
    const grupo = crear("span", "pegado"); // para que el punto final no quede solo en otra línea
    grupo.append(botonFuente(fuente, numero, ids), signo);
    el.append(grupo);
  }
}

function ocupar(si) {
  ocupado = si;
  formularios.forEach((f) => { f.querySelector("button").disabled = si; });
}

async function preguntar(texto) {
  if (ocupado || !texto) return;
  ocupar(true);
  mostrarChat(true);
  $("pregunta").focus({ preventScroll: true });

  mensajes.append(crear("p", "pregunta", texto));
  const respuesta = crear("p", "respuesta pensando", "Buscando en el currículo…");
  mensajes.append(respuesta);
  mensajes.scrollTop = mensajes.scrollHeight;

  try {
    const r = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pregunta: texto, historial: historial.slice(-6) }),
    });
    const datos = await r.json();
    if (!r.ok) throw new Error(datos.error, { cause: "servidor" });

    respuesta.classList.remove("pensando");
    pintarRespuesta(respuesta, datos.respuesta, datos.fuentes);
    resaltar(datos.fuentes.map((f) => f.id));
    if (datos.fuentes.length && pantallaAncha.matches) irA(datos.fuentes[0].id);
    historial.push(
      { rol: "visitante", texto },
      { rol: "asistente", texto: datos.respuesta.replace(/\s*\[\d+\]/g, "") }
    );
  } catch (error) {
    respuesta.className = "respuesta error";
    respuesta.textContent =
      error.cause === "servidor" ? error.message : "No se pudo conectar. Revisa tu internet y vuelve a preguntar.";
    if (!$("pregunta").value) $("pregunta").value = texto;
  } finally {
    ocupar(false);
    mensajes.scrollTop = mensajes.scrollHeight;
  }
}

formularios.forEach((formulario) =>
  formulario.addEventListener("submit", (e) => {
    e.preventDefault();
    if (ocupado) return;
    const campo = formulario.elements.pregunta;
    const texto = campo.value.trim();
    campo.value = "";
    preguntar(texto);
  })
);

document.querySelectorAll("[data-pregunta]").forEach((b) =>
  b.addEventListener("click", () => preguntar(b.textContent))
);

$("abrir-chat").addEventListener("click", () => { mostrarChat(true); $("pregunta").focus(); });

function cerrar() {
  mostrarChat(false);
  resaltar([]);
  (portadaVisible ? $("pregunta-inicio") : $("abrir-chat")).focus({ preventScroll: true });
}
$("cerrar-chat").addEventListener("click", cerrar);
chat.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(); });

// El botón flotante solo aparece cuando ya no se ve el campo de la portada.
new IntersectionObserver(([campo]) => {
  portadaVisible = campo.isIntersecting;
  $("abrir-chat").hidden = !chat.hidden || portadaVisible;
}).observe($("pregunta-inicio"));

$("imprimir").addEventListener("click", () => print());
