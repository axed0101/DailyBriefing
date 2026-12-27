#!/usr/bin/env python3
"""Server di prova: sta davanti a `wrangler dev` e permette di "staccare la rete".

  python3 server_prova.py 8787 8788     ascolta su 8787, inoltra a 8788
  /__spento  /__acceso                  stacca e riattacca la rete

Toglie "Secure" dal cookie, che su http://localhost Safari rifiuterebbe. Solo per le prove.
"""
import http.client, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORTA, DIETRO = int(sys.argv[1]), int(sys.argv[2])
rete = {"accesa": True}


class H(BaseHTTPRequestHandler):
    def log_message(self, f, *a):
        print(time.strftime("%H:%M:%S ") + ("" if rete["accesa"] else "[spento] ") + f % a, flush=True)

    def tutto(self):
        if self.path in ("/__spento", "/__acceso"):
            rete["accesa"] = self.path == "/__acceso"
            self.send_response(200)
            self.send_header("Content-Length", "2")
            self.end_headers()
            self.wfile.write(b"ok")
            return
        self.close_connection = True
        if not rete["accesa"]:
            self.log_message("%s", self.requestline)
            return  # chiude senza rispondere, come una rete caduta
        n = int(self.headers.get("Content-Length") or 0)
        corpo = self.rfile.read(n) if n else None
        c = http.client.HTTPConnection("127.0.0.1", DIETRO, timeout=30)
        t = {k: v for k, v in self.headers.items() if k.lower() not in ("connection", "accept-encoding")}
        c.request(self.command, self.path, corpo, t)
        r = c.getresponse()
        dati = r.read()
        self.send_response(r.status)
        for k, v in r.getheaders():
            if k.lower() in ("transfer-encoding", "connection", "content-length"):
                continue
            self.send_header(k, v.replace("; Secure", "") if k.lower() == "set-cookie" else v)
        self.send_header("Content-Length", str(len(dati)))
        self.send_header("Connection", "close")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(dati)

    do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = do_HEAD = tutto


ThreadingHTTPServer(("127.0.0.1", PORTA), H).serve_forever()
