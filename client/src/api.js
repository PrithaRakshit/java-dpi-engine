const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

async function parseJson(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export async function fetchScans() {
  const res = await fetch(`${API_BASE}/api/scans`);
  const data = await parseJson(res);
  return data.scans || [];
}

export async function fetchScanById(id) {
  const res = await fetch(`${API_BASE}/api/scans/${encodeURIComponent(id)}`);
  return parseJson(res);
}

export async function uploadPcap(file) {
  const formData = new FormData();
  formData.append("pcap", file);
  const res = await fetch(`${API_BASE}/api/scans/upload`, {
    method: "POST",
    body: formData,
  });
  return parseJson(res);
}

export async function deleteScan(id) {
  const res = await fetch(`${API_BASE}/api/scans/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  return parseJson(res);
}

export async function fetchMeshAlerts() {
  const res = await fetch(`${API_BASE}/api/mesh/alerts`);
  return parseJson(res);
}
