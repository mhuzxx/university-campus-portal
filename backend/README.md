# Django backend

See the [project README](../README.md) for complete local setup and complaint-model training instructions. The backend uses SQLite and console email by default. Run `python manage.py migrate`, `python manage.py seed_reference_data`, create synthetic accounts in Django admin, and start with `python manage.py runserver 127.0.0.1:8000`.

The API requires authentication except health/public showcase and CSRF bootstrap/login endpoints. Django role and object querysets enforce student ownership, service-unit access, assigned-supervisor access, coordinator/admin operations, and industry consent/approval filtering. Uploaded complaint and FYP files are kept under `MEDIA_ROOT/private/` and are only streamed by authenticated, object-scoped endpoints; do not expose this directory through a static web server.

Complaint AI reads a versioned TF-IDF/logistic-regression artifact from `COMPLAINT_MODEL_PATH`. It supports English, Urdu script and Roman Urdu. This checkout includes an explicitly synthetic bilingual demo corpus and a documented command to train a demonstration artifact. Synthetic suggestions always require staff review and cannot auto-route. Synthetic holdout scores are not evidence of real university performance. For real use, train and validate with an approved, anonymized university corpus and reviewed holdout report; auto-route must remain disabled until institutional validation and policy approval.

Local API tests use synthetic users/data. Real operation still requires university-approved authentication, complaint policy, score criteria, retention, file handling, PostgreSQL, shared rate-limit cache, secret management, secure transport, monitoring, backup/restore, security review, and acceptance.
