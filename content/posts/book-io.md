+++
title = "book.io"
date = 2026-11-28
description = "a book API broken on purpose to test a DevSecOps pipeline"

[taxonomies]
tags = ["devsecops", "ci/cd"]

[extra]
subtitle = "A book API that's broken on purpose, so every scanner in the pipeline has something real to catch."
+++

Most security tooling demos run a scanner against a clean repo and show you… nothing. Green check, zero findings, nothing learned. **book.io** does the opposite: it's a small Node.js/Express CRUD for books with holes left in on purpose, wired into a GitHub Actions pipeline that runs SAST, DAST, SCA, IaC, secret and container scans against it.

## The bait

Six routes are plain CRUD on `/livros`. Four are not:

<ul class="vuln-list">
<li><code>GET /sql?q=</code><span class="vuln">SQL injection</span></li>
<li><code>GET /xss?nome=</code><span class="vuln">reflected XSS</span></li>
<li><code>GET /redirect?url=</code><span class="vuln">open redirect</span></li>
<li><code>GET /segredo</code><span class="vuln">secret exposure</span></li>
</ul>

The SQL one is the classic: user input concatenated straight into the query string.

```js,linenos,linenostart=91,hl_lines=3,name=src/index.js
app.get('/sql', (req, res) => {
  const query = req.query.q;
  db.all(`SELECT * FROM livros WHERE titulo = '${query}'`, ...
  // ...and then echoes the query back in the response
```

Around the code there's more bait: a Kubernetes manifest that's insecure by design (`iac-demo/k8s/insecure-pod.yaml`), credentials hardcoded for the secret scanner to find, and npm dependencies with known CVEs.

## Six scanners, one pipeline

<div class="table-wrap">

| Layer     | Tool         | Catches                             |
|-----------|--------------|-------------------------------------|
| SAST      | Semgrep      | Bugs in the source code             |
| Secrets   | Gitleaks     | Credentials in code and git history |
| SCA       | Trivy FS     | npm dependencies with known CVEs    |
| IaC       | Trivy Config | Kubernetes misconfigurations        |
| Container | Trivy Image  | CVEs in the Docker image            |
| DAST      | OWASP ZAP    | XSS, SQLi and redirects at runtime  |

</div>

## How it flows

The checks get heavier the closer code gets to `main`. A feature push only gets the fast scans; the PR into `main` builds the image and attacks it with ZAP.

```txt,name=.github/workflows
push feature/**
  `-- on-feature-push    secrets + deps

PR -> develop
  `-- on-develop-pr      sast + secrets + deps + iac

PR develop -> main
  `-- on-main-pr         build + container + dast (local image)

push main
  `-- on-main-push
        |-- stage 1      build + container scan -> GHCR
        `-- stage 2      deploy to Render + dast (public URL)

cron sun 04:00 UTC
  `-- on-cron-prune      clean up old GHCR images
```

- **13 workflows**: 5 orchestrators (`on-*`) decide *when*, 8 reusables (`_*`) decide *how*, plus 3 composite actions.
- **Least privilege**: workflows start from `permissions: {}` and each job asks only for what it needs.
- **One place for results**: every scan uploads SARIF to GitHub Code Scanning and is kept as an artifact for 30 days.

## Run it yourself

```sh,name=terminal
git clone https://github.com/1roody/book.io && cd book.io
devbox shell
devbox run dev           # API on :3000
devbox run test:sast     # Semgrep
devbox run test:secrets  # Gitleaks
devbox run test:deps     # Trivy FS
```

Devbox pins the same tool versions the CI uses, so whatever fails on your machine fails in the pipeline too.

> [!WARNING]
> This app is vulnerable by design. Run it locally or on a throwaway target, never next to anything you care about.

{{ <repo name="1roody/book.io" langs="JavaScript · Shell · Dockerfile" /> }}
