// Builds dist/index.html: one self-contained file (styles, scripts, sprite art, kraken and optional raster assets inlined).
// Usage: node tools/build.js
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), rd = p => fs.readFileSync(path.join(ROOT, p), "utf8");

// symbol sprite: src/art/symbols.js defines `const INK` and `const ART` (an inline <svg> sprite)
const ART = new Function(rd("src/art/symbols.js") + "\nreturn ART;")();

async function loadAssets() {
  // optional raster art from assets/ -> data URIs (the published artifact only allows inline images)
  let sharp = null; try { sharp = require("sharp"); } catch (e) { /* optional */ }
  const out = {}, MIME = { ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };
  const slots = [
    ["symbols", n => "sym_" + n, 320],
    ["background", n => "bg_" + n, 1920],
    ["board", n => "board_" + n, 512]
  ];
  for (const [dir, key, max] of slots) {
    const d = path.join(ROOT, "assets", dir);
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).sort()) {
      const ext = path.extname(f).toLowerCase(); if (!MIME[ext]) continue;
      const name = path.basename(f, ext), file = path.join(d, f);
      let buf = fs.readFileSync(file), mime = MIME[ext];
      if (sharp) { buf = await sharp(buf).resize({ width: max, height: max, fit: "inside", withoutEnlargement: true }).webp({ quality: dir === "background" ? 80 : 88 }).toBuffer(); mime = "image/webp"; }
      else if (buf.length > 400 * 1024) console.warn(`! ${dir}/${f} is ${(buf.length / 1024).toFixed(0)} KB – install sharp (npm i) to shrink assets automatically`);
      out[key(name)] = `data:${mime};base64,${buf.toString("base64")}`;
    }
  }
  return out;
}

(async () => {
  const assets = await loadAssets();
  const kraken = rd("src/kraken/kraken.js").replace("/*KRAKEN_DATA*/", () => rd("src/kraken/kraken_data.json").trim());
  const game = rd("src/game.js").replace("/*KRAKEN_JS*/", () => kraken).replace("/*ASSETS*/{}", () => JSON.stringify(assets));
  const html = rd("src/index.html")
    .replace("/*STYLES*/", () => rd("src/styles.css").trimEnd())
    .replace("/*GAME*/", () => game.trimEnd())
    .replace("<!--ART-->", () => ART.trim())
    .replace("<!--KRAKEN-->", () => rd("src/kraken/kraken_markup.html"));
  fs.mkdirSync(path.join(ROOT, "dist"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "dist/index.html"), html);
  new Function(html.split("<script>")[1].split("</script>")[0]); // syntax check
  const keys = Object.keys(assets);
  console.log(`dist/index.html  ${(html.length / 1024).toFixed(0)} KB${keys.length ? "  assets: " + keys.join(", ") : ""}`);
})();
