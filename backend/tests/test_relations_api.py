import pytest

from geberberg import relations as R
from geberberg.api import create_app


def test_equivalence_relation_mod2():
    pairs = [(a, b) for a in range(4) for b in range(4) if (a - b) % 2 == 0]
    r = R.analyze_relation(4, pairs)
    assert r["equivalence"] and r["classes"] == [[0, 2], [1, 3]]
    assert not r["partial_order"] or r["properties"]["antisymmetric"]


def test_partial_order_leq():
    pairs = [(a, b) for a in range(4) for b in range(4) if a <= b]
    r = R.analyze_relation(4, pairs)
    assert r["partial_order"] and not r["equivalence"] and r["properties"]["antisymmetric"]


def test_witnesses_and_closures():
    r = R.analyze_relation(3, [(0, 1), (1, 2)])
    assert not r["properties"]["transitive"] and r["witnesses"]["transitive"] == (0, 1, 2)
    assert (0, 2) in r["closures"]["transitive"]
    assert r["witnesses"]["reflexive"] == (0, 0)
    assert r["witnesses"]["symmetric"] == (0, 1)
    assert R.analyze_relation(2, [])["properties"]["reflexive"] is False


def test_function_properties():
    f = R.analyze_function(3, 3, [1, 2, 0])
    assert f["bijective"] and f["inverse"] == [2, 0, 1]
    g = R.analyze_function(3, 5, [0, 1, 2])
    assert g["injective"] and not g["surjective"] and g["unmapped"] == 3
    h = R.analyze_function(4, 2, [0, 1, 0, 1])
    assert h["surjective"] and not h["injective"] and h["collision"] == [0, 2, 0]


@pytest.mark.parametrize("args", [(0, [], ), (9, [])])
def test_relation_size_limits(args):
    with pytest.raises(ValueError):
        R.analyze_relation(*args)


def test_function_validation():
    with pytest.raises(ValueError):
        R.analyze_function(2, 2, [0])
    with pytest.raises(ValueError):
        R.analyze_function(2, 2, [0, 5])


# ---- HTTP layer ---------------------------------------------------------------------
@pytest.fixture()
def client(tmp_path):
    (tmp_path / "index.html").write_text("<h1>hi</h1>")
    return create_app(tmp_path).test_client()


def test_health_and_static(client):
    r = client.get("/api/health").get_json()
    assert r["status"] == "ok" and set(r["engines"]) == {"z3", "sympy"}
    assert b"<h1>hi</h1>" in client.get("/").data
    assert client.get("/missing.js").status_code == 404
    assert client.get("/api/nope").status_code == 404


def test_post_endpoints(client):
    t = client.post("/api/logic/table", json={"formula": "p -> q"}).get_json()
    assert t["classification"] == "contingency"
    e = client.post("/api/linalg/eigen", json={"matrix": [[2, 1], [1, 2]]}).get_json()
    assert e["diagonalizable_over_Q"]
    s = client.post("/api/algebra/subgroups", json={"family": "Zn", "n": 6}).get_json()
    assert len(s["subgroups"]) == 4
    c = client.post("/api/algebra/cosets", json={"family": "Zn", "n": 6, "subset": [0, 3]}).get_json()
    assert c["index"] == 3
    f = client.post("/api/functions/analyze", json={"domain": 2, "codomain": 2, "mapping": [1, 0]}).get_json()
    assert f["bijective"]


def test_error_handling(client):
    assert client.post("/api/logic/table", json={"formula": "p and"}).status_code == 400
    assert client.post("/api/logic/table", json={}).get_json()["error"].startswith("missing field")
    assert client.post("/api/logic/table", data="notjson", content_type="text/plain").status_code == 400
    assert client.post("/api/algebra/group", json={"family": "Sn", "n": 9}).status_code == 400
    big = client.post("/api/logic/table", data="x" * 70000, content_type="application/json")
    assert big.status_code == 413


def test_optional_engine_errors_are_clean(client):
    from geberberg import engines
    if not engines.available()["z3"]:
        r = client.post("/api/logic/equivalent", json={"a": "p", "b": "p", "engine": "z3"})
        assert r.status_code == 400 and "not installed" in r.get_json()["error"]


def test_security_headers_and_cache_policy(client):
    r = client.get("/api/health")
    assert "default-src 'self'" in r.headers["Content-Security-Policy"]
    assert r.headers["X-Content-Type-Options"] == "nosniff" and r.headers["Cache-Control"] == "no-store"
    assert client.get("/").headers["X-Content-Type-Options"] == "nosniff"


def test_rate_limit(tmp_path):
    (tmp_path / "index.html").write_text("x")
    c = create_app(tmp_path, rate_per_minute=3).test_client()
    codes = [c.get("/api/health").status_code for _ in range(5)]
    assert codes == [200, 200, 200, 429, 429]
    assert c.get("/").status_code == 200  # static files are not limited


def test_rate_limiter_window():
    from geberberg.api import RateLimiter
    rl = RateLimiter(2)
    assert rl.allow("a", 0) and rl.allow("a", 1) and not rl.allow("a", 2)
    assert rl.allow("a", 61.5)  # window slid
    assert RateLimiter(0).allow("a")


def test_new_endpoints(client):
    r = client.post("/api/linalg/matmul", json={"a": [[1, 2], [3, 4]], "b": [[1, 0], [0, 1]]}).get_json()
    assert r["commutes"] is True
    s = client.post("/api/linalg/in-span", json={"vectors": [[1, 0], [0, 1]], "target": [3, 4]}).get_json()
    assert s["in_span"] and s["coefficients"] == ["3", "4"]
