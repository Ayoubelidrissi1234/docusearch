// rendu simple du markdown renvoyé par le modèle + citations cliquables

const CITATION = /^\[\d+(?:\s*,\s*\d+)*\](?:\s*,?\s*\[\d+(?:\s*,\s*\d+)*\])*$/;

function inline(texte, onCite, cle) {
  const morceaux = texte.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[\d+(?:\s*,\s*\d+)*\](?:\s*,?\s*\[\d+(?:\s*,\s*\d+)*\])*)/g);
  return morceaux.map((m, i) => {
    const k = `${cle}-${i}`;
    if (/^\*\*[^*]+\*\*$/.test(m)) return <strong key={k}>{m.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(m)) return <em key={k}>{m.slice(1, -1)}</em>;
    if (CITATION.test(m)) {
      return [...new Set(m.match(/\d+/g))].map((n) => (
        <button key={`${k}-${n}`} className="cite" onClick={() => onCite?.(Number(n))}>
          {n}
        </button>
      ));
    }
    return m;
  });
}

export default function Markdown({ text, onCite }) {
  const lignes = text.split("\n");
  const blocs = [];
  let liste = null;

  const fermerListe = () => {
    if (liste) blocs.push(liste);
    liste = null;
  };

  lignes.forEach((ligne, i) => {
    const puce = ligne.match(/^\s*[-*•]\s+(.*)/);
    const numero = ligne.match(/^\s*(\d+)[.)]\s+(.*)/);
    const titre = ligne.match(/^#{1,4}\s+(.*)/);

    if (puce || numero) {
      const type = puce ? "ul" : "ol";
      if (!liste || liste.type !== type) {
        fermerListe();
        liste = { type, items: [], key: i };
      }
      liste.items.push(inline(puce ? puce[1] : numero[2], onCite, i));
      return;
    }

    fermerListe();
    if (titre) blocs.push({ type: "h", content: inline(titre[1], onCite, i), key: i });
    else if (ligne.trim()) blocs.push({ type: "p", content: inline(ligne, onCite, i), key: i });
  });
  fermerListe();

  return (
    <div className="markdown">
      {blocs.map((b) => {
        if (b.type === "h") return <h4 key={b.key}>{b.content}</h4>;
        if (b.type === "p") return <p key={b.key}>{b.content}</p>;
        const Liste = b.type;
        return (
          <Liste key={b.key}>
            {b.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </Liste>
        );
      })}
    </div>
  );
}
