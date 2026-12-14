import secrets
from pathlib import Path

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = 'Create one local-only administrator on a fresh development database.'

    def handle(self, *args, **options):
        User = get_user_model()
        if User.objects.filter(is_superuser=True, is_active=True).exists():
            self.stdout.write('An active administrator already exists; no account was changed.')
            return

        username = 'campusadmin'
        suffix = 1
        while User.objects.filter(username=username).exists():
            suffix += 1
            username = f'campusadmin{suffix}'
        password = secrets.token_urlsafe(24)
        admin = User.objects.create_superuser(
            username=username,
            email='',
            password=password,
            role=User.Role.UNIVERSITY_ADMIN,
            department='University Administration',
        )
        credentials_file = Path(__file__).resolve().parents[3] / '.local-admin-credentials.txt'
        credentials_file.write_text(
            'LOCAL DEVELOPMENT ADMINISTRATOR\n'
            'This credential is for synthetic local data only. Change the password after first sign-in.\n'
            f'Username: {admin.username}\nPassword: {password}\n',
            encoding='utf-8',
        )
        self.stdout.write(self.style.SUCCESS(
            f'Created local administrator {admin.username}. One-time credentials saved to: {credentials_file}'
        ))
