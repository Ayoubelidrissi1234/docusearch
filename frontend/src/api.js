async function erreur(res) {
  try {
    const data = await res.json();
    return data.detail || `Erreur ${res.status}`;
  } catch {
    return `Erreur ${res.status}`;
  }
}

export async function getStatus() {
  const res = await fetch("/api/status");
  if (!res.ok) throw new Error(await erreur(res));
  return res.json();
}

export async function getDocuments() {
  const res = await fetch("/api/documents");
  if (!res.ok) throw new Error(await erreur(res));
  return res.json();
}

export async function uploadDocument(file) {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: form });
  if (!res.ok) throw new Error(await erreur(res));
  return res.json();
}

export async function deleteDocument(id) {
  await fetch(`/api/documents/${id}`, { method: "DELETE" });
}

// réponse en streaming : une ligne JSON par événement
// historique : les échanges précédents, pour les questions de suivi
export async function askQuestion(question, documentIds, historique, onEvent, signal) {
  const res = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, document_ids: documentIds, historique }),
    signal,
  });
  if (!res.ok) throw new Error(await erreur(res));

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lignes = buffer.split("\n");
    buffer = lignes.pop();
    for (const ligne of lignes) {
      if (ligne.trim()) onEvent(JSON.parse(ligne));
    }
  }
}
