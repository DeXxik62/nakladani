# Nakládání – recepty

Rodinná databáze receptů na nakládání. Stránka je veřejná jen pro čtení, úpravy chrání heslo editora.

- `public/` – stránka (jeden soubor `index.html`) a fotky
- `netlify/functions/api.mts` – API a ukládání dat (Netlify Blobs)
- `netlify/functions/seed.json` – výchozí recepty, použijí se při prvním spuštění
- Heslo editora: proměnná prostředí `EDIT_PASSWORD` v Netlify

Nasazení: Netlify sestaví web automaticky po každém pushi do větve main.

## Jednotný formát importu receptu

Každý recept musí mít všechna pole (JSON, bez fotky):

```json
{
  "nazev": "", "kategorie": "", "stav": "nápad|v přípravě|hotovo", "datum": "RRRR-MM-DD",
  "hodnoceni": 0, "doba": "doba nakládání", "zakladObjem": 500,
  "zdroj": "https://…", "ingredience": ["množství + surovina, jedna na řádek"],
  "postup": ["krok 1", "krok 2"], "upravit": ""
}
```

`zakladObjem` = velikost sklenice (ml), na kterou jsou množství v ingrediencích napsaná; podle něj se přepočítává. Ingredience musí začínat číslem (např. `300 ml octa`).
