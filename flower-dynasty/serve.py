"""Serves the prototype at http://localhost:8137/ and the picture prompts at http://localhost:8137/prompts/ (this folder).
The browser keeps nothing, so a reload always shows the newest version. The prompts page can save finished pictures, videos
and sounds into new-art/: only under a "Save as" name from prompts-animation.md; an older file moves to new-art/old/."""
import re, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

HERE = Path(__file__).resolve().parent
GAME = HERE.parent / "flower-dynasty-web"
ART = HERE / "new-art"
MAX = 300 * 1024 * 1024
KIND = {".png": lambda b: b[:8] == b"\x89PNG\r\n\x1a\n", ".mp4": lambda b: b[4:8] == b"ftyp", ".mp3": lambda b: b[:3] == b"ID3" or (b[0] == 255 and b[1] >= 224)}


class Fresh(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        self.directory, rest = (str(HERE), path[len("/prompts"):]) if path.startswith("/prompts/") else (str(GAME), path)
        return super().translate_path("/prompts.html" if self.directory == str(HERE) and rest.split("?")[0] == "/" else rest)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store"); super().end_headers()

    def answer(self, code, text):
        body = text.encode(); self.send_response(code); self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)

    def do_POST(self):
        url = urlsplit(self.path); self.close_connection = True
        # only this page may save, no other website that happens to be open in the browser
        if url.path != "/prompts/save" or self.headers.get("Origin") not in ("http://localhost:8137", "http://127.0.0.1:8137"):
            return self.answer(403, "Not allowed")
        name = parse_qs(url.query).get("name", [""])[0]
        if name not in re.findall(r"^Save as: (\S+)\s*$", (HERE / "prompts-animation.md").read_text(encoding="utf-8"), re.M):
            return self.answer(400, "This name is not in the prompt list")
        size = int(self.headers.get("Content-Length") or 0)
        if not 0 < size <= MAX: return self.answer(413, "The file is empty or larger than 300 MB")
        data = self.rfile.read(size); kind = Path(name).suffix
        if len(data) != size or not KIND.get(kind, lambda b: False)(data): return self.answer(415, f"This is not a complete {kind[1:]} file")
        ART.mkdir(exist_ok=True); file = ART / name; new = ART / (name + ".part"); new.write_bytes(data)
        if file.exists():
            (ART / "old").mkdir(exist_ok=True); file.replace(ART / "old" / f"{file.stem}-{time.strftime('%Y%m%d-%H%M%S')}{kind}")
        new.replace(file); self.answer(200, "Saved")


ThreadingHTTPServer.request_queue_size = 128  # the game asks for about 70 files at once; with the usual 5 Windows refuses some of them
if __name__ == "__main__": ThreadingHTTPServer(("127.0.0.1", 8137), Fresh).serve_forever()
