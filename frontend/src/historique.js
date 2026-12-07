// sauvegarde des conversations dans le navigateur (localStorage)

const CLE = "conversations";
const MAX_CONVERSATIONS = 30;

export function chargerConversations() {
  try {
    return JSON.parse(localStorage.getItem(CLE)) || [];
  } catch {
    return [];
  }
}

export function enregistrerConversations(liste) {
  try {
    localStorage.setItem(CLE, JSON.stringify(liste.slice(0, MAX_CONVERSATIONS)));
  } catch {
    // stockage plein : on garde seulement les plus récentes
    localStorage.setItem(CLE, JSON.stringify(liste.slice(0, 10)));
  }
}

export function nouvelId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// on enlève l'état temporaire et on raccourcit les extraits pour ne pas remplir le stockage
export function nettoyer(message) {
  const { loading, ...reste } = message;
  if (reste.sources) {
    reste.sources = reste.sources.map((s) => ({ ...s, text: s.text.slice(0, 600) }));
  }
  return reste;
}

export function dateCourte(ms) {
  const d = new Date(ms);
  const aujourdhui = new Date().toDateString() === d.toDateString();
  return aujourdhui
    ? d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}
