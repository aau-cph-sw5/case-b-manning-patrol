# ADR 0017 Data Retention Compliance

**Status:** Proposed

**Date:** 09-12-2026

**Deciders:** Jakob Diness Jensen, Markus Skygebjerg Jørgensen, Maya Xiulian Stripp Lauritsen, Patrick Delin Halberg, Sebastian Neerup Jensen, Signe Nygaard Jensen, Viktor Andersen Zacho

**Related backlog items:** MET-B-019

## Context

Metro Service requests compliant data retention for any personal data that could relate to a specific person using the application or website. The retention period is 5 years, and after that, all personal data must be provably anonymized. Some non-personal data like date and time are critical to system reports after the 5 years, so we anonymize the data entries instead of deleting them.

## Decision
The Database tables with personal data included, such as android ids, are split by, presence of personal data. ADR 0014 explains the hash chain event store, but this is only implemented with non-personal data, so that the identity tables with personal data can be altered without breaking the chain.

## Consequences

Positive Impact
- The table split makes it easy to remove data without breaking the hash chain.
- A report can still be pulled 5 years later, without personal data.

Drawbacks
- Without hash chaining, the identity table is not as tamper proof, with the only security measure being what the code allows the user to do.

## Alternatives Considered

**Anonymizing One Table**
- This would mess with the implementation of hash chaining and break after 5 years without an easy fix.

**Deleting the Whole Entry**
- This would remove the ability for Metro Service to pull reports with entries older than 5 years old.