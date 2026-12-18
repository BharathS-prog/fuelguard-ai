/**
 * FuelGuard AI - Server-Side Supabase Client
 * Strictly isolated to server/* using SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
 * Never expose SUPABASE_SERVICE_ROLE_KEY to src/* frontend code.
 */
const { config } = require("./env");

let supabaseClient = null;
let supabaseInitError = null;

function getSupabaseClient() {
  if (supabaseClient) return supabaseClient;
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  try {
    const { createClient } = require("@supabase/supabase-js");
    supabaseClient = createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
    return supabaseClient;
  } catch (err) {
    supabaseInitError = err.message;
    return null;
  }
}

function getSupabaseStatus() {
  const configured = Boolean(config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY);
  const client = configured ? getSupabaseClient() : null;
  return {
    configured,
    connected: Boolean(client),
    initError: supabaseInitError,
  };
}

module.exports = {
  getSupabaseClient,
  getSupabaseStatus,
};
