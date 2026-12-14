from django.db.models.signals import m2m_changed
from django.dispatch import receiver
from .models import FYPGroup, FYPProject, ShowcaseProject


@receiver(m2m_changed, sender=FYPGroup.members.through)
def invalidate_showcase_approval_on_membership_change(sender, instance, action, **_kwargs):
    if action not in {'post_add', 'post_remove', 'post_clear'}:
        return
    try:
        project = instance.project
    except FYPProject.DoesNotExist:
        return
    try:
        showcase = project.showcase
    except ShowcaseProject.DoesNotExist:
        return
    if showcase.approved_by_id is not None:
        showcase.approved_by = None
        showcase.approved_at = None
        showcase.save(update_fields=['approved_by', 'approved_at', 'updated_at'])
