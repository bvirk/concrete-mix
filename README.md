# concrete-mix

`concrete-mix.js` is a Node.js console program that calculates the volumes of cement, stone, sand and water needed for concrete of strength 8, 12, 20, 25, 35 or 40.

```sh
node concrete-mix.js <strength> [ingredient] <volume>
```

- `node concrete-mix.js 20 1000` uses 1000 as the final concrete volume.
- `node concrete-mix.js 20 cement 250` uses 250 as the volume of cement.

Open `index.html` for a browser version with an editable volume grid and clickable strength line. Its JavaScript and styles live in `calculator.js` and `styles.css`.

