# Local server for the game, open to the local network so teammates can play from their own computers.
# It never lets the browser cache a file, so a reload always picks up the latest code.
# /__info tells the page where to reach this computer on the network and which version of the files it serves.
# Usage: python3 serve.py [port]
import functools
import http.server
import json
import os
import socket
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
WATCHED = ("index.html", "css", "js", "assets")


def lan_ip():
	# Connecting a UDP socket sends nothing; it only asks the system which interface it would use
	s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
	try:
		s.connect(("10.255.255.255", 1))
		return s.getsockname()[0]
	except OSError:
		return "127.0.0.1"
	finally:
		s.close()


def version():
	# The newest modification time among the game files: it changes as soon as anyone saves a file
	newest = 0.0
	for name in WATCHED:
		path = os.path.join(ROOT, name)
		if os.path.isfile(path):
			newest = max(newest, os.path.getmtime(path))
			continue
		for folder, _, files in os.walk(path):
			for f in files:
				newest = max(newest, os.path.getmtime(os.path.join(folder, f)))
	return int(newest * 1000)


class Handler(http.server.SimpleHTTPRequestHandler):
	def end_headers(self):
		self.send_header("Cache-Control", "no-store")
		super().end_headers()

	def do_GET(self):
		if self.path.split("?")[0] == "/__info":
			body = json.dumps({"ip": lan_ip(), "port": self.server.server_address[1], "version": version()}).encode()
			self.send_response(200)
			self.send_header("Content-Type", "application/json")
			self.send_header("Content-Length", str(len(body)))
			self.end_headers()
			self.wfile.write(body)
			return
		super().do_GET()

	# Polling every few seconds would flood the terminal
	def log_message(self, fmt, *args):
		if "/__info" not in self.path:
			super().log_message(fmt, *args)


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8769
handler = functools.partial(Handler, directory=ROOT)
print(f"Alkebu: http://localhost:{port}  |  network: http://{lan_ip()}:{port}/#dev", flush=True)
http.server.ThreadingHTTPServer(("", port), handler).serve_forever()
