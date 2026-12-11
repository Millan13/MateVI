const endpoint = "https://rmmcfmrbiswajpusrdno.supabase.co/rest/v1/rpc";
const publishableKey = "sb_publishable_k8d_AyC5URSfFxFhOly5ww_j6fOAidp";

export async function rpc(name, parameters, timeout = 8000) {
  const response = await fetch(`${endpoint}/${name}`, {
    method: "POST",
    headers: { apikey: publishableKey, "Content-Type": "application/json" },
    body: JSON.stringify(parameters),
    signal: AbortSignal.timeout(timeout),
  });
  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (response.ok || !(error instanceof SyntaxError)) throw error;
    data = {};
  }
  if (!response.ok) {
    const message = data.code === "23505"
      ? "El registro ya existe. Revisa el estado antes de reintentar."
      : data.message;
    const error = new Error(message || `Error del servidor (${response.status})`);
    error.code = data.code;
    error.status = response.status;
    throw error;
  }
  return data;
}

export function isConnectionError(error) {
  return error.name === "TimeoutError" || error instanceof TypeError ||
    [502, 503, 504, 521, 522, 523, 524].includes(error.status);
}

// Usar solo para solicitudes que se pueden repetir sin duplicar cambios.
export async function rpcWithRetry(name, parameters) {
  try {
    return await rpc(name, parameters, 25000);
  } catch (error) {
    if (!isConnectionError(error)) throw error;
    return rpc(name, parameters, 25000);
  }
}
