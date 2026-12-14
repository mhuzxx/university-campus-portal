from django.core.management.base import BaseCommand
from university_backend.api.models import ComplaintAIConfig, ComplaintCategory, HandlingUnit, TalentScoringConfig


class Command(BaseCommand):
    help = 'Create synthetic complaint routing reference data; does not create accounts or complaints.'

    def handle(self, *args, **options):
        units = {
            'IT Support': 'it-support',
            'Academic Affairs': 'academic-affairs',
            'Hostel Management': 'hostel-management',
            'Transport': 'transport',
            'Facilities': 'facilities',
            'General Triage': 'general-triage',
        }
        saved_units = {name: HandlingUnit.objects.get_or_create(slug=slug, defaults={'name': name, 'active': True})[0] for name, slug in units.items()}
        categories = [
            ('IT Support', 'IT Support', False),
            ('Academic Affairs', 'Academic Affairs', False),
            ('Hostel Management', 'Hostel Management', False),
            ('Transport', 'Transport', False),
            ('Facilities', 'Facilities', False),
            ('Other', 'General Triage', True),
        ]
        for name, unit, manual in categories:
            ComplaintCategory.objects.get_or_create(
                name=name,
                defaults={'handling_unit': saved_units.get(unit) if unit else None, 'requires_human_review': manual, 'active': True},
            )
        ComplaintAIConfig.objects.get_or_create(pk=1)
        TalentScoringConfig.objects.get_or_create(pk=1)
        self.stdout.write(self.style.SUCCESS(f'Ensured {len(saved_units)} baseline handling units and {len(categories)} complaint categories exist. Existing administrator settings were preserved. Confirm official department mappings in Django admin before enabling automatic routing.'))
