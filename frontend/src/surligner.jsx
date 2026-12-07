// surligne dans un passage les mots de la question (comme un surligneur sur une feuille)

const MOTS_VIDES = new Set(
  "le la les un une des de du d l et ou en au aux a est sont que qui quoi quel quelle quels quelles dans sur pour par avec ce cet cette ces se son sa ses leur leurs il elle ils elles on nous vous je tu y ne pas plus comment combien pourquoi quand ou donc".split(" ")
);

function normaliser(mot) {
  return mot.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export function motsCles(question) {
  return new Set(
    (question || "")
      .split(/[^\p{L}\p{N}]+/u)
      .map(normaliser)
      .filter((m) => m.length > 2 && !MOTS_VIDES.has(m))
  );
}

export default function Surligne({ texte, question }) {
  const cles = motsCles(question);
  if (cles.size === 0) return texte;

  // on découpe en gardant les séparateurs, pour reconstruire le texte à l'identique
  return texte.split(/([\p{L}\p{N}]+)/u).map((morceau, i) =>
    cles.has(normaliser(morceau)) ? <mark key={i}>{morceau}</mark> : morceau
  );
}
