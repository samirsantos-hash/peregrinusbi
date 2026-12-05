# Order analysis

- Order-backed modes share `leituraPedidos.ts`: split ranges above 1,000 orders (whole days first, then seconds), confirm parent/child unique totals, stable pages, dates and seller, with six concurrent pages and the existing deadline, to avoid deep offsets without publishing partial totals.
- ML search boundaries differ from returned UTC timestamps: query a one-day envelope, confirm its complete coverage, then use the existing projections for the exact inner selected/current and previous periods; never substitute envelope totals for selected totals.