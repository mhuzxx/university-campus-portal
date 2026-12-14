"""Create persistent, clearly synthetic CS FYP accounts and sample projects."""

from datetime import date
from pathlib import Path
from secrets import token_urlsafe

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from university_backend.api.models import (
    FYPGroup,
    FYPMilestone,
    FYPMilestoneSubmission,
    FYPProject,
    UniversityUser,
)


SAMPLE_GROUPS = [
    {
        'code': 'CS-2026-01', 'supervisor': 'abdulsamad',
        'project': 'Bilingual Campus Complaint Assistant',
        'problem': 'Students need a clear way to submit campus complaints in English or Urdu and understand the next steps.',
        'objectives': 'Build a bilingual complaint intake and category suggestion flow with staff review and privacy safeguards.',
        'technologies': 'React, Django REST Framework, scikit-learn, SQLite',
        'students': [
            ('S23BDOCS1M09991', 'Areeba', 'Noor'),
            ('F22BIMS3123', 'Hamza', 'Rafi'),
        ],
    },
    {
        'code': 'CS-2026-02', 'supervisor': 'mariagillani',
        'project': 'Campus Shuttle Arrival Planner',
        'problem': 'Students have limited visibility into shuttle arrival times and route changes.',
        'objectives': 'Prototype route notices, stop information, and an accessible student trip-planning workflow.',
        'technologies': 'React, Django REST Framework, PostgreSQL',
        'students': [
            ('S23BDOCS1M01144', 'Hira', 'Malik'),
            ('F22BIMS3124', 'Danish', 'Ali'),
        ],
    },
    {
        'code': 'CS-2026-03', 'supervisor': 'imransarwarbajwa',
        'project': 'University Library Resource Finder',
        'problem': 'Students need a faster way to discover library resources related to their courses.',
        'objectives': 'Create searchable resource records, course tags, and a simple relevance-based recommendation prototype.',
        'technologies': 'Python, Django, React, SQLite',
        'students': [
            ('S23BDOCS1M01145', 'Zara', 'Hussain'),
            ('F22BIMS3125', 'Bilal', 'Shah'),
        ],
    },
    {
        'code': 'CS-2026-04', 'supervisor': 'mehakabbas',
        'project': 'Accessible Campus Navigation Guide',
        'problem': 'New students and visitors need clear, accessible information for reaching campus facilities.',
        'objectives': 'Model campus locations and provide accessible route descriptions with facility information.',
        'technologies': 'React, Django REST Framework, OpenStreetMap data model',
        'students': [
            ('S23BDOCS1M01146', 'Amna', 'Yousaf'),
            ('F22BIMS3126', 'Saad', 'Ahmed'),
        ],
    },
]


class Command(BaseCommand):
    help = 'Seed four supervisors with two synthetic CS students and an FYP project per supervisor.'

    @transaction.atomic
    def handle(self, *args, **options):
        supervisor_usernames = {item['supervisor'] for item in SAMPLE_GROUPS}
        supervisors = {
            user.username: user
            for user in UniversityUser.objects.filter(
                username__in=supervisor_usernames,
                role=UniversityUser.Role.SUPERVISOR,
                is_active=True,
            )
        }
        missing = sorted(supervisor_usernames - set(supervisors))
        if missing:
            raise CommandError('Create these active supervisor accounts first: ' + ', '.join(missing))

        credentials_path = Path(settings.BASE_DIR).parent / 'FYP_STUDENT_LOGINS.txt'
        new_credentials = []
        projects_created = 0
        students_created = 0
        for group_data in SAMPLE_GROUPS:
            supervisor = supervisors[group_data['supervisor']]
            group, _ = FYPGroup.objects.get_or_create(
                code=group_data['code'],
                defaults={'department': 'Computer Science', 'academic_session': '2026-2027', 'section': 'A'},
            )
            students = []
            for roll_number, first_name, last_name in group_data['students']:
                student, created = UniversityUser.objects.get_or_create(
                    username=roll_number,
                    defaults={
                        'first_name': first_name,
                        'last_name': last_name,
                        'role': UniversityUser.Role.STUDENT,
                        'department': 'Computer Science',
                        'roll_number': roll_number,
                        'is_active': True,
                    },
                )
                if student.role != UniversityUser.Role.STUDENT:
                    raise CommandError(f'{roll_number} is already used by a non-student account.')
                if created:
                    password = token_urlsafe(18)
                    student.set_password(password)
                    student.save(update_fields=['password'])
                    students_created += 1
                    new_credentials.append((student, password, group.code, supervisor.get_full_name() or supervisor.username))
                students.append(student)

            if not group.members.exists():
                group.members.set(students)
            if not group.lead_id:
                group.lead = students[0]
                group.save(update_fields=['lead'])
            project, created = FYPProject.objects.get_or_create(
                group=group,
                defaults={
                    'title': group_data['project'],
                    'problem_statement': group_data['problem'],
                    'objectives': group_data['objectives'],
                    'technologies': group_data['technologies'],
                    'supervisor': supervisor,
                    'proposal_decision': FYPProject.Decision.UNDER_REVIEW,
                },
            )
            if created:
                projects_created += 1
            elif project.supervisor_id is None:
                project.supervisor = supervisor
                project.save(update_fields=['supervisor', 'updated_at'])

            milestone_specs = [
                ('Proposal and scope', 1, date(2026, 11, 30), FYPMilestone.Status.COMPLETED, 'Project scope and initial objectives recorded.'),
                ('Literature review', 2, date(2026, 12, 22), FYPMilestone.Status.SUBMITTED, 'Review related systems and summarize relevant research.'),
                ('System design', 3, date(2027, 2, 1), FYPMilestone.Status.UPCOMING, 'Submit architecture, data model, and interface design.'),
                ('Implementation', 4, date(2027, 4, 1), FYPMilestone.Status.UPCOMING, 'Demonstrate the main application workflow.'),
                ('Testing and final report', 5, date(2027, 6, 1), FYPMilestone.Status.UPCOMING, 'Complete evaluation, documentation, and final presentation.'),
            ]
            for name, position, due_date, status, hint in milestone_specs:
                milestone, created = FYPMilestone.objects.get_or_create(
                    project=project,
                    position=position,
                    defaults={
                        'name': name,
                        'due_date': due_date,
                        'status': status,
                        'deliverable_hint': hint,
                        'evaluation_note': 'Synthetic demonstration record; coordinator and supervisor should replace it with approved project data.',
                        'reviewed_by': supervisor if status == FYPMilestone.Status.COMPLETED else None,
                        'reviewed_at': timezone.now() if status == FYPMilestone.Status.COMPLETED else None,
                    },
                )
                if position == 2 and not milestone.submissions.exists():
                    FYPMilestoneSubmission.objects.create(
                        milestone=milestone,
                        submitter=students[0],
                        submission_note='Synthetic sample submission for supervisor review.',
                    )

        if new_credentials:
            mode = 'a' if credentials_path.exists() else 'w'
            with credentials_path.open(mode, encoding='utf-8') as target:
                target.write('\nUniversity Campus - Synthetic FYP student accounts\n')
                target.write('Sign-in page: http://127.0.0.1:5173/#/fyp/student/sign-in\n')
                target.write('These sample accounts and project records are synthetic and stored in the local SQLite database.\n\n')
                for student, password, group_code, supervisor_name in new_credentials:
                    target.write(f'Name: {student.get_full_name()}\n')
                    target.write(f'Roll number / username: {student.username}\n')
                    target.write(f'Password: {password}\n')
                    target.write(f'FYP group: {group_code}\n')
                    target.write(f'Supervisor: {supervisor_name}\n\n')

        self.stdout.write(self.style.SUCCESS(
            f'FYP demo data ready: {students_created} new student accounts, '
            f'{projects_created} new projects, 4 supervisors. Login details: {credentials_path}'
        ))
