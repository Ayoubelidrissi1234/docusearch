import { useEffect, useRef } from "react";
import Message from "./Message";
import { Menu, Plus, Send, Stop } from "./Icons";

const SUGGESTIONS = [
  "Résume ce document en quelques points",
  "Quelles sont les idées principales ?",
  "Quelles dates et quels chiffres sont mentionnés ?",
  "Quelle est la conclusion ?",
];

export default function Chat({
  messages,
  question,
  setQuestion,
  onAsk,
  onStop,
  onNew,
  loading,
  documents,
  selected,
  vue,
  onSources,
  onMenu,
}) {
  const fin = useRef(null);
  const zone = useRef(null);

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, messages[messages.length - 1]?.text]);

  useEffect(() => {
    const t = zone.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = Math.min(t.scrollHeight, 180) + "px";
  }, [question]);

  function envoyer(e) {
    e?.preventDefault();
    onAsk(question);
  }

  function touche(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      envoyer();
    }
  }

  const choisis = documents.filter((d) => selected.includes(d.id));
  const titre = messages.length ? messages[0].text : "Nouvelle recherche";

  let portee = "Aucun document importé";
  if (documents.length) {
    portee =
      choisis.length === 0
        ? "Aucun document sélectionné"
        : choisis.length === 1
        ? `Recherche dans ${choisis[0].name}`
        : `Recherche dans ${choisis.length} documents`;
  }

  return (
    <main className="chat">
      <header className="chat-header">
        <button className="icon-btn menu-btn" onClick={onMenu} aria-label="Ouvrir la bibliothèque">
          <Menu />
        </button>
        <div className="chat-title">
          <h1 title={titre}>{titre}</h1>
          <p>{portee}</p>
        </div>
        {messages.length > 0 && (
          <button className="btn-secondary" onClick={onNew} disabled={loading} aria-label="Nouvelle recherche">
            <Plus width={15} height={15} /> <span className="btn-label">Nouvelle recherche</span>
          </button>
        )}
      </header>

      <div className="messages">
        {messages.length === 0 ? (
          <div className="welcome">
            {documents.length === 0 ? (
              <>
                <h2>Commencez par importer un document</h2>
                <p>
                  Ajoutez un PDF, un fichier Word ou un fichier texte depuis la bibliothèque. Vous pourrez ensuite lui
                  poser des questions : chaque réponse indique les passages et les pages d'où elle vient.
                </p>
              </>
            ) : (
              <>
                <h2>Que cherchez-vous dans {choisis.length === 1 ? "ce document" : "ces documents"} ?</h2>
                <p>
                  Les réponses s'appuient uniquement sur le contenu des documents sélectionnés. Si l'information n'y
                  figure pas, DocuSearch vous le dit.
                </p>
                <ul className="suggestions">
                  {SUGGESTIONS.map((s) => (
                    <li key={s}>
                      <button onClick={() => onAsk(s)} disabled={choisis.length === 0}>
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        ) : (
          <div className="thread">
            {messages.map((m, i) => (
              <Message
                key={i}
                message={m}
                index={i}
                question={messages[i - 1]?.text || ""}
                selectionne={i === vue}
                onSources={onSources}
              />
            ))}
            <div ref={fin} />
          </div>
        )}
      </div>

      <form className="composer" onSubmit={envoyer}>
        <div className="composer-box">
          <textarea
            ref={zone}
            rows={1}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={touche}
            placeholder={documents.length ? "Posez une question sur vos documents" : "Importez d'abord un document"}
            disabled={!documents.length}
            aria-label="Votre question"
          />
          {loading ? (
            <button type="button" className="send stop" onClick={onStop} aria-label="Arrêter la réponse">
              <Stop />
            </button>
          ) : (
            <button
              type="submit"
              className="send"
              disabled={!question.trim() || !documents.length}
              aria-label="Envoyer la question"
            >
              <Send />
            </button>
          )}
        </div>
        <p className="composer-hint">Entrée pour envoyer, Maj+Entrée pour aller à la ligne</p>
      </form>
    </main>
  );
}
