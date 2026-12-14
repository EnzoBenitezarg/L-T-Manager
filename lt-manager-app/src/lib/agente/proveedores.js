// Proveedor de IA del agente. Se elige por variable de entorno, en este orden:
// DeepSeek (pago y barato, ver docs/PRECIOS.md), Gemini (nivel gratis), Groq,
// OpenRouter y por último Cloudflare. La respuesta siempre es texto JSON.

import { extraerJson } from './pasos';
import { esperaPedida, ordenarModelos } from './tiempos.js';

const TIMEOUT_MS = 30000;
// Los modelos que "piensan" gastan parte de esto antes de escribir: con menos, el JSON llega cortado.
const MAX_TOKENS = 2048;

/** Todos los proveedores con clave, en orden de preferencia. */
export function proveedoresConClave() {
  return [
    process.env.DEEPSEEK_API_KEY && 'deepseek',
    process.env.GEMINI_API_KEY && 'gemini',
    process.env.GROQ_API_KEY && 'groq',
    process.env.OPENROUTER_API_KEY && 'openrouter',
    process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID && 'cloudflare',
  ].filter(Boolean);
}

export function proveedorActivo() {
  return proveedoresConClave()[0] || null;
}

/** Se agotó la cuota: el error lo dice para que la ruta avise bien y no "no disponible". */
export class SinCupo extends Error {
  constructor(detalle) {
    super(`sin cupo: ${detalle}`);
    this.name = 'SinCupo';
  }
}

function historialParaGemini(historial) {
  return historial.map((m) => ({
    role: m.de === 'usuario' ? 'user' : 'model',
    parts: [{ text: String(m.texto || '').slice(0, 300) }],
  }));
}

// Modelos que fallaron hace poco (cuota o colgados): se saltean hasta que se
// enfríen, en vez de gastar 15 segundos de espera en cada pedido.
const ENFRIANDO = new Map();

async function llamarGemini({ sistema, historial, peticion, signal }) {
  // Los modelos gratuitos cambian y se saturan: se prueban en cadena.
  const todos = [process.env.GEMINI_MODELO || 'gemini-3-flash-preview', 'gemini-flash-latest', 'gemini-3.8-flash'].filter(
    (m, i, lista) => m && lista.indexOf(m) === i
  );
  // Todos sin cupo por un buen rato (el del día): ni se intenta, se avisa al toque.
  const ahora = Date.now();
  if (todos.every((m) => ENFRIANDO.get(m) > ahora + 5 * 60 * 1000)) throw new SinCupo('gemini');
  const modelos = ordenarModelos(todos, ENFRIANDO);
  let todosSinCupo = true;

  let ultimoError = null;

  for (const modelo of modelos) {
    for (let intento = 0; intento < 2; intento += 1) {
      // El plazo total manda: mejor avisar que no se pudo que dejar esperando un minuto.
      if (signal.aborted) throw new DOMException('plazo agotado', 'AbortError');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);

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
                maxOutputTokens: MAX_TOKENS,
                responseMimeType: 'application/json',
                thinkingConfig: { thinkingLevel: 'low' },
              },
            }),
            signal: AbortSignal.any([controller.signal, signal]),
          }
        );

        if (res.ok) {
          const data = await res.json();
          const texto = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
          const u = data?.usageMetadata;
          if (texto) {
            return {
              texto,
              uso: u && {
                entrada: u.promptTokenCount || 0,
                salida: (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0),
              },
            };
          }
        }

        ultimoError = `${modelo} ${res.status}`;
        console.warn('[agente] gemini falló:', ultimoError);
        // 503 es saturación y se reintenta una vez. 404 es modelo retirado.
        if (res.status === 429) {
          // Cuota por minuto: si pide esperar poco, se espera y se reintenta el mismo.
          const cuerpo = await res.text().catch(() => '');
          const espera = esperaPedida(cuerpo);
          const cupo = /PerDay/i.test(cuerpo) ? 'por día' : /PerMinute/i.test(cuerpo) ? 'por minuto' : 'sin detalle';
          console.warn(`[agente] gemini sin cupo (${cupo}), pide esperar ${espera ?? '?'} s`);
          ENFRIANDO.set(modelo, Date.now() + (espera ?? 30) * 1000);
          if (intento === 0 && espera !== null && espera <= 6) {
            await new Promise((r) => setTimeout(r, espera * 1000 + 200));
            continue;
          }
          break;
        }
        todosSinCupo = false;
        if (res.status === 404) ENFRIANDO.set(modelo, Date.now() + 6 * 60 * 60 * 1000);
        if (res.status !== 503) break;
      } catch (error) {
        todosSinCupo = false;
        ultimoError = `${modelo} ${error?.name === 'AbortError' ? 'timeout' : error?.message}`;
        console.warn('[agente] gemini falló:', ultimoError);
        // Si tardó demasiado, insistir con el mismo modelo se come el plazo del siguiente.
        if (error?.name === 'AbortError') {
          if (!signal.aborted) ENFRIANDO.set(modelo, Date.now() + 60 * 1000);
          break;
        }
      } finally {
        clearTimeout(timer);
      }

      await new Promise((r) => setTimeout(r, 600));
    }
  }

  if (todosSinCupo && ultimoError) throw new SinCupo(ultimoError);
  throw new Error(`gemini sin respuesta: ${ultimoError}`);
}

async function llamarOpenAICompatible({ url, key, modelo, sistema, historial, peticion, signal, extra = {} }) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ...extra,
      model: modelo,
      temperature: 0.2,
      max_tokens: MAX_TOKENS,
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
  const u = data?.usage;
  return {
    texto: data?.choices?.[0]?.message?.content || '',
    uso: u && { entrada: u.prompt_tokens || 0, salida: u.completion_tokens || 0 },
  };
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
        max_tokens: MAX_TOKENS,
        temperature: 0.3,
      }),
      signal,
    }
  );

  if (!res.ok) throw new Error(`cloudflare ${res.status}`);

  const data = await res.json();
  const texto = data?.result?.response ?? data?.response ?? '';
  return { texto: typeof texto === 'string' ? texto : JSON.stringify(texto) };
}

async function llamarUno(proveedor, base) {
  if (proveedor === 'deepseek') {
    return llamarOpenAICompatible({
      ...base,
      url: 'https://api.deepseek.com/chat/completions',
      key: process.env.DEEPSEEK_API_KEY,
      modelo: process.env.DEEPSEEK_MODELO || 'deepseek-flash',
      // Viene con "pensar" prendido: gasta tokens de salida y tarda más.
      extra: { thinking: { type: 'disabled' } },
    });
  }
  if (proveedor === 'gemini') return llamarGemini(base);
  if (proveedor === 'groq') {
    return llamarOpenAICompatible({
      ...base,
      url: 'https://api.groq.com/openai/v1/chat/completions',
      key: process.env.GROQ_API_KEY,
      modelo: process.env.GROQ_MODELO || 'llama-3.3-70b-versatile',
    });
  }
  if (proveedor === 'openrouter') {
    return llamarOpenAICompatible({
      ...base,
      url: 'https://openrouter.ai/api/v1/chat/completions',
      key: process.env.OPENROUTER_API_KEY,
      modelo: process.env.OPENROUTER_MODELO || 'meta-llama/llama-3.3-70b-instruct:free',
    });
  }
  return llamarCloudflare(base);
}

// Prueba los proveedores con clave en orden: si uno se quedó sin cupo o falla,
// sigue el próximo mientras quede tiempo.
export async function llamarModelo({ sistema, historial = [], peticion }) {
  const proveedores = proveedoresConClave();
  if (!proveedores.length) throw new Error('sin_proveedor');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const base = { sistema, historial, peticion, signal: controller.signal };
  let ultimo = null;

  try {
    for (const proveedor of proveedores) {
      if (controller.signal.aborted) break;
      try {
        return { ...(await llamarUno(proveedor, base)), proveedor };
      } catch (error) {
        ultimo = error;
        console.warn('[agente] proveedor sin respuesta:', proveedor, error?.message);
      }
    }
    throw ultimo || new DOMException('plazo agotado', 'AbortError');
  } finally {
    clearTimeout(timeout);
  }
}

// Pide un objeto JSON al proveedor activo. Devuelve null si no se pudo interpretar.
export async function pedirJson({ sistema, peticion }) {
  const { texto } = await llamarModelo({ sistema, peticion });
  return extraerJson(texto);
}
