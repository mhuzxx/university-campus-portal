import os

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.contrib.auth.password_validation import validate_password


class Command(BaseCommand):
    help = 'Create the first hosted administrator from one-time environment variables.'

    def handle(self, *args, **options):
        username = os.getenv('DEPLOY_ADMIN_USERNAME', '').strip()
        password = os.getenv('DEPLOY_ADMIN_PASSWORD', '')
        if not username and not password:
            self.stdout.write('Hosted administrator bootstrap skipped; no one-time credentials were supplied.')
            return
        if not username or not password:
            raise CommandError('Set both DEPLOY_ADMIN_USERNAME and DEPLOY_ADMIN_PASSWORD, or remove both.')

        User = get_user_model()
        if User.objects.filter(is_superuser=True, is_active=True).exists():
            self.stdout.write('An active hosted administrator already exists; no account was changed.')
            return
        if User.objects.filter(username=username).exists():
            raise CommandError('The requested administrator username already belongs to a non-admin account.')

        admin = User(username=username, role=User.Role.UNIVERSITY_ADMIN, department='University Administration')
        try:
            validate_password(password, user=admin)
        except ValidationError as error:
            raise CommandError('; '.join(error.messages)) from error
        User.objects.create_superuser(
            username=username,
            email='',
            password=password,
            role=User.Role.UNIVERSITY_ADMIN,
            department='University Administration',
        )
        self.stdout.write(self.style.SUCCESS(f'Created hosted administrator {username}. Password was not logged.'))
