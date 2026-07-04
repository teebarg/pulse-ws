.PHONY: help clean build dev lint check version-patch version-minor version-major publish release-patch release-minor release-major

help:
	@echo "Available commands:"
	@echo "  make clean            Remove dist/"
	@echo "  make build            Build (cjs + esm + types)"
	@echo "  make dev              Build in watch mode"
	@echo "  make lint             Type-check without emitting"
	@echo "  make check            Lint + build (pre-publish sanity check)"
	@echo "  make publish          Publish current version to npm"
	@echo "  make release-patch    Bump patch version, build, tag, push, publish"
	@echo "  make release-minor    Bump minor version, build, tag, push, publish"
	@echo "  make release-major    Bump major version, build, tag, push, publish"

clean:
	npm run clean

build: clean
	npm run build

dev:
	npm run dev

lint:
	npm run lint

check: lint build

publish: check
	npm publish

# --- Release flows: bump version -> build -> tag -> push -> publish ---
# Requires a clean git working tree (npm version enforces this by default).

release-patch: check
	npm version patch
	git push && git push --tags
	npm publish

release-minor: check
	npm version minor
	git push && git push --tags
	npm publish

release-major: check
	npm version major
	git push && git push --tags
	npm publish