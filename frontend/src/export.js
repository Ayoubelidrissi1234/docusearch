// export d'une réponse : fichier texte ou PDF (via l'impression du navigateur)

function nomSource(s) {
  return s.page ? `${s.document}, page ${s.page}` : s.document;
}

function echapper(texte) {
  return texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function exporterTexte(question, message) {
  let contenu = `Question : ${question}\n\nRéponse :\n${message.text}\n`;
  if (message.sources?.length) {
    contenu += "\nSources :\n";
    for (const s of message.sources) {
      contenu += `\n[${s.number}] ${nomSource(s)}\n${s.text}\n`;
    }
  }
  contenu += `\n— Exporté depuis DocuSearch le ${new Date().toLocaleString("fr-FR")}\n`;

  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(new Blob([contenu], { type: "text/plain;charset=utf-8" }));
  lien.download = "docusearch-reponse.txt";
  lien.click();
  URL.revokeObjectURL(lien.href);
}

export function exporterPdf(question, message) {
  const sources = (message.sources || [])
    .map((s) => `<div class="src"><b>[${s.number}] ${echapper(nomSource(s))}</b><p>${echapper(s.text)}</p></div>`)
    .join("");

  const page = window.open("", "_blank");
  if (!page) return false;
  page.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<title>DocuSearch – réponse</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; max-width: 720px; margin: 40px auto; color: #1b1b3a; line-height: 1.55; }
  h1 { font-size: 20px; color: #5046e5; margin-bottom: 4px; }
  .date { color: #888; font-size: 12px; margin-bottom: 24px; }
  h2 { font-size: 15px; margin: 22px 0 8px; }
  .question { background: #eeedfd; padding: 10px 14px; border-radius: 8px; }
  .reponse { white-space: pre-wrap; }
  .src { border-left: 3px solid #5046e5; padding: 2px 12px; margin: 10px 0; font-size: 13px; }
  .src p { margin: 4px 0 0; color: #444; }
</style></head><body>
<h1>DocuSearch</h1>
<div class="date">Exporté le ${new Date().toLocaleString("fr-FR")}</div>
<h2>Question</h2><div class="question">${echapper(question)}</div>
<h2>Réponse</h2><div class="reponse">${echapper(message.text)}</div>
${sources ? `<h2>Sources</h2>${sources}` : ""}
</body></html>`);
  page.document.close();
  page.focus();
  page.print();
  return true;
}
