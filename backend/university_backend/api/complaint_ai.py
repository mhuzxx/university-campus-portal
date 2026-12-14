"""Configurable complaint classification, urgency and routing services."""

import re
from decimal import Decimal

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from .models import Complaint, ComplaintAIConfig, ComplaintAuditEvent, ComplaintCategory
from .nlp import LanguageResourcesUnavailable, ModelUnavailable, classify_complaint


def get_ai_config():
    config, _ = ComplaintAIConfig.objects.get_or_create(pk=1)
    return config


def detect_priority(text, rules):
    folded = (text or '').casefold()
    for priority in ('high', 'medium'):
        phrases = rules.get(priority, []) if isinstance(rules, dict) else []
        if any(isinstance(phrase, str) and phrase.strip() and re.search(r'(?<!\w)' + re.escape(phrase.strip().casefold()) + r'(?!\w)', folded) for phrase in phrases):
            return priority
    return 'low'


def analyze_complaint(text):
    config = get_ai_config()
    priority = detect_priority(text, config.priority_rules)
    if not config.enabled:
        return {'category': None, 'score': None, 'model_version': '', 'priority': priority, 'model_available': False}
    try:
        prediction = classify_complaint(text)
    except (ModelUnavailable, LanguageResourcesUnavailable, ImportError):
        prediction = None
    return {
        'category': prediction['category'] if prediction else None,
        'score': Decimal(str(round(prediction['score'], 4))) if prediction else None,
        'model_version': prediction['model_version'] if prediction else '',
        'dataset_kind': prediction.get('dataset_kind', 'approved_training_data') if prediction else '',
        'priority': priority,
        'model_available': prediction is not None,
    }


def apply_submission_analysis(complaint):
    """Persist a prediction, queue assignment and audit facts without losing a complaint on model failure."""
    config = get_ai_config()
    analysis = analyze_complaint(f'{complaint.title}\n{complaint.description}')
    category = None
    if analysis['category']:
        category = ComplaintCategory.objects.filter(active=True, name__iexact=analysis['category']).select_related('handling_unit').first()
    confident = bool(category and analysis['score'] is not None and analysis['score'] >= Decimal(str(config.minimum_confidence)))
    complaint.predicted_category = category
    complaint.predicted_priority = analysis['priority']
    complaint.prediction_score = analysis['score']
    complaint.model_version = analysis['model_version']
    complaint.priority = analysis['priority']
    complaint.category = category if confident else None
    can_route = bool(
        analysis.get('dataset_kind') != 'synthetic_demo'
        and config.auto_route_enabled and confident and category.handling_unit_id
        and not category.requires_human_review
    )
    if can_route:
        complaint.handling_unit = category.handling_unit
        complaint.routing_state = 'auto_assigned'
        complaint.needs_human_review = False
    elif complaint.owner_id is None:
        triage = ComplaintCategory.objects.filter(active=True, name__iexact='Other', handling_unit__active=True).select_related('handling_unit').first()
        complaint.handling_unit = triage.handling_unit if triage else None
        complaint.routing_state = 'manual_queue' if triage else 'unassigned'
        complaint.needs_human_review = True
    else:
        complaint.handling_unit = None
        complaint.routing_state = 'unassigned'
        complaint.needs_human_review = True
    complaint.save(update_fields=[
        'predicted_category', 'predicted_priority', 'prediction_score', 'model_version',
        'priority', 'category', 'handling_unit', 'routing_state', 'needs_human_review', 'updated_at',
    ])
    ComplaintAuditEvent.objects.create(
        complaint=complaint, event_type=ComplaintAuditEvent.EventType.CLASSIFIED,
        details={
            'model_version': analysis['model_version'],
            'dataset_kind': analysis['dataset_kind'],
            'predicted_category': analysis['category'],
            'score': float(analysis['score']) if analysis['score'] is not None else None,
            'priority': analysis['priority'],
            'model_available': analysis['model_available'],
            'applied_category': complaint.category.name if complaint.category_id else None,
            'needs_human_review': complaint.needs_human_review,
        },
    )
    if can_route:
        ComplaintAuditEvent.objects.create(
            complaint=complaint, event_type=ComplaintAuditEvent.EventType.ROUTED,
            details={'handling_unit_id': complaint.handling_unit_id, 'method': 'model_and_configured_category_mapping'},
        )
    elif complaint.routing_state == 'manual_queue':
        ComplaintAuditEvent.objects.create(
            complaint=complaint, event_type=ComplaintAuditEvent.EventType.ROUTED,
            details={'handling_unit_id': complaint.handling_unit_id, 'method': 'configured_manual_triage'},
        )
    return analysis


def send_complaint_notification(complaint, subject, message, event_type):
    """Send a transactional email after commit and record the delivery outcome."""
    def deliver():
        if not complaint.owner_id or not complaint.owner.email:
            result = 'skipped_no_email_address'
        else:
            try:
                send_mail(subject, message, settings.DEFAULT_FROM_EMAIL, [complaint.owner.email], fail_silently=False)
                result = 'sent'
            except Exception:  # SMTP failure must not roll back a committed complaint or review.
                result = 'failed'
        ComplaintAuditEvent.objects.create(
            complaint=complaint, event_type=ComplaintAuditEvent.EventType.NOTIFICATION,
            details={'notification': event_type, 'result': result},
        )

    transaction.on_commit(deliver)
