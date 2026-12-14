import uuid
from django.core.validators import MaxValueValidator, MinValueValidator
from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.db import models


class HandlingUnit(models.Model):
    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class UniversityUser(AbstractUser):
    class Role(models.TextChoices):
        STUDENT = 'student', 'Student'
        SERVICE_AGENT = 'service_agent', 'Service agent'
        SUPERVISOR = 'supervisor', 'Supervisor'
        FYP_COORDINATOR = 'fyp_coordinator', 'FYP coordinator'
        UNIVERSITY_ADMIN = 'university_admin', 'University admin'
        INDUSTRY_USER = 'industry_user', 'Industry user'

    role = models.CharField(max_length=24, choices=Role.choices, default=Role.STUDENT)
    department = models.CharField(max_length=120, blank=True)
    roll_number = models.CharField(max_length=150, unique=True, null=True, blank=True)
    gpa = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(0), MaxValueValidator(10)])
    handling_units = models.ManyToManyField(HandlingUnit, blank=True, related_name='agents')

    def __str__(self):
        return self.get_full_name() or self.username


class ComplaintCategory(models.Model):
    name = models.CharField(max_length=100, unique=True)
    handling_unit = models.ForeignKey(HandlingUnit, null=True, blank=True, on_delete=models.PROTECT, related_name='categories')
    requires_human_review = models.BooleanField(default=False)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class Complaint(models.Model):
    class Status(models.TextChoices):
        SUBMITTED = 'submitted', 'Submitted'
        UNDER_REVIEW = 'under_review', 'Under review'
        IN_PROGRESS = 'in_progress', 'In progress'
        RESOLVED = 'resolved', 'Resolved'

    class Priority(models.TextChoices):
        LOW = 'low', 'Low'
        MEDIUM = 'medium', 'Medium'
        HIGH = 'high', 'High'

    reference = models.CharField(max_length=24, unique=True, editable=False)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name='complaints')
    submitter_name = models.CharField(max_length=160, blank=True)
    submitter_roll_number = models.CharField(max_length=40, blank=True)
    access_token_hash = models.CharField(max_length=64, blank=True)
    title = models.CharField(max_length=180)
    description = models.TextField(max_length=5000)
    category = models.ForeignKey(ComplaintCategory, null=True, blank=True, on_delete=models.PROTECT, related_name='complaints')
    handling_unit = models.ForeignKey(HandlingUnit, null=True, blank=True, on_delete=models.PROTECT, related_name='complaints')
    assigned_to = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='assigned_complaints')
    campus_location = models.CharField(max_length=160)
    student_department = models.CharField(max_length=120, blank=True)
    priority = models.CharField(max_length=10, choices=Priority.choices, default=Priority.MEDIUM)
    predicted_category = models.ForeignKey(ComplaintCategory, null=True, blank=True, on_delete=models.SET_NULL, related_name='predicted_complaints')
    predicted_priority = models.CharField(max_length=10, choices=Priority.choices, null=True, blank=True)
    prediction_score = models.DecimalField(max_digits=5, decimal_places=4, null=True, blank=True, validators=[MinValueValidator(0), MaxValueValidator(1)])
    model_version = models.CharField(max_length=80, blank=True)
    needs_human_review = models.BooleanField(default=True)
    routing_state = models.CharField(max_length=24, choices=[('unassigned', 'Unassigned'), ('manual_queue', 'Manual triage queue'), ('auto_assigned', 'Automatically assigned'), ('manual_assigned', 'Manually assigned')], default='unassigned')
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SUBMITTED)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    deleted_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.reference:
            self.reference = f'UNI-{uuid.uuid4().hex[:10].upper()}'
        super().save(*args, **kwargs)

    def __str__(self):
        return self.reference


class ComplaintAttachment(models.Model):
    complaint = models.ForeignKey(Complaint, on_delete=models.CASCADE, related_name='attachments')
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name='complaint_attachments')
    file = models.FileField(upload_to='private/complaints/%Y/%m/')
    original_name = models.CharField(max_length=255)
    file_size = models.PositiveBigIntegerField()
    content_type = models.CharField(max_length=120)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at', 'id']

    def __str__(self):
        return f'{self.complaint.reference} — {self.original_name}'


class ComplaintUpdate(models.Model):
    complaint = models.ForeignKey(Complaint, on_delete=models.CASCADE, related_name='updates')
    author = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    previous_status = models.CharField(max_length=20, blank=True)
    new_status = models.CharField(max_length=20, choices=Complaint.Status.choices)
    note = models.CharField(max_length=1000, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']


class ComplaintAuditEvent(models.Model):
    class EventType(models.TextChoices):
        SUBMITTED = 'submitted', 'Submitted'
        CLASSIFIED = 'classified', 'AI classification'
        ROUTED = 'routed', 'Routed'
        OVERRIDDEN = 'overridden', 'Human override'
        STATUS_CHANGED = 'status_changed', 'Status changed'
        NOTIFICATION = 'notification', 'Notification'

    complaint = models.ForeignKey(Complaint, on_delete=models.PROTECT, related_name='audit_events')
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='complaint_audit_events')
    event_type = models.CharField(max_length=24, choices=EventType.choices)
    details = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at', 'id']

    def save(self, *args, **kwargs):
        if self.pk and ComplaintAuditEvent.objects.filter(pk=self.pk).exists():
            raise ValueError('Complaint audit events are append-only and cannot be changed.')
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValueError('Complaint audit events are append-only and cannot be deleted.')


def default_priority_rules():
    return {
        'high': ['emergency', 'fire', 'injury', 'danger', 'urgent', 'unsafe'],
        'medium': ['soon', 'disruption', 'cannot access', 'not working'],
    }


class ComplaintAIConfig(models.Model):
    """Admin-editable thresholds and urgency lexicon for the complaint pipeline."""
    enabled = models.BooleanField(default=True)
    auto_route_enabled = models.BooleanField(default=False)
    minimum_confidence = models.DecimalField(max_digits=4, decimal_places=3, default='0.620', validators=[MinValueValidator(0), MaxValueValidator(1)])
    priority_rules = models.JSONField(default=default_priority_rules)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValueError('The complaint AI configuration cannot be deleted.')

    def __str__(self):
        return 'Complaint AI configuration'


class FYPGroup(models.Model):
    code = models.CharField(max_length=24, unique=True)
    department = models.CharField(max_length=120, default='Computer Science')
    academic_session = models.CharField(max_length=24, blank=True)
    section = models.CharField(max_length=40, blank=True)
    members = models.ManyToManyField(settings.AUTH_USER_MODEL, related_name='fyp_groups', blank=True)
    lead = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='led_fyp_groups')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.code


class FYPProject(models.Model):
    class Decision(models.TextChoices):
        DRAFT = 'draft', 'Draft'
        UNDER_REVIEW = 'under_review', 'Under review'
        REVISION = 'revision', 'Request revision'
        APPROVED = 'approved', 'Approved'

    group = models.OneToOneField(FYPGroup, on_delete=models.CASCADE, related_name='project')
    title = models.CharField(max_length=200)
    problem_statement = models.TextField(max_length=5000, blank=True)
    objectives = models.TextField(max_length=3000, blank=True)
    technologies = models.CharField(max_length=500, blank=True)
    supervisor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='supervised_projects')
    proposal_decision = models.CharField(max_length=20, choices=Decision.choices, default=Decision.DRAFT)
    is_completed = models.BooleanField(default=False)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.title


class FYPMilestone(models.Model):
    class Status(models.TextChoices):
        UPCOMING = 'upcoming', 'Upcoming'
        IN_PROGRESS = 'in_progress', 'In progress'
        SUBMITTED = 'submitted', 'Submitted'
        REVISION = 'revision', 'Revision requested'
        COMPLETED = 'completed', 'Completed'

    project = models.ForeignKey(FYPProject, on_delete=models.CASCADE, related_name='milestones')
    name = models.CharField(max_length=120)
    position = models.PositiveSmallIntegerField()
    due_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.UPCOMING)
    deliverable_hint = models.CharField(max_length=500, blank=True)
    evaluation_note = models.TextField(max_length=3000, blank=True)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='reviewed_milestones')
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['position']
        constraints = [models.UniqueConstraint(fields=['project', 'position'], name='unique_project_milestone_position')]


class FYPMilestoneReview(models.Model):
    milestone = models.ForeignKey(FYPMilestone, on_delete=models.CASCADE, related_name='reviews')
    reviewer = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='fyp_milestone_reviews')
    previous_status = models.CharField(max_length=20, blank=True)
    new_status = models.CharField(max_length=20, choices=FYPMilestone.Status.choices)
    evaluation_note = models.TextField(max_length=3000)
    score = models.PositiveSmallIntegerField(null=True, blank=True, validators=[MinValueValidator(0), MaxValueValidator(100)])
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class FYPMilestoneSubmission(models.Model):
    milestone = models.ForeignKey(FYPMilestone, on_delete=models.CASCADE, related_name='submissions')
    submitter = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='fyp_milestone_submissions')
    submission_note = models.TextField(max_length=3000, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class FYPDocument(models.Model):
    project = models.ForeignKey(FYPProject, on_delete=models.CASCADE, related_name='documents')
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='fyp_documents')
    title = models.CharField(max_length=180)
    original_name = models.CharField(max_length=255)
    file_size = models.PositiveBigIntegerField()
    content_type = models.CharField(max_length=120)
    file = models.FileField(upload_to='private/fyp_documents/%Y/%m/', blank=True)
    version = models.PositiveSmallIntegerField(default=1)
    review_status = models.CharField(max_length=20, choices=[('submitted', 'Submitted'), ('reviewed', 'Reviewed'), ('revision', 'Revision requested')], default='submitted')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class ShowcaseProject(models.Model):
    project = models.OneToOneField(FYPProject, on_delete=models.CASCADE, related_name='showcase')
    public_summary = models.TextField(max_length=2000)
    technologies = models.CharField(max_length=500, blank=True)
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='approved_showcase_projects')
    approved_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def is_public(self):
        member_count = self.project.group.members.count()
        return (
            member_count > 0
            and self.consents.filter(granted=True, student__in=self.project.group.members.all()).count() == member_count
            and self.approved_by_id is not None
            and self.approved_at is not None
        )

    def __str__(self):
        return self.project.title


class ShowcaseConsent(models.Model):
    showcase = models.ForeignKey(ShowcaseProject, on_delete=models.CASCADE, related_name='consents')
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='showcase_consents')
    granted = models.BooleanField(default=False)
    decided_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['showcase', 'student'], name='unique_showcase_student_consent')]


def default_talent_weights():
    return {'evaluation': 50, 'technology': 30, 'gpa': 20}


def default_technology_scores():
    return {
        'high': ['machine learning', 'artificial intelligence', 'deep learning', 'cloud', 'docker', 'kubernetes'],
        'medium': ['django', 'flask', 'postgresql', 'rest api', 'react', 'flutter'],
    }


class TalentScoringConfig(models.Model):
    weights = models.JSONField(default=default_talent_weights)
    technology_scores = models.JSONField(default=default_technology_scores)
    gpa_scale = models.DecimalField(max_digits=4, decimal_places=2, default='4.00', validators=[MinValueValidator(1), MaxValueValidator(10)])
    require_gpa = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        weights = self.weights
        if set(weights) != {'evaluation', 'technology', 'gpa'} or sum(weights.values()) != 100 or any(not isinstance(v, int) or v < 0 for v in weights.values()):
            raise ValueError('Talent weights must be non-negative integers that total 100 (evaluation, technology, gpa).')
        self.pk = 1
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValueError('The talent scoring configuration cannot be deleted.')

    def __str__(self):
        return 'Talent scoring configuration'


class TalentProfile(models.Model):
    project = models.ForeignKey(FYPProject, on_delete=models.PROTECT, related_name='talent_profiles')
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='talent_profiles')
    evaluation_score = models.DecimalField(max_digits=5, decimal_places=2, validators=[MinValueValidator(0), MaxValueValidator(100)])
    technology_score = models.DecimalField(max_digits=5, decimal_places=2, validators=[MinValueValidator(0), MaxValueValidator(100)])
    gpa_score = models.DecimalField(max_digits=5, decimal_places=2, validators=[MinValueValidator(0), MaxValueValidator(100)])
    total_score = models.DecimalField(max_digits=5, decimal_places=2, validators=[MinValueValidator(0), MaxValueValidator(100)])
    student_consent = models.BooleanField(default=False)
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='approved_talent_profiles')
    approved_at = models.DateTimeField(null=True, blank=True)
    calculated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-total_score', 'student__username']
        constraints = [models.UniqueConstraint(fields=['project', 'student'], name='unique_project_student_talent_profile')]

    def __str__(self):
        return f'{self.student} — {self.total_score}'
