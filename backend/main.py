import io
import json
import math
import os
import re
import shutil
import sqlite3
import unicodedata
import uuid
import zipfile
import xml.etree.ElementTree as ET
from collections import Counter

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from pypdf import PdfReader

try:
    import pytesseract
    from PIL import Image
except ImportError:
    pytesseract = None

load_dotenv()

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2:7b")
TESSERACT = os.getenv("TESSERACT_CMD") or shutil.which("tesseract") or r"C:\Program Files\Tesseract-OCR\tesseract.exe"
BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "documents.db")
MAX_SIZE = 25 * 1024 * 1024
TEXTE_COURT = 12000   # en dessous, on envoie tout le document au modèle
NB_PASSAGES = 6
HISTORIQUE_MAX = 4    # nombre de messages précédents envoyés au modèle

PROMPT = """Tu es un assistant de recherche documentaire.
Tu réponds à la question en utilisant UNIQUEMENT les extraits du document donnés ci-dessous.
Après chaque information, indique le numéro de l'extrait entre crochets, par exemple [1] ou [2].
Si la réponse n'est pas dans les extraits, réponds exactement : "Cette information ne figure pas dans le document."
La conversation précédente sert seulement à comprendre la question (par exemple "et en 2030 ?") :
la réponse vient toujours des extraits, avec leurs numéros entre crochets.
N'invente rien. Réponds en français, de façon claire et structurée."""

app = FastAPI(title="Recherche documentaire")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

documents = {}


# ---------------- Lecture des fichiers ----------------

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def lire_docx(data):
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            root = ET.fromstring(z.read("word/document.xml"))
    except Exception:
        raise HTTPException(400, "Fichier Word illisible (format .docx uniquement).")

    lignes = []
    for p in root.iter(W + "p"):
        texte = ""
        for el in p.iter():
            if el.tag == W + "t" and el.text:
                texte += el.text
            elif el.tag == W + "tab":
                texte += "\t"
            elif el.tag == W + "br":
                texte += "\n"
        if texte.strip():
            lignes.append(texte.strip())
    return "\n".join(lignes)


def ocr_disponible():
    return pytesseract is not None and os.path.isfile(TESSERACT)


def ocr_page(page):
    """Lit le texte des images d'une page scannée avec Tesseract."""
    pytesseract.pytesseract.tesseract_cmd = TESSERACT
    texte = []
    for image in page.images:
        try:
            img = Image.open(io.BytesIO(image.data))
            texte.append(pytesseract.image_to_string(img, lang="fra+eng"))
        except Exception:
            continue
    return "\n".join(texte)


def lire_fichier(nom, data):
    """Retourne une liste de (numéro de page ou None, texte)."""
    ext = nom.lower().rsplit(".", 1)[-1]

    if ext == "pdf":
        try:
            reader = PdfReader(io.BytesIO(data))
            pages = [(i + 1, page.extract_text() or "") for i, page in enumerate(reader.pages)]
        except Exception:
            raise HTTPException(400, "PDF illisible ou protégé.")

        # pages sans texte : probablement des scans, on tente l'OCR
        vides = [i for i, (_, t) in enumerate(pages) if not t.strip()]
        if vides and ocr_disponible():
            for i in vides:
                pages[i] = (i + 1, ocr_page(reader.pages[i]))

        if not any(t.strip() for _, t in pages):
            if not ocr_disponible():
                raise HTTPException(400, "Ce PDF est un scan. Installez Tesseract OCR pour pouvoir le lire.")
            raise HTTPException(400, "Aucun texte n'a pu être lu dans ce PDF, même avec l'OCR.")
        return pages

    if ext == "docx":
        return [(None, lire_docx(data))]

    if ext == "txt":
        try:
            return [(None, data.decode("utf-8"))]
        except UnicodeDecodeError:
            return [(None, data.decode("latin-1"))]

    raise HTTPException(400, "Format non supporté (PDF, DOCX ou TXT).")


# ---------------- Découpage et recherche (BM25) ----------------

MOTS_VIDES = set("""
le la les un une des du de d l au aux et ou en dans sur pour par avec sans ce cet cette ces
son sa ses leur leurs mon ma mes ton ta tes notre nos votre vos qui que quoi dont ou est sont
a ont etre avoir il elle ils elles on nous vous je tu se ne pas plus y quel quelle quels
quelles comment pourquoi quand combien the of and to in is are what
""".split())


def normaliser(texte):
    texte = unicodedata.normalize("NFD", texte.lower())
    return "".join(c for c in texte if unicodedata.category(c) != "Mn")


def mots(texte):
    return [m for m in re.findall(r"[a-z0-9]+", normaliser(texte)) if len(m) > 1 and m not in MOTS_VIDES]


def decouper(pages, taille=180, pas=140):
    passages = []
    for page, texte in pages:
        liste = texte.split()
        for debut in range(0, max(len(liste), 1), pas):
            morceau = " ".join(liste[debut:debut + taille]).strip()
            if morceau:
                passages.append({"page": page, "texte": morceau, "mots": Counter(mots(morceau))})
            if debut + taille >= len(liste):
                break
    return passages


def bm25(question, passages, k1=1.5, b=0.75):
    termes = set(mots(question))
    if not termes or not passages:
        return [0.0] * len(passages)

    n = len(passages)
    longueur_moy = sum(sum(p["mots"].values()) for p in passages) / n
    scores = []
    for p in passages:
        longueur = sum(p["mots"].values())
        score = 0.0
        for t in termes:
            tf = p["mots"].get(t, 0)
            if tf == 0:
                continue
            df = sum(1 for q in passages if t in q["mots"])
            idf = math.log(1 + (n - df + 0.5) / (df + 0.5))
            score += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * longueur / longueur_moy))
        scores.append(score)
    return scores


def choisir_passages(question, docs):
    passages = [dict(p, document=d["name"]) for d in docs for p in d["passages"]]
    total = sum(len(p["texte"]) for p in passages)

    if total <= TEXTE_COURT:
        return passages

    scores = bm25(question, passages)
    classes = sorted(range(len(passages)), key=lambda i: scores[i], reverse=True)
    meilleurs = [i for i in classes[:NB_PASSAGES] if scores[i] > 0]

    # question générale ("résume le document") : on prend des passages répartis dans le document
    if not meilleurs:
        pas = max(1, len(passages) // NB_PASSAGES)
        meilleurs = list(range(0, len(passages), pas))[:NB_PASSAGES]

    return [passages[i] for i in sorted(meilleurs)]


# ---------------- Base de données (SQLite) ----------------
# On garde le texte de chaque page : les passages sont recalculés au démarrage.

def connexion():
    con = sqlite3.connect(BASE)
    con.execute("""CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        nom TEXT NOT NULL,
        taille INTEGER NOT NULL,
        pages TEXT NOT NULL,
        ajoute_le TEXT DEFAULT CURRENT_TIMESTAMP
    )""")
    return con


def sauvegarder(doc_id, nom, taille, pages):
    with connexion() as con:
        con.execute("INSERT INTO documents (id, nom, taille, pages) VALUES (?, ?, ?, ?)",
                    (doc_id, nom, taille, json.dumps(pages, ensure_ascii=False)))


def effacer(doc_id):
    with connexion() as con:
        con.execute("DELETE FROM documents WHERE id = ?", (doc_id,))


def creer_document(doc_id, nom, taille, pages):
    return {
        "id": doc_id,
        "name": nom,
        "size": taille,
        "pages": len(pages) if pages[0][0] else None,
        "passages": decouper(pages),
    }


def charger_documents():
    with connexion() as con:
        lignes = con.execute("SELECT id, nom, taille, pages FROM documents ORDER BY ajoute_le").fetchall()
    for doc_id, nom, taille, pages in lignes:
        pages = [tuple(p) for p in json.loads(pages)]
        documents[doc_id] = creer_document(doc_id, nom, taille, pages)


charger_documents()


# ---------------- Routes ----------------

@app.get("/api/status")
async def status():
    try:
        async with httpx.AsyncClient(timeout=3) as client:
            r = await client.get(f"{OLLAMA_URL}/api/tags")
            modeles = [m["name"] for m in r.json().get("models", [])]
    except Exception:
        return {"ollama": False, "model": OLLAMA_MODEL, "ready": False, "ocr": ocr_disponible()}
    return {"ollama": True, "model": OLLAMA_MODEL, "ready": OLLAMA_MODEL in modeles, "ocr": ocr_disponible()}


@app.post("/api/upload")
async def upload(file: UploadFile = File(...)):
    data = await file.read()
    if not data:
        raise HTTPException(400, "Fichier vide.")
    if len(data) > MAX_SIZE:
        raise HTTPException(400, "Fichier trop volumineux (25 Mo max).")

    pages = lire_fichier(file.filename, data)
    doc_id = uuid.uuid4().hex[:12]
    doc = creer_document(doc_id, file.filename, len(data), pages)
    if not doc["passages"]:
        raise HTTPException(400, "Le document ne contient pas de texte.")

    sauvegarder(doc_id, file.filename, len(data), pages)
    documents[doc_id] = doc
    return infos(doc)


def infos(d):
    return {"id": d["id"], "name": d["name"], "size": d["size"], "pages": d["pages"]}


@app.get("/api/documents")
def liste_documents():
    return [infos(d) for d in documents.values()]


@app.delete("/api/documents/{doc_id}")
def supprimer_document(doc_id: str):
    if doc_id not in documents:
        raise HTTPException(404, "Document introuvable.")
    del documents[doc_id]
    effacer(doc_id)
    return {"ok": True}


class Echange(BaseModel):
    role: str
    content: str


class Question(BaseModel):
    question: str
    document_ids: list[str] = []
    historique: list[Echange] = []


def preparer_historique(historique):
    """Garde les derniers messages, sans les numéros de sources (ils ne veulent plus rien dire)."""
    messages = []
    for e in historique[-HISTORIQUE_MAX:]:
        if e.role not in ("user", "assistant") or not e.content.strip():
            continue
        texte = re.sub(r"\s*\[\d+(?:\s*,\s*\d+)*\]", "", e.content).strip()
        messages.append({"role": e.role, "content": texte[:1500]})
    return messages


@app.post("/api/ask")
async def ask(q: Question):
    question = q.question.strip()
    if not question:
        raise HTTPException(400, "La question est vide.")

    ids = q.document_ids or list(documents)
    docs = [documents[i] for i in ids if i in documents]
    if not docs:
        raise HTTPException(400, "Aucun document chargé.")

    historique = preparer_historique(q.historique)

    # pour une question de suivi ("et en 2030 ?"), on cherche aussi avec la question précédente
    precedente = next((m["content"] for m in reversed(historique) if m["role"] == "user"), "")
    passages = choisir_passages(f"{precedente} {question}", docs)
    sources = [
        {"number": i + 1, "document": p["document"], "page": p["page"], "text": p["texte"]}
        for i, p in enumerate(passages)
    ]
    extraits = "\n\n".join(
        f"[{s['number']}] ({s['document']}{', page ' + str(s['page']) if s['page'] else ''})\n{s['text']}"
        for s in sources
    )

    async def generer():
        yield json.dumps({"type": "sources", "sources": sources}) + "\n"
        corps = {
            "model": OLLAMA_MODEL,
            "stream": True,
            "options": {"temperature": 0.2, "num_ctx": 8192},
            "messages": [
                {"role": "system", "content": PROMPT},
                *historique,
                {"role": "user", "content": f"EXTRAITS DU DOCUMENT :\n\n{extraits}\n\nQUESTION : {question}"},
            ],
        }
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(300, connect=5)) as client:
                async with client.stream("POST", f"{OLLAMA_URL}/api/chat", json=corps) as r:
                    if r.status_code != 200:
                        await r.aread()
                        raise RuntimeError(r.json().get("error", f"erreur {r.status_code}"))
                    async for ligne in r.aiter_lines():
                        if not ligne:
                            continue
                        morceau = json.loads(ligne)
                        texte = morceau.get("message", {}).get("content", "")
                        if texte:
                            yield json.dumps({"type": "token", "text": texte}) + "\n"
                        if morceau.get("done"):
                            break
            yield json.dumps({"type": "done"}) + "\n"
        except httpx.ConnectError:
            yield json.dumps({"type": "error", "message": "Ollama n'est pas lancé. Démarrez l'application Ollama."}) + "\n"
        except Exception as e:
            yield json.dumps({"type": "error", "message": f"Erreur du modèle : {e}"}) + "\n"

    return StreamingResponse(generer(), media_type="application/x-ndjson")
