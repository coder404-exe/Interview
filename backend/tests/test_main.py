"""
Phase 1 backend tests for profile endpoints.
Tests unauthenticated rejection and basic schema validation.
Full integration tests (create/get/update) require a live DB and valid Supabase token.
"""
import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_check():
    """Health endpoint still works."""
    response = client.get("/api/v1/health/")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "database" in data


def test_get_profile_unauthenticated():
    """GET /profile/me must reject unauthenticated requests."""
    response = client.get("/api/v1/profile/me")
    assert response.status_code == 401


def test_post_profile_unauthenticated():
    """POST /profile/me must reject unauthenticated requests."""
    response = client.post("/api/v1/profile/me", json={
        "first_name": "Test",
        "last_name": "User",
    })
    assert response.status_code == 401


def test_patch_profile_unauthenticated():
    """PATCH /profile/me must reject unauthenticated requests."""
    response = client.patch("/api/v1/profile/me", json={"first_name": "Updated"})
    assert response.status_code == 401


def test_invalid_bearer_token():
    """A malformed JWT must be rejected with 401."""
    response = client.get(
        "/api/v1/profile/me",
        headers={"Authorization": "Bearer not-a-valid-token"},
    )
    assert response.status_code == 401
