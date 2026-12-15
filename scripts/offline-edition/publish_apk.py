#!/usr/bin/env python3
"""Put a signed KELSON.apk on the site so installed phones update themselves (android-app ApkUpdate.java).
Usage: python3 scripts/offline-edition/publish_apk.py <KELSON.apk> <gh-pages checkout> <versionCode> <versionName> [admin]
Writes <gh-pages>/apk/KELSON.apk and apk/latest.json {code, name, sha256, size}. The phone checks the SHA-256 and Android
only installs it over the app when it is signed with the same key."""
import hashlib, json, os, re, shutil, sys

apk, site, code, name = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
if not re.fullmatch(r"[0-9A-Za-z. -]{1,20}", name) or code < 1: sys.exit("bad version")
data = open(apk, "rb").read()
if data[:2] != b"PK": sys.exit("not an APK")
admin = len(sys.argv) > 5 and sys.argv[5] == "admin" # the Super Admin app: admin-apk/KELSON-Admin.apk
out = os.path.join(site, "admin-apk" if admin else "apk"); os.makedirs(out, exist_ok=True)
shutil.copyfile(apk, os.path.join(out, "KELSON-Admin.apk" if admin else "KELSON.apk"))
info = {"code": code, "name": name, "sha256": hashlib.sha256(data).hexdigest(), "size": len(data)}
json.dump(info, open(os.path.join(out, "latest.json"), "w"))
print("published", info)
