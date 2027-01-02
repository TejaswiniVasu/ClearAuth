# ClearAuth

**[CareDesk](https://tejaswinivasu.github.io/ClearAuth/) · [PolicyLens](https://tejaswinivasu.github.io/ClearAuth/policylens/) · [PharmaLink](https://tejaswinivasu.github.io/ClearAuth/pharmalink/)**

Try the three pages in the same browser. Start with Mira, connect, add the visit summary and complete review. Publish version 2 in PolicyLens, then return to CareDesk. The review is invalidated. Attach the new attestation and review again. Use PharmaLink to simulate a shortage. Restore both sources after the demo.

The public build uses three paths on one GitHub Pages origin. Simulated provider settings are in localStorage and persist in that browser. This is no security boundary. The no-key flow uses the runtime action bridge. Optional chat sends prompts and tool results to OpenRouter and its selected provider, with a visitor-supplied key. Do not enter private information. Build with node build.js --public. See verification for redacted Stage 1 logs. Public checks skipped real-provider calls. Local checks used Qwen. Local ports in the reports were shifted by CLEARAUTH_PORT=6160.


Local administrative simulation for prior authorization. All service codes, people, records, inventory and policies are fictional. Never enter actual patient information. No clinical advice, decisions, real submissions, messaging or authenticated signatures. JSON exports are FHIR-inspired simulations, not validated FHIR transactions.

## Start
On this computer double-click Start ClearAuth.cmd. With a fresh checkout use Node 24, npm ci, then run setup-model.ps1 in PowerShell and npm start. The script verifies the model checksum. No key required. Keep the server running. Leave the runtime router unchanged for local-only inference.

1. Visit http://127.0.0.1:6130/ in Chrome. Select Mira, grant simulated consent, and attach the visit summary. Confirm staff review.
2. Open PolicyLens at http://127.0.0.1:6131/ and publish version 2. Return to CareDesk. The next refresh invalidates sign-off. Attach the new attestation, review again and export. Inspect Decision replay.
3. Open PharmaLink at http://127.0.0.1:6132/ and simulate a shortage. Check that export is unavailable. Restore supply. Other cases exercise unavailable stock, a complete record and a formulary exception.
4. Ask agent opens the official network UI. Choose a suggested query and press Send. Allow a single peer request to see a live source reply. Guided checks use read-only cross-origin actions, not LLM guesses. Qwen selects constrained tools locally. Explicit requests route to the named partner. Seven-language next-step messages use translations.
5. Disconnect stops automatic reads. Session history remains until reset. Partner state is shared locally in process memory and resets on restart. Export checks both sources again but cannot lock them against concurrent changes.

## Verification
Stop the launcher before npm run smoke. npm test runs rule tests. npm run smoke uses installed Chrome with three temporary servers and local inference. Reports go into reports/ (create it if missing). The upstream checker can be run against each URL with --local-site. Local passes do not certify public HTTPS deployment.

## Dependencies
Cognizant agentic-web browser runtime and bridge from https://github.com/cognizant-ai-labs/agentic-web/tree/c1083748806d7c1d84fea06e85142630c39f73cb/examples/guesthouse_agentified with license in vendor/runtime. The local adapter and build scaffolding are adapted from ExceptionOS. Manrope and Lucide licenses accompany generated files. Qwen2.5 0.5B Instruct GGUF runs via node-llama-cpp. No weights included in source distribution.

## Independent network inspection

Open **Cross-team check** on the public workspace. Read the destination and select **Allow one inspection**. The app opens the read-only bridge of [Agent Customs](https://montbaga.github.io/agent-customs/), a separate project discovered on the [Connections Map](https://worldwideagenticweb.org/connections-map/). It reads the action catalog and calls inspect_agent_network with a fixed public network URL and deep set to false. This path requires no model key. A normal browser connection exposes network metadata to that site.

The button never passes case records, user preferences, chat content or keys. A result must match the requested network and protocol. The displayed fingerprint and checks are the peer’s report. They do not authorize operations, certify conformance or establish that the organizer has indexed a connection. An unavailable peer leaves the core application usable. Provider-backed chat is separate and optional.

To verify, observe the Network panel in a fresh browser. Open the disclosure without accepting, then accept once. Expect one bridge page load and the timestamped report. Block the peer and repeat to check the unavailable state. Do not enter personal information.
The inspected target is https://tejaswinivasu.github.io/ClearAuth/caredesk. The peer is distinct from PolicyLens and PharmaLink, which supply the synthetic records.

## Guided review

On CareDesk, select **Start no-key tour**. Follow the five prompts for Mira. Restore inventory and policy v1 when done. In **Data sharing and review receipt**, download a snapshot. Recompute SHA-256 over the UTF-8 bytes of JSON.stringify(receipt.snapshot) in saved property order. This is a local consistency check, not a digital signature or evidence of clinical approval.
