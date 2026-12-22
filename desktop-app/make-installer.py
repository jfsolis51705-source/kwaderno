#!/usr/bin/env python3
"""Build KELSON-Setup.exe, the Windows setup for the KELSON desktop app (output only; not committed).

  python3 desktop-app/make-installer.py <out dir> [site]

Needs makensis (NSIS 3). site defaults to https://shop.kelsonstore.workers.dev (the app is <site>/app/, the POS terminal <site>/pos/).
"""
import os, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
VER = "1.0.0"  # Settings > Apps

def main(out, site="https://shop.kelsonstore.workers.dev"):
    os.makedirs(out, exist_ok=True)
    exe = os.path.abspath(os.path.join(out, "KELSON-Setup.exe"))
    if not shutil.which("makensis"): sys.exit("makensis (NSIS) not found")
    subprocess.run(["makensis", "-V2", "-DSRC=" + HERE, "-DOUT=" + exe, "-DVER=" + VER, "-DSITE=" + site.rstrip("/"), os.path.join(HERE, "installer.nsi")], check=True)
    print("built", exe, os.path.getsize(exe), "bytes")

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "dist", *(sys.argv[2:3]))
