"""Train and evaluate the complaint classifier outside the request-serving app.

Input CSV columns: complaint_text, category. Approved data must be anonymized.
The optional synthetic demo corpus is for local workflow testing only and is
never suitable for production or university accuracy claims.
"""

import argparse
import csv
import hashlib
import json
import os
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import django

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'university_backend.settings')
django.setup()

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline

from university_backend.api.nlp import preprocess_text
from university_backend.api.models import ComplaintCategory


def read_rows(path):
    rows = []
    with Path(path).open('r', encoding='utf-8-sig', newline='') as source:
        reader = csv.DictReader(source)
        required = {'complaint_text', 'category'}
        if not reader.fieldnames or not required.issubset(set(reader.fieldnames)):
            raise ValueError('CSV must contain complaint_text and category columns.')
        for line_number, row in enumerate(reader, start=2):
            text = (row.get('complaint_text') or '').strip()
            label = (row.get('category') or '').strip()
            if not text or not label:
                continue
            if len(text) > 5000:
                raise ValueError(f'CSV line {line_number}: complaint_text exceeds 5000 characters.')
            rows.append((text, label))
    counts = Counter(label for _, label in rows)
    if len(counts) < 2:
        raise ValueError('Training data must contain at least two different categories.')
    too_small = {label: count for label, count in counts.items() if count < 5}
    if too_small:
        detail = ', '.join(f'{label}={count}' for label, count in sorted(too_small.items()))
        raise ValueError(f'At least five examples per category are required for a holdout evaluation. Found: {detail}.')
    return rows, counts


def validate_category_coverage(counts, configured_categories):
    """Require the approved dataset to cover every active category and no inactive labels."""
    configured = set(configured_categories)
    supplied = set(counts)
    missing = sorted(configured - supplied)
    unknown = sorted(supplied - configured)
    if missing or unknown:
        problems = []
        if missing:
            problems.append('no examples for active categories: ' + ', '.join(missing))
        if unknown:
            problems.append('CSV labels do not match active categories: ' + ', '.join(unknown))
        raise ValueError('; '.join(problems))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', required=True, help='Approved anonymized CSV, or the explicitly marked synthetic demo corpus.')
    parser.add_argument('--synthetic-demo', action='store_true', help='Mark the output as synthetic and keep it in human-review-only mode.')
    parser.add_argument('--model-output', default=str(ROOT / 'ai_models' / 'complaint_classifier.joblib'))
    parser.add_argument('--report-output', default=str(ROOT / 'ai_models' / 'training_report.json'))
    args = parser.parse_args()

    try:
        rows, counts = read_rows(args.input)
        configured = set(ComplaintCategory.objects.filter(active=True).values_list('name', flat=True))
        validate_category_coverage(counts, configured)
        preprocess_text('The classroom Wi-Fi is not working.')
        preprocess_text('کلاس روم کا وائی فائی کام نہیں کر رہا۔')
        preprocess_text('classroom ka wifi kaam nahi kar raha')
    except ValueError as exc:
        parser.error(str(exc))

    texts, labels = zip(*rows)
    train_texts, test_texts, train_labels, test_labels = train_test_split(
        list(texts), list(labels), test_size=0.25, random_state=42, stratify=list(labels),
    )
    pipeline = make_pipeline(
        TfidfVectorizer(preprocessor=preprocess_text, lowercase=False, ngram_range=(1, 2), sublinear_tf=True),
        LogisticRegression(max_iter=1000, class_weight='balanced', random_state=42),
    )
    evaluation_pipeline = make_pipeline(
        TfidfVectorizer(preprocessor=preprocess_text, lowercase=False, ngram_range=(1, 2), sublinear_tf=True),
        LogisticRegression(max_iter=1000, class_weight='balanced', random_state=42),
    )
    evaluation_pipeline.fit(train_texts, train_labels)
    predictions = evaluation_pipeline.predict(test_texts)
    version_prefix = 'synthetic-demo' if args.synthetic_demo else 'complaint'
    version = datetime.now(timezone.utc).strftime(f'{version_prefix}-%Y%m%dT%H%M%SZ')
    limitation = ('Synthetic multilingual examples only; holdout scores are not evidence of real university performance. '
                  'Replace with approved anonymized campus complaints before operational use.' if args.synthetic_demo else
                  'A holdout score from one split is not proof of production readiness. Review category balance, errors, privacy approval and real-world performance before enabling automatic routing.')
    report = {
        'model_version': version,
        'dataset_kind': 'synthetic_demo' if args.synthetic_demo else 'approved_training_data',
        'evaluated_at_utc': datetime.now(timezone.utc).isoformat(),
        'training_data_sha256': hashlib.sha256(Path(args.input).read_bytes()).hexdigest(),
        'total_examples': len(rows),
        'training_examples': len(train_texts),
        'holdout_examples': len(test_texts),
        'examples_by_category': dict(sorted(counts.items())),
        'holdout_accuracy': round(float(accuracy_score(test_labels, predictions)), 4),
        'holdout_confusion_matrix': confusion_matrix(test_labels, predictions, labels=evaluation_pipeline.classes_).tolist(),
        'holdout_categories': list(evaluation_pipeline.classes_),
        'holdout_classification_report': classification_report(test_labels, predictions, output_dict=True, zero_division=0),
        'limitations': limitation,
    }
    # Evaluate only on the held-out split, then fit the artifact on all reviewed
    # input rows so the serving model uses every available training example.
    pipeline = make_pipeline(
        TfidfVectorizer(preprocessor=preprocess_text, lowercase=False, ngram_range=(1, 2), sublinear_tf=True),
        LogisticRegression(max_iter=1000, class_weight='balanced', random_state=42),
    )
    pipeline.fit(list(texts), list(labels))
    model_path, report_path = Path(args.model_output), Path(args.report_output)
    model_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    import joblib
    artifact_path = model_path.with_suffix(model_path.suffix + '.tmp')
    joblib.dump({'pipeline': pipeline, 'model_version': version, 'dataset_kind': report['dataset_kind'], 'training_examples': len(texts)}, artifact_path)
    artifact_path.replace(model_path)
    report_path.write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(json.dumps({'model': str(model_path), 'report': str(report_path), **{k: report[k] for k in ('model_version', 'total_examples', 'examples_by_category', 'holdout_accuracy')}}, indent=2))


if __name__ == '__main__':
    main()
