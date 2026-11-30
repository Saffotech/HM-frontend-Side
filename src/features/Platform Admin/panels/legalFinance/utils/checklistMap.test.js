import assert from "node:assert/strict";
import test from "node:test";
import {
  availableUploadOptions,
  buildLegalChecklistRows,
  CLIENT_UPLOAD_CATEGORIES,
  clientUploadDocumentCounts,
} from "./checklistMap.js";
import { checklistComplete, decisionBlockers, docsReady } from "./caseHelpers.js";

test("checklist rows come only from backend checklist items", () => {
  const rows = buildLegalChecklistRows({
    docs: [{ id: 1, t: "Tax / GST Details", s: "Verified", isCurrent: true }],
    cl: [
      { id: 1, t: "Hospital registration documents reviewed", s: "Pending", n: "" },
      { id: 2, t: "Hospital address checked", s: "Pending", n: "" },
    ],
  });
  assert.equal(rows.length, 2);
  assert.equal(rows.some((row) => row.apiLabel === "Tax / GST details reviewed"), false);
  assert.equal(rows.some((row) => row.t === "Tax / GST Details"), false);
  assert.equal(rows[0].category, "Hospital Registration");
  assert.equal(rows[1].category, "");
  assert.equal(rows[1].t, "Hospital address checked");
});

test("staff upload options are only the six CLIENT_UPLOAD categories", () => {
  const options = availableUploadOptions({ docs: [], cl: [] });
  assert.deepEqual(options.map((item) => item.value), CLIENT_UPLOAD_CATEGORIES);
  assert.equal(options.some((item) => item.value === "Hospital address checked"), false);
});

test("approval readiness matches backend blockers", () => {
  const incomplete = {
    disc: 5,
    esc: "Not needed",
    docs: [
      { id: 1, t: "Hospital Registration", s: "Verified", isCurrent: true },
      { id: 2, t: "Entity Registration", s: "Verified", isCurrent: true },
      { id: 3, t: "Authorized Representative", s: "Verified", isCurrent: true },
      { id: 4, t: "Tax / GST Details", s: "Verified", isCurrent: true },
    ],
    cl: [
      { id: 1, t: "Hospital registration documents reviewed", s: "Pending" },
      { id: 2, t: "Hospital address checked", s: "Pending" },
    ],
  };
  assert.equal(docsReady(incomplete), true);
  assert.equal(checklistComplete(incomplete), false);
  const blockers = decisionBlockers(incomplete);
  assert.equal(blockers.some((item) => /checklist/i.test(item)), true);

  const ready = {
    ...incomplete,
    cl: incomplete.cl.map((item) => ({ ...item, s: "Verified" })),
  };
  assert.equal(checklistComplete(ready), true);
  assert.deepEqual(decisionBlockers(ready), []);
});

test("client upload counts skip issue found files and count a category once", () => {
  const counts = clientUploadDocumentCounts({
    docs: [
      { id: 1, t: "Hospital License", s: "Changes Requested", isCurrent: true },
      { id: 2, t: "Hospital License", s: "Issue Found", isCurrent: true },
      { id: 3, t: "Hospital License", s: "Verified", isCurrent: false },
      { id: 4, t: "Hospital Registration", s: "Pending Review", isCurrent: true },
      { id: 5, code: "ENTITY_REGISTRATION", s: "Pending Review", isCurrent: true },
    ],
  });
  assert.equal(counts.uploaded, 3);
  assert.equal(counts.received, 2);
  assert.equal(counts.verified, 0);
  assert.equal(counts.missing.includes("Hospital License"), false);
  assert.equal(counts.missing.includes("Tax / GST Details"), true);
});

test("client upload counts ignore checklist-only rows and superseded files", () => {
  const counts = clientUploadDocumentCounts({
    docs: [
      { id: 1, t: "Hospital Registration", s: "Verified", isCurrent: true },
      { id: 2, t: "Hospital Registration", s: "Pending Review", isCurrent: false },
      { id: 3, t: "Entity Registration", s: "Pending Review", isCurrent: true },
    ],
  });
  assert.equal(counts.expected, 6);
  assert.equal(counts.received, 2);
  assert.equal(counts.verified, 1);
  assert.equal(counts.missing.includes("Tax / GST Details"), true);
});
