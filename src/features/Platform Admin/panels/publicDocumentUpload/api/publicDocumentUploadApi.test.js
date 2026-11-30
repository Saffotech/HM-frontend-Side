import assert from "node:assert/strict";
import test from "node:test";
import {
  mapPublicUploadRequest,
  publicUploadErrorMessage,
  publicUploadFileError,
} from "./publicDocumentUploadModel.js";

test("maps PublicRequestView requirements into upload categories", () => {
  const view = mapPublicUploadRequest({
    hospital_name: "City Hospital",
    expires_at: "2026-12-01T00:00:00Z",
    requirements: [
      {
        item_id: 7,
        code: "hospital_license",
        name: "Hospital License",
        description: "Valid operating license",
        is_required: false,
        allowed_file_types: [".pdf", ".png"],
        max_file_size_mb: 3,
        status: "MISSING",
        display_order: 2,
        remarks: null,
      },
      {
        item_id: 3,
        code: "hospital_registration",
        name: "Hospital Registration",
        description: "Registration certificate",
        is_required: true,
        allowed_file_types: [".pdf"],
        max_file_size_mb: 5,
        status: "UPLOADED",
        display_order: 1,
        remarks: null,
      },
    ],
  });

  assert.equal(view.hospitalName, "City Hospital");
  assert.equal(view.expiresAt, "2026-12-01T00:00:00Z");
  assert.equal(view.categories.length, 2);
  assert.equal(view.categories[0].itemId, 3);
  assert.equal(view.categories[0].requirement, "Mandatory");
  assert.equal(view.categories[0].outstanding, false);
  assert.equal(view.categories[1].itemId, 7);
  assert.equal(view.categories[1].requirement, "Optional");
  assert.equal(view.categories[1].outstanding, true);
  assert.equal(view.categories[1].formats, "PDF, PNG");
  assert.equal(view.categories[1].maxSize, "3 MB");
  assert.deepEqual(view.categories[1].allowedExtensions, [".pdf", ".png"]);
});

test("rejects unsupported files using requirement rules", () => {
  const requirement = {
    formats: "PDF",
    maxSize: "2 MB",
    maxBytes: 2 * 1024 * 1024,
    allowedExtensions: [".pdf"],
  };
  assert.match(publicUploadFileError({ name: "scan.png", size: 10 }, requirement), /PDF/);
  assert.match(publicUploadFileError({ name: "scan.pdf", size: 3 * 1024 * 1024 }, requirement), /2 MB/);
  assert.equal(publicUploadFileError({ name: "scan.pdf", size: 20 }, requirement), "");
});

test("maps backend public upload error statuses", () => {
  assert.match(publicUploadErrorMessage({ status: 401, message: "Invalid upload link" }), /Invalid upload link/);
  assert.match(publicUploadErrorMessage({ status: 403, detail: "Upload link is expired" }), /expired/i);
  assert.match(publicUploadErrorMessage({ status: 409, message: "This request is already closed." }), /already closed/);
  assert.match(publicUploadErrorMessage({ status: 413 }), /too large/i);
  assert.match(publicUploadErrorMessage({ status: 422, message: "The file is empty." }), /empty/i);
  assert.match(publicUploadErrorMessage({ status: 500 }), /server/i);
});
