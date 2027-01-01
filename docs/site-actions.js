import { site, origins, hosted } from "./config.js";
import { tools, snapshot, cases } from "./core.js";
export async function settings() {
  if (hosted)
    return JSON.parse(
      localStorage.getItem("clearauth-source-" + site) ||
        '{"version":1,"revision":1,"hold":false}',
    );
  const res = await fetch("/settings", { cache: "no-store" });
  if (!res.ok) throw Error("Source unavailable");
  return res.json();
}
export function registerActions(registry) {
  for (const name of tools[site])
    registry.register({
      name,
      description:
        name.replaceAll("_", " ") +
        " for synthetic " +
        (site ? "service RX-01" : "case CA-101") +
        ". Read only.",
      effect: "read",
      ...(location.pathname.includes("/bridge/")
        ? {
            availability: "bridge",
            callerOrigins: [new URL(origins[0]).origin],
          }
        : {}),
      inputSchema: {
        type: "object",
        properties: {
          id: {
            type: "string",
            description: site ? "Service code RX-01" : "Case CA-101",
          },
        },
        required: ["id"],
        additionalProperties: false,
      },
      async execute({ id }) {
        if (site) return snapshot(site, id, await settings());
        if (!cases.some((r) => r.id === id)) throw Error("Unknown demo case");
        const r = JSON.parse(sessionStorage.getItem(id) || "{}");
        return {
          id,
          asOf: r.checked || "Unchecked",
          status: r.status || "Awaiting consent",
          missing: r.issues || [],
        };
      },
    });
}
