import { useState } from "react";
import Markdown from "./Markdown";
import Surligne from "../surligner";
import { Check, Copy, Download, Printer } from "./Icons";
import { exporterPdf, exporterTexte } from "../export";

export default function Message({ message, index, question, selectionne, onSources }) {
  const [copie, setCopie] = useState(false);

  if (message.role === "user") {
    return <h3 className="question">{message.text}</h3>;
  }

  async function copier() {
    await navigator.clipboard.writeText(message.text);
    setCopie(true);
    setTimeout(() => setCopie(false), 1500);
  }

  function citer(n) {
    onSources(index, n);
    // petit écran : pas de colonne de droite, on ouvre la liste sous la réponse
    if (window.matchMedia("(max-width: 1100px)").matches) {
      const source = document.getElementById(`src-${index}-${n}`);
      source?.closest("details")?.setAttribute("open", "");
      setTimeout(() => source?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
    }
  }

  const enAttente = message.loading && !message.text;
  const sources = message.sources || [];

  return (
    <article
      className={`answer ${selectionne ? "selected" : ""}`}
      onClick={() => sources.length && onSources(index, null)}
    >
      {message.error ? (
        <div className="answer-error">
          <strong>La réponse n'a pas pu être générée.</strong>
          <span>{message.error}</span>
        </div>
      ) : enAttente ? (
        <div className="reading">
          <span className="reading-bar" />
          {sources.length > 0
            ? `Lecture de ${sources.length} passage${sources.length > 1 ? "s" : ""} par le modèle…`
            : "Recherche des passages pertinents…"}
        </div>
      ) : (
        <div className="answer-text">
          <Markdown text={message.text} onCite={citer} />
          {message.loading && <span className="caret" />}
        </div>
      )}

      {!message.loading && !message.error && message.text && (
        <div className="answer-tools" onClick={(e) => e.stopPropagation()}>
          <button className="tool" onClick={copier}>
            {copie ? <Check width={14} height={14} /> : <Copy width={14} height={14} />}
            {copie ? "Copié" : "Copier"}
          </button>
          <button className="tool" onClick={() => exporterTexte(question, message)}>
            <Download width={14} height={14} /> Exporter en texte
          </button>
          <button className="tool" onClick={() => exporterPdf(question, message)}>
            <Printer width={14} height={14} /> Exporter en PDF
          </button>
          {message.stopped && <span className="stopped">Réponse interrompue</span>}
          {sources.length > 0 && (
            <span className="tool-sources">
              {sources.length} source{sources.length > 1 ? "s" : ""}
            </span>
          )}
        </div>
      )}

      {/* sur petit écran, les sources s'affichent sous la réponse */}
      {sources.length > 0 && !message.error && (
        <details className="inline-sources" onClick={(e) => e.stopPropagation()}>
          <summary>Voir les {sources.length} sources</summary>
          <ol>
            {sources.map((s) => (
              <li key={s.number} id={`src-${index}-${s.number}`}>
                <div className="src-ref">
                  <span className="src-num">{s.number}</span>
                  <span className="src-doc">{s.document}</span>
                  {s.page && <span className="src-page">page {s.page}</span>}
                </div>
                <p className="src-text">
                  <Surligne texte={s.text.length > 320 ? s.text.slice(0, 320) + "…" : s.text} question={question} />
                </p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </article>
  );
}
