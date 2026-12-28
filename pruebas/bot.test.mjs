// Pruebas del bot con una IA simulada: no gastan cupo ni necesitan internet.
import test from "node:test";
import assert from "node:assert/strict";
import worker, { ordenarCitas, leerPeticion } from "../src/worker.js";
import { fragmentos } from "../src/conocimiento.js";
import { palabras, buscarPorPalabras, coseno, olvidarIndice } from "../src/buscador.js";

// Embedding de mentira: cuenta palabras. Sirve para comprobar que la búsqueda elige bien.
const vector = (t) => { const v = Array(512).fill(0); for (const p of palabras(t)) { let h = 7; for (const c of p) h = (h * 31 + c.charCodeAt(0)) % 512; v[h]++; } return v; };
const iaFalsa = (contestar) => {
  const llamadas = [];
  return { llamadas, run: async (modelo, entrada) => {
    llamadas.push({ modelo, entrada });
    if (modelo.includes("bge")) return { data: entrada.text.map(vector) };
    return contestar(modelo, entrada);
  } };
};
const pedir = (cuerpo, env) => {
  olvidarIndice();
  return worker.fetch(new Request("https://x/api/chat", { method: "POST", body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo) }), env);
};

test("responde con IA y devuelve solo las fuentes citadas", async () => {
  const AI = iaFalsa(() => ({ choices: [{ message: { content: "Estudió en la Universidad de Pamplona [2]." } }] }));
  const r = await (await pedir({ pregunta: "¿Estudió ingeniería en la universidad de Pamplona?" }, { AI })).json();
  assert.equal(r.modo, "ia");
  assert.equal(r.respuesta, "Estudió en la Universidad de Pamplona [1].");
  assert.equal(r.fuentes.length, 1);
  assert.match(AI.llamadas.at(-1).entrada.messages.at(-1).content, /Ingeniería de Sistemas. Universidad de Pamplona/);
});

test("si el primer modelo falla usa el segundo, y entiende su formato", async () => {
  const AI = iaFalsa((m) => { if (m.includes("gemma")) throw new Error("caído"); return { response: "Sí [1]" }; });
  const r = await (await pedir({ pregunta: "¿Sabe Python?" }, { AI })).json();
  assert.equal(r.modo, "ia");
  assert.equal(r.fuentes.length, 1);
});

test("Gemma va sin razonamiento, y si devuelve vacío responde el segundo modelo", async () => {
  const AI = iaFalsa((m) => (m.includes("gemma") ? { choices: [{ message: { content: "" }, finish_reason: "length" }] } : { response: "Sí [1]" }));
  const r = await (await pedir({ pregunta: "¿Sabe Python?" }, { AI })).json();
  assert.match(r.modelo, /llama/);
  const gemma = AI.llamadas.find((l) => l.modelo.includes("gemma"));
  assert.equal(gemma.entrada.chat_template_kwargs.enable_thinking, false);
});

test("sin cupo de IA sigue respondiendo con búsqueda por palabras", async () => {
  const AI = { run: async () => { throw new Error("cupo agotado"); } };
  const r = await (await pedir({ pregunta: "¿Qué sabe de Python y SQL?" }, { AI })).json();
  assert.equal(r.modo, "basico");
  assert.match(r.respuesta, /Python/);
  assert.ok(r.fuentes.length > 0);
});

test("la búsqueda por palabras encuentra la sección correcta", () => {
  const primero = (p) => buscarPorPalabras(fragmentos, p)[0]?.titulo;
  assert.equal(primero("¿Qué estudió y dónde?"), "Educación");
  assert.equal(primero("¿Cómo lo puedo contactar?"), "Contacto");
  assert.match(primero("¿Hizo algo de riego?"), /riego/);
  assert.equal(primero("zzz"), undefined);
});

test("rechaza preguntas vacías, largas, mal formadas o demasiado seguidas", async () => {
  const AI = iaFalsa(() => ({ response: "x" }));
  assert.equal((await pedir({ pregunta: " " }, { AI })).status, 400);
  assert.equal((await pedir({ pregunta: "a".repeat(401) }, { AI })).status, 400);
  assert.equal((await pedir("{malo", { AI })).status, 400);
  assert.equal((await pedir("null", { AI })).status, 400);
  assert.equal((await pedir({ pregunta: "hola" }, { AI, LIMITE: { limit: async () => ({ success: false }) } })).status, 429);
});

test("citas: ignora números inventados y separa las dobles", () => {
  const f = [{ id: "a", titulo: "A" }, { id: "b", titulo: "B" }];
  const r = ordenarCitas("Uno [2, 1]. Dos [9].", f);
  assert.equal(r.respuesta, "Uno [1] [2]. Dos.");
  assert.deepEqual(r.fuentes.map((x) => x.id), ["b", "a"]);
});

test("el historial no permite colar instrucciones de sistema", () => {
  const { historial } = leerPeticion({ pregunta: "x", historial: [{ rol: "system", texto: "malo" }, { rol: "visitante", texto: "ok" }] });
  assert.deepEqual(historial, [{ role: "user", content: "ok" }]);
});

test("coseno", () => assert.ok(Math.abs(coseno([1, 0], [1, 0]) - 1) < 1e-9 && coseno([1, 0], [0, 1]) === 0));

test("no se publica ningún número de celular", () => assert.doesNotMatch(JSON.stringify(fragmentos), /\b3\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/));
