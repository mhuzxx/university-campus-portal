"""Explainable, admin-configurable talent scoring for closed FYP projects."""

import re
from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction
from django.utils import timezone
from .models import FYPProject, FYPMilestoneReview, TalentProfile, TalentScoringConfig


def _decimal(value):
    return Decimal(str(value)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


def technology_complexity_score(technologies, rules):
    text = (technologies or '').casefold()
    points = 0
    matched = set()
    for level, value in (('high', 10), ('medium', 6)):
        for technology in rules.get(level, []):
            label = str(technology).strip().casefold()
            if label and re.search(r'(?<!\w)' + re.escape(label) + r'(?!\w)', text) and label not in matched:
                matched.add(label)
                points += value
    return Decimal(min(points, 100))


@transaction.atomic
def calculate_talent_profiles(project):
    """Calculate one explainable score per student after an admin closes a project."""
    if not project.is_completed:
        raise ValueError('The FYP project must be closed before talent scoring.')
    milestones = list(project.milestones.all())
    if not milestones:
        raise ValueError('Add and evaluate project milestones before closing this FYP.')
    scores = []
    for milestone in milestones:
        review = milestone.reviews.filter(score__isnull=False).order_by('-created_at').first()
        if milestone.status != 'completed' or review is None:
            raise ValueError(f'Every milestone must be completed with a supervisor score before talent scoring: {milestone.name}.')
        scores.append(Decimal(review.score))
    members = list(project.group.members.all())
    if not members:
        raise ValueError('The project group has no members to score.')

    config, _ = TalentScoringConfig.objects.get_or_create(pk=1)
    missing_gpa = [member.username for member in members if member.gpa is None]
    if missing_gpa and config.require_gpa:
        raise ValueError('GPA is required for every group member before project closure. Missing: ' + ', '.join(missing_gpa))
    gpa_scale = Decimal(str(config.gpa_scale))
    if gpa_scale <= 0:
        raise ValueError('The GPA scale must be greater than zero.')

    evaluation = _decimal(sum(scores) / Decimal(len(scores)))
    technology = technology_complexity_score(project.technologies, config.technology_scores)
    weights = config.weights
    profiles = []
    for member in members:
        gpa_score = _decimal(min(Decimal(member.gpa or 0) / gpa_scale * Decimal(100), Decimal(100)))
        total = _decimal(
            evaluation * Decimal(weights['evaluation']) / Decimal(100)
            + technology * Decimal(weights['technology']) / Decimal(100)
            + gpa_score * Decimal(weights['gpa']) / Decimal(100)
        )
        profile, _ = TalentProfile.objects.update_or_create(
            project=project, student=member,
            defaults={'evaluation_score': evaluation, 'technology_score': technology, 'gpa_score': gpa_score, 'total_score': total},
        )
        profiles.append(profile)
    project.completed_at = project.completed_at or timezone.now()
    project.save(update_fields=['completed_at', 'updated_at'])
    return profiles
