import json
import re
from pathlib import Path

for p in sorted(Path("content/approved").glob("*.json")):
    d = json.loads(p.read_text(encoding="utf-8"))
    for key in ("theory", "example"):
        t = d[key]
        t = re.sub(r"```[a-zA-Z]*\n?", "", t)       # code fences
        t = t.replace("**", "").replace("`", "")    # bold and inline code marks
        t = re.sub(r"^#{1,6}\s*", "", t, flags=re.M)  # markdown headings
        d[key] = t
    p.write_text(json.dumps(d, indent=2, ensure_ascii=False), encoding="utf-8")
    print("cleaned", p.name)