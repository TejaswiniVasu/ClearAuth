# ClearAuth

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
