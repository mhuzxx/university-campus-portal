from decimal import Decimal
from unittest.mock import patch
from tempfile import TemporaryDirectory
from pathlib import Path
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient, APITestCase
from university_backend.api.models import (
    Complaint, ComplaintAIConfig, ComplaintAuditEvent, ComplaintCategory, ComplaintUpdate,
    FYPGroup, FYPMilestone, FYPMilestoneReview, FYPProject, HandlingUnit,
    ShowcaseProject, TalentProfile, TalentScoringConfig, UniversityUser,
)
from university_backend.api.serializers import PublicComplaintSubmissionSerializer


class UniversityApiTests(APITestCase):
    def setUp(self):
        self.unit = HandlingUnit.objects.create(name='IT Services', slug='it-services')
        self.maintenance = HandlingUnit.objects.create(name='Maintenance Office', slug='maintenance-office')
        self.category = ComplaintCategory.objects.create(name='IT Support', handling_unit=self.unit)
        self.student = UniversityUser.objects.create_user(username='student-a', password='test-password-123', role='student', department='Computer Science')
        self.other_student = UniversityUser.objects.create_user(username='student-b', password='test-password-123', role='student', department='Business')
        self.agent = UniversityUser.objects.create_user(username='agent-a', password='test-password-123', role='service_agent', department='IT Services')
        self.agent.handling_units.add(self.unit)
        self.unassigned_agent = UniversityUser.objects.create_user(username='agent-b', password='test-password-123', role='service_agent', department='Transport')
        self.coordinator = UniversityUser.objects.create_user(username='coord-a', password='test-password-123', role='fyp_coordinator', department='Computer Science')

    def test_token_login_returns_token_and_protected_routes_require_authentication(self):
        token_response = self.client.post(reverse('api-token-auth'), {'username': 'student-a', 'password': 'test-password-123'}, format='json')
        self.assertEqual(token_response.status_code, status.HTTP_200_OK)
        self.assertIn('token', token_response.data)
        self.assertEqual(self.client.get(reverse('complaint-list')).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_csrf_protected_session_login_and_logout(self):
        client = APIClient(enforce_csrf_checks=True)
        csrf_response = client.get(reverse('csrf-cookie'))
        self.assertEqual(csrf_response.status_code, status.HTTP_200_OK)
        csrf_token = client.cookies['csrftoken'].value
        login_response = client.post(
            reverse('session-auth'),
            {'username': 'student-a', 'password': 'test-password-123'},
            format='json',
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(login_response.status_code, status.HTTP_200_OK)
        self.assertEqual(login_response.json()['user']['role'], 'student')
        self.assertEqual(client.get(reverse('session-auth')).status_code, status.HTTP_200_OK)
        refreshed_csrf = client.get(reverse('csrf-cookie')).json()['csrfToken']
        logout_response = client.delete(reverse('session-auth'), HTTP_X_CSRFTOKEN=refreshed_csrf)
        self.assertEqual(logout_response.status_code, status.HTTP_200_OK)

    def test_student_creates_complaint_and_other_student_cannot_read_it(self):
        self.client.force_authenticate(self.student)
        response = self.client.post(reverse('complaint-list'), {
            'title': 'Classroom projector issue',
            'description': 'The projector does not turn on during class.',
            'campus_location': 'Classroom 12',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        complaint = Complaint.objects.get(pk=response.data['id'])
        self.assertEqual(complaint.owner, self.student)
        self.assertIsNone(complaint.handling_unit)
        self.assertEqual(complaint.priority, Complaint.Priority.LOW)
        self.assertTrue(complaint.needs_human_review)
        self.assertEqual(set(complaint.audit_events.values_list('event_type', flat=True)), {'submitted', 'classified'})
        self.assertEqual(self.client.patch(reverse('complaint-detail', args=[complaint.pk]), {'status': 'resolved'}, format='json').status_code, status.HTTP_403_FORBIDDEN)
        self.client.force_authenticate(self.other_student)
        self.assertEqual(self.client.get(reverse('complaint-detail', args=[complaint.pk])).status_code, status.HTTP_404_NOT_FOUND)

    def test_service_agent_can_review_only_assigned_handling_unit(self):
        complaint = Complaint.objects.create(owner=self.student, title='Projector issue', description='A long enough description.', category=self.category, campus_location='Room 12', student_department='Computer Science')
        self.client.force_authenticate(self.agent)
        response = self.client.patch(reverse('complaint-review', args=[complaint.pk]), {
            'category': self.category.pk,
            'handling_unit': self.unit.pk,
            'note': 'Confirmed manually.',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        complaint.refresh_from_db()
        self.assertEqual(complaint.status, Complaint.Status.UNDER_REVIEW)
        self.assertEqual(complaint.handling_unit, self.unit)
        self.assertEqual(ComplaintUpdate.objects.get(complaint=complaint).author, self.agent)
        self.client.force_authenticate(self.unassigned_agent)
        self.assertEqual(self.client.patch(reverse('complaint-review', args=[complaint.pk]), {'category': self.category.pk, 'handling_unit': self.maintenance.pk}, format='json').status_code, status.HTTP_404_NOT_FOUND)

    def test_fyp_endpoints_are_limited_to_cs_students_and_academic_roles(self):
        group = FYPGroup.objects.create(code='CS-01')
        group.members.add(self.student)
        project = FYPProject.objects.create(group=group, title='Sample CS project')
        self.client.force_authenticate(self.other_student)
        self.assertEqual(self.client.get(reverse('fyp-project-list')).data['count'], 0)
        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.get(reverse('fyp-project-detail', args=[project.pk])).status_code, status.HTTP_200_OK)

    def test_coordinator_lookups_are_role_scoped_and_filter_cs_students(self):
        supervisor = UniversityUser.objects.create_user(username='supervisor-a', password='test-password-123', role='supervisor', department='Computer Science')
        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.get(reverse('api-fyp-student-lookup')).status_code, status.HTTP_403_FORBIDDEN)
        self.client.force_authenticate(self.coordinator)
        students = self.client.get(reverse('api-fyp-student-lookup'), {'q': 'student'}).data
        supervisors = self.client.get(reverse('api-fyp-supervisor-lookup')).data
        self.assertEqual([item['username'] for item in students], ['student-a'])
        self.assertEqual([item['id'] for item in supervisors], [supervisor.pk])

    def test_nlp_suggestion_endpoint_never_removes_human_review(self):
        self.client.force_authenticate(self.student)
        response = self.client.post(reverse('api-triage-suggest'), {'text': 'The classroom projector does not work.'}, format='json')
        self.assertIn(response.status_code, [status.HTTP_200_OK, status.HTTP_503_SERVICE_UNAVAILABLE])
        if response.status_code == status.HTTP_200_OK:
            self.assertTrue(response.data['needs_human_review'])
            self.assertIn(response.data['dataset_kind'], ['approved', 'synthetic_demo'])
        else:
            self.assertTrue(response.data['needs_human_review'])
        self.assertEqual(self.client.post(reverse('api-triage-suggest'), {'text': ''}, format='json').status_code, status.HTTP_400_BAD_REQUEST)

    @patch('university_backend.api.complaint_ai.classify_complaint')
    def test_submission_uses_trained_prediction_and_configured_auto_routing(self, classifier):
        classifier.return_value = {'category': 'IT Support', 'score': 0.91, 'model_version': 'unit-test-1', 'needs_human_review': True}
        ComplaintAIConfig.objects.create(auto_route_enabled=True, minimum_confidence=Decimal('0.700'))
        self.client.force_authenticate(self.student)
        response = self.client.post(reverse('complaint-list'), {
            'title': 'Urgent projector outage',
            'description': 'An urgent outage has stopped a required classroom projector from working.',
            'campus_location': 'Room 12',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        complaint = Complaint.objects.get(pk=response.data['id'])
        self.assertEqual(complaint.category, self.category)
        self.assertEqual(complaint.handling_unit, self.unit)
        self.assertEqual(complaint.priority, Complaint.Priority.HIGH)
        self.assertEqual(complaint.routing_state, 'auto_assigned')
        self.assertEqual(complaint.model_version, 'unit-test-1')
        self.assertTrue(complaint.audit_events.filter(event_type='routed').exists())

    @patch('university_backend.api.complaint_ai.classify_complaint')
    def test_synthetic_model_cannot_auto_route_even_when_admin_toggle_is_enabled(self, classifier):
        classifier.return_value = {
            'category': 'IT Support', 'score': 0.99,
            'model_version': 'synthetic-demo-test', 'dataset_kind': 'synthetic_demo',
        }
        ComplaintAIConfig.objects.create(auto_route_enabled=True, minimum_confidence=Decimal('0.700'))
        self.client.force_authenticate(self.student)
        response = self.client.post(reverse('complaint-list'), {
            'title': 'Wi-Fi problem', 'description': 'The campus Wi-Fi does not work in the classroom.',
            'campus_location': 'Room 12',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        complaint = Complaint.objects.get(pk=response.data['id'])
        self.assertEqual(complaint.model_version, 'synthetic-demo-test')
        self.assertTrue(complaint.needs_human_review)
        self.assertNotEqual(complaint.routing_state, 'auto_assigned')

    def test_review_requires_a_reason_to_override_category_or_priority(self):
        complaint = Complaint.objects.create(owner=self.student, title='A classroom service problem', description='A sufficiently detailed description of the problem.', campus_location='Room 12', category=self.category)
        self.client.force_authenticate(self.agent)
        response = self.client.patch(reverse('complaint-review', args=[complaint.pk]), {
            'category': self.category.pk, 'handling_unit': self.unit.pk, 'priority': 'high',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('note', response.data)

    def test_talent_scoring_runs_when_a_coordinator_closes_a_completed_project(self):
        second = UniversityUser.objects.create_user(username='student-talent-b', password='test-password-123', role='student', department='Computer Science', gpa='4.00')
        self.student.gpa = Decimal('3.20')
        self.student.save(update_fields=['gpa'])
        group = FYPGroup.objects.create(code='CS-TALENT', academic_session='2026-2027', section='A')
        group.members.add(self.student, second)
        project = FYPProject.objects.create(group=group, title='Campus system', technologies='React · Django')
        for position, name in enumerate(['Implementation', 'Final Submission'], start=1):
            milestone = FYPMilestone.objects.create(project=project, name=name, position=position, status=FYPMilestone.Status.COMPLETED)
            FYPMilestoneReview.objects.create(milestone=milestone, reviewer=self.coordinator, new_status=FYPMilestone.Status.COMPLETED, evaluation_note='Reviewed against the submitted rubric.', score=80)
        self.client.force_authenticate(self.coordinator)
        response = self.client.post(reverse('fyp-project-close-project', args=[project.pk]), {}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        project.refresh_from_db()
        self.assertTrue(project.is_completed)
        profiles = list(TalentProfile.objects.filter(project=project).order_by('-total_score'))
        self.assertEqual(len(profiles), 2)
        self.assertGreater(profiles[0].total_score, profiles[1].total_score)
        self.assertEqual(profiles[1].evaluation_score, Decimal('80.00'))
        self.assertEqual(TalentScoringConfig.objects.get().weights, {'evaluation': 50, 'technology': 30, 'gpa': 20})

    def test_assigned_supervisor_reviews_are_audited_and_scoped(self):
        supervisor = UniversityUser.objects.create_user(username='supervisor-review', password='test-password-123', role='supervisor', department='Computer Science')
        unassigned = UniversityUser.objects.create_user(username='supervisor-other', password='test-password-123', role='supervisor', department='Computer Science')
        group = FYPGroup.objects.create(code='CS-REV')
        group.members.add(self.student)
        project = FYPProject.objects.create(group=group, title='Reviewable project', supervisor=supervisor)
        milestone = FYPMilestone.objects.create(project=project, name='System Design', position=1, status=FYPMilestone.Status.IN_PROGRESS)
        review_url = reverse('milestone-review', args=[milestone.pk])
        self.client.force_authenticate(supervisor)
        approved = self.client.patch(review_url, {'status': 'completed', 'evaluation_note': 'Design is complete and clearly documented.', 'score': 87}, format='json')
        self.assertEqual(approved.status_code, status.HTTP_200_OK)
        revised = self.client.patch(review_url, {'status': 'revision', 'evaluation_note': 'Add a clear data retention section.'}, format='json')
        self.assertEqual(revised.status_code, status.HTTP_200_OK)
        self.assertEqual(len(revised.data['reviews']), 2)
        self.assertEqual(revised.data['reviews'][0]['new_status'], 'revision')
        self.client.force_authenticate(unassigned)
        self.assertEqual(self.client.patch(review_url, {'status': 'completed', 'evaluation_note': 'Unauthorized review.', 'score': 87}, format='json').status_code, status.HTTP_404_NOT_FOUND)

    def test_cs_group_member_can_submit_a_milestone_for_supervisor_review(self):
        group = FYPGroup.objects.create(code='CS-SUB')
        group.members.add(self.student)
        project = FYPProject.objects.create(group=group, title='Submittable project')
        milestone = FYPMilestone.objects.create(project=project, name='Literature Review', position=1)
        submit_url = reverse('milestone-submit', args=[milestone.pk])
        self.client.force_authenticate(self.student)
        response = self.client.post(submit_url, {'submission_note': 'The reviewed sources and analysis are ready.'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], FYPMilestone.Status.SUBMITTED)
        self.assertEqual(response.data['submissions'][0]['submission_note'], 'The reviewed sources and analysis are ready.')
        self.client.force_authenticate(self.other_student)
        self.assertEqual(self.client.post(submit_url, {'submission_note': 'Out of group.'}, format='json').status_code, status.HTTP_404_NOT_FOUND)

    def test_showcase_approval_requires_every_group_member_consent(self):
        second_cs_student = UniversityUser.objects.create_user(username='student-c', password='test-password-123', role='student', department='Computer Science')
        group = FYPGroup.objects.create(code='CS-02')
        group.members.add(self.student, second_cs_student)
        project = FYPProject.objects.create(group=group, title='Consent-gated sample')
        showcase = ShowcaseProject.objects.create(project=project, public_summary='An anonymized summary.')
        public_client = APIClient()
        public_url = reverse('api-public-showcase')
        self.assertEqual(public_client.get(public_url).data, [])
        self.client.force_authenticate(self.student)
        consent_url = reverse('showcase-consent', args=[showcase.pk])
        self.assertEqual(self.client.post(consent_url, {'granted': True}, format='json').status_code, status.HTTP_200_OK)
        self.client.force_authenticate(self.coordinator)
        approve_url = reverse('showcase-approve', args=[showcase.pk])
        self.assertEqual(self.client.post(approve_url, {}, format='json').status_code, status.HTTP_400_BAD_REQUEST)
        self.client.force_authenticate(second_cs_student)
        self.assertEqual(self.client.post(consent_url, {'granted': True}, format='json').status_code, status.HTTP_200_OK)
        self.client.force_authenticate(self.coordinator)
        self.assertEqual(self.client.post(approve_url, {}, format='json').status_code, status.HTTP_200_OK)
        public_entries = public_client.get(public_url).data
        self.assertEqual(len(public_entries), 1)
        self.assertEqual(public_entries[0]['project_title'], 'Consent-gated sample')
        self.assertNotIn('member_details', public_entries[0])
        showcase.refresh_from_db()
        self.assertTrue(showcase.is_public)
        self.client.force_authenticate(second_cs_student)
        self.assertEqual(self.client.post(consent_url, {'granted': False}, format='json').status_code, status.HTTP_200_OK)
        showcase.refresh_from_db()
        self.assertFalse(showcase.is_public)
        self.assertIsNone(showcase.approved_by)
        self.assertEqual(public_client.get(public_url).data, [])

    def test_showcase_rejects_obvious_personal_contact_details(self):
        group = FYPGroup.objects.create(code='CS-PII')
        group.members.add(self.student)
        project = FYPProject.objects.create(group=group, title='Private draft')
        self.client.force_authenticate(self.student)
        response = self.client.post(reverse('showcase-list'), {
            'project': project.pk,
            'public_summary': 'Contact the student at huzaifa@example.edu for this sample project.',
            'technologies': 'React',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_group_membership_change_revokes_showcase_approval(self):
        member_b = UniversityUser.objects.create_user(username='student-consent-b', password='test-password-123', role='student', department='Computer Science')
        member_c = UniversityUser.objects.create_user(username='student-consent-c', password='test-password-123', role='student', department='Computer Science')
        group = FYPGroup.objects.create(code='CS-ROSTER')
        group.members.add(self.student, member_b, member_c)
        project = FYPProject.objects.create(group=group, title='Roster-sensitive showcase')
        showcase = ShowcaseProject.objects.create(project=project, public_summary='An anonymized project summary with no contact details.')
        consent_url = reverse('showcase-consent', args=[showcase.pk])
        for member in [self.student, member_b, member_c]:
            self.client.force_authenticate(member)
            self.assertEqual(self.client.post(consent_url, {'granted': True}, format='json').status_code, status.HTTP_200_OK)
        self.client.force_authenticate(self.coordinator)
        self.assertEqual(self.client.post(reverse('showcase-approve', args=[showcase.pk]), {}, format='json').status_code, status.HTTP_200_OK)
        self.assertEqual(len(APIClient().get(reverse('api-public-showcase')).data), 1)
        roster_url = reverse('fyp-group-detail', args=[group.pk])
        updated = self.client.patch(roster_url, {'members': [self.student.pk, member_c.pk]}, format='json')
        self.assertEqual(updated.status_code, status.HTTP_200_OK)
        showcase.refresh_from_db()
        self.assertIsNone(showcase.approved_by)
        self.assertEqual(APIClient().get(reverse('api-public-showcase')).data, [])

    def test_project_document_is_actually_stored_and_download_is_project_scoped(self):
        group = FYPGroup.objects.create(code='CS-FILES')
        group.members.add(self.student)
        project = FYPProject.objects.create(group=group, title='Private file project')
        content = b'%PDF-1.4\nSynthetic test file\n'
        with TemporaryDirectory(dir=Path(__file__).resolve().parents[3]) as directory, override_settings(MEDIA_ROOT=directory):
            self.client.force_authenticate(self.student)
            response = self.client.post(reverse('document-list'), {
                'project': project.pk, 'title': 'SRS',
                'file': SimpleUploadedFile('requirements.pdf', content, content_type='application/pdf'),
            }, format='multipart')
            self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
            self.assertEqual(response.data['original_name'], 'requirements.pdf')
            download_url = reverse('document-download', args=[response.data['id']])
            downloaded = self.client.get(download_url)
            self.assertEqual(downloaded.status_code, status.HTTP_200_OK)
            self.assertEqual(b''.join(downloaded.streaming_content), content)
            downloaded.close()
            self.client.force_authenticate(self.other_student)
            self.assertEqual(self.client.get(download_url).status_code, status.HTTP_404_NOT_FOUND)

    def test_talent_visibility_needs_student_consent_and_coordinator_approval(self):
        group = FYPGroup.objects.create(code='CS-TALENT')
        group.members.add(self.student)
        project = FYPProject.objects.create(group=group, title='Anonymized FYP', is_completed=True)
        profile = TalentProfile.objects.create(project=project, student=self.student, evaluation_score=80, technology_score=60, gpa_score=90, total_score=77)
        industry = UniversityUser.objects.create_user(username='industry-a', password='test-password-123', role='industry_user')
        profile_url = reverse('talent-profile-detail', args=[profile.pk])
        self.client.force_authenticate(industry)
        self.assertEqual(self.client.get(reverse('talent-profile-list')).data['results'], [])
        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.post(reverse('talent-profile-consent', args=[profile.pk]), {'granted': True}, format='json').status_code, status.HTTP_200_OK)
        self.client.force_authenticate(self.coordinator)
        self.assertEqual(self.client.post(reverse('talent-profile-approve', args=[profile.pk]), {}, format='json').status_code, status.HTTP_200_OK)
        self.client.force_authenticate(industry)
        result = self.client.get(reverse('talent-profile-list'))
        self.assertEqual(result.status_code, status.HTTP_200_OK)
        self.assertEqual(len(result.data['results']), 1)
        self.assertEqual(result.data['results'][0]['total_score'], '77.00')
        self.assertNotIn('gpa_score', result.data['results'][0])
        self.assertNotIn('student', result.data['results'][0])
        self.assertEqual(self.client.get(profile_url).status_code, status.HTTP_200_OK)
        self.client.force_authenticate(self.student)
        self.client.post(reverse('talent-profile-consent', args=[profile.pk]), {'granted': False}, format='json')
        self.client.force_authenticate(industry)
        self.assertEqual(self.client.get(reverse('talent-profile-list')).data['results'], [])

    def test_complaint_attachment_upload_and_download_are_owner_scoped(self):
        content = b'%PDF-1.4\nSynthetic complaint evidence\n'
        with TemporaryDirectory(dir=Path(__file__).resolve().parents[3]) as directory, override_settings(MEDIA_ROOT=directory):
            self.client.force_authenticate(self.student)
            response = self.client.post(reverse('complaint-list'), {
                'title': 'Library projector is broken',
                'description': 'The projector cannot connect to a computer during scheduled classes.',
                'campus_location': 'Library room 2',
                'attachment': SimpleUploadedFile('evidence.pdf', content, content_type='application/pdf'),
            }, format='multipart')
            self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
            self.assertEqual(response.data['attachments'][0]['original_name'], 'evidence.pdf')
            download = reverse('complaint-download-attachment', args=[response.data['id'], response.data['attachments'][0]['id']])
            result = self.client.get(download)
            self.assertEqual(result.status_code, status.HTTP_200_OK)
            self.assertEqual(b''.join(result.streaming_content), content)
            result.close()
            self.client.force_authenticate(self.other_student)
            self.assertEqual(self.client.get(download).status_code, status.HTTP_404_NOT_FOUND)

    def test_complaint_audit_events_are_append_only(self):
        complaint = Complaint.objects.create(owner=self.student, title='Audit check', description='Synthetic test complaint.', campus_location='Library')
        event = ComplaintAuditEvent.objects.create(complaint=complaint, actor=self.student, event_type='submitted', details={'source': 'test'})
        event.details = {'source': 'changed'}
        with self.assertRaisesRegex(ValueError, 'append-only'):
            event.save()
        with self.assertRaisesRegex(ValueError, 'cannot be deleted'):
            event.delete()

    def test_public_complaint_needs_no_account_and_tracking_needs_private_code(self):
        triage = HandlingUnit.objects.create(name='General Triage', slug='general-triage')
        ComplaintCategory.objects.create(name='Other', handling_unit=triage, requires_human_review=True)
        result = self.client.post(reverse('public-complaint-submit'), {
            'name': 'Synthetic Student', 'roll_number': 'TST-CS-2026',
            'title': 'Classroom projector stopped',
            'description': 'The classroom projector stopped working during the lecture today.',
            'campus_location': 'Building A, room 12',
        }, format='json')
        self.assertEqual(result.status_code, status.HTTP_201_CREATED, result.data)
        self.assertIn('access_code', result.data)
        complaint = Complaint.objects.get(reference=result.data['reference'])
        self.assertIsNone(complaint.owner)
        self.assertEqual(complaint.submitter_roll_number, 'TST-CS-2026')
        self.assertEqual(complaint.handling_unit, triage)
        self.assertEqual(complaint.routing_state, 'manual_queue')
        self.assertNotEqual(complaint.access_token_hash, result.data['access_code'])
        ComplaintUpdate.objects.create(
            complaint=complaint, author=self.agent,
            previous_status=Complaint.Status.SUBMITTED,
            new_status=Complaint.Status.UNDER_REVIEW,
            note='Staff member started review.',
        )
        track_url = reverse('public-complaint-track')
        self.assertEqual(self.client.post(track_url, {'reference': complaint.reference, 'access_code': 'wrong'}, format='json').status_code, status.HTTP_404_NOT_FOUND)
        tracked = self.client.post(track_url, {'reference': complaint.reference, 'access_code': result.data['access_code']}, format='json')
        self.assertEqual(tracked.status_code, status.HTTP_200_OK, tracked.data)
        self.assertEqual(tracked.data['submitter_name'], 'Synthetic Student')
        self.assertEqual(tracked.data['status'], Complaint.Status.SUBMITTED)
        self.assertNotIn('access_code', tracked.data)
        self.assertNotIn('author', tracked.data['updates'][0])
        self.assertEqual(self.client.get(reverse('complaint-list')).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_public_complaint_accepts_university_roll_number_formats(self):
        for roll_number in ('S23BDOCS1M01143', 'F22BIMS3123'):
            serializer = PublicComplaintSubmissionSerializer(data={
                'name': 'Haider Khan', 'roll_number': roll_number,
                'title': 'Classroom service issue',
                'description': 'The classroom service is not working during scheduled lectures.',
                'campus_location': 'Building A, room 12',
            })
            self.assertTrue(serializer.is_valid(), serializer.errors)
            self.assertEqual(serializer.validated_data['roll_number'], roll_number)

    def test_public_fyp_registration_can_only_create_a_student_account(self):
        client = APIClient(enforce_csrf_checks=True)
        csrf = client.get(reverse('csrf-cookie')).json()['csrfToken']
        response = client.post(reverse('register-fyp-student'), {
            'name': 'Synthetic FYP Student', 'roll_number': 'Student # 1 / FYP?',
            'email': 'student@example.test', 'password': 'CampusFyp!Student2026',
            'role': 'supervisor',
        }, format='json', HTTP_X_CSRFTOKEN=csrf)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        account = UniversityUser.objects.get(roll_number='Student # 1 / FYP?')
        self.assertEqual(account.username, 'Student # 1 / FYP?')
        self.assertEqual(account.role, UniversityUser.Role.STUDENT)
        self.assertEqual(account.department, 'Computer Science')
        self.assertTrue(account.check_password('CampusFyp!Student2026'))
        self.assertEqual(response.data['role'], 'student')

    def test_public_fyp_registration_is_not_blocked_after_five_attempts(self):
        client = APIClient(enforce_csrf_checks=True)
        csrf = client.get(reverse('csrf-cookie')).json()['csrfToken']
        responses = []
        for number in range(1, 7):
            responses.append(client.post(reverse('register-fyp-student'), {
                'name': f'Synthetic FYP Student {number}',
                'roll_number': f'Free form roll {number}!',
                'password': 'CampusFyp!Student2026',
            }, format='json', HTTP_X_CSRFTOKEN=csrf))
        self.assertEqual([response.status_code for response in responses], [status.HTTP_201_CREATED] * 6)
