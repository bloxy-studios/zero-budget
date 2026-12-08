# AI and LLM inference costs

Read this when a project calls language, embedding, image, speech or video models.

## Token math

```
monthly_input_tokens  = requests/month × avg input tokens (system prompt + context + user turn)
monthly_output_tokens = requests/month × avg output tokens (include reasoning tokens if billed)
cost = in_tokens/1e6 × input_price + out_tokens/1e6 × output_price
     − cached_in_tokens/1e6 × (input_price − cached_input_price)
```

- Output and reasoning tokens usually cost several times more than input; long system prompts
  and RAG context dominate input. Estimate tokens from characters (~4 characters per token for
  English; more tokens per character for code and many non-Latin scripts) and say it is an estimate.
- Free tiers are usually **rate limits** (requests/minute, requests/day, tokens/minute), not
  token budgets. Convert the product's peak traffic into RPM/RPD and compare; a free tier that
  allows 1,000 requests/day cannot serve 500 daily users who each make 5 calls.
- Check per-model limits — free tiers often cover only smaller models.
- Record: context window, batch discount, cached-input price, free-tier data-use terms (may be
  used for training/human review), regional availability, commercial-use terms, deprecation dates.

## Cost-reduction techniques (in order of usual impact)

1. **Don't call a model** for deterministic work (regex, rules, SQL, search).
2. **Route by difficulty**: a small/cheap model first; escalate to a larger one only on failure
   or low confidence.
3. **Cache**: exact-match response caching; provider prompt caching for long shared prefixes.
4. **Trim context**: shorter system prompts, fewer/shorter retrieved chunks, summarised history.
5. **Cap output**: max output tokens, concise formats (JSON with short keys).
6. **Batch** non-interactive jobs when the provider discounts batch processing.
7. **Embeddings**: compute once and store; re-embed only on change.
8. **Per-user quotas** to stop one user (or a bot) exhausting a shared free tier.

## Open-weight / local models are not free

Total cost of ownership for self-hosted inference:

```
hardware amortization = purchase price ÷ useful months (e.g. 36)
electricity           = average watts × hours/month ÷ 1000 × price per kWh
hosting (if rented)   = GPU-hour price × hours running (idle GPUs still bill)
+ bandwidth, storage for weights, maintenance time, downtime risk
```

VRAM rule of thumb: model parameters × bytes per parameter (≈2 bytes at FP16, ≈0.5–0.6 at
4-bit) plus 10–30% for KV cache and runtime — long contexts need more. If the model does not fit
in VRAM it falls back to slower CPU/RAM offloading. State these as estimates and check the model
card for exact requirements and the **licence** (some open-weight licences restrict commercial
use or large companies).

Local inference makes sense when the user already owns capable hardware, latency to a cloud API
is a problem, data must stay local, or usage is high and steady. For bursty, low usage, a
pay-per-token API or a free tier is usually cheaper.

## Quality trade-offs

Cheaper models fail differently (format errors, weaker reasoning, more hallucination).
Recommend a small evaluation set (20–50 real examples) before committing, and budget for the
retries a weaker model causes.
