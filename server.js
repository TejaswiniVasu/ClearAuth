import { origins } from "./build.js";

import { chat } from "./model.js";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

for (const [site, origin] of origins.entries()) {
  const state = { version: 1, revision: 1, hold: false };
  const root = path.resolve("dist", new URL(origins[0]).port, String(site));
  http
    .createServer(async (req, res) => {
      try {
        if (req.headers.host !== new URL(origin).host)
          throw Error("Host refused");
        const route = new URL(req.url, origin).pathname;
        if (site && route === "/settings" && req.method === "GET") {
          res.setHeader("Content-Type", "application/json");
          return res.end(JSON.stringify(state));
        }
        if (req.method === "POST") {
          if (
            req.headers.origin !== origin ||
            !req.headers["content-type"]?.includes("application/json")
          )
            throw Error("Local origin required");
          let raw = "";
          for await (const part of req) {
            raw += part;
            if (raw.length > 120000) throw Error("Too large");
          }
          const body = JSON.parse(raw);
          if (route === "/settings" && site) {
            if (site === 1 && [1, 2].includes(body.version))
              state.version = body.version;
            else if (site === 2 && typeof body.hold === "boolean")
              state.hold = body.hold;
            else throw Error("Invalid update");
            state.revision++;
            return res.end(JSON.stringify(state));
          }
          if (route === "/v1/chat/completions") return await chat(body, res);
          throw Error("Unknown action");
        }
        res.setHeader("Access-Control-Allow-Origin", "*");
        const file = path.resolve(
          root,
          "." + (route === "/" ? "/index.html" : decodeURIComponent(route)),
        );
        if (
          !file.startsWith(root + path.sep) ||
          !fs.existsSync(file) ||
          !fs.statSync(file).isFile()
        ) {
          res.writeHead(404);
          return res.end("Missing");
        }
        res.setHeader(
          "Content-Type",
          {
            ".html": "text/html",
            ".js": "text/javascript",
            ".mjs": "text/javascript",
            ".woff2": "font/woff2",
            ".json": "application/json",
            ".css": "text/css",
          }[path.extname(file)] + "; charset=utf-8",
        );
        res.setHeader("Cache-Control", "no-store");
        fs.createReadStream(file).pipe(res);
      } catch (e) {
        console.error(e.message);
        if (!res.headersSent) res.writeHead(400);
        res.end("Local request failed");
      }
    })
    .listen(Number(new URL(origin).port), "127.0.0.1", () =>
      console.log(origin),
    );
}
