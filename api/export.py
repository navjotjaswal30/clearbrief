"""Vercel Python function for private previews and downloads."""
import hashlib
import hmac
import json
import os
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlsplit

import time
from render import render

FORMATS = {
    'preview': 'application/json',
    'pdf': 'application/pdf',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}


def authenticate(header):
    password = os.getenv("APP_PASSWORD", "")
    if len(password)<12 or not header.startswith("Bearer "):
        return False
    try:
        exp,mode,mac=header[7:].split(".")
        expected=hmac.new(password.encode(),f"ClearBrief:{exp}.{mode}".encode(),hashlib.sha256).hexdigest()
        return mode in ("ai","demo") and int(exp)>time.time()*1000 and hmac.compare_digest(expected,mac)
    except (ValueError, TypeError):
        return False


def generate(doc, fmt):
    if not 0<len(doc["blocks"])<=250 or len(doc["images"])>30:
        raise ValueError()
    result = render(doc,fmt)
    return (200, result) if len(result)<=4400000 else (413,b"")


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.headers.get('X-ClearBrief') != '1':
            return self.send_error(403)
        user = authenticate(self.headers.get('Authorization', ''))
        if not user:
            return self.send_error(401)
        url = urlsplit(self.path)
        fmt = parse_qs(url.query).get('format', [url.path.split('/')[-1]])[0]
        if fmt not in FORMATS:
            return self.send_error(400)
        try:
            doc = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            status, output = generate(doc, fmt)
        except Exception:
            return self.send_error(422)
        self.send_response(status)
        self.send_header('Cache-Control', 'private, no-store')
        self.send_header('Content-Type', FORMATS[fmt])
        self.send_header('Content-Length', str(len(output)))
        self.end_headers()
        self.wfile.write(output)
