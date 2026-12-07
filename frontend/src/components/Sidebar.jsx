import { useRef, useState } from "react";
import { Moon, Sun, Trash, Upload } from "./Icons";
import { dateCourte } from "../historique";

function taille(octets) {
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${Math.round(octets / 1024)} Ko`;
  return `${(octets / 1024 / 1024).toFixed(1)} Mo`;
}

function extension(nom) {
  return nom.split(".").pop().toLowerCase();
}

export default function Sidebar({
  documents,
  selected,
  onToggle,
  onUpload,
  onDelete,
  uploading,
  status,
  theme,
  onTheme,
  open,
  conversations,
  courante,
  onOpenConversation,
  onDeleteConversation,
}) {
  const input = useRef(null);
  const [survol, setSurvol] = useState(false);

  function deposer(e) {
    e.preventDefault();
    setSurvol(false);
    if (e.dataTransfer.files.length) onUpload([...e.dataTransfer.files]);
  }

  let etat = { classe: "off", texte: "Serveur hors ligne", detail: "Lancez le backend" };
  if (status?.ollama && status.ready) etat = { classe: "on", texte: status.model, detail: "IA locale prête" };
  else if (status?.ollama) etat = { classe: "warn", texte: status.model, detail: "Modèle non téléchargé" };
  else if (status) etat = { classe: "off", texte: "Ollama arrêté", detail: "Lancez Ollama" };

  return (
    <aside className={`sidebar ${open ? "open" : ""}`}>
      <div className="brand">
        <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
          <rect width="32" height="32" rx="7" />
          <path d="M10 8h9l4 4v12H10z" />
          <path className="brand-lines" d="M13 17h7M13 20.5h5" />
        </svg>
        <span className="brand-name">DocuSearch</span>
        <button className="icon-btn" onClick={onTheme} aria-label={theme === "dark" ? "Passer en thème clair" : "Passer en thème sombre"}>
          {theme === "dark" ? <Sun /> : <Moon />}
        </button>
      </div>

      <section
        className={`library ${survol ? "drop" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setSurvol(true);
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setSurvol(false)}
        onDrop={deposer}
      >
        <div className="side-head">
          <h2>Bibliothèque</h2>
          {documents.length > 0 && (
            <span className="count">
              {selected.length}/{documents.length} sélectionnés
            </span>
          )}
        </div>

        <input
          ref={input}
          type="file"
          accept=".pdf,.docx,.txt"
          multiple
          hidden
          onChange={(e) => {
            onUpload([...e.target.files]);
            e.target.value = "";
          }}
        />
        <button className="btn-primary import" onClick={() => input.current?.click()} disabled={uploading}>
          {uploading ? <span className="spinner" /> : <Upload width={16} height={16} />}
          {uploading ? "Analyse en cours…" : "Importer des documents"}
        </button>
        <p className="import-hint">
          PDF, Word ou texte, jusqu'à 25 Mo. Vous pouvez aussi les glisser ici.
          {status?.ocr && " Les PDF scannés sont lus par OCR."}
        </p>

        {documents.length === 0 ? (
          <p className="side-empty">Votre bibliothèque est vide.</p>
        ) : (
          <ul className="doc-list">
            {documents.map((doc) => {
              const actif = selected.includes(doc.id);
              const ext = extension(doc.name);
              return (
                <li key={doc.id} className={`doc ${actif ? "active" : ""}`}>
                  <label>
                    <input type="checkbox" checked={actif} onChange={() => onToggle(doc.id)} />
                    <span className={`doc-type ${ext}`}>{ext}</span>
                    <span className="doc-info">
                      <span className="doc-name" title={doc.name}>
                        {doc.name}
                      </span>
                      <span className="doc-meta">
                        {doc.pages ? `${doc.pages} page${doc.pages > 1 ? "s" : ""}, ` : ""}
                        {taille(doc.size)}
                      </span>
                    </span>
                  </label>
                  <button className="icon-btn row-delete" onClick={() => onDelete(doc.id)} aria-label={`Supprimer ${doc.name}`}>
                    <Trash width={15} height={15} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {conversations.length > 0 && (
        <section className="history">
          <div className="side-head">
            <h2>Recherches récentes</h2>
          </div>
          <ul className="history-list">
            {conversations.map((c) => (
              <li key={c.id} className={c.id === courante ? "active" : ""}>
                <button className="history-open" onClick={() => onOpenConversation(c.id)} title={c.titre}>
                  <span className="history-title">{c.titre}</span>
                  <span className="history-date">{dateCourte(c.date)}</span>
                </button>
                <button
                  className="icon-btn row-delete"
                  onClick={() => onDeleteConversation(c.id)}
                  aria-label="Supprimer cette recherche"
                >
                  <Trash width={14} height={14} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="engine">
        <span className={`dot ${etat.classe}`} />
        <div>
          <div className="engine-name">{etat.texte}</div>
          <div className="engine-detail">{etat.detail}</div>
        </div>
      </div>
    </aside>
  );
}
