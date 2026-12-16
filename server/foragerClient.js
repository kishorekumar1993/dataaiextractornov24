/**
 * Server-side Forager company lookup.
 *
 * Configuration (server-side environment only, never in client code or logs):
 * - FORAGER_API_KEY: Forager API key, sent in the X-API-KEY header.
 * - FORAGER_ACCOUNT_ID: Forager account ID from the Profile page, used in the path.
 *
 * Usage:
 *   const { lookupCompanyByDomain } = require("./foragerClient.js");
 *   const result = await lookupCompanyByDomain("acme.com");
 *
 * Uses the official Forager API host and the documented organization search
 * endpoint (POST /api/{account_id}/datastorage/organization_search/, 1 credit
 * per request; a search with no results is free).
 */

const FORAGER_API_BASE = "https://api-v2.forager.ai";
const FORAGER_ORGANIZATION_SEARCH_PATH = "datastorage/organization_search/";
const DEFAULT_TIMEOUT_MS = 10000;

class ForagerError extends Error {
  constructor(message, code, status = null) {
    super(message);
    this.name = "ForagerError";
    this.code = code;
    this.status = status;
  }
}

function readForagerConfig(env = process.env) {
  return {
    apiKey: String((env && env.FORAGER_API_KEY) || "").trim(),
    accountId: String((env && env.FORAGER_ACCOUNT_ID) || "").trim()
  };
}

function normalizeDomain(input) {
  const raw = String(input || "").trim().toLowerCase();
  if (!raw) return "";
  let candidate = raw;
  if (/^https?:\/\//.test(candidate)) {
    try {
      candidate = new URL(candidate).hostname;
    } catch (_) {
      return "";
    }
  }
  candidate = candidate.split("/")[0].split("?")[0].split("#")[0];
  candidate = candidate.replace(/^www\./, "");
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(candidate)) {
    return "";
  }
  return candidate;
}

function pickCompany(result) {
  return {
    id: result.id,
    name: result.name || "",
    legalName: result.legal_name || "",
    domain: result.domain || "",
    website: result.website || "",
    description: result.description || "",
    operatingStatus: result.operating_status || "",
    employeesRange: result.employees_range || "",
    employeesAmount: typeof result.employees_amount === "number" ? result.employees_amount : null,
    foundedDate: result.founded_date || null
  };
}

async function lookupCompanyByDomain(domain, options = {}) {
  const env = options.env || process.env;
  const config = readForagerConfig(env);
  const apiKey = options.apiKey !== undefined ? String(options.apiKey).trim() : config.apiKey;
  const accountId = options.accountId !== undefined ? String(options.accountId).trim() : config.accountId;
  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : DEFAULT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl || globalThis.fetch;

  const normalizedDomain = normalizeDomain(domain);
  if (!normalizedDomain) {
    throw new ForagerError("A valid company domain is required.", "invalid_input");
  }
  if (!apiKey || !accountId) {
    throw new ForagerError(
      "Forager is not configured. Set FORAGER_API_KEY and FORAGER_ACCOUNT_ID in the server environment.",
      "configuration_error"
    );
  }
  if (typeof fetchImpl !== "function") {
    throw new ForagerError("No HTTP client is available for Forager requests.", "configuration_error");
  }

  const endpoint = `${FORAGER_API_BASE}/api/${encodeURIComponent(accountId)}/${FORAGER_ORGANIZATION_SEARCH_PATH}`;
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ domains: [normalizedDomain] }),
      signal: controller ? controller.signal : undefined
    });
  } catch (err) {
    if (err && (err.name === "AbortError" || err.name === "TimeoutError")) {
      throw new ForagerError(`Forager request timed out after ${timeoutMs} ms.`, "timeout");
    }
    throw new ForagerError("Could not reach the Forager API.", "network_error");
  } finally {
    if (timer) clearTimeout(timer);
  }

  if (response.status === 401 || response.status === 403) {
    throw new ForagerError(
      `Forager authentication failed (HTTP ${response.status}). Check FORAGER_API_KEY and FORAGER_ACCOUNT_ID.`,
      "auth_error",
      response.status
    );
  }
  if (response.status === 402) {
    throw new ForagerError(
      "Forager credits are exhausted (HTTP 402). Add credits before retrying.",
      "insufficient_credits",
      response.status
    );
  }
  if (response.status === 429) {
    throw new ForagerError("Forager rate limit hit (HTTP 429). Wait and retry.", "rate_limited", response.status);
  }
  if (!response.ok) {
    throw new ForagerError(`Forager request failed (HTTP ${response.status}).`, "api_error", response.status);
  }

  let data;
  try {
    data = await response.json();
  } catch (_) {
    throw new ForagerError("Forager returned an invalid JSON response.", "invalid_response", response.status);
  }

  if (!data || !Array.isArray(data.search_results)) {
    throw new ForagerError("Forager response did not contain search_results.", "invalid_response", response.status);
  }

  if (data.search_results.length === 0) {
    return { found: false, company: null, query: { domain: normalizedDomain } };
  }

  return {
    found: true,
    company: pickCompany(data.search_results[0]),
    query: { domain: normalizedDomain }
  };
}

module.exports = {
  FORAGER_API_BASE,
  ForagerError,
  lookupCompanyByDomain,
  normalizeDomain,
  readForagerConfig
};
