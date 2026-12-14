import hashlib
import hmac
import secrets
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import transaction
from django.db.models import Count, F, Max, Q
from django.http import FileResponse
from django.core.exceptions import SuspiciousFileOperation
from django.utils import timezone
from django.views.decorators.csrf import csrf_protect
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import (
    Complaint, ComplaintAIConfig, ComplaintAttachment, ComplaintAuditEvent, ComplaintCategory, ComplaintUpdate, FYPDocument, FYPGroup,
    FYPMilestone, FYPMilestoneReview, FYPMilestoneSubmission, FYPProject, HandlingUnit, ShowcaseConsent, ShowcaseProject,
    TalentProfile, UniversityUser,
)
from .complaint_ai import analyze_complaint, apply_submission_analysis, get_ai_config, send_complaint_notification
from .nlp import LanguageResourcesUnavailable, ModelUnavailable
from .talent import calculate_talent_profiles
from .serializers import (
    CategorySerializer, ComplaintReviewSerializer, ComplaintSerializer,
    FYPDocumentSerializer, FYPGroupSerializer, FYPMilestoneSerializer, MilestoneSubmissionInputSerializer,
    FYPProjectSerializer, HandlingUnitSerializer, MilestoneManagementSerializer, MilestoneReviewSerializer,
    PublicShowcaseSerializer, ShowcaseConsentSerializer, ShowcaseProjectSerializer, TalentProfileSerializer,
    IndustryTalentProfileSerializer, ComplaintAttachmentSerializer, PublicComplaintSubmissionSerializer,
    PublicComplaintStatusSerializer, StudentRegistrationSerializer,
)


def is_admin(user):
    return user.is_superuser or user.role == UniversityUser.Role.UNIVERSITY_ADMIN


def can_manage_fyp(user):
    return is_admin(user) or user.role == UniversityUser.Role.FYP_COORDINATOR


def is_cs_student(user):
    return user.role == UniversityUser.Role.STUDENT and user.department.casefold() == 'computer science'


def can_read_project(user, project):
    if can_manage_fyp(user):
        return True
    if user.role == UniversityUser.Role.SUPERVISOR:
        return project.supervisor_id == user.id
    return is_cs_student(user) and project.group.members.filter(pk=user.pk).exists()


@api_view(['GET'])
@permission_classes([AllowAny])
def health(_request):
    return Response({'status': 'ok', 'service': 'university-api'})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def current_user(request):
    return Response({'id': request.user.pk, 'username': request.user.username,
                     'name': request.user.get_full_name() or request.user.username,
                     'role': request.user.role, 'department': request.user.department,
                     'is_superuser': request.user.is_superuser})


@csrf_protect
@api_view(['POST'])
@permission_classes([AllowAny])
def register_fyp_student(request):
    """Public registration creates only a student account, never a staff role."""
    data = StudentRegistrationSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    values = data.validated_data
    parts = values['name'].strip().split(maxsplit=1)
    user = get_user_model().objects.create_user(
        username=values['roll_number'], roll_number=values['roll_number'],
        first_name=parts[0], last_name=parts[1] if len(parts) > 1 else '',
        email=values.get('email', ''), password=values['password'],
        role=UniversityUser.Role.STUDENT, department='Computer Science',
    )
    return Response({'username': user.username, 'role': user.role, 'detail': 'Student account created. Sign in to open the FYP portal.'}, status=status.HTTP_201_CREATED)


@csrf_protect
@api_view(['POST'])
@permission_classes([AllowAny])
def public_complaint_submit(request):
    address = request.META.get('REMOTE_ADDR', 'unknown')
    throttle_key = f'public-complaint-submit:{address}'
    attempts = int(cache.get(throttle_key, 0))
    if attempts >= 10:
        return Response({'detail': 'Too many complaint submissions. Try again later.'}, status=status.HTTP_429_TOO_MANY_REQUESTS)
    cache.set(throttle_key, attempts + 1, timeout=3600)
    data = PublicComplaintSubmissionSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    values = data.validated_data
    access_code = secrets.token_urlsafe(32)
    digest = hashlib.sha256(access_code.encode('utf-8')).hexdigest()
    with transaction.atomic():
        complaint = Complaint.objects.create(
            owner=None, submitter_name=values['name'].strip(),
            submitter_roll_number=values['roll_number'], access_token_hash=digest,
            title=values['title'].strip(), description=values['description'].strip(),
            campus_location=values['campus_location'].strip(), status=Complaint.Status.SUBMITTED,
        )
        ComplaintAuditEvent.objects.create(
            complaint=complaint, event_type=ComplaintAuditEvent.EventType.SUBMITTED,
            details={'channel': 'public_web_form'},
        )
        upload = values.get('attachment')
        if upload:
            ComplaintAttachment.objects.create(
                complaint=complaint, uploaded_by=None, file=upload,
                original_name=upload.name, file_size=upload.size,
                content_type=upload.content_type or 'application/octet-stream',
            )
        apply_submission_analysis(complaint)
        send_complaint_notification(
            complaint, f'Complaint received: {complaint.reference}',
            f'We received your complaint {complaint.reference}.', 'complaint_received',
        )
    return Response({'reference': complaint.reference, 'access_code': access_code, 'detail': 'Complaint submitted. Save this access code to check its status.'}, status=status.HTTP_201_CREATED)


@csrf_protect
@api_view(['POST'])
@permission_classes([AllowAny])
def public_complaint_track(request):
    address = request.META.get('REMOTE_ADDR', 'unknown')
    throttle_key = f'public-complaint-track:{address}'
    attempts = int(cache.get(throttle_key, 0))
    if attempts >= 30:
        return Response({'detail': 'Too many tracking attempts. Try again later.'}, status=status.HTTP_429_TOO_MANY_REQUESTS)
    cache.set(throttle_key, attempts + 1, timeout=3600)
    reference = str(request.data.get('reference', '')).strip()
    access_code = request.data.get('access_code', '')
    if not reference or not isinstance(access_code, str) or not access_code:
        raise ValidationError({'detail': 'Enter the complaint reference and access code.'})
    try:
        complaint = Complaint.objects.select_related('category', 'handling_unit').prefetch_related('updates__author').get(reference=reference, owner__isnull=True, deleted_at__isnull=True)
    except Complaint.DoesNotExist:
        return Response({'detail': 'Reference or access code is not valid.'}, status=status.HTTP_404_NOT_FOUND)
    supplied = hashlib.sha256(access_code.encode('utf-8')).hexdigest()
    if not hmac.compare_digest(supplied, complaint.access_token_hash):
        return Response({'detail': 'Reference or access code is not valid.'}, status=status.HTTP_404_NOT_FOUND)
    return Response(PublicComplaintStatusSerializer(complaint).data)


@api_view(['GET'])
@permission_classes([AllowAny])
def public_showcase(_request):
    entries = ShowcaseProject.objects.select_related('project__group').annotate(
        member_count=Count('project__group__members', distinct=True),
        consent_count=Count('consents__student', filter=Q(consents__granted=True), distinct=True),
    ).filter(
        member_count__gt=0,
        consent_count=F('member_count'),
        approved_by__isnull=False,
        approved_at__isnull=False,
    )
    return Response(PublicShowcaseSerializer(entries, many=True).data)


class TriageSuggestionView(APIView):
    """Return an auditable AI recommendation without mutating a complaint."""

    def post(self, request):
        text = request.data.get('text', '')
        if not isinstance(text, str) or len(text) > 3000:
            raise ValidationError({'text': 'Provide complaint text up to 3000 characters.'})
        try:
            result = analyze_complaint(text)
        except (ValueError, LanguageResourcesUnavailable) as exc:
            raise ValidationError({'text': str(exc)}) from exc
        if not result['model_available']:
            return Response({'detail': 'No trained complaint model is installed. Complaints can still be submitted to the manual review queue.', 'needs_human_review': True}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        config = get_ai_config()
        category = ComplaintCategory.objects.filter(active=True, name__iexact=result['category']).select_related('handling_unit').first()
        accepted = bool(category and result['score'] >= config.minimum_confidence)
        return Response({
            'category_suggestion': result['category'] if accepted else 'Other',
            'priority_suggestion': result['priority'],
            'suggested_unit': category.handling_unit.name if accepted and category.handling_unit_id else None,
            'score': float(result['score']), 'score_note': 'Raw model score; evaluate on approved held-out data before operational use.',
            'model_version': result['model_version'], 'dataset_kind': result.get('dataset_kind', 'approved_training_data'),
            'needs_human_review': True,
        })


class HandlingUnitViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = HandlingUnit.objects.filter(active=True)
    serializer_class = HandlingUnitSerializer


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ComplaintCategory.objects.filter(active=True).select_related('handling_unit')
    serializer_class = CategorySerializer


class ComplaintViewSet(viewsets.ModelViewSet):
    serializer_class = ComplaintSerializer
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        user = self.request.user
        base = Complaint.objects.filter(deleted_at__isnull=True).select_related('owner', 'category', 'predicted_category', 'handling_unit', 'assigned_to').prefetch_related('updates__author', 'audit_events__actor', 'attachments')
        if is_admin(user):
            return base
        if user.role == UniversityUser.Role.STUDENT:
            return base.filter(owner=user)
        if user.role == UniversityUser.Role.SERVICE_AGENT:
            assigned_units = user.handling_units.all()
            return base.filter(
                Q(handling_unit__in=assigned_units)
                | Q(handling_unit__isnull=True, category__handling_unit__in=assigned_units)
            ).distinct()
        return base.none()

    def perform_create(self, serializer):
        user = self.request.user
        if user.role != UniversityUser.Role.STUDENT:
            raise PermissionDenied('Only students can submit a complaint.')
        upload = serializer.validated_data.pop('attachment', None)
        with transaction.atomic():
            complaint = serializer.save(owner=user, student_department=user.department, status=Complaint.Status.SUBMITTED)
            ComplaintAuditEvent.objects.create(complaint=complaint, actor=user, event_type=ComplaintAuditEvent.EventType.SUBMITTED, details={'channel': 'web_api'})
            if upload:
                ComplaintAttachment.objects.create(complaint=complaint, uploaded_by=user, file=upload,
                    original_name=upload.name, file_size=upload.size,
                    content_type=upload.content_type or 'application/octet-stream')
            apply_submission_analysis(complaint)
        send_complaint_notification(
            complaint, f'Complaint received: {complaint.reference}',
            f'We received your complaint {complaint.reference}. Priority: {complaint.get_priority_display()}. Status: {complaint.get_status_display()}.',
            'complaint_received',
        )

    @action(detail=True, methods=['get'], url_path='attachments/(?P<attachment_id>[^/.]+)/download')
    def download_attachment(self, request, pk=None, attachment_id=None):
        complaint = self.get_object()
        try:
            attachment = complaint.attachments.get(pk=attachment_id)
            handle = attachment.file.open('rb')
        except (ComplaintAttachment.DoesNotExist, FileNotFoundError, SuspiciousFileOperation, OSError) as exc:
            raise ValidationError({'attachment': 'The requested attachment is unavailable.'}) from exc
        return FileResponse(handle, as_attachment=True, filename=attachment.original_name)

    def update(self, request, *args, **kwargs):
        raise PermissionDenied('Complaint changes must be recorded through the staff review action.')

    def partial_update(self, request, *args, **kwargs):
        raise PermissionDenied('Complaint changes must be recorded through the staff review action.')

    def destroy(self, request, *args, **kwargs):
        if not (is_admin(request.user) or request.user.role == UniversityUser.Role.SERVICE_AGENT):
            raise PermissionDenied('Only authorized complaint staff can remove a complaint from active lists.')
        complaint = self.get_object()
        with transaction.atomic():
            complaint.deleted_at = timezone.now()
            complaint.save(update_fields=['deleted_at', 'updated_at'])
            ComplaintAuditEvent.objects.create(
                complaint=complaint,
                actor=request.user,
                event_type='deleted',
                details={'action': 'removed_from_active_lists'},
            )
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['patch'], url_path='review')
    def review(self, request, pk=None):
        complaint = self.get_object()
        if not (is_admin(request.user) or request.user.role == UniversityUser.Role.SERVICE_AGENT):
            raise PermissionDenied('Only authorized service staff can review a complaint.')
        data = ComplaintReviewSerializer(data=request.data, context={'complaint': complaint})
        data.is_valid(raise_exception=True)
        values = data.validated_data
        unit = values['handling_unit']
        if not is_admin(request.user) and not request.user.handling_units.filter(pk=unit.pk).exists():
            raise PermissionDenied('This service agent is not assigned to the selected handling unit.')
        assigned_to = values.get('assigned_to')
        if assigned_to and not assigned_to.handling_units.filter(pk=unit.pk).exists():
            raise ValidationError({'assigned_to': 'The selected agent is not assigned to this handling unit.'})
        old_status = complaint.status
        old_category_id, old_priority = complaint.category_id, complaint.priority
        new_status = values.get('status', Complaint.Status.UNDER_REVIEW if old_status == Complaint.Status.SUBMITTED else old_status)
        allowed_next = {
            Complaint.Status.SUBMITTED: {Complaint.Status.UNDER_REVIEW, Complaint.Status.IN_PROGRESS},
            Complaint.Status.UNDER_REVIEW: {Complaint.Status.IN_PROGRESS},
            Complaint.Status.IN_PROGRESS: {Complaint.Status.RESOLVED},
            Complaint.Status.RESOLVED: set(),
        }
        if new_status != old_status and new_status not in allowed_next[old_status]:
            raise ValidationError({'status': f'Invalid complaint status transition from {old_status} to {new_status}.'})
        with transaction.atomic():
            complaint.category = values['category']
            complaint.predicted_category = complaint.predicted_category or values['category']
            complaint.handling_unit = unit
            complaint.status = new_status
            complaint.priority = values.get('priority', complaint.priority)
            complaint.routing_state = 'manual_assigned'
            complaint.needs_human_review = False
            if 'assigned_to' in values:
                complaint.assigned_to = assigned_to
            complaint.save()
            ComplaintUpdate.objects.create(
                complaint=complaint,
                author=request.user,
                previous_status=old_status,
                new_status=new_status,
                note=values.get('note', '').strip(),
            )
            if old_category_id != complaint.category_id or old_priority != complaint.priority:
                ComplaintAuditEvent.objects.create(
                    complaint=complaint, actor=request.user, event_type=ComplaintAuditEvent.EventType.OVERRIDDEN,
                    details={'old_category_id': old_category_id, 'new_category_id': complaint.category_id,
                             'old_priority': old_priority, 'new_priority': complaint.priority,
                             'reason': values.get('note', '').strip()},
                )
            if old_status != new_status:
                ComplaintAuditEvent.objects.create(
                    complaint=complaint, actor=request.user, event_type=ComplaintAuditEvent.EventType.STATUS_CHANGED,
                    details={'old_status': old_status, 'new_status': new_status, 'note': values.get('note', '').strip()},
                )
                send_complaint_notification(
                    complaint, f'Complaint update: {complaint.reference}',
                    f'Your complaint {complaint.reference} is now {complaint.get_status_display()}.', 'status_changed',
                )
        return Response(self.get_serializer(complaint).data)


class FYPGroupViewSet(viewsets.ModelViewSet):
    serializer_class = FYPGroupSerializer

    def get_queryset(self):
        user = self.request.user
        queryset = FYPGroup.objects.filter(department__iexact='Computer Science').prefetch_related('members').select_related('lead')
        if can_manage_fyp(user) or user.role == UniversityUser.Role.SUPERVISOR:
            return queryset
        if is_cs_student(user):
            return queryset.filter(members=user)
        return queryset.none()

    def _require_coordinator(self):
        if not can_manage_fyp(self.request.user):
            raise PermissionDenied('Only the FYP coordinator or university admin can manage groups.')

    def perform_create(self, serializer):
        self._require_coordinator()
        serializer.save(department='Computer Science')

    def perform_update(self, serializer):
        self._require_coordinator()
        group = serializer.instance
        proposed_members = serializer.validated_data.get('members')
        current_ids = set(group.members.values_list('pk', flat=True))
        proposed_ids = {member.pk for member in proposed_members} if proposed_members is not None else current_ids
        membership_changed = proposed_ids != current_ids
        serializer.save(department='Computer Science')
        if membership_changed and hasattr(group, 'project'):
            ShowcaseProject.objects.filter(project=group.project).update(approved_by=None, approved_at=None, updated_at=timezone.now())


class FYPStudentLookup(APIView):
    """Coordinator-only lookup for CS students when composing a group roster."""

    def get(self, request):
        if not can_manage_fyp(request.user):
            raise PermissionDenied('Only the FYP coordinator or university admin can search CS students.')
        query = request.query_params.get('q', '').strip()[:80]
        students = UniversityUser.objects.filter(role=UniversityUser.Role.STUDENT, department__iexact='Computer Science', is_active=True)
        if query:
            students = students.filter(Q(username__icontains=query) | Q(first_name__icontains=query) | Q(last_name__icontains=query))
        data = [{'id': item.pk, 'username': item.username, 'name': item.get_full_name() or item.username, 'role': item.role, 'department': item.department} for item in students.order_by('username')[:20]]
        return Response(data)


class FYPSupervisorLookup(APIView):
    """Coordinator-only lookup for active supervisor accounts."""

    def get(self, request):
        if not can_manage_fyp(request.user):
            raise PermissionDenied('Only the FYP coordinator or university admin can list supervisors.')
        supervisors = UniversityUser.objects.filter(role=UniversityUser.Role.SUPERVISOR, is_active=True).order_by('first_name', 'last_name', 'username')
        return Response([{'id': item.pk, 'username': item.username, 'name': item.get_full_name() or item.username, 'role': item.role, 'department': item.department} for item in supervisors])


class FYPProjectViewSet(viewsets.ModelViewSet):
    serializer_class = FYPProjectSerializer

    def get_queryset(self):
        user = self.request.user
        queryset = FYPProject.objects.select_related('group', 'supervisor').prefetch_related('group__members', 'milestones', 'documents')
        if can_manage_fyp(user):
            return queryset.filter(group__department__iexact='Computer Science')
        if user.role == UniversityUser.Role.SUPERVISOR:
            return queryset.filter(supervisor=user, group__department__iexact='Computer Science')
        if is_cs_student(user):
            return queryset.filter(group__members=user, group__department__iexact='Computer Science')
        return queryset.none()

    def perform_create(self, serializer):
        user = self.request.user
        group = serializer.validated_data['group']
        if group.department.casefold() != 'computer science':
            raise ValidationError({'group': 'FYP projects are restricted to Computer Science groups.'})
        if not can_manage_fyp(user) and not (is_cs_student(user) and group.members.filter(pk=user.pk).exists()):
            raise PermissionDenied('Only a CS group member or FYP coordinator can create a project proposal.')
        serializer.save()

    def perform_update(self, serializer):
        group = serializer.validated_data.get('group', serializer.instance.group)
        if group.department.casefold() != 'computer science':
            raise ValidationError({'group': 'FYP projects are restricted to Computer Science groups.'})
        serializer.save()

    def get_serializer(self, *args, **kwargs):
        serializer = super().get_serializer(*args, **kwargs)
        if self.action in {'update', 'partial_update'} and 'group' in serializer.fields:
            serializer.fields['group'].read_only = True
        return serializer

    def update(self, request, *args, **kwargs):
        project = self.get_object()
        if not can_manage_fyp(request.user) and not (is_cs_student(request.user) and project.proposal_decision == FYPProject.Decision.DRAFT and project.group.members.filter(pk=request.user.pk).exists()):
            raise PermissionDenied('Only an authorized CS group member can edit a draft proposal.')
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        project = self.get_object()
        if not can_manage_fyp(request.user) and not (is_cs_student(request.user) and project.proposal_decision == FYPProject.Decision.DRAFT and project.group.members.filter(pk=request.user.pk).exists()):
            raise PermissionDenied('Only an authorized CS group member can edit a draft proposal.')
        return super().partial_update(request, *args, **kwargs)

    @action(detail=True, methods=['patch'], url_path='proposal-review')
    def proposal_review(self, request, pk=None):
        if not can_manage_fyp(request.user):
            raise PermissionDenied('Only the FYP coordinator or university admin can record a proposal decision.')
        project = self.get_object()
        decision = request.data.get('decision')
        allowed = {FYPProject.Decision.UNDER_REVIEW, FYPProject.Decision.REVISION, FYPProject.Decision.APPROVED}
        if decision not in allowed:
            raise ValidationError({'decision': 'Choose under_review, revision, or approved.'})
        project.proposal_decision = decision
        project.save(update_fields=['proposal_decision', 'updated_at'])
        return Response(self.get_serializer(project).data)

    @action(detail=True, methods=['patch'], url_path='assign-supervisor')
    def assign_supervisor(self, request, pk=None):
        if not can_manage_fyp(request.user):
            raise PermissionDenied('Only the FYP coordinator or university admin can assign a supervisor.')
        project = self.get_object()
        supervisor_id = request.data.get('supervisor')
        try:
            supervisor = UniversityUser.objects.get(pk=supervisor_id, role=UniversityUser.Role.SUPERVISOR, is_active=True)
        except (UniversityUser.DoesNotExist, ValueError, TypeError):
            raise ValidationError({'supervisor': 'Choose an active supervisor account.'})
        project.supervisor = supervisor
        project.save(update_fields=['supervisor', 'updated_at'])
        return Response(self.get_serializer(project).data)

    @action(detail=True, methods=['post'], url_path='close')
    def close_project(self, request, pk=None):
        if not can_manage_fyp(request.user):
            raise PermissionDenied('Only the FYP coordinator or university admin can close a project and calculate talent scores.')
        project = self.get_object()
        if project.is_completed:
            profiles = project.talent_profiles.select_related('student', 'project__group').all()
            return Response({'project': self.get_serializer(project).data, 'talent_profiles': TalentProfileSerializer(profiles, many=True).data})
        try:
            with transaction.atomic():
                project.is_completed = True
                project.completed_at = timezone.now()
                project.save(update_fields=['is_completed', 'completed_at', 'updated_at'])
                profiles = calculate_talent_profiles(project)
        except ValueError as exc:
            raise ValidationError({'project': str(exc)}) from exc
        return Response({'project': self.get_serializer(project).data, 'talent_profiles': TalentProfileSerializer(profiles, many=True).data})


class MilestoneViewSet(viewsets.ModelViewSet):
    serializer_class = FYPMilestoneSerializer
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_serializer_class(self):
        if self.action in {'create', 'update', 'partial_update'}:
            return MilestoneManagementSerializer
        return FYPMilestoneSerializer

    def get_queryset(self):
        user = self.request.user
        queryset = FYPMilestone.objects.select_related('project__group', 'project__supervisor', 'reviewed_by').prefetch_related('project__group__members', 'reviews__reviewer', 'submissions__submitter')
        if can_manage_fyp(user):
            return queryset.filter(project__group__department__iexact='Computer Science')
        if user.role == UniversityUser.Role.SUPERVISOR:
            return queryset.filter(project__supervisor=user, project__group__department__iexact='Computer Science')
        if is_cs_student(user):
            return queryset.filter(project__group__members=user, project__group__department__iexact='Computer Science')
        return queryset.none()

    def perform_create(self, serializer):
        if not can_manage_fyp(self.request.user):
            raise PermissionDenied('Only the FYP coordinator or university admin can define milestones.')
        project = serializer.validated_data['project']
        if project.group.department.casefold() != 'computer science':
            raise ValidationError({'project': 'Milestones are restricted to Computer Science projects.'})
        serializer.save()

    def update(self, request, *args, **kwargs):
        if not can_manage_fyp(request.user):
            raise PermissionDenied('Only the FYP coordinator or university admin can edit milestone schedules.')
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        if not can_manage_fyp(request.user):
            raise PermissionDenied('Only the FYP coordinator or university admin can edit milestone schedules.')
        return super().partial_update(request, *args, **kwargs)

    def perform_update(self, serializer):
        project = serializer.validated_data.get('project', serializer.instance.project)
        if project.group.department.casefold() != 'computer science':
            raise ValidationError({'project': 'Milestones are restricted to Computer Science projects.'})
        serializer.save()

    @action(detail=True, methods=['post'], url_path='submit')
    def submit(self, request, pk=None):
        milestone = self.get_object()
        user = request.user
        if not is_cs_student(user) or not milestone.project.group.members.filter(pk=user.pk).exists():
            raise PermissionDenied('Only a member of this CS FYP group can submit milestone progress.')
        if milestone.status == FYPMilestone.Status.COMPLETED:
            raise ValidationError({'status': 'A completed milestone cannot be resubmitted.'})
        data = MilestoneSubmissionInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        with transaction.atomic():
            milestone.status = FYPMilestone.Status.SUBMITTED
            milestone.save(update_fields=['status'])
            FYPMilestoneSubmission.objects.create(
                milestone=milestone, submitter=user,
                submission_note=data.validated_data.get('submission_note', '').strip(),
            )
        milestone.refresh_from_db()
        return Response(self.get_serializer(milestone).data)

    @action(detail=True, methods=['patch'], url_path='review')
    def review(self, request, pk=None):
        milestone = self.get_object()
        user = request.user
        allowed = can_manage_fyp(user) or (user.role == UniversityUser.Role.SUPERVISOR and milestone.project.supervisor_id == user.id)
        if not allowed:
            raise PermissionDenied('Only the assigned supervisor, FYP coordinator, or university admin can review this milestone.')
        data = MilestoneReviewSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        previous_status = milestone.status
        new_status = data.validated_data['status']
        note = data.validated_data['evaluation_note'].strip()
        with transaction.atomic():
            milestone.status = new_status
            milestone.evaluation_note = note
            milestone.reviewed_by = user
            milestone.reviewed_at = timezone.now()
            milestone.save(update_fields=['status', 'evaluation_note', 'reviewed_by', 'reviewed_at'])
            FYPMilestoneReview.objects.create(
                milestone=milestone, reviewer=user, previous_status=previous_status,
                new_status=new_status, evaluation_note=note, score=data.validated_data.get('score'),
            )
        milestone.refresh_from_db()
        return Response(self.get_serializer(milestone).data)


class TalentProfileViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = TalentProfileSerializer

    def get_queryset(self):
        user = self.request.user
        queryset = TalentProfile.objects.select_related('project__group', 'student')
        if user.role == UniversityUser.Role.INDUSTRY_USER:
            return queryset.filter(student_consent=True, approved_by__isnull=False, approved_at__isnull=False, project__is_completed=True)
        if can_manage_fyp(user):
            return queryset.filter(project__group__department__iexact='Computer Science')
        if user.role == UniversityUser.Role.SUPERVISOR:
            return queryset.filter(project__supervisor=user)
        if is_cs_student(user):
            return queryset.filter(student=user)
        return queryset.none()

    def get_serializer_class(self):
        if self.request.user.role == UniversityUser.Role.INDUSTRY_USER:
            return IndustryTalentProfileSerializer
        return TalentProfileSerializer

    @action(detail=True, methods=['post'], url_path='consent')
    def consent(self, request, pk=None):
        profile = self.get_object()
        if profile.student_id != request.user.id or not is_cs_student(request.user):
            raise PermissionDenied('Only the student named on this profile can manage its industry visibility.')
        granted = request.data.get('granted')
        if not isinstance(granted, bool):
            raise ValidationError({'granted': 'Provide true or false.'})
        profile.student_consent = granted
        if not granted:
            profile.approved_by = None
            profile.approved_at = None
        profile.save(update_fields=['student_consent', 'approved_by', 'approved_at', 'calculated_at'])
        return Response(TalentProfileSerializer(profile, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='approve')
    def approve(self, request, pk=None):
        if not can_manage_fyp(request.user):
            raise PermissionDenied('Only the FYP coordinator or university admin can approve talent visibility.')
        profile = self.get_object()
        if not profile.student_consent or not profile.project.is_completed:
            raise ValidationError({'consent': 'Student consent and project completion are required before approval.'})
        profile.approved_by = request.user
        profile.approved_at = timezone.now()
        profile.save(update_fields=['approved_by', 'approved_at', 'calculated_at'])
        return Response(TalentProfileSerializer(profile, context={'request': request}).data)


class DocumentViewSet(viewsets.ModelViewSet):
    serializer_class = FYPDocumentSerializer
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        user = self.request.user
        queryset = FYPDocument.objects.select_related('project__group', 'project__supervisor', 'uploaded_by').prefetch_related('project__group__members')
        if can_manage_fyp(user):
            return queryset.filter(project__group__department__iexact='Computer Science')
        if user.role == UniversityUser.Role.SUPERVISOR:
            return queryset.filter(project__supervisor=user)
        if is_cs_student(user):
            return queryset.filter(project__group__members=user)
        return queryset.none()

    def perform_create(self, serializer):
        project = serializer.validated_data['project']
        if not can_read_project(self.request.user, project):
            raise PermissionDenied('You do not have access to this CS project.')
        upload = serializer.validated_data['file']
        previous = project.documents.filter(title=serializer.validated_data['title']).aggregate(maximum=Max('version'))['maximum'] or 0
        serializer.save(uploaded_by=self.request.user, original_name=upload.name, file_size=upload.size,
                         content_type=upload.content_type or 'application/octet-stream', version=previous + 1)

    @action(detail=True, methods=['get'], url_path='download')
    def download(self, request, pk=None):
        document = self.get_object()
        if not document.file:
            raise ValidationError({'file': 'This document has no stored file.'})
        try:
            handle = document.file.open('rb')
        except (FileNotFoundError, SuspiciousFileOperation, OSError) as exc:
            raise ValidationError({'file': 'The stored document is unavailable.'}) from exc
        return FileResponse(handle, as_attachment=True, filename=document.original_name)


class ShowcaseProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ShowcaseProjectSerializer

    def get_queryset(self):
        user = self.request.user
        queryset = ShowcaseProject.objects.select_related('project__group', 'approved_by').prefetch_related('project__group__members', 'consents')
        if can_manage_fyp(user):
            return queryset
        if user.role == UniversityUser.Role.SUPERVISOR:
            return queryset.filter(project__supervisor=user)
        if is_cs_student(user):
            return queryset.filter(project__group__members=user)
        return queryset.none()

    def perform_create(self, serializer):
        project = serializer.validated_data['project']
        if not can_manage_fyp(self.request.user) and not (is_cs_student(self.request.user) and project.group.members.filter(pk=self.request.user.pk).exists()):
            raise PermissionDenied('Only an authorized CS group member or coordinator can create a showcase draft.')
        serializer.save()

    @action(detail=True, methods=['post'], url_path='consent')
    def consent(self, request, pk=None):
        showcase = self.get_object()
        user = request.user
        if not (is_cs_student(user) and showcase.project.group.members.filter(pk=user.pk).exists()):
            raise PermissionDenied('Each CS group member must record their own consent.')
        data = ShowcaseConsentSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        consent, _ = ShowcaseConsent.objects.update_or_create(
            showcase=showcase,
            student=user,
            defaults={'granted': data.validated_data['granted']},
        )
        if not consent.granted:
            showcase.approved_by = None
            showcase.approved_at = None
            showcase.save(update_fields=['approved_by', 'approved_at', 'updated_at'])
        return Response(ShowcaseConsentSerializer(consent).data)

    @action(detail=True, methods=['post'], url_path='approve')
    def approve(self, request, pk=None):
        if not can_manage_fyp(request.user):
            raise PermissionDenied('Only the FYP coordinator or university admin can approve a showcase entry.')
        showcase = self.get_object()
        members = showcase.project.group.members.count()
        consented = showcase.consents.filter(granted=True).count()
        if not members or consented != members:
            raise ValidationError({'consent': 'Approval requires consent from every group member.'})
        showcase.approved_by = request.user
        showcase.approved_at = timezone.now()
        showcase.save(update_fields=['approved_by', 'approved_at', 'updated_at'])
        return Response(self.get_serializer(showcase).data)

    @action(detail=True, methods=['post'], url_path='revoke-approval')
    def revoke_approval(self, request, pk=None):
        if not can_manage_fyp(request.user):
            raise PermissionDenied('Only the FYP coordinator or university admin can change showcase approval.')
        showcase = self.get_object()
        showcase.approved_by = None
        showcase.approved_at = None
        showcase.save(update_fields=['approved_by', 'approved_at', 'updated_at'])
        return Response(self.get_serializer(showcase).data)
