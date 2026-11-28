#!/usr/bin/env python3
"""Builds the self-hosted n8n workflows from the Supabase exports in ../../n8n/.

  python3 selfhost/n8n/transform.py

Changes per node (everything else – Code nodes, prompts, AI nodes, Gmail – stays identical):
  * Supabase "getAll"            -> Postgres "select" (where order_number = …)
  * Supabase "create" (fieldsUi) -> Set node with exactly those columns + Postgres "insert" (auto-map)
  * Supabase "create" (auto-map) -> Postgres "insert" (auto-map)
  * Supabase "update"            -> Set node with the columns + Postgres "update" matched on id
  * Supabase "delete" (KB)       -> Postgres "execute query" (constant SQL)
  * Supabase Vector Store        -> PGVector Store (table kb_documents in schema kb, same columns)
Credential ids, workflow ids and the Error-workflow / sub-workflow references are cleared:
they belong to the old n8n instance and are re-selected after import.
"""
import copy
import json
import uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE.parent.parent / "n8n"

PG_CRED = {"postgres": {"id": "", "name": "Postgres HomeTech (n8n_app)"}}
N8N_BASE_URL = "https://n8n.hometech.aris-soft.eu"
PG_VERSION = 2.5
PGVECTOR_VERSION = 1.1
KB_COLUMNS = {
    "values": {
        "idColumnName": "id",
        "vectorColumnName": "embedding",
        "contentColumnName": "content",
        "metadataColumnName": "metadata",
    }
}


def rid(*parts):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, "hometech-selfhost/" + "/".join(parts)))


def rl(value):
    return {"__rl": True, "value": value, "mode": "list", "cachedResultName": value}


def automap(matching=None):
    return {
        "mappingMode": "autoMapInputData",
        "value": {},
        "matchingColumns": matching or [],
        "schema": [],
        "attemptToConvertTypes": False,
        "convertFieldsToString": False,
    }


def keep_common(old, new):
    for k in ("retryOnFail", "maxTries", "waitBetweenTries", "onError", "alwaysOutputData", "executeOnce"):
        if k in old:
            new[k] = old[k]
    return new


def pg_node(old, params):
    return keep_common(old, {
        "parameters": params,
        "id": rid(old["name"], "pg"),
        "name": old["name"],
        "type": "n8n-nodes-base.postgres",
        "typeVersion": PG_VERSION,
        "position": old["position"],
        "credentials": copy.deepcopy(PG_CRED),
    })


def set_node(old, fields, suffix=" (columns)"):
    x, y = old["position"]
    return {
        "parameters": {
            "assignments": {
                "assignments": [
                    {"id": rid(old["name"], f["fieldId"]), "name": f["fieldId"], "value": f["fieldValue"], "type": "string"}
                    for f in fields
                ]
            },
            "options": {},
        },
        "id": rid(old["name"], "set"),
        "name": old["name"] + suffix,
        "type": "n8n-nodes-base.set",
        "typeVersion": 3.4,
        "position": [x - 40, y - 140],
    }


def rename_target(connections, old_name, new_name):
    """Point every connection that targets old_name to new_name."""
    for outputs in connections.values():
        for kind in outputs.values():
            for branch in kind:
                for c in branch:
                    if c["node"] == old_name:
                        c["node"] = new_name


def transform(wf):
    nodes, conns = [], wf["connections"]
    for n in wf["nodes"]:
        t, p = n["type"], n["parameters"]
        if t == "n8n-nodes-base.supabase":
            op = p.get("operation", "create")
            table = p.get("tableId")
            if op == "getAll":
                cond = p["filters"]["conditions"][0]
                nodes.append(pg_node(n, {
                    "operation": "select",
                    "schema": rl("public"),
                    "table": rl(table),
                    "limit": p.get("limit", 1),
                    "where": {"values": [{"column": cond["keyName"], "condition": "equal", "value": cond["keyValue"]}]},
                    "options": {},
                }))
            elif op == "delete":
                nodes.append(pg_node(n, {
                    "operation": "executeQuery",
                    "query": "delete from kb.kb_documents where metadata->>'source' = 'hometech-handbook'",
                    "options": {},
                }))
            elif op in ("create", "update"):
                fields = p.get("fieldsUi", {}).get("fieldValues")
                params = {"schema": rl("public"), "table": rl(table), "options": {}}
                if op == "create":
                    params["columns"] = automap()
                else:
                    params["operation"] = "update"
                    params["columns"] = automap(["id"])
                    fields = [{"fieldId": "id", "fieldValue": p["filters"]["conditions"][0]["keyValue"]}] + (fields or [])
                if fields:
                    s = set_node(n, fields)
                    nodes.append(s)
                    rename_target(conns, n["name"], s["name"])
                    conns[s["name"]] = {"main": [[{"node": n["name"], "type": "main", "index": 0}]]}
                nodes.append(pg_node(n, params))
            else:
                raise SystemExit(f"unhandled supabase operation {op} in {n['name']}")
        elif t == "@n8n/n8n-nodes-langchain.vectorStoreSupabase":
            params = {
                "mode": p["mode"],
                "tableName": "kb_documents",
                "options": {"columnNames": copy.deepcopy(KB_COLUMNS)},
            }
            for k in ("toolName", "toolDescription", "topK"):
                if k in p:
                    params[k] = p[k]
            nodes.append(keep_common(n, {
                "parameters": params,
                "id": rid(n["name"], "pgvector"),
                "name": n["name"],
                "type": "@n8n/n8n-nodes-langchain.vectorStorePGVector",
                "typeVersion": PGVECTOR_VERSION,
                "position": n["position"],
                "credentials": copy.deepcopy(PG_CRED),
            }))
        else:
            n = copy.deepcopy(n)
            for cred in (n.get("credentials") or {}).values():
                cred["id"] = ""
            if t == "n8n-nodes-base.executeWorkflow":
                n["parameters"]["workflowId"] = {"__rl": True, "value": "", "mode": "list"}
            nodes.append(n)

    # Links from WF-2's "Log AI error" must point at the self-hosted editor.
    for n in nodes:
        for a in n["parameters"].get("assignments", {}).get("assignments", []):
            if isinstance(a.get("value"), str):
                a["value"] = a["value"].replace("https://n8n.example.com", N8N_BASE_URL)

    for n in nodes:
        if n["type"] == "n8n-nodes-base.stopAndError":
            n["parameters"]["errorMessage"] = n["parameters"]["errorMessage"].replace("Supabase", "Postgres")
        if n["type"] == "n8n-nodes-base.code":
            n["parameters"]["jsCode"] = n["parameters"]["jsCode"].replace("the order row from Supabase", "the order row from Postgres")

    # Cosmetic rename so the canvas does not mention Supabase.
    for n in nodes:
        if n["name"] == "Supabase Vector Store":
            n["name"] = "PGVector Store"
    rename_target(conns, "Supabase Vector Store", "PGVector Store")
    if "Supabase Vector Store" in conns:
        conns["PGVector Store"] = conns.pop("Supabase Vector Store")

    settings = {k: v for k, v in wf.get("settings", {}).items() if k != "errorWorkflow"}
    return {
        "name": wf["name"] + " (self-hosted)",
        "nodes": nodes,
        "connections": conns,
        "settings": settings,
        "pinData": {},
        "active": False,
        "tags": [],
    }


def main():
    for f in sorted(SRC.glob("WF-*.json")):
        wf = json.loads(f.read_text(encoding="utf-8"))
        out = transform(wf)
        left = [n["name"] for n in out["nodes"] if "supabase" in n["type"].lower()]
        assert not left, f"{f.name}: Supabase nodes left: {left}"
        text = json.dumps(out, ensure_ascii=False, indent=2) + "\n"
        assert "@gmail.com" not in text and "aris-soft.eu/webhook" not in text
        (HERE / f.name).write_text(text, encoding="utf-8")
        print(f"wrote selfhost/n8n/{f.name}: {len(out['nodes'])} nodes")


if __name__ == "__main__":
    main()
