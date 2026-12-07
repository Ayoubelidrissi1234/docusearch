import { useEffect, useRef } from "react";
import Message from "./Message";
import { Book, Menu, Plus, Send, Stop } from "./Icons";

const SUGGESTIONS = [
  "Résume ce document en quelques points",
  "Quelles sont les idées principales ?",
  "Quelles dates et chiffres sont mentionnés ?",
  "Quelle est la conclusion ?",
];

export default function Chat({ messages, question, setQuestion, onAsk, onStop, onNew, loading, hasDocuments, nbSelected, onMenu }) {
  const fin = useRef(null);
  const zone = useRef(null);

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  useEffect(() => {
    const t = zone.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = Math.min(t.scrollHeight, 160) + "px";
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

  return (
    <main className="chat">
      <header className="chat-header">
        <button className="icon-btn menu-btn" onClick={onMenu}>
          <Menu />
        </button>
        <div>
          <h1>Assistant documentaire</h1>
          <p>
            {hasDocuments
              ? `${nbSelected} document${nbSelected > 1 ? "s" : ""} sélectionné${nbSelected > 1 ? "s" : ""}`
              : "Importez un document pour commencer"}
          </p>
        </div>
        {messages.length > 0 && (
          <button className="ghost-btn new-btn" onClick={onNew} disabled={loading}>
            <Plus width={15} height={15} /> Nouvelle discussion
          </button>
        )}
      </header>

      <div className="messages">
        {messages.length === 0 ? (
          <div className="welcome">
            <div className="welcome-icon">
              <Book width={30} height={30} />
            </div>
            <h2>Que voulez-vous savoir&nbsp;?</h2>
            <p>
              Posez une question sur vos documents. Les réponses sont tirées uniquement de leur contenu,
              avec les passages sources.
            </p>
            {hasDocuments && (
              <div className="suggestions">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => onAsk(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="thread">
            {messages.map((m, i) => (
              <Message key={i} message={m} index={i} question={messages[i - 1]?.text || ""} />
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
            placeholder={hasDocuments ? "Posez votre question…" : "Importez d'abord un document"}
            disabled={!hasDocuments}
          />
          {loading ? (
            <button type="button" className="send stop" onClick={onStop} title="Arrêter">
              <Stop />
            </button>
          ) : (
            <button type="submit" className="send" disabled={!question.trim() || !hasDocuments} title="Envoyer">
              <Send />
            </button>
          )}
        </div>
        <div className="composer-hint">Entrée pour envoyer · Maj+Entrée pour aller à la ligne</div>
      </form>
    </main>
  );
}
