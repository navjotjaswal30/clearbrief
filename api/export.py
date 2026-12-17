"""Vercel Python function for private previews and downloads."""
import base64
import hashlib
import hmac
import json
import os
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlsplit

import psycopg
from render import render

FORMATS = {
    'preview': 'application/json',
    'pdf': 'application/pdf',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}


def authenticate(header):
    scheme, _, token = header.partition(' ')
    if scheme.lower() != 'basic':
        return None
    try:
        user, password = base64.b64decode(token).decode().split(':', 1)
        salt, expected = json.loads(os.environ['USERS']).get(user, 'invalid:').split(':')
        actual = hashlib.scrypt(password.encode(), salt=salt.encode(), n=16384, r=8, p=1, dklen=64)
        if user and hmac.compare_digest(actual.hex(), expected):
            return user
    except (ValueError, KeyError):
        return None


def generate(user, doc, fmt):
    blocks = doc['result']['blocks']
    if not 0 < len(blocks) <= 250 or len(doc['assets']) > 30:
        raise ValueError()
    ids = {b['text'] for b in blocks if b['kind'] == 'Image' and not b.get('hidden')}
    if not ids.issubset({a['id'] for a in doc['assets'] if a['image']}):
        raise ValueError()
    images = {}
    with psycopg.connect(os.environ['DATABASE_URL'], connect_timeout=8, prepare_threshold=None) as conn:
        count = conn.execute("""INSERT INTO cb_rates VALUES(%s,'export',floor(extract(epoch from now())/60),1)
            ON CONFLICT(owner,category) DO UPDATE SET minute=excluded.minute,
            count=CASE WHEN cb_rates.minute=excluded.minute THEN cb_rates.count+1 ELSE 1 END RETURNING count""", (user,)).fetchone()[0]
        if count > 60:
            return 429, b''
        if ids:
            rows = conn.execute("SELECT id,data FROM cb_files WHERE owner=%s AND id=ANY(%s) AND mime IN ('image/png','image/jpeg')", (user, list(ids)))
            images = {key: base64.b64encode(data).decode() for key, data in rows}
            if set(images) != ids:
                return 422, b''
    payload = dict(title=doc['result']['title'], blocks=blocks, prefs=doc['prefs'], example=doc['example'], images=images)
    result = render(payload, fmt)
    return (200, result) if len(result) <= 4400000 else (413, b'')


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
            status, output = generate(user, doc, fmt)
        except Exception:
            return self.send_error(422)
        self.send_response(status)
        self.send_header('Cache-Control', 'private, no-store')
        self.send_header('Content-Type', FORMATS[fmt])
        self.send_header('Content-Length', str(len(output)))
        self.end_headers()
        self.wfile.write(output)
