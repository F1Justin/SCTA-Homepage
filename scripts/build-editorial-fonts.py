"""Subset the public display headings from a pair of Source Han Serif 2.001 SemiBold fonts."""
import argparse
import json
from pathlib import Path
import re
from fontTools import subset
from fontTools.ttLib import TTFont

parser = argparse.ArgumentParser()
parser.add_argument("font_directory", type=Path)
args = parser.parse_args()
root = Path("public/fonts")
for locale, variant in (("zh", "CN"), ("ja", "JP")):
    corpus = Path("src/i18n/editorial.ts").read_text()
    for collection in ("activities", "blueprints"):
        content = Path("content", collection)
        for article in (content if locale == "zh" else content / locale).glob("*.md"):
            corpus += "\n".join(re.findall(r"^title: (.+)$", article.read_text(), re.M))
    schools = json.loads(Path("content/schools", locale+".json").read_text())
    corpus += "".join(s["name"] for s in schools.values())
    font = TTFont(args.font_directory / f"SourceHanSerif{variant}-SemiBold.ttf")
    options = subset.Options()
    options.flavor = "woff2"
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(text="".join(set(c for c in corpus if ord(c) > 255)))
    subsetter.subset(font)
    family = "SCTA Editorial " + variant
    for record in font["name"].names:
        if record.nameID in (1, 2, 3, 4, 6, 16, 17):
            name = {1: family, 2: "Semibold", 3: family+";2.001", 4: family+" Semibold",
                    6: "SCTAEditorial"+variant+"-Semibold", 16: family, 17: "Semibold"}[record.nameID]
            record.string = name.encode(record.getEncoding())
    font.flavor = "woff2"
    font.save(root / ("editorial-"+locale+".woff2"))
