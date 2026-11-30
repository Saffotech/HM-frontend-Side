import { API_BASE_URL, API_PREFIX } from "@/shared/constants";
import { PlatformApiError, parseErrorBody } from "../../../shared/api/platformErrors.js";
import { platformApi } from "../../../shared/api/platformClient.js";
import {
  mapPublicUploadRequest,
  publicUploadErrorMessage,
  publicUploadFileError,
} from "./publicDocumentUploadModel.js";

export {
  mapPublicUploadRequest,
  publicUploadErrorMessage,
  publicUploadFileError,
};

/**
 * Public hospital upload. No Legal session is attached.
 *
 * Backend contract (client_documents public router):
 * GET  /public/document-requests              Authorization: Bearer <token>
 * POST /public/document-requests/uploads      multipart item_id + file
 * POST /public/document-requests/submit
 */

export function getPublicDocumentUpload(token) {
  return platformApi("/public/document-requests", {
    anonymous: true,
    token,
  });
}

export async function loadPublicDocumentUpload(token) {
  const view = mapPublicUploadRequest(await getPublicDocumentUpload(token));
  if (!view) {
    throw new PlatformApiError("This upload link did not include a document request.", { status: 502 });
  }
  return view;
}

function stagePublicDocument(token, itemId, file, onProgress) {
  const body = new FormData();
  body.append("item_id", String(itemId));
  body.append("file", file);
  const url = `${API_BASE_URL}${API_PREFIX}/public/document-requests/uploads`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.timeout = 60000;
    xhr.upload.onprogress = (event) => {
      if (!onProgress || !event.lengthComputable || !event.total) return;
      onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    };
    xhr.onerror = () => {
      reject(new PlatformApiError("We couldn't connect. Check your connection and try again.", { status: 0, code: "network" }));
    };
    xhr.ontimeout = () => {
      reject(new PlatformApiError("This request timed out. Nothing was saved in this browser.", { status: 0, code: "timeout" }));
    };
    xhr.onload = () => {
      let parsed = {};
      if (xhr.responseText) {
        try {
          parsed = JSON.parse(xhr.responseText);
        } catch {
          parsed = {};
        }
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        const interpreted = parseErrorBody(xhr.status, parsed);
        reject(new PlatformApiError(interpreted.message, {
          status: xhr.status,
          detail: interpreted.detail,
          fieldErrors: interpreted.fieldErrors,
        }));
        return;
      }
      if (xhr.responseText && !Object.keys(parsed).length && xhr.responseText.trim().startsWith("<")) {
        reject(new PlatformApiError("The upload service returned an unexpected response.", { status: 502 }));
        return;
      }
      resolve(parsed);
    };
    xhr.send(body);
  });
}

export async function submitPublicDocuments(token, entries, onProgress) {
  const total = entries.length;
  if (!total) {
    throw new PlatformApiError("Choose at least one document to submit.", { status: 400 });
  }

  for (let index = 0; index < total; index += 1) {
    const entry = entries[index];
    await stagePublicDocument(token, entry.itemId, entry.file, (fileProgress) => {
      if (!onProgress) return;
      const overall = Math.round(((index + fileProgress / 100) / (total + 1)) * 100);
      onProgress(Math.min(94, overall));
    });
  }

  onProgress?.(96);
  const result = await platformApi("/public/document-requests/submit", {
    method: "POST",
    anonymous: true,
    token,
  });
  onProgress?.(100);

  return {
    message: String(result?.message || "Documents submitted").trim(),
    requestId: result?.request_id ?? null,
    outstanding: [],
  };
}
