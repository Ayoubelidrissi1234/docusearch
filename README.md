# DocuSearch – Recherche documentaire IA

Application web qui permet d'importer des documents (PDF, DOCX, TXT) et de poser des questions dessus.
L'IA répond uniquement à partir du contenu des documents et affiche les passages utilisés (avec la page pour les PDF).

L'IA tourne en local avec **Ollama** : gratuit, sans clé API et sans internet.

## Technologies

- Backend : Python, FastAPI
- Frontend : React (Vite)
- IA : Ollama (modèle `qwen2:7b`)

## Fonctionnement

1. Le document est lu (pypdf pour les PDF) puis découpé en passages.
2. À chaque question, les passages les plus pertinents sont retrouvés avec l'algorithme **BM25**.
   Pour un petit document, tout le texte est utilisé.
3. Ces passages sont envoyés au modèle avec la question ; la réponse est affichée en direct (streaming)
   avec des numéros de sources cliquables.

## Fonctionnalités

- Import de PDF, Word (.docx) et texte, avec OCR des PDF scannés (si Tesseract est installé)
- Documents sauvegardés dans une base SQLite (`backend/documents.db`) : ils restent après un redémarrage
- Questions de suivi : les derniers échanges sont envoyés au modèle (« et combien a-t-elle coûté ? »)
- Historique des conversations, sauvegardé dans le navigateur
- Export d'une réponse et de ses sources en texte (.txt) ou en PDF
- Thème clair / sombre, affichage adapté au téléphone

## Structure

```
backend/
  main.py              API : upload, OCR, SQLite, recherche BM25, appel à Ollama
  requirements.txt
  .env.example
frontend/
  src/App.jsx          état de l'application
  src/api.js           appels au backend
  src/historique.js    sauvegarde des conversations (localStorage)
  src/export.js        export d'une réponse en .txt ou en PDF
  src/surligner.jsx    surligne les mots de la question dans les passages sources
  src/components/      Sidebar, Chat, Message, SourcesPanel, Markdown, Icons
  src/styles.css       thème clair / sombre
```

## Installation

1. Installer Ollama : https://ollama.com puis télécharger le modèle :

```
ollama pull qwen2:7b
```

2. Backend :

```
cd backend
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
```

3. Frontend :

```
cd frontend
npm install
```

4. Optionnel, pour lire les PDF scannés : installer Tesseract OCR
   (https://github.com/UB-Mannheim/tesseract/wiki) en cochant la langue française.
   S'il n'est pas dans `C:\Program Files\Tesseract-OCR`, indiquer son chemin dans `backend/.env`
   (`TESSERACT_CMD=...`).

## Lancement

Ollama doit être lancé (icône dans la barre des tâches).

Dans VS Code : `Ctrl+Shift+B` lance le backend et le frontend.

Ou à la main, dans deux terminaux :

```
cd backend
.venv\Scripts\python.exe -m uvicorn main:app --port 8000
```

```
cd frontend
npm run dev
```

Ouvrir http://localhost:5173

## Changer de modèle

Copier `backend/.env.example` en `backend/.env` et modifier `OLLAMA_MODEL`
(par exemple `llama3.2:3b`, plus rapide sur un PC sans carte graphique).

## Routes

| Méthode | Route | Description |
|---|---|---|
| GET | /api/status | état d'Ollama, du modèle et de l'OCR |
| POST | /api/upload | importer un fichier |
| GET | /api/documents | liste des documents |
| DELETE | /api/documents/{id} | supprimer un document |
| POST | /api/ask | poser une question, avec l'historique (réponse en streaming) |
