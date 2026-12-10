# map_ruler
Upload a map, set the scale, measure the distance

A single static page (Vite + React + Tailwind CSS). Images stay in the browser tab: nothing is uploaded or saved.

## Usage

1. Upload an image (button, drag & drop, or paste).
2. **Set scale**: click two points on something of known length (e.g. the map's scale bar), then enter its real length and unit.
3. Measure **Distance** (polyline) or **Area** (polygon) and pick the display unit (mm, cm, m, km, in, ft, yd, mi).

Controls: scroll to zoom, drag to pan, double-click / right-click / Enter to finish a shape, Ctrl+Z (or Backspace) to undo a point, Ctrl+Y (or Ctrl+Shift+Z) to redo it, Esc to cancel.
Shortcuts: `S` scale, `D` distance, `A` area, `V` pan.

## Development

```sh
npm install
npm run dev     # start dev server
npm run build   # production build in dist/
npm run lint
```
