.PHONY: run test install
install:   ; pip install -e "backend[advanced,test]"
run:       ; cd backend && python -m geberberg
test:      ; cd backend && python -m pytest -q && cd ../frontend && node --test tests/core.test.mjs
