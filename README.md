# Re-Dream Studio

Speculative UI design for generative AI prompting, by [Omid Akbari](https://omid-akbari.com).

**Live:** https://blue-grid.github.io/re-dreamstudio/

A prompt is set as one large sentence, and every word in it is an object you can edit, move, weigh and direct.

- **Words as objects.** Click a word to edit it. Hold it (or drag its ⠿ grip) to move it. Scroll over a selected word, or use − / +, to change its weight; the type gets heavier or lighter to match.
- **Keywords with direction.** Words like *photo*, *painting*, *forest*, *background* or *video* get a footnote marker. Right-click one to pick lighting, lens, film, mood, backdrop and more; your picks are written inline, e.g. `photo [lighting: blue hour, interior]`.
- **Negative prompt.** A red section for anything that must not appear. Write whole phrases (*crooked hands*) and press Tab to set the next one, or drag a word down into it.
- **Text-editor behaviour.** Drag across words to select, then type, delete, cut or copy. Small words (*of*, *by the*) stay plain text.
- **Three output syntaxes.** Natural language, weighted (`(word:1.3)`), or Midjourney (`--ar`, `--no`).
- **Generate, reframe, save.** Pick a ratio, generate, move the crop with the arrows or by dragging, and save exactly what the frame shows.
- **History.** Saved and generated prompts are listed with thumbnails and can be loaded back.

## API key

Image generation uses the [Stability AI](https://platform.stability.ai/) API (`stable-image/generate/core`) with your own key. Click **API key** in the top bar to add it. The key is stored only in your browser's local storage and is sent only to `api.stability.ai`. Keys from other providers do not work yet.

Everything else works without a key; you can always copy the compiled prompt into another tool.

## Run locally

It is a static site with no build step:

```sh
python -m http.server 5173
# open http://127.0.0.1:5173
```

Files: `index.html`, `styles.css`, `app.js`. Prompts, settings and history are kept in local storage.
