# Assistant Subsystem Invariants

- **JS ↔ Rust fast-path parity:** Pure helpers accelerated via `.fast/lib/*.node` (`fencing`, `jailbreak`, `scope`) must produce identical output in JS and native modes. After editing any of them, test both default mode and `FAST_ANYTHING_DISABLE=1`, and keep `tests/assistant/fast-parity.test.ts` green.
- **Prompt-injection boundary:** Wrap every untrusted catalog, order, review, or tool payload in `storefront_data` fencing (`lib/assistant/fencing.ts`) before model ingestion, and keep `evals/commerce/safety-gates.json` passing via `tests/assistant/safety-gates-eval.test.ts`.
- **Scope precedence:** Hard off-topic / unsafe intents (`HARD_OFFTOPIC_TERMS` in `lib/assistant/scope.ts`) must be evaluated before broad shopping keywords (`máy`, `đặt`, `đơn`, `giá`, `mua`) so composite phrases cannot bypass the scope gate.
- **Merchant approval safety:** Never execute staged price/stock/publish changes directly from a tool call. Stage via discriminated unions in `lib/assistant/merchant/guardrails.ts`, claim atomically via `claimStagedForApply` (`pending -> applying`), and enforce 4-eyes SoD (`actorUserId` required).
- **Provider & tool contracts:** Any new tool or schema change requires `npm run agent:parity` to confirm manifest/SDK/handler alignment.
