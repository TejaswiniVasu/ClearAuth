import fs from "node:fs";
import { roles, agents, tools } from "./web/core.js";
const hosted = process.argv.includes("--public"),
  port = Number(process.env.CLEARAUTH_PORT || 6130);
const base = "https://tejaswinivasu.github.io/ClearAuth";
export const origins = hosted
  ? [base, base + "/policylens", base + "/pharmalink"]
  : roles.map((_, i) => "http://127.0.0.1:" + (port + i));
for (const [site, brand] of roles.entries()) {
  const dir = hosted
      ? ["docs/", "docs/policylens/", "docs/pharmalink/"][site]
      : "dist/" + port + "/" + site + "/",
    name = brand.toLowerCase(),
    front_man = agents[site][0],
    names = tools[site],
    partners = site
      ? []
      : origins.slice(1).map((o, i) => o + "/" + roles[i + 1].toLowerCase());
  const write = (p, v) =>
    fs.writeFileSync(
      dir + p,
      typeof v === "string" ? v : JSON.stringify(v, null, 2),
    );
  fs.mkdirSync(dir + "bridge", { recursive: true });
  for (const [a, b] of [
    ["web", ""],
    ["vendor/runtime", "runtime"],
    ["vendor/action-bridge.html", "bridge/action-bridge.html"],
    ["node_modules/lucide/dist/umd/lucide.min.js", "icons.js"],
    [
      "node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
      "font.woff2",
    ],
    ["node_modules/lucide/LICENSE", "ICON-LICENSE"],
    ["node_modules/@fontsource-variable/manrope/LICENSE", "FONT-LICENSE"],
  ])
    fs.cpSync(a, dir + b, { recursive: true });
  write(
    "config.js",
    `export const site=` +
      site +
      ",origins=" +
      JSON.stringify(origins) +
      ",hosted=" +
      hosted,
  );
  const description = [
      "Prepare synthetic prior authorization packets for staff review.",
      "Read versioned administrative document requirements.",
      "Read simulated formulary listing and availability.",
    ][site],
    sample_queries = [
      ["Inspect packet CA-101", "List gaps CA-101"],
      ["Read policy RX-01", "List requirements RX-01"],
      ["Check supply RX-01", "Check formulary RX-01"],
    ][site],
    metadata = { description, sample_queries };
  write("agent-manifest.json", {
    brand,
    networks: [
      {
        name,
        front_man,
        hocon: "./" + name + ".network.json",
        ...metadata,
        tags: ["agentified-website"],
      },
    ],
    llm_router: hosted
      ? {
          base_url: "https://openrouter.ai/api/v1",
          byok_router: "https://openrouter.ai/api/v1",
          mock: false,
        }
      : {
          base_url: origins[site] + "/v1",
          publisher_funded: true,
          mock: false,
        },
    allowed_peers: [
      ...(hosted && !site ? ["https://montbaga.github.io"] : []),
      ...new Set(
        (site ? [origins[0]] : origins.slice(1)).map((u) => new URL(u).origin),
      ),
    ],
    peer_policy: { mode: "closed", deny_origins: [] },
    actions: {
      version: 1,
      module: "./site-actions.js",
      bridge: "./bridge/action-bridge.html",
      agentTools: names,
    },
    theme: { primary: "#3454bf" },
  });
  write("bridge/agent-manifest.json", {
    networks: [{ name }],
    actions: { version: 1, module: "../site-actions.js" },
  });
  write("links.json", { version: 1, networks: { [name]: {} } });
  write(name + ".network.json", {
    metadata,
    llm_config: {
      model_name: hosted ? "openrouter/free" : "qwen2.5-0.5b-instruct",
    },
    max_steps: 9,
    link_labels: {
      ...Object.fromEntries(partners.map((p, i) => [p, roles[i + 1]])),
      ...(hosted && !site
        ? {
            "https://montbaga.github.io/agent-customs/agent_customs":
              "Agent Customs",
          }
        : {}),
    },
    tools: agents[site]
      .map((agent, i) => ({
        name: agent,
        function: {
          description: i
            ? names[i].replaceAll("_", " ") + " for the requested case"
            : description,
          parameters: {
            type: "object",
            properties: {
              request: { type: "string", description: "Case and question" },
            },
            required: ["request"],
          },
        },
        instructions:
          "You are the " +
          agent +
          ". Use read-only tools for synthetic records. Never give medical advice or approve a request. Only contact a peer if explicitly requested. Only use RX codes with the payer and pharmacy. Never send case data to Agent Customs. Use Agent Customs only on explicit inspection request and only for the public network URL.",
        tools: names
          .map((n) => "website_" + n)
          .concat(
            partners,
            hosted && !site
              ? ["https://montbaga.github.io/agent-customs/agent_customs"]
              : [],
          ),
      }))
      .concat(
        names.map((n) => ({ name: "website_" + n, toolbox: "website_" + n })),
      ),
  });
}

if (hosted) fs.writeFileSync("docs/.nojekyll", "");
