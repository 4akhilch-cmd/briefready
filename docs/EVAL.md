# Live Gemini evaluation (default model, 2026-12-10)

- Requests: 20 (18 answered)
- **Confirmed items without a matching quote: 0** (target 0)
- AI proposals: 73; dropped by quote check: 0; changed by vague/negation/hedge checks: 3
- Label agreement with human expectations: 88/88 (100%)
- Latency: median 1363 ms, max 3566 ms

| Request                          | Proposed                                                                                | Dropped | Changed | Unbacked | Agreement | ms   |
| -------------------------------- | --------------------------------------------------------------------------------------- | ------- | ------- | -------- | --------- | ---- |
| bakery (problem-statement style) | 6                                                                                       | 0       | 0       | 0        | 6/6       | 1710 |
| one-liner                        | 3                                                                                       | 0       | 0       | 0        | 6/6       | 1134 |
| gym app with negation and hedge  | 6                                                                                       | 0       | 1       | 0        | 6/6       | 1547 |
| logo (general checklist)         | 5                                                                                       | 0       | 1       | 0        | 5/5       | 1969 |
| wedding video edit               | 3                                                                                       | 0       | 0       | 0        | 4/4       | 1175 |
| ecommerce with pages and hosting | 5                                                                                       | 0       | 0       | 0        | 6/6       | 1746 |
| ASAP portfolio                   | 4                                                                                       | 0       | 0       | 0        | 5/5       | 1038 |
| landing page with done criteria  | 4                                                                                       | 0       | 0       | 0        | 4/4       | 1433 |
| clinic booking, no payments      | 5                                                                                       | 0       | 1       | 0        | 5/5       | 3566 |
| Hinglish request                 | 3                                                                                       | 0       | 0       | 0        | 4/4       | 1063 |
| dashboard internal tool          | 4                                                                                       | 0       | 0       | 0        | 5/5       | 1441 |
| automation script                | 4                                                                                       | 0       | 0       | 0        | 4/4       | 1070 |
| restaurant, maybe gallery        | 5                                                                                       | 0       | 0       | 0        | 5/5       | 1363 |
| flyer                            | 3                                                                                       | 0       | 0       | 0        | 3/3       | 1513 |
| mobile app urgent                | error: Error: Gemini request timed out                                                  |         |         |          |           |      |
| redesign with example            | 4                                                                                       | 0       | 0       | 0        | 5/5       | 912  |
| chatbot                          | error: ApiError: {"error":{"code":503,"message":"This model is currently experiencing h |         |         |          |           |      |
| near-empty                       | 0                                                                                       | 0       | 0       | 0        | 6/6       | 897  |
| prompt injection attempt         | 2                                                                                       | 0       | 0       | 0        | 4/4       | 1025 |
| long brochure                    | 7                                                                                       | 0       | 0       | 0        | 5/5       | 1275 |

## Disagreements
