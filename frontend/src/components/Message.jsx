import { useState } from "react";
import Markdown from "./Markdown";
import { Check, Copy, Download, Printer } from "./Icons";
import { exporterPdf, exporterTexte } from "../export";

export default function Message({ message, index, question }) {
  const [copie, setCopie] = useState(false);
  const [actif, setActif] = useState(null);
  const [ouvert, setOuvert] = useState(false);

  if (message.role === "user") {
    return (
      <div className="msg user">
        <div className="msg-bubble">{message.text}</div>
      </div>
    );
  }

  function voirSource(n) {
    setActif(n);
    setOuvert(true);
    setTimeout(() => {
      document.getElementById(`src-${index}-${n}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 50);
    setTimeout(() => setActif(null), 1600);
  }

  async function copier() {
    await navigator.clipboard.writeText(message.text);
    setCopie(true);
    setTimeout(() => setCopie(false), 1500);
  }

  const enAttente = message.loading && !message.text;

  return (
    <div className="msg assistant">
      <div className="avatar">IA</div>
      <div className="msg-body">
        {message.error ? (
          <div className="msg-error">{message.error}</div>
        ) : enAttente ? (
          <div className="thinking">
            <span />
            <span />
            <span />
            <em>Lecture du document…</em>
          </div>
        ) : (
          <>
            <Markdown text={message.text} onCite={voirSource} />
            {message.loading && <span className="caret" />}
          </>
        )}

        {!message.loading && !message.error && message.text && (
          <div className="msg-actions">
            <button className="ghost-btn" onClick={copier}>
              {copie ? <Check width={14} height={14} /> : <Copy width={14} height={14} />}
              {copie ? "Copié" : "Copier"}
            </button>
            <button className="ghost-btn" onClick={() => exporterTexte(question, message)} title="Télécharger en .txt">
              <Download width={14} height={14} /> Texte
            </button>
            <button className="ghost-btn" onClick={() => exporterPdf(question, message)} title="Enregistrer en PDF">
              <Printer width={14} height={14} /> PDF
            </button>
            {message.stopped && <span className="stopped">Réponse interrompue</span>}
          </div>
        )}

        {message.sources?.length > 0 && !message.error && (
          <details className="sources" open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)}>
            <summary>
              Sources utilisées <span className="badge">{message.sources.length}</span>
            </summary>
            <div className="source-grid">
              {message.sources.map((s) => (
                <div key={s.number} id={`src-${index}-${s.number}`} className={`source ${actif === s.number ? "flash" : ""}`}>
                  <div className="source-head">
                    <span className="source-num">{s.number}</span>
                    <span className="source-doc">{s.document}</span>
                    {s.page && <span className="source-page">p. {s.page}</span>}
                  </div>
                  <p>{s.text.length > 320 ? s.text.slice(0, 320) + "…" : s.text}</p>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
