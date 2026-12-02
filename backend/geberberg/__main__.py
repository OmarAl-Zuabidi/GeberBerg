"""Run with:  python -m geberberg [--host 127.0.0.1] [--port 8000]"""
import argparse

from .api import create_app


def main() -> None:
    p = argparse.ArgumentParser(prog="geberberg", description="GeberBerg interactive mathematics tool")
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=8000)
    a = p.parse_args()
    print(f"GeberBerg running at http://{a.host}:{a.port}")
    create_app().run(host=a.host, port=a.port)


if __name__ == "__main__":
    main()
