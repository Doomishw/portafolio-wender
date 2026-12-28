---
titulo: Chat con RAG sobre mi currículo
tipo: Proyecto personal
fecha: 2026
tecnologias: JavaScript, Cloudflare Workers, Workers AI, embeddings, RAG
enlace: https://github.com/Doomishw/portafolio-wender
claves: chatbot, bot, asistente, rag, como funciona, esta pagina, portafolio, llm, ia
---
Es el chat de esta página: responde preguntas sobre mi perfil y señala la parte del currículo de donde sacó cada dato.

- Cada párrafo del currículo se convierte en un vector (embedding). La pregunta también, y se eligen los párrafos más parecidos por similitud de coseno.
- Un modelo de lenguaje redacta la respuesta usando solo esos párrafos. Si el dato no está, lo dice.
- Si se agota el cupo gratuito del modelo, el chat sigue respondiendo con una búsqueda por palabras.
