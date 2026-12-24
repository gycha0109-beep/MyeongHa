# Single customer archive (2026-12-24)

Current public archive uses the existing authenticated `/api/readings` collection, not two overlapping archive sections. The actual production check returned 200 for that collection and 404 for both the unmounted paid narrative library and the disabled ordinary zero-order library. Database inspection confirmed no production paid receipts, no ordinary zero-order campaign, and no deployed narrative purchase scope/jobs/artifacts tables. No data was modified. An empty successful canonical collection is displayed as empty; any read failure remains an unavailable state, never zero.

The direct trial remains separate and uses its existing authenticated, access-key-protected member-order query, artifact and PDF access. It has the same single-library layout without category tabs. Existing base/deep families remain grouped in one card and the count follows the visible card grouping.

When ordinary paid issuance is activated, its actual owned report entries must feed this one archive with existing record IDs, and owner-only web/PDF access must be verified on a production-safe test before opening sales. Do not resurrect two independent UI sections or treat the isolated trial as proof of normal paid issuance.

The unused header notification control is removed from all public HTML routes. Theme, profile, locale, existing retention reminders and email policies remain unchanged.
