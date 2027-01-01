import { getLlama, LlamaChatSession } from "node-llama-cpp";
let ready,
  queue = Promise.resolve();
async function load() {
  const llama = await getLlama({ gpu: false, build: "never" });
  const model = await llama.loadModel({ modelPath: "models/qwen.gguf" });
  const ctx = await model.createContext({ contextSize: 2048, threads: 4 });
  return { llama, ctx };
}
export function infer(prompt, options) {
  const task = queue.then(async () => {
    const { llama, ctx } = await (ready ??= load());
    const sequence = ctx.getSequence();
    try {
      const session = new LlamaChatSession({
        contextSequence: sequence,
        systemPrompt:
          "You are a concise synthetic administrative assistant. Only use provided facts. Never decide coverage.",
      });
      const grammar = options
        ? await llama.createGrammarForJsonSchema({
            type: "object",
            properties: { action: { enum: options } },
            required: ["action"],
          })
        : undefined;
      const response = await session.prompt(prompt.slice(-2600), {
        grammar,
        maxTokens: options ? 65 : 84,
        temperature: 0,
        repeatPenalty: { lastTokens: 32, penalty: 1.08 },
      });
      return options ? JSON.parse(response).action : response.trim();
    } finally {
      sequence.dispose();
    }
  });
  queue = task.catch(() => {});
  return task;
}

import { docs } from "./web/core.js";
function grounded(raw) {
  try {
    const obj = JSON.parse(raw),
      v = obj.result ?? obj;
    if (v.source?.network) {
      const text =
        v.text || v.answer || v.message?.text || v.message || v.content;
      if (typeof text === "string") return v.source.network + " · " + text;
    }
    if (v.required)
      return (
        v.code +
        " · Policy v" +
        v.version +
        " requires " +
        v.required.map((k) => docs[k]).join(", ") +
        "."
      );
    if ("stock" in v)
      return (
        v.code +
        " · " +
        (v.listed ? "Listed" : "Outside formulary") +
        ". Available units: " +
        v.stock +
        "."
      );
    if (v.status)
      return (
        v.id +
        " · " +
        v.status +
        (v.missing?.length ? " · Needs " + v.missing.join(", ") : "") +
        " · " +
        v.asOf
      );
    return JSON.stringify(v).slice(0, 900);
  } catch {
    return raw.slice(0, 900);
  }
}
export async function chat({ messages, tools = [] }, res) {
  const question = String(
    messages.findLast((m) => m.role === "user")?.content || "",
  ).slice(-420);
  const last = messages.at(-1),
    id = (question.match(/(?:RX-0[1-4]|CA-10[1-4])/i)?.[0] || "").toUpperCase();
  let delta;
  if (last.role !== "tool" && /(?:CA|RX)-[0-9]+/i.test(question) && !id) {
    delta = {
      content:
        "Use synthetic case CA-101 through CA-104 or service RX-01 through RX-04.",
    };
  } else if (last.role !== "tool" && tools.length) {
    const funcs = tools
      .map((t) => t.function)
      .filter((f) => f?.name !== "render_cruse");
    const names = funcs.map((f) => f.name);
    const local = names.filter((n) => n.startsWith("website_"));
    const requested = names.find(
      (n) =>
        ["policylens", "pharmalink"].includes(n) &&
        new RegExp("ask " + n, "i").test(question),
    );
    const choices = requested ? [requested] : local.length ? local : names;
    const chosen = await infer(
      "Select one available action for " +
        question +
        " Options: " +
        choices.join(", "),
      choices,
    );
    const f = funcs.find((x) => x.name === chosen);
    const args = Object.fromEntries(
      Object.keys(f.parameters?.properties || {})
        .filter((k) => ["id", "request", "message", "query"].includes(k))
        .map((k) => [
          k,
          k === "id"
            ? (chosen.includes("packet") || chosen.includes("gaps")
                ? "CA-10"
                : "RX-0") + (id.slice(-1) || "1")
            : requested
              ? "Read service RX-0" + (id.slice(-1) || "1")
              : question,
        ]),
    );
    delta = {
      tool_calls: [
        {
          index: 0,
          id: "call_" + Date.now(),
          type: "function",
          function: { name: f.name, arguments: JSON.stringify(args) },
        },
      ],
    };
  } else {
    const facts = String(last.content || "");
    delta = {
      content:
        last.role === "tool"
          ? grounded(facts)
          : "Choose a case or request a specific document.",
    };
  }
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-store",
  });
  for (const [part, finish] of [
    [delta, null],
    [{}, delta.content ? "stop" : "tool_calls"],
  ])
    res.write(
      "data: " +
        JSON.stringify({
          choices: [{ index: 0, delta: part, finish_reason: finish }],
        }) +
        "\n\n",
    );
  res.end("data: [DONE]\n\n");
}
