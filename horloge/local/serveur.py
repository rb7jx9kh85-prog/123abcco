#!/usr/bin/env python3
"""Horloge iPad 2 en HTTP sur le réseau local : page, météo et dépôt Cydia."""
import gzip, hashlib, io, json, os, socket, tarfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote, urlparse
from urllib.request import urlopen

PORT = 8000
ICI = os.path.dirname(os.path.abspath(__file__))
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
s.connect(('10.255.255.255', 1))  # n'envoie rien, trouve juste l'adresse locale
URL = 'http://%s:%d/' % (s.getsockname()[0], PORT)
s.close()

def targz(fichiers):
    tampon = io.BytesIO()
    with tarfile.open(fileobj=tampon, mode='w:gz', format=tarfile.GNU_FORMAT) as t:
        for nom, data, mode in fichiers:
            i = tarfile.TarInfo(nom)
            i.mode, i.uname, i.gname = mode, 'root', 'wheel'
            if data is None:
                i.type = tarfile.DIRTYPE
                t.addfile(i)
            else:
                i.size = len(data)
                t.addfile(i, io.BytesIO(data))
    return tampon.getvalue()

def ar(membres):
    out = b'!<arch>\n'
    for nom, data in membres:
        out += ('%-16s%-12s%-6s%-6s%-8s%-10d`\n' % (nom, 0, 0, 0, '100644', len(data))).encode()
        out += data + b'\n' * (len(data) % 2)
    return out

def construire():
    icone = open(os.path.join(ICI, 'icon.png'), 'rb').read()
    plist = ('<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict>'
             '<key>Title</key><string>Horloge</string><key>URL</key><string>%s</string>'
             '<key>FullScreen</key><true/><key>IsRemovable</key><true/></dict></plist>\n' % URL).encode()
    control = ('Package: ch.horloge.ipad2.local\nName: Horloge (maison)\nVersion: 1.0.0\n'
               'Architecture: iphoneos-arm\nSection: Utilities\nMaintainer: Horloge\n'
               'Description: Horloge et météo, servies par ton ordinateur.\n').encode()
    relancer = b'#!/bin/sh\nif [ -n "$CYDIA" ]; then\n  set -- $CYDIA\n  eval "echo finish:restart >&$1"\nfi\nexit 0\n'
    clip = './var/mobile/Library/WebClips/ch.horloge.ipad2.local.webclip/'
    dossiers = ['./', './var/', './var/mobile/', './var/mobile/Library/', './var/mobile/Library/WebClips/', clip]
    deb = ar([('debian-binary', b'2.0\n'),
              ('control.tar.gz', targz([('./control', control, 0o644), ('./postinst', relancer, 0o755),
                                        ('./postrm', relancer, 0o755)])),
              ('data.tar.gz', targz([(d, None, 0o755) for d in dossiers] +
                                    [(clip + 'Info.plist', plist, 0o644), (clip + 'icon.png', icone, 0o644)]))])
    paquets = control + ('Filename: horloge.deb\nSize: %d\nMD5sum: %s\n\n' % (len(deb), hashlib.md5(deb).hexdigest())).encode()
    return {'/horloge.deb': deb, '/Packages': paquets, '/Packages.gz': gzip.compress(paquets),
            '/Release': b'Origin: Horloge\nLabel: Horloge\nSuite: stable\nCodename: ios\nArchitectures: iphoneos-arm\nComponents: main\n'}

DEPOT = construire()

def lire(url):
    with urlopen(url, timeout=15) as r:
        return json.load(r)

def meteo(ville):
    g = lire('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=' + quote(ville))
    l = g['results'][0]
    m = lire('https://api.open-meteo.com/v1/forecast?latitude=%s&longitude=%s'
             '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day'
             '&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=5'
             % (l['latitude'], l['longitude']))
    return {'ville': l['name'], 'actuel': m['current'], 'jours': m['daily']}

class Serveur(SimpleHTTPRequestHandler):
    def envoyer(self, code, data, genre):
        self.send_response(code)
        self.send_header('Content-Type', genre)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == '/api/meteo':
            try:
                code, rep = 200, meteo(parse_qs(u.query).get('ville', ['Sion'])[0][:60])
            except Exception as e:
                print('Météo :', e)
                code, rep = 502, {'erreur': 'Météo indisponible'}
            self.envoyer(code, json.dumps(rep).encode(), 'application/json')
        elif u.path in DEPOT:
            self.envoyer(200, DEPOT[u.path], 'application/octet-stream')
        elif u.path in ('/', '/index.html', '/icon.png'):  # rien d'autre n'est exposé
            nom = 'icon.png' if u.path == '/icon.png' else 'index.html'
            with open(os.path.join(ICI, nom), 'rb') as f:
                self.envoyer(200, f.read(), 'image/png' if nom == 'icon.png' else 'text/html; charset=utf-8')
        else:
            self.send_error(404)

print('Sur l\'iPad, ajoute cette source dans Cydia (ou ouvre-la dans Safari) :', URL)
ThreadingHTTPServer(('', PORT), Serveur).serve_forever()
