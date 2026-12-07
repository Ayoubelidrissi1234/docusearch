import { useEffect } from "react";
import Surligne from "../surligner";

// colonne de droite : les passages utilisés pour la réponse sélectionnée
export default function SourcesPanel({ message, question, citation }) {
  useEffect(() => {
    if (citation == null) return;
    document.getElementById(`panneau-src-${citation}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [citation]);

  const sources = message?.sources || [];

  return (
    <aside className="sources-panel" aria-label="Sources de la réponse">
      <div className="panel-head">
        <h2>Sources</h2>
        {sources.length > 0 && (
          <p>
            {sources.length} passage{sources.length > 1 ? "s" : ""} lu{sources.length > 1 ? "s" : ""} pour répondre à :
            <span className="panel-question">{question}</span>
          </p>
        )}
      </div>

      {sources.length === 0 ? (
        <p className="panel-empty">
          Les passages utilisés pour chaque réponse apparaîtront ici, avec le document et la page d'origine.
        </p>
      ) : (
        <ol className="panel-list">
          {sources.map((s) => (
            <li key={s.number} id={`panneau-src-${s.number}`} className={citation === s.number ? "current" : ""}>
              <div className="src-ref">
                <span className="src-num">{s.number}</span>
                <span className="src-doc" title={s.document}>
                  {s.document}
                </span>
                {s.page && <span className="src-page">page {s.page}</span>}
              </div>
              <p className="src-text">
                <Surligne texte={s.text.length > 600 ? s.text.slice(0, 600) + "…" : s.text} question={question} />
              </p>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
