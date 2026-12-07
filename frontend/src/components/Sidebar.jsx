import { useRef, useState } from "react";
import { Book, Chat, File, Moon, Sun, Trash, Upload } from "./Icons";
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

  let etat = { classe: "off", texte: "Serveur hors ligne" };
  if (status?.ollama && status.ready) etat = { classe: "on", texte: status.model };
  else if (status?.ollama) etat = { classe: "warn", texte: `Modèle ${status.model} absent` };
  else if (status) etat = { classe: "off", texte: "Ollama non lancé" };

  return (
    <aside className={`sidebar ${open ? "open" : ""}`}>
      <div className="brand">
        <div className="brand-logo">
          <Book width={20} height={20} />
        </div>
        <div>
          <div className="brand-name">DocuSearch</div>
          <div className="brand-sub">Recherche documentaire</div>
        </div>
        <button className="icon-btn theme-btn" onClick={onTheme} title="Changer de thème">
          {theme === "dark" ? <Sun /> : <Moon />}
        </button>
      </div>

      <div
        className={`dropzone ${survol ? "over" : ""} ${uploading ? "busy" : ""}`}
        onClick={() => !uploading && input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setSurvol(true);
        }}
        onDragLeave={() => setSurvol(false)}
        onDrop={deposer}
      >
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
        <div className="dropzone-icon">{uploading ? <span className="spinner" /> : <Upload width={22} height={22} />}</div>
        <div className="dropzone-title">{uploading ? "Analyse du document…" : "Importer un document"}</div>
        <div className="dropzone-hint">
          Glissez-déposez ou cliquez · PDF, DOCX, TXT{status?.ocr ? " · OCR actif" : ""}
        </div>
      </div>

      <div className="section-title">
        <span>Documents</span>
        <span className="badge">{documents.length}</span>
      </div>

      <div className="doc-list">
        {documents.length === 0 && <p className="empty">Aucun document pour le moment.</p>}
        {documents.map((doc) => {
          const actif = selected.includes(doc.id);
          return (
            <div key={doc.id} className={`doc ${actif ? "active" : ""}`} onClick={() => onToggle(doc.id)}>
              <div className={`doc-icon ${extension(doc.name)}`}>
                <File width={16} height={16} />
                <span>{extension(doc.name)}</span>
              </div>
              <div className="doc-info">
                <div className="doc-name" title={doc.name}>
                  {doc.name}
                </div>
                <div className="doc-meta">
                  {taille(doc.size)}
                  {doc.pages ? ` · ${doc.pages} page${doc.pages > 1 ? "s" : ""}` : ""}
                </div>
              </div>
              <span className={`check ${actif ? "on" : ""}`} />
              <button
                className="icon-btn doc-delete"
                title="Supprimer"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(doc.id);
                }}
              >
                <Trash width={15} height={15} />
              </button>
            </div>
          );
        })}
      </div>

      {conversations.length > 0 && (
        <>
          <div className="section-title">
            <span>Historique</span>
            <span className="badge">{conversations.length}</span>
          </div>
          <div className="history-list">
            {conversations.map((c) => (
              <div
                key={c.id}
                className={`history-item ${c.id === courante ? "active" : ""}`}
                onClick={() => onOpenConversation(c.id)}
                title={c.titre}
              >
                <Chat width={15} height={15} />
                <span className="history-title">{c.titre}</span>
                <span className="history-date">{dateCourte(c.date)}</span>
                <button
                  className="icon-btn history-delete"
                  title="Supprimer la conversation"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteConversation(c.id);
                  }}
                >
                  <Trash width={14} height={14} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="status">
        <span className={`dot ${etat.classe}`} />
        <span>{etat.texte}</span>
        <span className="status-local">IA locale</span>
      </div>
    </aside>
  );
}
