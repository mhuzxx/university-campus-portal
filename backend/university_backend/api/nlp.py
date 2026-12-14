"""Complaint text preprocessing and inference for a separately trained model."""

import re
import unicodedata
from functools import lru_cache
from pathlib import Path

import joblib
from django.conf import settings
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS


class ModelUnavailable(RuntimeError):
    """No validated classifier artifact is installed for this application."""


class LanguageResourcesUnavailable(RuntimeError):
    """NLTK's English stopword and WordNet resources have not been installed."""


@lru_cache(maxsize=1)
def _language_tools():
    roman_urdu = {
        'aap', 'aik', 'ap', 'aur', 'ek', 'hai', 'hain', 'ham', 'hamara', 'hamare', 'hamari',
        'ho', 'hoon', 'hun', 'ka', 'kar', 'karta', 'karte', 'karti', 'ke', 'ki', 'ko',
        'mai', 'main', 'mein', 'mera', 'mere', 'meri', 'mujhe', 'or', 'par', 'per', 'raha',
        'rahe', 'rahi', 'se', 'tha', 'thay', 'the', 'thi', 'tak', 'wo', 'woh', 'ye', 'yeh',
        'kya',
    }
    urdu = {
        'آپ', 'ایک', 'اور', 'کا', 'کرتا', 'کرتے', 'کرتی', 'کر', 'کی', 'کے', 'کو', 'کیا',
        'گیا', 'گئی', 'گئے', 'میں', 'میرا', 'میرے', 'میری', 'مجھے', 'وہ', 'یہ', 'ہو', 'ہوں',
        'ہوگا', 'ہوگی', 'ہوگے', 'ہے', 'ہیں', 'ہمارا', 'ہمارے', 'ہماری', 'رہا', 'رہے', 'رہی',
        'سے', 'تھا', 'تھے', 'تھی', 'پر', 'بھی', 'تو', 'ایک',
    }
    # Keep negation words: removing them can reverse the complaint's meaning.
    negation = {'no', 'not', 'nor', 'never', 'without', 'nahi', 'nahin', 'nhi', 'ni', 'نہیں', 'نہ'}
    return (set(ENGLISH_STOP_WORDS) | roman_urdu | urdu) - negation


_TOKEN_RE = re.compile(r"[^\W_]+(?:['’][^\W_]+)*", re.UNICODE)
_URDU_MARKS_RE = re.compile(r'[\u064b-\u065f\u0670]')
_URDU_TRANSLATION = str.maketrans({'ي': 'ی', 'ى': 'ی', 'ك': 'ک', 'أ': 'ا', 'إ': 'ا', 'آ': 'ا'})


def preprocess_text(text):
    """Normalize English, Urdu-script, and Roman Urdu complaint text."""
    if not isinstance(text, str):
        raise ValueError('Complaint text must be a string.')
    stop_words = _language_tools()
    normalized = unicodedata.normalize('NFKC', text).translate(_URDU_TRANSLATION).replace('\u0640', '')
    normalized = _URDU_MARKS_RE.sub('', normalized).casefold()
    tokens = _TOKEN_RE.findall(normalized)
    return ' '.join(token for token in tokens if token not in stop_words)


def _artifact_path():
    configured = getattr(settings, 'COMPLAINT_MODEL_PATH', '')
    return Path(configured) if configured else Path(settings.BASE_DIR) / 'ai_models' / 'complaint_classifier.joblib'


@lru_cache(maxsize=1)
def _load_artifact(path_text, modified_ns):
    try:
        artifact = joblib.load(path_text)
    except FileNotFoundError as exc:
        raise ModelUnavailable('No trained complaint model is installed. Train one from approved, anonymized records.') from exc
    if not isinstance(artifact, dict) or 'pipeline' not in artifact or not artifact.get('model_version'):
        raise ModelUnavailable('The complaint model artifact is invalid. Train and install a new model artifact.')
    return artifact


def load_model():
    path = _artifact_path()
    try:
        modified_ns = path.stat().st_mtime_ns
    except FileNotFoundError as exc:
        raise ModelUnavailable('No trained complaint model is installed. Train one from approved, anonymized records.') from exc
    return _load_artifact(str(path), modified_ns)


def classify_complaint(text):
    """Return a category candidate and raw model score; never apply it to a record."""
    if not isinstance(text, str) or not text.strip():
        raise ValueError('Enter complaint text to request a category suggestion.')
    if len(text) > 5000:
        raise ValueError('Complaint text must be 5000 characters or fewer.')
    artifact = load_model()
    pipeline = artifact['pipeline']
    probabilities = pipeline.predict_proba([text.strip()])[0]
    best_index = int(probabilities.argmax())
    return {
        'category': str(pipeline.classes_[best_index]),
        'score': float(probabilities[best_index]),
        'model_version': artifact['model_version'],
        'dataset_kind': artifact.get('dataset_kind', 'approved_training_data'),
        'training_examples': artifact.get('training_examples'),
        'needs_human_review': True,
    }
