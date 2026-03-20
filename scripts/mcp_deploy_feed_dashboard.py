"""Print deploy_edge_function `arguments` JSON (one line) for Supabase MCP.

Usage: run `py scripts/mcp_deploy_feed_dashboard.py` and pass the output to the
MCP tool `deploy_edge_function` as the `arguments` value.
"""
from __future__ import annotations

import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
INDEX = ROOT / "supabase/functions/feed-dashboard/index.ts"
content = INDEX.read_text(encoding="utf-8")
arguments = {
    "name": "feed-dashboard",
    "entrypoint_path": "index.ts",
    "verify_jwt": True,
    "files": [{"name": "index.ts", "content": content}],
}
print(json.dumps(arguments))
