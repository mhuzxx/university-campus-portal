from django.test import SimpleTestCase

from training.train_complaint_model import validate_category_coverage


class ComplaintTrainingDatasetValidationTests(SimpleTestCase):
    def test_accepts_exact_coverage_of_active_categories(self):
        validate_category_coverage(
            {'IT Support': 8, 'Cleaning': 7},
            {'IT Support', 'Cleaning'},
        )

    def test_rejects_active_categories_missing_from_dataset(self):
        with self.assertRaisesMessage(ValueError, 'no examples for active categories: Cleaning'):
            validate_category_coverage({'IT Support': 8}, {'IT Support', 'Cleaning'})

    def test_rejects_labels_that_are_not_active_categories(self):
        with self.assertRaisesMessage(ValueError, 'CSV labels do not match active categories: Old category'):
            validate_category_coverage({'IT Support': 8, 'Old category': 8}, {'IT Support'})
