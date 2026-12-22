# Implementation Plan: Find Forest Salon by related words

**Spec**: [spec.md](spec.md)

## Approach
Data only: fill the `tags` of the shop's one catalog item, "Hair colours". Saving rebuilds its `search_text`.
Loosening the search itself would change results for every shop, so the code stays as it is.

The tags live in the database, not in git. Another database needs them added again in the item's form.

## Steps
1. Try the tags on the real data without saving: related words, unrelated words, other shops' results.
2. Save them through the same checks as the form (`TagSet`).
3. Check through the running API as a customer.

## Constitution check
No access rule, schema or dependency changes (II, IV, VI).
