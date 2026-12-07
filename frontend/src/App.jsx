import { useEffect, useRef, useState } from "react";
import Sidebar from "./components/Sidebar";
import Chat from "./components/Chat";
import SourcesPanel from "./components/SourcesPanel";
import { askQuestion, deleteDocument, getDocuments, getStatus, uploadDocument } from "./api";
import { chargerConversations, enregistrerConversations, nettoyer, nouvelId } from "./historique";

export default function App() {
  const [documents, setDocuments] = useState([]);
  const [selected, setSelected] = useState([]);
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState(chargerConversations);
  const [courante, setCourante] = useState(null);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState(null);
  const [toast, setToast] = useState("");
  const [menu, setMenu] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "light");
  // réponse dont les sources sont affichées à droite, et citation cliquée
  const [vue, setVue] = useState(null);
  const [citation, setCitation] = useState(null);
  const controller = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    getDocuments()
      .then((docs) => {
        setDocuments(docs);
        setSelected(docs.map((d) => d.id));
      })
      .catch(() => afficher("Le serveur backend ne répond pas."));

    const verifier = () => getStatus().then(setStatus).catch(() => setStatus({ ollama: false }));
    verifier();
    const timer = setInterval(verifier, 15000);
    return () => clearInterval(timer);
  }, []);

  // sauvegarde de la conversation en cours, une fois la réponse terminée
  useEffect(() => {
    if (loading || messages.length === 0) return;
    const id = courante || nouvelId();
    if (!courante) setCourante(id);

    setConversations((liste) => {
      const ancienne = liste.find((c) => c.id === id);
      const conversation = {
        id,
        titre: ancienne?.titre || messages[0].text.slice(0, 60),
        date: Date.now(),
        messages: messages.map(nettoyer),
      };
      const nouvelle = [conversation, ...liste.filter((c) => c.id !== id)];
      enregistrerConversations(nouvelle);
      return nouvelle;
    });
  }, [messages, loading]);

  function nouvelleDiscussion() {
    setCourante(null);
    setMessages([]);
    setVue(null);
    setCitation(null);
  }

  function voirSources(index, numero) {
    setVue(index);
    setCitation(numero);
  }

  function ouvrirConversation(id) {
    if (loading) return;
    const conversation = conversations.find((c) => c.id === id);
    if (!conversation) return;
    setCourante(id);
    setMessages(conversation.messages);
    setVue(null);
    setCitation(null);
    setMenu(false);
  }

  function supprimerConversation(id) {
    const reste = conversations.filter((c) => c.id !== id);
    setConversations(reste);
    enregistrerConversations(reste);
    if (id === courante) nouvelleDiscussion();
  }

  function afficher(texte) {
    setToast(texte);
    setTimeout(() => setToast(""), 4000);
  }

  async function importer(fichiers) {
    setUploading(true);
    for (const f of fichiers) {
      try {
        const doc = await uploadDocument(f);
        setDocuments((d) => [...d, doc]);
        setSelected((s) => [...s, doc.id]);
      } catch (e) {
        afficher(`${f.name} : ${e.message}`);
      }
    }
    setUploading(false);
  }

  async function supprimer(id) {
    await deleteDocument(id);
    setDocuments((d) => d.filter((doc) => doc.id !== id));
    setSelected((s) => s.filter((x) => x !== id));
  }

  function basculer(id) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  function majDernier(modif) {
    setMessages((m) => {
      const copie = [...m];
      copie[copie.length - 1] = { ...copie[copie.length - 1], ...modif(copie[copie.length - 1]) };
      return copie;
    });
  }

  async function demander(texte) {
    const q = texte.trim();
    if (!q || loading) return;
    if (selected.length === 0) {
      afficher("Sélectionnez au moins un document.");
      return;
    }

    // les derniers échanges réussis, pour comprendre une question de suivi
    const historique = [];
    for (let i = 0; i + 1 < messages.length; i += 2) {
      const reponse = messages[i + 1];
      if (reponse.text && !reponse.error && !reponse.stopped) {
        historique.push({ role: "user", content: messages[i].text }, { role: "assistant", content: reponse.text });
      }
    }

    setQuestion("");
    setLoading(true);
    setVue(messages.length + 1);
    setCitation(null);
    setMessages((m) => [...m, { role: "user", text: q }, { role: "assistant", text: "", loading: true }]);
    controller.current = new AbortController();

    try {
      await askQuestion(
        q,
        selected,
        historique.slice(-4),
        (ev) => {
          if (ev.type === "sources") majDernier(() => ({ sources: ev.sources }));
          if (ev.type === "token") majDernier((m) => ({ text: m.text + ev.text }));
          if (ev.type === "error") majDernier(() => ({ error: ev.message }));
        },
        controller.current.signal
      );
    } catch (e) {
      if (e.name === "AbortError") majDernier(() => ({ stopped: true }));
      else majDernier(() => ({ error: e.message }));
    }

    majDernier(() => ({ loading: false }));
    setLoading(false);
  }

  // par défaut, le panneau montre les sources de la dernière réponse
  let affichee = vue;
  if (affichee == null || !messages[affichee]) {
    affichee = messages.findLastIndex((m) => m.role === "assistant");
  }

  return (
    <div className={`app ${messages.length ? "" : "sans-sources"}`}>
      <Sidebar
        documents={documents}
        selected={selected}
        onToggle={basculer}
        onUpload={importer}
        onDelete={supprimer}
        uploading={uploading}
        status={status}
        theme={theme}
        onTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
        open={menu}
        conversations={conversations}
        courante={courante}
        onOpenConversation={ouvrirConversation}
        onDeleteConversation={supprimerConversation}
      />
      {menu && <div className="overlay" onClick={() => setMenu(false)} />}
      <Chat
        messages={messages}
        question={question}
        setQuestion={setQuestion}
        onAsk={demander}
        onStop={() => controller.current?.abort()}
        onNew={nouvelleDiscussion}
        loading={loading}
        documents={documents}
        selected={selected}
        vue={affichee}
        onSources={voirSources}
        onMenu={() => setMenu(true)}
      />
      <SourcesPanel message={messages[affichee]} question={messages[affichee - 1]?.text || ""} citation={citation} />
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
