#!/usr/bin/env python3
"""محوّل بيانات Figma MCP (XML) إلى صيغة JSON التي يفهمها محوّل رؤية.

السبب: أدوات Figma المتصلة تعطي شجرة مبسطة (XML) بلا ألوان ولا خطوط،
بينما محوّل رؤية يقرأ JSON بصيغة Figma REST API. هذا السكربت يحوّل
الصيغة الأولى إلى الثانية، مع مطابقة الألوان والنصوص الظاهرة في لقطة
الشاشة (موثقة في THEME أدناه) لأن بيانات MCP لا تحملها.
"""
import json
import sys
import xml.etree.ElementTree as ET

# ألوان ونصوص مقروءة من لقطة شاشة الغلاف (figma-cover-69-5241.png)
THEME = {
    "1504:537": {"fill": "#20264a"},  # خلفية الغلاف الكحلية
    "1509:482": {"fill": "#ffffff", "fontSize": 80, "fontWeight": 800},  # عناصر واجهة المستخدم
    "1509:481": {"fill": "#ffffff", "fontSize": 56, "fontWeight": 400},  # +100 مكون وعنصر
    "1509:480": {"fill": "#1a1a1a", "fontSize": 28, "fontWeight": 700},  # حصريا ل فيجما
    "1509:404": {"text": "آيفون مستخدم", "fill": "#1a1a1a", "fontSize": 18, "fontWeight": 700},
    "1509:405": {"text": "270.33", "fill": "#1a1a1a", "fontSize": 18, "fontWeight": 700},
    "1509:448": {"fill": "#7c3aed"},  # زر البحث البنفسجي
    "1509:403": {"fill": "#ffffff", "cornerRadius": 16},
    "1509:426": {"fill": "#ffffff", "cornerRadius": 12},
    "1509:451": {"fill": "#ffffff", "cornerRadius": 12},
    "1509:479": {"fill": "#7c3aed"},
}

TYPE_MAP = {
    "canvas": "CANVAS",
    "frame": "FRAME",
    "text": "TEXT",
    "rounded-rectangle": "RECTANGLE",
    "rectangle": "RECTANGLE",
    "ellipse": "ELLIPSE",
    "vector": "VECTOR",
    "instance": "INSTANCE",
    "component": "COMPONENT",
}

def to_color(hexstr):
    h = hexstr.lstrip("#")
    return {"r": int(h[0:2], 16) / 255, "g": int(h[2:4], 16) / 255,
            "b": int(h[4:6], 16) / 255, "a": 1}

def convert_node(el):
    node_id = el.get("id", "")
    tag = el.tag
    node = {
        "id": node_id,
        "name": el.get("name", ""),
        "type": TYPE_MAP.get(tag, "FRAME"),
        "x": float(el.get("x", 0) or 0),
        "y": float(el.get("y", 0) or 0),
        "absoluteBoundingBox": {
            "x": float(el.get("x", 0) or 0),
            "y": float(el.get("y", 0) or 0),
            "width": float(el.get("width", 0) or 0),
            "height": float(el.get("height", 0) or 0),
        },
    }
    theme = THEME.get(node_id, {})
    if node["type"] == "TEXT":
        height = float(el.get("height", 18) or 18)
        size = theme.get("fontSize") or max(12, round(height * 0.72))
        node["characters"] = theme.get("text") or el.get("name", "")
        node["style"] = {
            "fontFamily": "Cairo",
            "fontSize": size,
            "fontWeight": theme.get("fontWeight") or (700 if size >= 20 else 400),
            "textAlignHorizontal": "CENTER" if node_id in ("1509:482", "1509:481") else "LEFT",
        }
        fill = theme.get("fill", "#1a1a1a")
        node["fills"] = [{"type": "SOLID", "color": to_color(fill), "visible": True}]
    else:
        if "fill" in theme:
            node["fills"] = [{"type": "SOLID", "color": to_color(theme["fill"]), "visible": True}]
        if "cornerRadius" in theme:
            node["cornerRadius"] = theme["cornerRadius"]
    children = [convert_node(c) for c in el]
    if children:
        node["children"] = children
    return node

def main():
    src, dst = sys.argv[1], sys.argv[2]
    root = ET.parse(src).getroot()
    canvas = convert_node(root)
    doc = {"document": {"id": "0:0", "name": "Document", "type": "DOCUMENT",
                        "children": [canvas]},
           "name": root.get("name", "Figma")}
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
    print("converted:", dst)

if __name__ == "__main__":
    main()
