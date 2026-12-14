from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = 'Install the English stopword and WordNet resources required by the SRS text preprocessor.'

    def handle(self, *args, **options):
        try:
            import nltk
        except ImportError as exc:
            raise CommandError('Install backend requirements first (pip install -r requirements.txt).') from exc
        resource_dir = Path(settings.NLTK_DATA)
        resource_dir.mkdir(parents=True, exist_ok=True)
        nltk.data.path.insert(0, str(resource_dir))
        results = [
            nltk.download('stopwords', download_dir=str(resource_dir), quiet=True),
            nltk.download('wordnet', download_dir=str(resource_dir), quiet=True),
        ]
        if not all(results):
            raise CommandError('Could not download English text resources. Check network access, then retry.')
        self.stdout.write(self.style.SUCCESS(f'English text resources installed under {resource_dir}.'))
