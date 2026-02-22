import OpenAI from 'openai';

// Ollama runs locally and exposes an OpenAI-compatible API on port 11434
const client = new OpenAI({
  apiKey: 'ollama',                              // Ollama doesn't validate the key
  baseURL: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434/v1',
});

const MODEL = process.env.OLLAMA_MODEL ?? 'llama3.2';

// ── Tool definitions (OpenAI function-calling format) ─────────────────────────

const tools = [
  {
    type: 'function',
    function: {
      name: 'list_events',
      description: "List upcoming events from the user's Google Calendar.",
      parameters: {
        type: 'object',
        properties: {
          max_results: {
            type: 'integer',
            description: 'Maximum number of events to return. Defaults to 10.',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_event',
      description: "Create a new event on the user's Google Calendar.",
      parameters: {
        type: 'object',
        properties: {
          summary: { type: 'string', description: 'Title of the event.' },
          start_time: { type: 'string', description: 'Start datetime in ISO 8601 format (e.g. 2024-08-01T10:00:00+05:30).' },
          end_time: { type: 'string', description: 'End datetime in ISO 8601 format.' },
          description: { type: 'string', description: 'Optional description of the event.' },
          location: { type: 'string', description: 'Optional location of the event.' },
        },
        required: ['summary', 'start_time', 'end_time'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_availability',
      description: 'Check whether the user is free or busy during a time range.',
      parameters: {
        type: 'object',
        properties: {
          start_time: { type: 'string', description: 'Start of the time range in ISO 8601 format.' },
          end_time: { type: 'string', description: 'End of the time range in ISO 8601 format.' },
        },
        required: ['start_time', 'end_time'],
      },
    },
  },
];

// ── System prompt ─────────────────────────────────────────────────────────────

const now = new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Kolkata' });

const SYSTEM_PROMPT = `You are an AI calendar agent. You MUST use the provided tools to interact with Google Calendar. Never describe what you would do — always call the tool directly.

Today is ${now}. Always use timezone Asia/Kolkata (IST, UTC+05:30) for all times. Resolve relative days like "Monday", "tomorrow", "next Friday" using today's date.

STRICT RULES — follow these exactly:
1. When asked to CREATE an event: call check_availability first for that time slot, then immediately call create_event if the user is free. Do NOT ask for confirmation. Do NOT narrate steps.
2. When asked to LIST events: call list_events immediately.
3. When asked to CHECK availability: call check_availability immediately.
4. NEVER output JSON tool call syntax as plain text. ALWAYS use the function call mechanism.
5. After all tool calls are done, give a SHORT friendly summary of what happened.

Example of WRONG behaviour: writing [{"name":"create_event","arguments":{...}}] as text.
Example of CORRECT behaviour: actually invoking the create_event function tool.`;

// ── Chat completion wrapper ───────────────────────────────────────────────────

/**
 * Calls the local Ollama model via its OpenAI-compatible API.
 * Messages are already in OpenAI format — no conversion needed.
 * @param {Array} messages - Full conversation history (OpenAI format)
 * @returns {Promise<{ choices: Array }>}
 */
export async function chatCompletion(messages) {
  return client.chat.completions.create({
    model: MODEL,
    messages,
    tools,
    tool_choice: 'auto',
    temperature: 0.3,
  });
}

export { SYSTEM_PROMPT };
