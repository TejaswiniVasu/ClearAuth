import {
  roles,
  cases,
  docs,
  tools,
  snapshot,
  evaluate,
  packet,
} from "./core.js";
import { site, origins, hosted } from "./config.js";
import { settings } from "./site-actions.js";
import { guide, phrases } from "./languages.js";
import { boot } from "./runtime/index.js";
import { ActionBridgeClient } from "./runtime/action-transport.js";
const $ = (s) => document.querySelector(s),
  main = $("#workspace"),
  modal = $("#modal");
const icon = (n) => '<i data-lucide="' + n + '"></i>',
  button = (a, t, i = "", c = "") =>
    '<button data-act="' +
    a +
    '" class="' +
    c +
    '">' +
    (i ? icon(i) : "") +
    t +
    "</button>",
  tag = (x, c = "") => '<span class="tag ' + c + '">' + x + "</span>";
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const icons = () => lucide.createIcons(),
  now = () => new Date().toISOString(),
  date = (x) => new Date(x).toLocaleTimeString("en-GB");
let selected = 0,
  busy = false,
  lang = 0,
  config,
  toastTimer,
  step = 0;
const current = () => cases[selected];
const fresh = (r) => ({
  attached: [...r.docs],
  events: [],
  consent: false,
  status: "Not checked",
});
const states = cases.map(
  (r) => JSON.parse(sessionStorage.getItem(r.id) || "null") || fresh(r),
);
const state = () => states[selected];
function save() {
  sessionStorage.setItem(current().id, JSON.stringify(state()));
}
function log(title, detail) {
  const r = state();
  r.events.push({
    at: now(),
    title,
    detail,
    stage: r.status,
    documents: [...r.attached],
    policy: r.policy?.revision,
    supply: r.supply?.revision,
  });
  save();
}
function toast(text) {
  const o = $("output");
  o.textContent = text;
  o.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (o.hidden = true), 3800);
}
function dialog(title, body, action, label) {
  modal.innerHTML =
    "<h2>" +
    title +
    '</h2><div class="panel">' +
    body +
    '</div><div class="cluster actions">' +
    button("cancel", "Close") +
    (action ? button(action, label, "", "primary") : "") +
    "</div>";
  icons();
  if (!modal.open) modal.showModal();
}
function download(name, obj) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }),
  );
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
document.body.dataset.site = site;
document.title = roles[site] + " • ClearAuth";
$("nav").innerHTML = roles
  .map(
    (n, i) =>
      '<a href="' +
      origins[i] +
      '/" class="' +
      (i === site ? "active" : "") +
      '" ' +
      (i === site ? "" : 'target="_blank" rel="noopener"') +
      ">" +
      icon(["stethoscope", "shield-check", "pill"][i]) +
      n +
      "</a>",
  )
  .join("");
const wave =
  '<svg class="wave" viewBox="0 0 720 210" preserveAspectRatio="none" fill="none">' +
  Array.from(
    { length: 38 },
    (_, i) =>
      '<path d="M0 ' +
      (236 + i) +
      " C240 " +
      (205 - i * 6) +
      " 366 " +
      (386 - i * 4) +
      " 510 " +
      (121 - i * 2) +
      " S710 " +
      (85 + i * 5) +
      " 770 " +
      (36 + i * 3) +
      '" stroke="#a4ffe1" stroke-opacity=".29" stroke-width="1.1"/>',
  ).join("") +
  "</svg>";
function hero() {
  return (
    '<section class="hero">' +
    wave +
    '<div class="line"><span class="eyebrow">' +
    roles[site] +
    " &nbsp; / &nbsp; " +
    ["Clinic", "Payer", "Pharmacy"][site] +
    "</span>" +
    tag("Synthetic data only") +
    '</div><div class="line"><div><h1>' +
    ["Prior authorization", "Policy studio", "Supply monitor"][site] +
    "</h1><p>" +
    [
      "Check what’s missing before a request leaves the clinic.",
      "Publish a change and watch active clinic packets update.",
      "Track formulary exceptions and simulate a shortage.",
    ][site] +
    "</p></div>" +
    button(
      "tour",
      site ? "Walkthrough" : guided ? "Close tour" : "Start no-key tour",
      "circle-play",
    ) +
    "</div></section>"
  );
}
function queue() {
  return (
    '<section class="card"><div class="line"><h2>' +
    (site ? "Services" : "Work queue") +
    "</h2>" +
    tag("04") +
    "</div><br>" +
    cases
      .map((r, i) =>
        button(
          "select:" + i,
          '<span class="avatar">' +
            (site
              ? "0" + (i + 1)
              : r.person
                  .split(" ")
                  .map((p) => p[0])
                  .join("")) +
            "</span><div>" +
            (site ? r.item : r.person) +
            "<small>" +
            (site ? r.code : r.id + " · " + states[i].status) +
            "</small></div><span>" +
            icon("chevron-right") +
            "</span>",
          "",
          "queue " + (selected === i ? "active" : ""),
        ),
      )
      .join("") +
    "</section>"
  );
}
const row = (label, value) =>
  '<div class="line row"><span>' + label + "</span>" + value + "</div>";
function partner() {
  const c = current(),
    p = snapshot(site, c.code, config);
  const details =
    site === 1
      ? p.required.map((k) => row(docs[k], tag("Required"))).join("")
      : row(
          "Formulary",
          tag(p.listed ? "Listed" : "Exception", p.listed ? "" : "warn"),
        ) + row("Available units", tag(p.stock, p.stock ? "" : "bad"));
  const toggle =
    site === 1
      ? p.version === 1
        ? "Publish version 2"
        : "Restore version 1"
      : config.hold
        ? "Restore inventory"
        : "Simulate shortage";
  return (
    '<section class="card"><div class="line"><div class="eyebrow">' +
    c.code +
    "</div>" +
    tag("Revision " + p.revision) +
    '</div><h2 class="big">' +
    c.item +
    "</h2><p>" +
    (site === 1
      ? "Plan North · Policy v" + p.version
      : "West branch · Demo inventory") +
    "</p>" +
    details +
    '<div class="panel">' +
    (site === 1
      ? "Version 2 adds a provider attestation for every service."
      : "A simulated shortage sets available inventory to zero for every service.") +
    "</div>" +
    button("publish", toggle, "refresh-cw", "primary full") +
    '</section><section class="card"><h2>Source boundary</h2><p>CareDesk checks this site by service code. No patient name, visit notes or staff decisions are transmitted.</p>' +
    row("Network", roles[site]) +
    row("Access", tag("Read only")) +
    row("Actions", "2") +
    "</section>"
  );
}
function event(title, msg, done = true) {
  return (
    '<div class="event">' +
    icon(done ? "circle-check" : "circle-dashed") +
    "<h3>" +
    esc(title) +
    "</h3><small>" +
    esc(msg) +
    "</small></div>"
  );
}
function clinic() {
  const c = current(),
    r = state(),
    p = r.policy,
    s = r.supply,
    required = p?.required || ["order"],
    count = required.filter((k) => r.attached.includes(k)).length;
  const list = required
    .map((k) =>
      row(
        '<span class="cluster">' + icon("file-text") + docs[k] + "</span>",
        r.attached.includes(k)
          ? tag("Attached")
          : button("add:" + k, "Add record", "plus"),
      ),
    )
    .join("");
  const allow = button("consent", "Review & connect", "link", "primary full");
  const ready = r.status === "Ready" || r.status === "Reviewed";
  const actions = !r.consent
    ? allow
    : button("check", "Recheck", "refresh-cw") +
      (ready
        ? button(
            r.review ? "export" : "review",
            r.review ? "Export packet" : "Staff review",
            r.review ? "download" : "clipboard-check",
            "primary",
          )
        : "") +
      button("revoke", "Disconnect", "unlink");
  const timeline =
    event("Order received", c.id + " · " + c.code) +
    event(
      "Patient consent",
      r.consent ? "Simulated · service code only" : "Required before lookup",
      r.consent,
    ) +
    event(
      "Partner checks",
      p
        ? "Policy v" + p.version + " · " + s.stock + " units"
        : "Payer and pharmacy",
      !!p,
    ) +
    event(
      "Document review",
      ready ? "Requirements met" : "Check outstanding items",
      ready,
    ) +
    event(
      "Staff sign-off",
      r.review ? date(r.review) : "Awaiting review",
      !!r.review,
    );
  return `<div class="stack"><section class="card"><div class="line"><div class="eyebrow">Request / ${c.id}</div>${tag(r.status, r.issues?.length ? "warn" : "")}</div><h2 class="big">${c.person}</h2><p>${c.item} &nbsp; · &nbsp; ${c.code} &nbsp; · &nbsp; Plan North</p>
 <div class="panel"><div class="line"><h3>Packet readiness</h3><b>${p ? count + " / " + required.length : "—"}</b></div><div class="progress"><b style="display:block;width:${p ? (count / required.length) * 100 : 0}%"></b></div><small>${p ? (r.issues.length ? "Needs attention · " + r.issues.join(" • ") : "Documents and supply checked. No coverage decision.") : "Connect both sources to see the full checklist."}</small></div>
 ${r.alert ? '<p role="alert" class="tag warn">' + esc(r.alert) + "</p>" : ""}
 ${list}<div class="cluster actions">${actions}</div></section>
 <section class="card"><div class="line"><h2>Source evidence</h2><small>${p ? date(r.checked) : "No reads"}</small></div>${row("PolicyLens", p ? tag("Policy v" + p.version + " · Rev " + p.revision) : tag("On request"))}${row("PharmaLink", s ? tag((s.listed ? "Listed" : "Exception") + " · " + s.stock + " units", s.stock && s.listed ? "" : "warn") : tag("On request"))}</section></div>
 <div class="stack side"><section class="card"><h2>Patient journey</h2><br>${timeline}</section>
 <section class="card"><h2>Next step</h2><p><select id="language" aria-label="Guide language">${phrases.map(([label], i) => '<option value="' + i + '" ' + (lang === i ? "selected" : "") + ">" + label + "</option>").join("")}</select></p>${guide(lang, r.issues)} </section>
 <section class="card"><div class="line"><h2>Decision replay</h2>${tag(r.events.length)}</div><p>Review the evidence at each step.</p>${r.events.length ? button("replay", "Replay journey", "history", "full") : "<small>No events yet</small>"}</section></div>`;
}
let guided = false;
import { inspector } from "./peer-inspector.js";
const peerPanel =
  hosted && !site
    ? inspector("https://tejaswinivasu.github.io/ClearAuth/caredesk")
    : null;
function walkthrough() {
  if (site || !guided) return "";
  const r = state(),
    v = r.policy?.version,
    blocked = r.supply?.stock === 0;
  let n = 1,
    text = "Choose Mira Rao (CA-101) in the work queue.",
    action = button("select:0", "Open Mira");
  if (selected === 0) {
    if (!r.consent) {
      text =
        "Review the two source lookups. Only RX-01 is needed for each request.";
      action = button("consent", "Review & connect");
    } else if (!v) {
      text =
        "Wait for both sources. If either is offline, reconnect before continuing.";
      action = button("check", "Recheck");
    } else if (blocked) {
      n = 5;
      text =
        "Stock is unavailable. Export is blocked. Inspect the replay, then restore stock in PharmaLink and policy v1 in PolicyLens.";
      action = button("replay", "Replay decisions");
    } else if (!r.attached.includes("note")) {
      n = 2;
      text =
        "Attach the visit summary. For a fresh demonstration, start with policy v1 and stock available.";
      action = button("add:note", "Add visit summary");
    } else if (v === 2 && !r.attached.includes("attestation")) {
      n = 4;
      text =
        "Policy v2 requires an attestation. Any earlier review no longer applies. Attach the record and review again.";
      action = button("add:attestation", "Add attestation");
    } else if (!r.review) {
      n = v === 2 ? 4 : 2;
      text =
        "Check the attached records against policy v" +
        v +
        ". Confirm staff review only when the packet is complete.";
      action =
        r.status === "Ready"
          ? button("review", "Staff review")
          : button("check", "Recheck");
    } else if (v === 1) {
      n = 3;
      text =
        "Open PolicyLens, publish v2 and return here. Recheck to see the earlier review withdrawn.";
      action = button("check", "Recheck");
    } else {
      n = 5;
      text =
        "The reviewed v2 packet is ready. Export the simulation below, then publish a shortage in PharmaLink and recheck.";
      action = button("check", "Recheck");
    }
  }
  return (
    '<section class="guided"><div class="line"><b>NO-KEY TOUR · ' +
    n +
    ' / 5</b><span aria-live="polite">' +
    esc(r.status) +
    (v ? " · Policy v" + v : "") +
    '</span></div><progress max="5" value="' +
    n +
    '"></progress><p>' +
    text +
    '</p><div class="cluster">' +
    action +
    '<a target="_blank" rel="noopener" href="' +
    origins[1] +
    '/">PolicyLens ↗</a><a target="_blank" rel="noopener" href="' +
    origins[2] +
    '/">PharmaLink ↗</a></div><details><summary>Data sharing and review receipt</summary><p>Guided checks send the service code to both sources. Attachments and the event log stay in this tab. Optional chat can send prompts and tool results to a provider. Use fictional data only.</p><p>The SHA-256 fingerprint covers the displayed case status and source revisions. It records a snapshot, not a signature or permission to export.</p>' +
    button("receipt", "Download receipt") +
    '<output id="digest"></output></details></section>'
  );
}
async function receipt() {
  const r = state(),
    snapshot = {
      caseId: current().id,
      status: r.status,
      checked: r.checked ?? null,
      policyRevision: r.policy?.revision ?? null,
      policyVersion: r.policy?.version ?? null,
      supplyRevision: r.supply?.revision ?? null,
      reviewedAt: r.review ?? null,
    };
  const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  const out = $("#digest");
  if (out) out.textContent = "SHA-256 · " + hash;
  download(snapshot.caseId + "-receipt", { snapshot, sha256: hash });
}
function render() {
  const r = current();
  const prompts =
    site === 0
      ? [
          "Inspect packet " + r.id,
          "Ask PolicyLens for " + r.code,
          "Ask PharmaLink for " + r.code,
        ]
      : site === 1
        ? ["Read policy " + r.code, "List requirements " + r.code]
        : ["Check supply " + r.code, "Check formulary " + r.code];
  $("#suggestions").innerHTML = prompts
    .map((q) => button("prompt:" + q, q))
    .join("");
  main.innerHTML =
    hero() +
    walkthrough() +
    '<div class="grid"><div class="stack">' +
    queue() +
    '<div class="card"><h3>' +
    (site ? "Connected service" : "Demo controls") +
    "</h3><p>Fictional data. No real authorization, patient contact or clinical advice.</p>" +
    (site
      ? button("reload", "Refresh source", "refresh-cw", "full")
      : button("reset", "Reset this case", "rotate-ccw", "full")) +
    "</div></div>" +
    (site ? partner() : clinic()) +
    "</div>";
  if (peerPanel) main.querySelector(".hero").after(peerPanel);
  icons();
}
async function read(n) {
  const base = origins[n],
    name = tools[n][0],
    id = current().code;
  const res = await fetch(base + "/agent-manifest.json", {
    signal: AbortSignal.timeout(4000),
  });
  const m = await res.json(),
    url = new URL(m.actions.bridge, base + "/");
  if (
    !res.ok ||
    m.brand !== roles[n] ||
    url.href !== base + "/bridge/action-bridge.html" ||
    !m.actions.agentTools.includes(name)
  )
    throw Error("Invalid source");
  const client = new ActionBridgeClient(url.href, roles[n]);
  try {
    await client.connect();
    return await client.request("execute", {
      name,
      args: { id },
      requestId: crypto.randomUUID(),
    });
  } finally {
    client.dispose();
  }
}
async function check(background = false) {
  const r = state();
  if (!r.consent || busy) return false;
  busy = true;
  if (!background) {
    main.setAttribute("aria-busy", "true");
    main.inert = true;
  }
  try {
    const [p, s] = await Promise.all([read(1), read(2)]);
    const result = evaluate(current(), p, s, r.attached);
    const changed =
      r.policy &&
      (JSON.stringify(r.policy) !== JSON.stringify(p) ||
        JSON.stringify(r.supply) !== JSON.stringify(s));
    if (changed) {
      r.review = null;
      r.alert =
        r.policy.version !== p.version
          ? "Policy v" +
            r.policy.version +
            " → v" +
            p.version +
            " · Staff review reset"
          : "Partner revision changed · Staff review reset";
      modal.close();
    }
    if (background && !changed && r.policy) return true;
    const old = r.policy?.version;
    Object.assign(r, {
      policy: p,
      supply: s,
      checked: now(),
      issues: result.issues,
      status: result.ready ? (r.review ? "Reviewed" : "Ready") : "Blocked",
    });
    log(
      changed ? "Readiness withdrawn" : "Sources verified",
      (old && old !== p.version ? "Policy v" + old + " → " : "") +
        "v" +
        p.version +
        " · " +
        s.stock +
        " units · " +
        (result.issues.join(", ") || "Complete"),
    );
    render();
    return !changed;
  } catch (e) {
    console.warn(e.message);
    modal.close();
    Object.assign(r, {
      status: "Offline",
      policy: null,
      supply: null,
      review: null,
      issues: null,
      alert: "Check both sites, then retry. Export blocked.",
    });
    if (r.events.at(-1)?.title !== "Partner unavailable")
      log("Partner unavailable", "No cached evidence accepted");
    render();
    return false;
  } finally {
    busy = false;
    if (!background) {
      main.removeAttribute("aria-busy");
      main.inert = false;
    }
  }
}
function replay() {
  const events = state().events,
    e = events[step];
  dialog(
    "Decision replay · " + (step + 1) + " / " + events.length,
    event(e.title, e.detail) +
      row("Time", date(e.at)) +
      row("State", e.stage) +
      row("Documents", e.documents.map((k) => docs[k]).join(", ")) +
      row(
        "Payer / supply revision",
        (e.policy || "—") + " / " + (e.supply || "—"),
      ) +
      '<div class="cluster actions">' +
      (step ? button("prev", "Previous") : "") +
      (step < events.length - 1 ? button("next", "Next") : "") +
      "</div>",
    "trace",
    "Export log",
  );
}
async function act(a, k) {
  if (busy) return toast("Checking partner records. Try again in a moment.");
  const r = state(),
    c = current();
  if (a === "select") {
    selected = Number(k);
    if (!site && state().consent) {
      main.setAttribute("inert", "");
      await check();
      main.removeAttribute("inert");
    }
    render();
    return;
  }
  if (a === "prompt") {
    const field = $("#ns-input");
    if (!field) return toast("Wait for the local runtime");
    field.value = k;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.focus();
    return;
  }
  if (a === "receipt" && !site) return receipt();
  if (a === "tour" && !site) {
    guided = !guided;
    render();
    return;
  }
  if (a === "tour")
    return dialog(
      "Try a policy change",
      "In CareDesk, open Mira Rao and connect both sites. Add the visit summary, then complete staff review. Open PolicyLens in a new tab and publish version 2. Return to the clinic to see why the packet needs a new attestation. Try PharmaLink’s shortage switch, too.",
    );
  if (a === "cancel") return modal.close();
  if (a === "reload" || a === "publish") {
    if (a === "publish") {
      const update =
        site === 1
          ? { version: config.version === 1 ? 2 : 1 }
          : { hold: !config.hold };
      if (hosted) {
        const previous = await settings();
        localStorage.setItem(
          "clearauth-source-" + site,
          JSON.stringify({
            ...previous,
            ...update,
            revision: previous.revision + 1,
          }),
        );
      } else {
        const res = await fetch("/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(update),
        });
        if (!res.ok) throw Error("Update failed");
      }
    }
    config = await settings();
    render();
    return toast("Source revision " + config.revision);
  }
  if (a === "consent")
    return dialog(
      "Allow service lookups?",
      "Simulate patient consent for " +
        c.id +
        ". CareDesk shares only <b>" +
        c.code +
        "</b> with PolicyLens and PharmaLink. While this request is open, repeat checks detect changes. Disconnect to stop reads and clear linked evidence.",
      "allow",
      "Allow checks",
    );
  if (a === "allow") {
    modal.close();
    r.consent = true;
    log("Consent granted", c.code + " only · payer and pharmacy");
    render();
    return check();
  }
  if (a === "check") {
    r.alert = "";
    return check();
  }
  if (a === "add" && r.policy?.required.includes(k))
    return dialog(
      "Complete the packet",
      row("Needed", docs[k]) +
        row("Policy", "North v" + r.policy.version) +
        "<p>Attach the fictional " +
        docs[k].toLowerCase() +
        " already in the clinic’s demo chart. No file leaves this device.</p>",
      "attach:" + k,
      "Attach sample",
    );
  if (
    a === "attach" &&
    r.policy?.required.includes(k) &&
    !r.attached.includes(k)
  ) {
    modal.close();
    r.attached.push(k);
    r.review = null;
    r.alert = "";
    r.status = "Checking";
    log("Record attached", docs[k]);
    return check();
  }
  if (a === "revoke") {
    Object.assign(r, {
      consent: false,
      policy: null,
      supply: null,
      checked: null,
      status: "Disconnected",
      review: null,
      issues: null,
      alert: "",
    });
    log(
      "Consent withdrawn",
      "Partner checks stopped. Local event log retained.",
    );
    return render();
  }
  if (a === "review" && r.status === "Ready")
    return dialog(
      "Review the packet",
      row("Case", c.id) +
        row("Policy", "Version " + r.policy.version) +
        row("Attachments", r.policy.required.length) +
        "Confirm the documents are present. This simulated staff check does not grant authorization or transmit a claim.",
      "sign",
      "Confirm review",
    );
  if (a === "sign" || a === "export") {
    modal.close();
    if (!(await check()) || !["Reviewed", "Ready"].includes(r.status))
      return toast("Review paused. Check current evidence.");
    if (a === "sign") {
      r.review = now();
      r.alert = "";
      r.status = "Reviewed";
      log("Staff review recorded", "Document completeness only");
      return render();
    }
    const file = packet(c, r);
    download(c.id + "-packet", file);
    log("Packet exported", "Simulated bundle · local download");
    return render();
  }
  if (a === "reset")
    return dialog(
      "Reset this fictional case?",
      "The local event log and attachments for " +
        c.id +
        " will reset. Partner revisions stay unchanged.",
      "clear",
      "Reset",
    );
  if (a === "clear") {
    modal.close();
    states[selected] = fresh(c);
    save();
    return render();
  }
  if (a === "replay" || a === "prev" || a === "next") {
    step = a === "replay" ? 0 : step + (a === "prev" ? -1 : 1);
    return replay();
  }
  if (a === "trace") download(c.id + "-events", r.events);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (b)
    act(...b.dataset.act.split(":")).catch(() =>
      toast("Action unavailable. Check your sources."),
    );
});
main.onchange = (e) => {
  if (e.target.id === "language") {
    lang = Number(e.target.value);
    render();
  }
};
$("#ai").onclick = () => $("#assistant").scrollIntoView({ block: "start" });
$("#closeAI").onclick = () => window.scrollTo(0, 0);
if (hosted)
  $("#assistant p").textContent =
    "The walkthrough needs no key. Optional chat sends prompts and tool outputs to OpenRouter and its selected provider. Use synthetic data only.";
if (site) config = await settings();
else
  for (const [i, r] of states.entries()) {
    if (r.consent) {
      Object.assign(r, {
        consent: false,
        review: null,
        policy: null,
        supply: null,
        checked: null,
        issues: null,
        status: "Reconnect",
        alert: "Session renewed. Reconnect to verify current requirements.",
      });
      sessionStorage.setItem(cases[i].id, JSON.stringify(r));
    }
  }
render();
async function refresh() {
  if (document.hidden || busy) return;
  if (site) {
    const updated = await settings();
    if (updated.revision !== config.revision) {
      config = updated;
      render();
    }
  } else if (state().consent) await check(true);
}
setInterval(() => refresh().catch(() => {}), 6000);
document.addEventListener("visibilitychange", () => refresh().catch(() => {}));
try {
  await boot("#agent-app", {
    originUrl: new URL("./", location.href).href,
    sandboxWorkerUrl: new URL("./runtime/sandbox-worker.js", location.href)
      .href,
  });
  $("#health").textContent = hosted
    ? "Browser runtime ready · Optional chat requires your key"
    : "Browser runtime ready · Local Qwen";
} catch (e) {
  $("#health").textContent = "Assistant unavailable";
  console.error(e);
}
