import os
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = BASE_DIR / "backend"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "backend.settings")

from django.core.wsgi import get_wsgi_application

application = get_wsgi_application()


def app(environ, start_response):
    """WSGI entrypoint for Vercel Serverless with PATH_INFO normalization."""
    if environ.get("SCRIPT_NAME") and not environ.get("PATH_INFO"):
        environ["PATH_INFO"] = environ["SCRIPT_NAME"]
        environ["SCRIPT_NAME"] = ""
    return application(environ, start_response)
