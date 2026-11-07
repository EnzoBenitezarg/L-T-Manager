// Proveedor de IA del agente. Se elige por variable de entorno, en este orden:
// Gemini (gratis y el que mejor sigue instrucciones), Groq, OpenRouter y por
// último Cloudflare. La respuesta siempre es texto JSON.

const TIMEOUT_MS = 30000;

export function proveedorActivo() {
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.GROQ_API_KEY) return 'groq';
  if (process.env.OPENROUTER_API_KEY) return 'openrouter';
  if (process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID) return 'cloudflare';
  return null;
}

function historialParaGemini(historial) {
  return historial.map((m) => ({
    role: m.de === 'usuario' ? 'user' : 'model',
    parts: [{ text: String(m.texto || '').slice(0, 300) }],
  }));
}

async function llamarGemini({ sistema, historial, peticion }) {
  // Los modelos gratuitos cambian y se saturan: se prueban en cadena.
  const modelos = [
    process.env.GEMINI_MODELO || 'gemini-3-flash-preview',
    'gemini-flash-latest',
    'gemini-3.8-flash',
  ].filter((m, i, lista) => m && lista.indexOf(m) === i);

  let ultimoError = null;

  for (const modelo of modelos) {
    for (let intento = 0; intento < 2; intento += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);

      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': process.env.GEMINI_API_KEY,
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: sistema }] },
              contents: [
                ...historialParaGemini(historial),
                { role: 'user', parts: [{ text: peticion }] },
              ],
              generationConfig: {
                temperature: 0.2,
                maxOutputTokens: 900,
                responseMimeType: 'application/json',
              },
            }),
            signal: controller.signal,
          }
        );

        if (res.ok) {
          const data = await res.json();
          const texto = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
          if (texto) return texto;
        }

        ultimoError = `${modelo} ${res.status}`;
        // 404 es modelo retirado: no insistir. 429/503 se reintentan una vez.
        if (res.status === 404) break;
        if (res.status !== 429 && res.status !== 503) break;
      } catch (error) {
        ultimoError = `${modelo} ${error?.name === 'AbortError' ? 'timeout' : error?.message}`;
      } finally {
        clearTimeout(timer);
      }

      await new Promise((r) => setTimeout(r, 600));
    }
  }

  throw new Error(`gemini sin respuesta: ${ultimoError}`);
}

async function llamarOpenAICompatible({ url, key, modelo, sistema, historial, peticion, signal }) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: modelo,
      temperature: 0.2,
      max_tokens: 900,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: sistema },
        ...historial.map((m) => ({
          role: m.de === 'usuario' ? 'user' : 'assistant',
          content: String(m.texto || '').slice(0, 300),
        })),
        { role: 'user', content: peticion },
      ],
    }),
    signal,
  });

  if (!res.ok) {
    const detalle = await res.text().catch(() => '');
    throw new Error(`modelo ${res.status}: ${detalle.slice(0, 200)}`);
  }

  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

async function llamarCloudflare({ sistema, historial, peticion, signal }) {
  const cuenta = process.env.CLOUDFLARE_ACCOUNT_ID;
  const modelo = process.env.CLOUDFLARE_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${cuenta}/ai/run/${modelo}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: sistema },
          ...historial.map((m) => ({
            role: m.de === 'usuario' ? 'user' : 'assistant',
            content: String(m.texto || '').slice(0, 300),
          })),
          { role: 'user', content: peticion },
        ],
        max_tokens: 900,
        temperature: 0.3,
      }),
      signal,
    }
  );

  if (!res.ok) throw new Error(`cloudflare ${res.status}`);

  const data = await res.json();
  const texto = data?.result?.response ?? data?.response ?? '';
  return typeof texto === 'string' ? texto : JSON.stringify(texto);
}

export async function llamarModelo({ sistema, historial = [], peticion }) {
  const proveedor = proveedorActivo();
  if (!proveedor) throw new Error('sin_proveedor');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const base = { sistema, historial, peticion, signal: controller.signal };

    if (proveedor === 'gemini') return { texto: await llamarGemini(base), proveedor };

    if (proveedor === 'groq') {
      const texto = await llamarOpenAICompatible({
        ...base,
        url: 'https://api.groq.com/openai/v1/chat/completions',
        key: process.env.GROQ_API_KEY,
        modelo: process.env.GROQ_MODELO || 'llama-3.3-70b-versatile',
      });
      return { texto, proveedor };
    }

    if (proveedor === 'openrouter') {
      const texto = await llamarOpenAICompatible({
        ...base,
        url: 'https://openrouter.ai/api/v1/chat/completions',
        key: process.env.OPENROUTER_API_KEY,
        modelo: process.env.OPENROUTER_MODELO || 'meta-llama/llama-3.3-70b-instruct:free',
      });
      return { texto, proveedor };
    }

    return { texto: await llamarCloudflare(base), proveedor };
  } finally {
    clearTimeout(timeout);
  }
}
