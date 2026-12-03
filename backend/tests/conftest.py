import os
import tempfile

import pytest

_tmp_dir = tempfile.mkdtemp(prefix="emergencyvr_test_db_")
os.environ["EMERGENCYVR_DATABASE_URL"] = f"sqlite:///{os.path.join(_tmp_dir, 'test.db')}"

from app.database.session import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture
def client():
    from fastapi.testclient import TestClient

    with TestClient(app) as c:
        yield c
