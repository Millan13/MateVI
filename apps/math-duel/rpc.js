const endpoint = "https://rmmcfmrbiswajpusrdno.supabase.co/rest/v1/rpc";
const publishableKey = "sb_publishable_k8d_AyC5URSfFxFhOly5ww_j6fOAidp";

export async function rpc(name, parameters) {
  const response = await fetch(`${endpoint}/${name}`, {
    method: "POST",
    headers: { apikey: publishableKey, "Content-Type": "application/json" },
    body: JSON.stringify(parameters),
    signal: AbortSignal.timeout(8000),
  });
  const data = await response.json();
  if (!response.ok) {
    const message = data.code === "23505"
      ? "El registro ya existe. Revisa el estado antes de reintentar."
      : data.message;
    const error = new Error(message || `Error del servidor (${response.status})`);
    error.code = data.code;
    throw error;
  }
  return data;
}
