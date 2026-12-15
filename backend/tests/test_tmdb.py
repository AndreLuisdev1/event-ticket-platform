import httpx

from scr.services import tmdb


def test_movie_catalog_and_search_map_external_results(client, organizer, monkeypatch):
    def provider(request):
        assert request.url.params["language"] == "pt-BR"
        if request.url.path.endswith("now_playing"):
            assert request.url.params["page"] == "2"
        else:
            assert request.url.params["query"] == "cinema"
        return httpx.Response(200, json={
            "page": 2,
            "total_pages": 3,
            "results": [{"id": 27, "title": "Cinema", "poster_path": "/poster.jpg"}],
        })

    async_client = httpx.AsyncClient
    monkeypatch.setattr(tmdb, "TMDB_API_KEY", "fixture-only")
    monkeypatch.setattr(httpx, "AsyncClient", lambda **opts: async_client(transport=httpx.MockTransport(provider), **opts))
    catalog = client.get("/tmdb/now-playing?page=2", headers=organizer)
    assert catalog.status_code == 200, catalog.text
    assert catalog.json()["total_pages"] == 3
    assert catalog.json()["results"][0]["tmdb_id"] == 27
    search = client.get("/tmdb/search", params={"query": " cinema "}, headers=organizer)
    assert search.status_code == 200, search.text
    assert search.json()[0]["poster_url"].endswith("/poster.jpg")


def test_movie_catalog_handles_missing_configuration(client, organizer, monkeypatch):
    monkeypatch.setattr(tmdb, "TMDB_API_KEY", None)
    assert client.get("/tmdb/now-playing", headers=organizer).status_code == 502
