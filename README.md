# Nakládání – recepty

Rodinná databáze receptů na nakládání. Stránka je veřejná jen pro čtení, úpravy chrání heslo editora.

- `public/` – stránka (jeden soubor `index.html`) a fotky
- `netlify/functions/api.mts` – API a ukládání dat (Netlify Blobs)
- `netlify/functions/seed.json` – výchozí recepty, použijí se při prvním spuštění
- Heslo editora: proměnná prostředí `EDIT_PASSWORD` v Netlify

Nasazení: Netlify sestaví web automaticky po každém pushi do větve main.
