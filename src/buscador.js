// La "R" de RAG (Retrieval): encontrar los fragmentos que sirven para responder.

const MODELO_EMBEDDINGS = "@cf/baai/bge-m3"; // entiende español

// Los vectores del currículo se calculan una vez y quedan en memoria
// mientras Cloudflare mantenga encendida esta copia del Worker.
let indice = null;

async function vectorizar(ai, textos) {
  const { data } = await ai.run(MODELO_EMBEDDINGS, { text: textos });
  if (!Array.isArray(data) || data.length !== textos.length) throw new Error("Embeddings incompletos");
  return data;
}

// Similitud de coseno: 1 = apuntan a lo mismo, 0 = no tienen relación.
export function coseno(a, b) {
  let punto = 0, normaA = 0, normaB = 0;
  for (let i = 0; i < a.length; i++) {
    punto += a[i] * b[i];
    normaA += a[i] * a[i];
    normaB += b[i] * b[i];
  }
  return punto / (Math.sqrt(normaA * normaB) || 1);
}

const mejores = (lista, cantidad) => lista.sort((a, b) => b.puntaje - a.puntaje).slice(0, cantidad);

// Búsqueda por significado, con embeddings.
export async function buscarPorSignificado(ai, fragmentos, pregunta, cantidad = 8) {
  if (!indice) indice = await vectorizar(ai, fragmentos.map((f) => f.texto));
  const [vector] = await vectorizar(ai, [pregunta]);
  return mejores(fragmentos.map((f, i) => ({ ...f, puntaje: coseno(vector, indice[i]) })), cantidad);
}

// Búsqueda por palabras: el plan B cuando la IA no está disponible.
const COMUNES = new Set(
  "a al algo como con cual cuales cuando de del donde el ella en es esta ha han hay hizo la las le lo los me mi mis para por que quien se si sobre son su sus tiene un una unos wender y ya".split(" ")
);

export const palabras = (texto) =>
  texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length > 1 && !COMUNES.has(p))
    .map((p) => p.slice(0, 6)); // "estudió", "estudia" y "estudios" quedan iguales

export function buscarPorPalabras(fragmentos, pregunta, cantidad = 3) {
  const buscadas = [...new Set(palabras(pregunta))];
  const puntuados = fragmentos.map((f) => {
    const enTexto = new Set(palabras(f.texto));
    const enClaves = new Set(palabras(f.claves));
    const puntaje = buscadas.reduce((s, p) => s + (enTexto.has(p) ? 2 : 0) + (enClaves.has(p) ? 1 : 0), 0);
    return { ...f, puntaje };
  });
  return mejores(puntuados.filter((f) => f.puntaje > 0), cantidad);
}

export const olvidarIndice = () => { indice = null; }; // solo para las pruebas
