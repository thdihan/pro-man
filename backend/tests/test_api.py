import json

from fastapi.testclient import TestClient

from proman.main import app


def test_rest_api(repo):
    with TestClient(app) as c:
        assert c.get("/api/health").json()["ok"] is True
        p = c.post("/api/projects", json={"name": "Todo", "prefix": "TODO"}).json()
        assert c.post("/api/projects", json={"name": "Again", "prefix": "TODO"}).status_code == 409
        assert c.get("/api/projects/nope").json() == {"code": "not_found", "message": 'No project with id or prefix "nope".'}
        r = c.post(f"/api/projects/{p['id']}/connect", json={"localPath": repo}).json()
        assert r["manifestWritten"] is True and r["ready"] is True
        assert c.post("/api/projects/TODO/sync").json()["slices"] == 2
        assert c.get(f"/api/slices?projectId={p['id']}&status=in_review").json()[0]["key"] == "TODO-1"
        assert c.get("/api/projects/TODO/doc", params={"path": "missing.md"}).json() is None
        doc = c.get("/api/projects/TODO/doc", params={"path": "README.md"}).json()
        assert doc["title"] == "Todo App"
        saved = c.put("/api/projects/TODO/doc", json={"path": "README.md", "content": doc["content"] + "\nMore.\n", "expectHash": doc["hash"]})
        assert saved.status_code == 200 and saved.json()["sync"]["updated"] == 1
        assert c.put("/api/projects/TODO/slices/TODO-2/status", json={"status": "todo"}).json()["status"] == "todo"
        assert c.patch("/api/projects/TODO", json={"name": "Todo App", "dueDate": "2027-03-01"}).json()["dueDate"] == "2027-03-01"
        assert c.patch("/api/projects/TODO", json={"name": " "}).status_code == 400
        assert c.put("/api/settings/dashboard.layout", json=[{"id": "stats"}]).status_code == 204
        assert c.get("/api/settings/dashboard.layout").json() == [{"id": "stats"}]
        assert c.get("/api/settings/unknown").json() is None
        assert c.get("/api/dashboard/stats").json()["total"] == 1
        assert {d["kind"] for d in c.get("/api/deadlines").json()} == {"project", "feature"}
        assert c.get("/api/projects/TODO/asset", params={"path": "../x.png"}).status_code == 400
        assert c.delete("/api/projects/TODO").status_code == 204


def test_mcp_over_http(repo):
    headers = {"Accept": "application/json, text/event-stream", "Content-Type": "application/json", "Host": "localhost:4318"}
    with TestClient(app, base_url="http://localhost:4318") as c:
        init = c.post("/mcp", headers=headers, json={
            "jsonrpc": "2.0", "id": 1, "method": "initialize",
            "params": {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "test", "version": "0"}},
        })
        assert init.status_code == 200, init.text
        assert init.json()["result"]["serverInfo"]["name"] == "proman"
        tools = c.post("/mcp", headers=headers, json={"jsonrpc": "2.0", "id": 2, "method": "tools/list"}).json()["result"]["tools"]
        assert len(tools) == 16
        call = c.post("/mcp", headers=headers, json={
            "jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "proman_create_project", "arguments": {"name": "T", "prefix": "TT"}},
        }).json()["result"]
        assert json.loads(call["content"][0]["text"])["prefix"] == "TT"
        bad = c.post("/mcp", headers=headers, json={
            "jsonrpc": "2.0", "id": 4, "method": "tools/call", "params": {"name": "proman_get_project", "arguments": {"project": "NOPE"}},
        }).json()["result"]
        assert bad["isError"] is True and "NOPE" in bad["content"][0]["text"]
        evil = c.post("/mcp", headers={**headers, "Host": "evil.example"}, json={"jsonrpc": "2.0", "id": 5, "method": "tools/list"})
        assert evil.status_code in (400, 421)
