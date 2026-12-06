# מגב דו־כיווני

A floor squeegee that moves water both ways: push and it pushes the water forward, pull and it pulls the water back, without lifting it off the floor.

- `index.html`: interactive 3D model on a wet floor, with the mechanism drawings and the parts spec (Hebrew).
- `model.js`: the 3D geometry (three.js r147), shared by the page and the STL exporter.
- `model/*.stl`: one STL per part (millimetres, Z up, handle upright) and `squeegee-assembled.stl`.
- `tools/export-stl.cjs`: regenerates the STL files: `cd magav/tools && npm install && npm run stl`.

How it works: the head hangs on a free pin 72 mm above the floor and carries two rubber blades 29 mm either side of centre. Drag on the rubber, acting below the pin, tips the head up to 5° toward the direction of travel, so the leading blade seals and the trailing one lifts 5 mm. Because the handle sits on a free pin, pulling it doesn't tip the head, and a 440 g steel bar inside keeps it on the floor.

Concept model: dimensions, materials and the calculation are a starting point for a prototype, not a tested product.
