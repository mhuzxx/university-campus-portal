import re
from django.core.exceptions import ValidationError as DjangoValidationError
from pathlib import PurePath
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from .models import (
    Complaint, ComplaintAttachment, ComplaintAuditEvent, ComplaintCategory, ComplaintUpdate, FYPDocument, FYPGroup,
    FYPMilestone, FYPMilestoneReview, FYPMilestoneSubmission, FYPProject, HandlingUnit, ShowcaseConsent, ShowcaseProject,
    TalentProfile, UniversityUser,
)


class UserSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = UniversityUser
        fields = ['id', 'username', 'first_name', 'last_name', 'role', 'department']
        read_only_fields = fields


class HandlingUnitSerializer(serializers.ModelSerializer):
    class Meta:
        model = HandlingUnit
        fields = ['id', 'name', 'slug', 'active']
        read_only_fields = fields


class CategorySerializer(serializers.ModelSerializer):
    handling_unit_name = serializers.CharField(source='handling_unit.name', read_only=True)

    class Meta:
        model = ComplaintCategory
        fields = ['id', 'name', 'handling_unit', 'handling_unit_name', 'requires_human_review', 'active']
        read_only_fields = fields


class ComplaintUpdateSerializer(serializers.ModelSerializer):
    author = UserSummarySerializer(read_only=True)

    class Meta:
        model = ComplaintUpdate
        fields = ['id', 'author', 'previous_status', 'new_status', 'note', 'created_at']
        read_only_fields = fields


class PublicComplaintUpdateSerializer(serializers.ModelSerializer):
    """Expose status history to the submitter without staff account details."""

    class Meta:
        model = ComplaintUpdate
        fields = ['id', 'previous_status', 'new_status', 'note', 'created_at']
        read_only_fields = fields


class ComplaintAuditEventSerializer(serializers.ModelSerializer):
    actor = UserSummarySerializer(read_only=True)

    class Meta:
        model = ComplaintAuditEvent
        fields = ['id', 'actor', 'event_type', 'details', 'created_at']
        read_only_fields = fields


class ComplaintAttachmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = ComplaintAttachment
        fields = ['id', 'original_name', 'file_size', 'content_type', 'created_at']
        read_only_fields = fields


class ComplaintSerializer(serializers.ModelSerializer):
    owner = UserSummarySerializer(read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)
    assigned_to = UserSummarySerializer(read_only=True)
    updates = ComplaintUpdateSerializer(many=True, read_only=True)
    audit_events = ComplaintAuditEventSerializer(many=True, read_only=True)
    predicted_category_name = serializers.CharField(source='predicted_category.name', read_only=True)
    handling_unit_name = serializers.CharField(source='handling_unit.name', read_only=True)
    attachments = ComplaintAttachmentSerializer(many=True, read_only=True)
    attachment = serializers.FileField(write_only=True, required=False)

    class Meta:
        model = Complaint
        fields = [
            'id', 'reference', 'owner', 'title', 'description', 'category', 'category_name',
            'handling_unit', 'handling_unit_name', 'assigned_to', 'campus_location',
            'student_department', 'submitter_name', 'submitter_roll_number', 'priority', 'status', 'predicted_category', 'predicted_category_name',
            'predicted_priority', 'prediction_score', 'model_version', 'needs_human_review',
            'routing_state', 'created_at', 'updated_at', 'updates', 'audit_events',
            'attachments', 'attachment',
        ]
        read_only_fields = ['id', 'reference', 'owner', 'category', 'category_name', 'handling_unit', 'handling_unit_name', 'assigned_to', 'student_department', 'submitter_name', 'submitter_roll_number', 'priority', 'status', 'predicted_category', 'predicted_category_name', 'predicted_priority', 'prediction_score', 'model_version', 'needs_human_review', 'routing_state', 'created_at', 'updated_at', 'updates', 'audit_events']


class PublicComplaintSubmissionSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=160, min_length=2)
    roll_number = serializers.CharField(max_length=40, min_length=3)
    title = serializers.CharField(max_length=180, min_length=5)
    description = serializers.CharField(max_length=5000, min_length=20)
    campus_location = serializers.CharField(max_length=160, min_length=3)
    attachment = serializers.FileField(required=False)

    def validate_roll_number(self, value):
        value = value.strip()
        if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._/-]{2,39}', value):
            raise serializers.ValidationError('Use 3–40 letters, numbers, dots, underscores, slashes or hyphens.')
        return value

    def validate_attachment(self, value):
        suffix = PurePath(value.name).suffix.lower()
        if suffix not in {'.pdf', '.docx', '.doc', '.png', '.jpg', '.jpeg'} or not 1 <= value.size <= 10 * 1024 * 1024:
            raise serializers.ValidationError('Use a PDF, DOC/DOCX, PNG or JPG file up to 10 MB.')
        signature = value.read(8)
        value.seek(0)
        valid = ((suffix == '.pdf' and signature.startswith(b'%PDF-'))
                 or (suffix == '.docx' and signature.startswith(b'PK\x03\x04'))
                 or (suffix == '.doc' and signature.startswith(b'\xd0\xcf\x11\xe0'))
                 or (suffix in {'.jpg', '.jpeg'} and signature.startswith(b'\xff\xd8\xff'))
                 or (suffix == '.png' and signature.startswith(b'\x89PNG\r\n\x1a\n')))
        if not valid:
            raise serializers.ValidationError('The file content does not match its supported type.')
        return value


class PublicComplaintStatusSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    handling_unit_name = serializers.CharField(source='handling_unit.name', read_only=True)
    updates = PublicComplaintUpdateSerializer(many=True, read_only=True)

    class Meta:
        model = Complaint
        fields = ['reference', 'submitter_name', 'submitter_roll_number', 'title', 'description', 'campus_location', 'category_name', 'handling_unit_name', 'priority', 'status', 'needs_human_review', 'created_at', 'updates']
        read_only_fields = fields


class StudentRegistrationSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=160, min_length=2)
    roll_number = serializers.CharField(max_length=150)
    email = serializers.EmailField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, min_length=10, max_length=128)

    def validate_roll_number(self, value):
        value = value.strip()
        if UniversityUser.objects.filter(roll_number__iexact=value).exists() or UniversityUser.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError('This sign-in username is already in use. Choose a different value.')
        return value

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        return value

    def validate_attachment(self, value):
        suffix = PurePath(value.name).suffix.lower()
        if suffix not in {'.pdf', '.docx', '.doc', '.png', '.jpg', '.jpeg'}:
            raise serializers.ValidationError('Use PDF, DOCX, DOC, PNG, or JPG attachments.')
        if not 1 <= value.size <= 10 * 1024 * 1024:
            raise serializers.ValidationError('Attachments must be between 1 byte and 10 MB.')
        signature = value.read(8)
        value.seek(0)
        valid = ((suffix == '.pdf' and signature.startswith(b'%PDF-'))
                 or (suffix == '.docx' and signature.startswith(b'PK\x03\x04'))
                 or (suffix == '.doc' and signature.startswith(b'\xd0\xcf\x11\xe0'))
                 or (suffix in {'.jpg', '.jpeg'} and signature.startswith(b'\xff\xd8\xff'))
                 or (suffix == '.png' and signature.startswith(b'\x89PNG\r\n\x1a\n')))
        if not valid:
            raise serializers.ValidationError('The file contents do not match a supported attachment type.')
        return value


class ComplaintReviewSerializer(serializers.Serializer):
    category = serializers.PrimaryKeyRelatedField(queryset=ComplaintCategory.objects.filter(active=True))
    handling_unit = serializers.PrimaryKeyRelatedField(queryset=HandlingUnit.objects.filter(active=True))
    status = serializers.ChoiceField(choices=Complaint.Status.choices, required=False)
    priority = serializers.ChoiceField(choices=Complaint.Priority.choices, required=False)
    assigned_to = serializers.PrimaryKeyRelatedField(queryset=UniversityUser.objects.filter(role=UniversityUser.Role.SERVICE_AGENT), required=False, allow_null=True)
    note = serializers.CharField(max_length=1000, required=False, allow_blank=True)

    def validate(self, attrs):
        complaint = self.context.get('complaint')
        if complaint:
            changes_prediction = (
                attrs['category'].pk != (complaint.predicted_category_id or complaint.category_id)
                or attrs.get('priority', complaint.priority) != complaint.predicted_priority
            )
            if changes_prediction and not attrs.get('note', '').strip():
                raise serializers.ValidationError({'note': 'Provide a reason when changing the AI category or priority.'})
        return attrs


class FYPGroupSerializer(serializers.ModelSerializer):
    members = serializers.PrimaryKeyRelatedField(
        queryset=UniversityUser.objects.filter(role=UniversityUser.Role.STUDENT, department__iexact='Computer Science'),
        many=True,
        required=False,
    )
    member_details = UserSummarySerializer(source='members', many=True, read_only=True)
    lead = serializers.PrimaryKeyRelatedField(queryset=UniversityUser.objects.filter(role=UniversityUser.Role.STUDENT), required=False, allow_null=True)

    class Meta:
        model = FYPGroup
        fields = ['id', 'code', 'department', 'academic_session', 'section', 'members', 'member_details', 'lead', 'created_at']
        read_only_fields = ['id', 'created_at', 'member_details']

    def validate(self, attrs):
        members = attrs.get('members', list(self.instance.members.all()) if self.instance else [])
        if not 2 <= len(members) <= 4:
            raise serializers.ValidationError({'members': 'A Computer Science FYP group must have 2 to 4 students.'})
        if len({member.pk for member in members}) != len(members):
            raise serializers.ValidationError({'members': 'A student can only be listed once.'})
        other_groups = FYPGroup.objects.filter(
            department__iexact='Computer Science', members__in=members,
        ).distinct()
        if self.instance:
            other_groups = other_groups.exclude(pk=self.instance.pk)
        if other_groups.exists():
            raise serializers.ValidationError({'members': 'Each student can belong to only one FYP group and receive one assigned supervisor.'})
        lead = attrs.get('lead', self.instance.lead if self.instance else None)
        if lead and members and lead not in members:
            raise serializers.ValidationError({'lead': 'The group lead must be one of the group members.'})
        if attrs.get('department', 'Computer Science').casefold() != 'computer science':
            raise serializers.ValidationError({'department': 'FYP groups are restricted to Computer Science.'})
        return attrs


class FYPProjectSerializer(serializers.ModelSerializer):
    group_code = serializers.CharField(source='group.code', read_only=True)
    supervisor_name = serializers.CharField(source='supervisor.get_full_name', read_only=True)

    class Meta:
        model = FYPProject
        fields = ['id', 'group', 'group_code', 'title', 'problem_statement', 'objectives', 'technologies', 'supervisor', 'supervisor_name', 'proposal_decision', 'is_completed', 'completed_at', 'created_at', 'updated_at']
        read_only_fields = ['id', 'group_code', 'supervisor', 'supervisor_name', 'proposal_decision', 'is_completed', 'completed_at', 'created_at', 'updated_at']


class FYPMilestoneSerializer(serializers.ModelSerializer):
    reviewed_by = UserSummarySerializer(read_only=True)
    reviews = serializers.SerializerMethodField()
    submissions = serializers.SerializerMethodField()

    class Meta:
        model = FYPMilestone
        fields = ['id', 'project', 'name', 'position', 'due_date', 'status', 'deliverable_hint', 'evaluation_note', 'reviewed_by', 'reviewed_at', 'reviews', 'submissions']
        read_only_fields = fields

    def get_reviews(self, obj):
        return FYPMilestoneReviewSerializer(obj.reviews.all(), many=True).data

    def get_submissions(self, obj):
        return FYPMilestoneSubmissionSerializer(obj.submissions.all(), many=True).data


class FYPMilestoneReviewSerializer(serializers.ModelSerializer):
    reviewer = UserSummarySerializer(read_only=True)

    class Meta:
        model = FYPMilestoneReview
        fields = ['id', 'reviewer', 'previous_status', 'new_status', 'evaluation_note', 'score', 'created_at']
        read_only_fields = fields


class FYPMilestoneSubmissionSerializer(serializers.ModelSerializer):
    submitter = UserSummarySerializer(read_only=True)

    class Meta:
        model = FYPMilestoneSubmission
        fields = ['id', 'submitter', 'submission_note', 'created_at']
        read_only_fields = fields


class MilestoneSubmissionInputSerializer(serializers.Serializer):
    submission_note = serializers.CharField(max_length=3000, required=False, allow_blank=True)


class MilestoneManagementSerializer(serializers.ModelSerializer):
    class Meta:
        model = FYPMilestone
        fields = ['id', 'project', 'name', 'position', 'due_date', 'status', 'deliverable_hint', 'evaluation_note', 'reviewed_by', 'reviewed_at']
        read_only_fields = ['id', 'status', 'evaluation_note', 'reviewed_by', 'reviewed_at']


class MilestoneReviewSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=[FYPMilestone.Status.IN_PROGRESS, FYPMilestone.Status.REVISION, FYPMilestone.Status.COMPLETED])
    evaluation_note = serializers.CharField(max_length=3000, allow_blank=False)
    score = serializers.IntegerField(min_value=0, max_value=100, required=False, allow_null=True)

    def validate(self, attrs):
        if attrs['status'] == FYPMilestone.Status.COMPLETED and attrs.get('score') is None:
            raise serializers.ValidationError({'score': 'Enter a supervisor score from 0 to 100 before completing a milestone.'})
        return attrs


class TalentProfileSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.get_full_name', read_only=True)
    project_title = serializers.CharField(source='project.title', read_only=True)
    project_technologies = serializers.CharField(source='project.technologies', read_only=True)
    session = serializers.CharField(source='project.group.academic_session', read_only=True)
    section = serializers.CharField(source='project.group.section', read_only=True)

    class Meta:
        model = TalentProfile
        fields = ['id', 'project', 'project_title', 'project_technologies', 'session', 'section', 'student', 'student_name', 'evaluation_score', 'technology_score', 'gpa_score', 'total_score', 'student_consent', 'approved_by', 'approved_at', 'calculated_at']
        read_only_fields = fields


class IndustryTalentProfileSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.get_full_name', read_only=True)
    project_title = serializers.CharField(source='project.title', read_only=True)
    project_technologies = serializers.CharField(source='project.technologies', read_only=True)
    session = serializers.CharField(source='project.group.academic_session', read_only=True)

    class Meta:
        model = TalentProfile
        fields = ['id', 'student_name', 'project_title', 'project_technologies', 'session', 'total_score', 'calculated_at']
        read_only_fields = fields


class FYPDocumentSerializer(serializers.ModelSerializer):
    uploaded_by = UserSummarySerializer(read_only=True)
    file = serializers.FileField(write_only=True)

    class Meta:
        model = FYPDocument
        fields = ['id', 'project', 'uploaded_by', 'title', 'original_name', 'file_size', 'content_type', 'file', 'version', 'review_status', 'created_at']
        read_only_fields = ['id', 'uploaded_by', 'original_name', 'file_size', 'content_type', 'version', 'review_status', 'created_at']

    def validate_file(self, value):
        suffix = PurePath(value.name).suffix.lower()
        if suffix not in {'.pdf', '.doc', '.docx', '.png', '.jpg', '.jpeg'}:
            raise serializers.ValidationError('Use a PDF, DOC, DOCX, PNG, or JPG document.')
        if not 1 <= value.size <= 10 * 1024 * 1024:
            raise serializers.ValidationError('Files must be between 1 byte and 10 MB.')
        signature = value.read(8)
        value.seek(0)
        valid = (
            (suffix == '.pdf' and signature.startswith(b'%PDF-'))
            or (suffix in {'.jpg', '.jpeg'} and signature.startswith(b'\xff\xd8\xff'))
            or (suffix == '.png' and signature.startswith(b'\x89PNG\r\n\x1a\n'))
            or (suffix == '.docx' and signature.startswith(b'PK\x03\x04'))
            or (suffix == '.doc' and signature.startswith(b'\xd0\xcf\x11\xe0'))
        )
        if not valid:
            raise serializers.ValidationError('The file contents do not match a supported document type.')
        return value


class ShowcaseConsentSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShowcaseConsent
        fields = ['id', 'granted', 'decided_at']
        read_only_fields = ['id', 'decided_at']


class ShowcaseProjectSerializer(serializers.ModelSerializer):
    project_title = serializers.CharField(source='project.title', read_only=True)
    group_code = serializers.CharField(source='project.group.code', read_only=True)
    is_public = serializers.BooleanField(read_only=True)
    consent_count = serializers.SerializerMethodField()
    member_count = serializers.SerializerMethodField()
    my_consent = serializers.SerializerMethodField()

    class Meta:
        model = ShowcaseProject
        fields = ['id', 'project', 'project_title', 'group_code', 'public_summary', 'technologies', 'approved_by', 'approved_at', 'is_public', 'consent_count', 'member_count', 'my_consent', 'updated_at']
        read_only_fields = ['id', 'approved_by', 'approved_at', 'is_public', 'consent_count', 'member_count', 'updated_at']

    def get_consent_count(self, obj):
        return obj.consents.filter(granted=True).count()

    def get_member_count(self, obj):
        return obj.project.group.members.count()

    def get_my_consent(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        consent = obj.consents.filter(student=request.user).only('granted').first()
        return bool(consent and consent.granted)

    def validate_public_summary(self, value):
        patterns = [
            r'\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b',
            r'\b(?:CS|BBA|EE|SE)[- ]?\d{4}[- ]?\d{2,}\b',
            r'(?<!\w)(?:\+?\d[\d ()-]{8,}\d)(?!\w)',
        ]
        if any(re.search(pattern, value, flags=re.IGNORECASE) for pattern in patterns):
            raise serializers.ValidationError('Remove email addresses, phone numbers, and student IDs from the public summary.')
        return value


class PublicShowcaseSerializer(serializers.ModelSerializer):
    project_title = serializers.CharField(source='project.title', read_only=True)
    group_code = serializers.CharField(source='project.group.code', read_only=True)

    class Meta:
        model = ShowcaseProject
        fields = ['project_title', 'group_code', 'public_summary', 'technologies', 'approved_at']
        read_only_fields = fields
