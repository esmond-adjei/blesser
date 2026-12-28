"""Compose and nginx keep the API private behind the web app's proxy."""

from pathlib import Path

import yaml

COMPOSE = Path(__file__).resolve().parents[2] / "docker-compose.yml"


def _compose() -> dict:
    return yaml.safe_load(COMPOSE.read_text())


def test_api_port_is_loopback_and_nginx_proxies_api():
    ports = [str(p) for p in _compose()["services"]["api"]["ports"]]
    assert all(p.startswith("${API_BIND:-127.0.0.1}:") for p in ports)
    nginx = (COMPOSE.parent / "webapp" / "nginx.conf").read_text()
    assert "location /api/ {" in nginx and "proxy_pass http://api:8000;" in nginx


def test_api_and_worker_share_one_image():
    services = _compose()["services"]
    assert services["api"]["build"] == services["worker"]["build"]
    assert services["worker"]["command"][:3] == ["python", "-m", "api.worker"]


def test_api_and_worker_share_private_document_volume():
    config = _compose()
    for name in ("api", "worker"):
        service = config["services"][name]
        assert service["environment"]["UPLOAD_DIR"] == "/app/uploads"
        assert "applicant_uploads:/app/uploads" in service["volumes"]
    assert config["volumes"]["applicant_uploads"]["name"] == "blesser_applicant_uploads"


def test_uploads_pass_nginx_and_production_publishes_no_ports():
    from api.applicant_kit.storage import UPLOAD_REQUEST_BYTES

    nginx = (COMPOSE.parent / "webapp" / "nginx.conf").read_text()
    block = nginx.split("location = /api/app/documents {")[1].split("}")[0]
    limit = int(block.split("client_max_body_size ")[1].split("m;")[0])
    assert limit * 1024 * 1024 > UPLOAD_REQUEST_BYTES
    prod = yaml.safe_load((COMPOSE.parent / "docker-compose.prod.yml").read_text())
    assert not any("ports" in service for service in prod["services"].values())
    for name in ("api", "worker"):
        assert prod["services"][name]["environment"]["APP_ENV"] == "production"


def test_production_sees_each_visitors_address():
    from uvicorn.middleware.proxy_headers import _TrustedHosts

    prod = yaml.safe_load((COMPOSE.parent / "docker-compose.prod.yml").read_text())
    trusted = _TrustedHosts(prod["services"]["api"]["environment"]["FORWARDED_ALLOW_IPS"])
    chain = "9.9.9.9, 41.66.200.10, 10.0.1.5, 172.20.0.4"
    assert trusted.get_trusted_client_address(chain)[0] == "41.66.200.10"


def test_server_overlay_publishes_no_ports():
    text = (COMPOSE.parent / "docker-compose.server.yml").read_text()
    assert "ports:" not in text
