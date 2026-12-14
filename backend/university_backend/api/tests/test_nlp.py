from django.test import SimpleTestCase

from university_backend.api.nlp import preprocess_text


class MultilingualComplaintPreprocessingTests(SimpleTestCase):
    def test_english_keeps_negation(self):
        processed = preprocess_text('The classroom Wi-Fi is NOT working.')
        self.assertIn('classroom', processed)
        self.assertIn('not', processed)

    def test_roman_urdu_removes_common_fillers_and_keeps_negation(self):
        processed = preprocess_text('Hostel ka wifi nahi chal raha hai')
        self.assertIn('hostel', processed)
        self.assertIn('wifi', processed)
        self.assertIn('nahi', processed)
        self.assertNotIn('ka', processed.split())

    def test_urdu_script_is_preserved_and_normalized(self):
        processed = preprocess_text('کلاس روم کا وائی فائی نہیں چل رہا۔')
        self.assertIn('کلاس', processed)
        self.assertIn('وائی', processed)
        self.assertIn('نہیں', processed)
        self.assertNotIn('کا', processed.split())

    def test_wrong_input_is_rejected(self):
        with self.assertRaises(ValueError):
            preprocess_text(None)
