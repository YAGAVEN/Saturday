import { chatCompletion, SYSTEM_PROMPT } from './openai.js';
import { listEvents, createEvent, checkAvailability } from './calendar.js';

// ── Fallback: parse tool calls Mistral sometimes emits as plain text ──────────

/**
 * Mistral via Ollama occasionally returns tool calls as raw JSON text like:
 *   [{"name":"check_availability","arguments":{...}}]
 * instead of proper structured tool_calls. This detects and converts that case.
 */
function extractTextToolCalls(content) {
  if (!content) return null;
  // Match a JSON array that looks like tool call objects
  const match = content.match(/\[\s*\{[\s\S]*?"name"\s*:\s*"[\w]+"[\s\S]*?\}\s*\]/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed) || !parsed[0]?.name) return null;
    return parsed.map((tc, i) => ({
      id: `call_text_${i}`,
      type: 'function',
      function: {
        name: tc.name,
        arguments: JSON.stringify(tc.arguments ?? tc.args ?? {}),
      },
    }));
  } catch {
    return null;
  }
}

// ── Tool dispatcher ───────────────────────────────────────────────────────────

async function dispatchTool(name, args) {
  switch (name) {
    case 'list_events':
      return listEvents(args.max_results ?? 10);

    case 'create_event':
      return createEvent(
        args.summary,
        args.start_time,
        args.end_time,
        args.description ?? '',
        args.location ?? ''
      );

    case 'check_availability':
      return checkAvailability(args.start_time, args.end_time);

    default:
      return `Unknown tool: ${name}`;
  }
}

// ── Agent loop ────────────────────────────────────────────────────────────────

/**
 * Runs the agentic loop:
 *   1. Send user message to LLM
 *   2. If the LLM requests tool calls → execute them → feed results back
 *   3. Repeat until LLM returns a plain text response
 *
 * @param {string} userMessage   - Latest user input
 * @param {Array}  history       - Prior conversation messages (client-supplied)
 * @returns {Promise<{ reply: string, history: Array }>}
 */
export async function runAgent(userMessage, history = []) {
  // Build message array: system + history + new user message
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history,
    { role: 'user', content: userMessage },
  ];

  // Agentic loop (max 5 tool-call rounds to prevent infinite loops)
  for (let round = 0; round < 5; round++) {
    const completion = await chatCompletion(messages);
    const choice = completion.choices[0];
    const assistantMessage = choice.message;

    // Fallback: Mistral sometimes emits tool calls as plain text instead of
    // structured tool_calls. Detect and patch the message before continuing.
    if (!assistantMessage.tool_calls?.length && assistantMessage.content) {
      const textToolCalls = extractTextToolCalls(assistantMessage.content);
      if (textToolCalls) {
        assistantMessage.tool_calls = textToolCalls;
        assistantMessage.content = null;
        choice.finish_reason = 'tool_calls';
      }
    }

    // Always push the assistant message into the running context
    messages.push(assistantMessage);

    // No tool calls → final answer
    if (choice.finish_reason !== 'tool_calls' || !assistantMessage.tool_calls?.length) {
      return {
        reply: assistantMessage.content ?? 'I could not generate a response.',
        history: messages.slice(1), // strip the system message for client storage
      };
    }

    // Execute all requested tool calls in parallel
    const toolResults = await Promise.all(
      assistantMessage.tool_calls.map(async (tc) => {
        const args = JSON.parse(tc.function.arguments);
        console.log(`[Agent] Calling tool: ${tc.function.name}`, args);
        const result = await dispatchTool(tc.function.name, args);
        console.log(`[Agent] Tool result:`, result);
        return {
          role: 'tool',
          tool_call_id: tc.id,
          name: tc.function.name,
          content: String(result),
        };
      })
    );

    // Feed all tool results back before the next LLM call
    messages.push(...toolResults);
  }

  return {
    reply: 'I reached the maximum number of tool calls. Please try a simpler request.',
    history: messages.slice(1),
  };
}
