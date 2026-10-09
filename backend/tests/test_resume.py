import pytest
from httpx import AsyncClient
from app.main import app

def test_resume_endpoints():
    # Since we need authentication and database to fully test,
    # and this is a basic test to ensure the router is mounted and returns 401 unauthenticated
    from fastapi.testclient import TestClient
    client = TestClient(app)
    
    response = client.post("/api/v1/resume/upload")
    assert response.status_code == 401
    
    response = client.get("/api/v1/resume/123/status")
    assert response.status_code == 401
    
    response = client.get("/api/v1/resume/123/parsed")
    assert response.status_code == 401
    
    response = client.post("/api/v1/resume/123/confirm", json={"skills": []})
    assert response.status_code == 401
